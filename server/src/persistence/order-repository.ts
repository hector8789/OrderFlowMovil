import type { Order, OrderStatus, Page } from '../domain/models.ts';
import type { Totals } from '../domain/pricing.ts';
import { cursorArgs, toPage } from './pagination.ts';
import type { Db } from './prisma.ts';
import { publicFields } from './user-repository.ts';

export interface NewOrder extends Totals {
  id: string;
  requestHash: string;
  sellerId: string;
  customerId: string;
  placedAt: Date;
  items: Array<{ productId: string; quantity: number; unitPriceCents: number; taxRateBps: number }>;
}

const withRelations = {
  customer: true,
  seller: { select: publicFields },
  items: { include: { product: { include: { category: true } } }, orderBy: { product: { name: 'asc' } } },
} as const;

export const createOrderRepository = (db: Db) => ({
  findById(id: string): Promise<(Order & { requestHash: string }) | null> {
    return db.order.findUnique({ where: { id }, include: withRelations });
  },

  async list(sellerId: string | null, first: number, afterId: string | null): Promise<Page<Order>> {
    const rows = await db.order.findMany({
      where: sellerId ? { sellerId } : {},
      include: withRelations,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...cursorArgs(first, afterId),
    });
    return toPage(rows, first);
  },

  /** Lee el pedido y lo bloquea hasta el final de la transacción. */
  async lockById(id: string): Promise<Order | null> {
    await db.$queryRaw`SELECT id FROM "Order" WHERE id = ${id}::uuid FOR UPDATE`;
    return db.order.findUnique({ where: { id }, include: withRelations });
  },

  setStatus(id: string, status: OrderStatus, reviewerId: string): Promise<Order> {
    return db.order.update({
      where: { id },
      data: { status, reviewerId, reviewedAt: new Date() },
      include: withRelations,
    });
  },

  /** Devuelve al inventario las piezas de un pedido rechazado. Requiere los productos bloqueados. */
  async returnStock(order: Order, userId: string): Promise<void> {
    for (const { product, quantity } of order.items) {
      await db.product.update({ where: { id: product.id }, data: { stock: { increment: quantity } } });
    }
    await db.stockMovement.createMany({
      data: order.items.map(({ product, quantity }) => ({
        reason: 'ORDER_REJECTED' as const,
        productId: product.id,
        delta: quantity,
        orderId: order.id,
        userId,
      })),
    });
  },

  /** Primero los que llevan más tiempo esperando. */
  async listPending(first: number, afterId: string | null): Promise<Page<Order>> {
    const rows = await db.order.findMany({
      where: { status: 'PENDING' },
      include: withRelations,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      ...cursorArgs(first, afterId),
    });
    return toPage(rows, first);
  },

  /** Descuenta existencias, registra los movimientos e inserta el pedido. Requiere una transacción. */
  async createAndReserveStock({ items, ...order }: NewOrder): Promise<Order> {
    for (const { productId, quantity } of items) {
      await db.product.update({ where: { id: productId }, data: { stock: { decrement: quantity } } });
    }
    return db.order.create({
      data: {
        ...order,
        items: { create: items },
        stockMovements: {
          create: items.map(({ productId, quantity }) => ({
            reason: 'ORDER' as const,
            productId,
            delta: -quantity,
            userId: order.sellerId,
          })),
        },
      },
      include: withRelations,
    });
  },
});
