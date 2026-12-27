import type { Order, Page } from '../domain/models.ts';
import type { Totals } from '../domain/pricing.ts';
import { cursorArgs, toPage } from './pagination.ts';
import type { Db } from './prisma.ts';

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
  items: { include: { product: { include: { category: true } } }, orderBy: { product: { name: 'asc' } } },
} as const;

export const createOrderRepository = (db: Db) => ({
  /** Serializa los reintentos simultáneos del mismo pedido. Se libera al terminar la transacción. */
  async lockOrderId(id: string): Promise<void> {
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 0))`;
  },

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
