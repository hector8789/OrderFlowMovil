import { createHash } from 'node:crypto';
import { z } from 'zod';
import { DomainError } from '../domain/errors.ts';
import type { Product, User } from '../domain/models.ts';
import { resolveMovement, type StockMovementConflictReason, type StockMovementKind } from '../domain/stock-policy.ts';
import type { PrismaClient } from '../generated/prisma/client.ts';
import { createCatalogRepository } from '../persistence/catalog-repository.ts';
import { lockIdempotencyKey } from '../persistence/idempotency.ts';
import { createInventoryRepository } from '../persistence/inventory-repository.ts';
import { enqueueLowStockAlerts } from './low-stock.ts';

const MAX_STOCK = 1_000_000;

const movementSchema = z
  .object({
    id: z.uuid(),
    productId: z.uuid(),
    kind: z.enum(['RECEIPT', 'LOSS', 'COUNT']),
    quantity: z.int().min(0).max(MAX_STOCK),
    expectedStock: z.int().nonnegative().nullish().transform((value) => value ?? null),
    recordedAt: z.date(),
  })
  .refine(({ kind, quantity }) => kind === 'COUNT' || quantity > 0, 'La cantidad debe ser mayor que cero')
  .refine(({ kind, expectedStock }) => kind !== 'COUNT' || expectedStock !== null, 'Un conteo necesita expectedStock');

export interface RecordMovementInput {
  id: string;
  productId: string;
  kind: StockMovementKind;
  quantity: number;
  expectedStock?: number | null | undefined;
  recordedAt: Date;
}

export type RecordMovementResult =
  | { kind: 'recorded'; product: Product }
  | { kind: 'conflict'; reason: StockMovementConflictReason; product: Product };

export function createInventoryService(prisma: PrismaClient) {
  return {
    /** Sigue los mismos pasos que `orders.place`: idempotencia, bloqueo, reglas y escritura. */
    async record(user: User, rawInput: RecordMovementInput): Promise<RecordMovementResult> {
      const parsed = movementSchema.safeParse(rawInput);
      if (!parsed.success) throw new DomainError('BAD_USER_INPUT', z.prettifyError(parsed.error));
      const input = parsed.data;
      const requestHash = createHash('sha256')
        .update(JSON.stringify([input.productId, input.kind, input.quantity, input.expectedStock]))
        .digest('hex');

      return prisma.$transaction(
        async (tx): Promise<RecordMovementResult> => {
          const inventory = createInventoryRepository(tx);

          await lockIdempotencyKey(tx, input.id);
          const existing = await inventory.findMovement(input.id);
          if (existing) {
            if (existing.userId !== user.id) {
              throw new DomainError('FORBIDDEN', 'El movimiento pertenece a otro vendedor');
            }
            if (existing.requestHash !== requestHash) {
              throw new DomainError('IDEMPOTENCY_MISMATCH', 'Ese id ya se usó con un movimiento distinto');
            }
            return { kind: 'recorded', product: existing.product };
          }

          const [product] = await createCatalogRepository(tx).lockProducts([input.productId]);
          if (!product) throw new DomainError('BAD_USER_INPUT', 'El producto no existe');

          const resolution = resolveMovement(product.stock, input);
          if ('conflict' in resolution) return { kind: 'conflict', reason: resolution.conflict, product };
          if (product.stock + resolution.delta > MAX_STOCK) {
            throw new DomainError('BAD_USER_INPUT', `La existencia no puede pasar de ${MAX_STOCK} piezas`);
          }

          const updated = await inventory.applyMovement({
            id: input.id,
            requestHash,
            reason: input.kind,
            productId: product.id,
            userId: user.id,
            delta: resolution.delta,
            recordedAt: input.recordedAt > new Date() ? new Date() : input.recordedAt,
          });
          await enqueueLowStockAlerts(tx, [{ product, stockAfter: updated.stock }]);
          return { kind: 'recorded', product: updated };
        },
        { maxWait: 10_000, timeout: 15_000 },
      );
    },
  };
}

export type InventoryService = ReturnType<typeof createInventoryService>;
