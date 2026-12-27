import { createHash } from 'node:crypto';
import { z } from 'zod';
import { DomainError } from '../domain/errors.ts';
import type { Order, Page, User } from '../domain/models.ts';
import { orderReviewedNotification } from '../domain/notifications.ts';
import { findOrderIssues, type OrderIssue } from '../domain/order-policy.ts';
import { calculateTotals } from '../domain/pricing.ts';
import type { PrismaClient } from '../generated/prisma/client.ts';
import { createCatalogRepository } from '../persistence/catalog-repository.ts';
import { lockIdempotencyKey } from '../persistence/idempotency.ts';
import { createNotificationRepository } from '../persistence/notification-repository.ts';
import { createOrderRepository } from '../persistence/order-repository.ts';
import { requireAdmin } from './authorization.ts';
import { enqueueLowStockAlerts } from './low-stock.ts';
import { parsePageRequest, type PageRequest } from './page-request.ts';

// Los importes se guardan como enteros de 32 bits: estos topes evitan desbordarlos.
const MAX_TOTAL_CENTS = 2_000_000_000;

const placeOrderSchema = z.object({
  id: z.uuid(),
  customerId: z.uuid(),
  placedAt: z.date(),
  items: z
    .array(
      z.object({
        productId: z.uuid(),
        quantity: z.int().min(1).max(100_000),
        expectedUnitPriceCents: z.int().nonnegative(),
        expectedTaxRateBps: z.int().nonnegative(),
      }),
    )
    .min(1, 'El pedido no tiene productos')
    .max(200)
    .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, 'Hay productos repetidos'),
});

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

export type ReviewDecision = 'APPROVE' | 'REJECT';

export type PlaceOrderResult =
  | { kind: 'placed'; order: Order }
  | { kind: 'conflict'; issues: OrderIssue[] };

function hashRequest({ customerId, items }: PlaceOrderInput): string {
  const canonical = items
    .map((i) => [i.productId, i.quantity, i.expectedUnitPriceCents, i.expectedTaxRateBps].join(':'))
    .sort();
  return createHash('sha256').update(JSON.stringify([customerId, canonical])).digest('hex');
}

export function createOrderService(prisma: PrismaClient) {
  return {
    list(user: User, request: PageRequest): Promise<Page<Order>> {
      const { first, afterId } = parsePageRequest(request);
      return createOrderRepository(prisma).list(user.role === 'ADMIN' ? null : user.id, first, afterId);
    },

    /**
     * Todo ocurre en una transacción:
     * 1. Bloquea el id del pedido, para que dos reintentos simultáneos no lo dupliquen.
     * 2. Si ya existe, devuelve el original.
     * 3. Bloquea los productos y compara stock y precio actuales con lo capturado.
     * 4. Si algo cambió, no escribe nada y devuelve los conflictos.
     */
    async place(user: User, rawInput: PlaceOrderInput): Promise<PlaceOrderResult> {
      const parsed = placeOrderSchema.safeParse(rawInput);
      if (!parsed.success) throw new DomainError('BAD_USER_INPUT', z.prettifyError(parsed.error));
      const input = parsed.data;
      const requestHash = hashRequest(input);

      return prisma.$transaction(
        async (tx): Promise<PlaceOrderResult> => {
          const orders = createOrderRepository(tx);
          const catalog = createCatalogRepository(tx);

          await lockIdempotencyKey(tx, input.id);
          const existing = await orders.findById(input.id);
          if (existing) {
            if (existing.sellerId !== user.id) {
              throw new DomainError('FORBIDDEN', 'El pedido pertenece a otro vendedor');
            }
            if (existing.requestHash !== requestHash) {
              throw new DomainError('IDEMPOTENCY_MISMATCH', 'Ese id ya se usó con un pedido distinto');
            }
            return { kind: 'placed', order: existing };
          }

          if (!(await catalog.customerExists(input.customerId))) {
            throw new DomainError('BAD_USER_INPUT', 'El cliente no existe');
          }

          const locked = await catalog.lockProducts(input.items.map((item) => item.productId));
          const productsById = new Map(locked.map((product) => [product.id, product]));
          const lines = input.items.map((requested) => {
            const product = productsById.get(requested.productId);
            if (!product) throw new DomainError('BAD_USER_INPUT', `El producto ${requested.productId} no existe`);
            return { requested, product };
          });

          const issues = findOrderIssues(lines);
          if (issues.length > 0) return { kind: 'conflict', issues };

          const items = lines.map(({ requested, product }) => ({
            productId: product.id,
            quantity: requested.quantity,
            unitPriceCents: product.priceCents,
            taxRateBps: product.taxRateBps,
          }));
          const totals = calculateTotals(items);
          if (totals.totalCents > MAX_TOTAL_CENTS) {
            throw new DomainError('BAD_USER_INPUT', 'El total del pedido excede el máximo permitido');
          }

          const order = await orders.createAndReserveStock({
            id: input.id,
            requestHash,
            sellerId: user.id,
            customerId: input.customerId,
            // El reloj del teléfono puede estar adelantado.
            placedAt: input.placedAt > new Date() ? new Date() : input.placedAt,
            items,
            ...totals,
          });
          await enqueueLowStockAlerts(
            tx,
            lines.map(({ requested, product }) => ({ product, stockAfter: product.stock - requested.quantity })),
          );
          return { kind: 'placed', order };
        },
        { maxWait: 10_000, timeout: 15_000 },
      );
    },

    listToReview(user: User, request: PageRequest): Promise<Page<Order>> {
      requireAdmin(user);
      const { first, afterId } = parsePageRequest(request);
      return createOrderRepository(prisma).listPending(first, afterId);
    },

    /** Repetir la misma decisión no hace nada; cambiar una ya tomada es un error. */
    async review(user: User, id: string, decision: ReviewDecision): Promise<Order> {
      requireAdmin(user);
      if (!z.uuid().safeParse(id).success) throw new DomainError('BAD_USER_INPUT', 'Id de pedido inválido');
      const status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';

      return prisma.$transaction(async (tx) => {
        const orders = createOrderRepository(tx);
        const order = await orders.lockById(id);
        if (!order) throw new DomainError('BAD_USER_INPUT', 'El pedido no existe');
        if (order.status === status) return order;
        if (order.status !== 'PENDING') throw new DomainError('INVALID_STATE', 'El pedido ya fue revisado');

        if (status === 'REJECTED') {
          await createCatalogRepository(tx).lockProducts(order.items.map(({ product }) => product.id));
          await orders.returnStock(order, user.id);
        }
        const reviewed = await orders.setStatus(id, status, user.id);
        await createNotificationRepository(tx).enqueue([orderReviewedNotification(reviewed)]);
        return reviewed;
      });
    },
  };
}

export type OrderService = ReturnType<typeof createOrderService>;
