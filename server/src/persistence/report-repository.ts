import type { OrderStatus, Product, SalesReport } from '../domain/models.ts';
import type { Db } from './prisma.ts';
import { publicFields } from './user-repository.ts';

// Las sumas se convierten a float8: PostgreSQL las devuelve como bigint, y
// float8 es exacto para centavos hasta 2^53.
export const createReportRepository = (db: Db) => ({
  async totals(status: OrderStatus, since: Date): Promise<{ count: number; totalCents: number }> {
    const [row] = await db.$queryRaw<Array<{ count: number; totalCents: number }>>`
      SELECT COUNT(*)::int AS count, COALESCE(SUM("totalCents"), 0)::float8 AS "totalCents"
      FROM "Order" WHERE status = ${status}::"OrderStatus" AND "createdAt" >= ${since}`;
    return row ?? { count: 0, totalCents: 0 };
  },

  async topProducts(since: Date, limit: number): Promise<SalesReport['topProducts']> {
    const rows = await db.$queryRaw<Array<{ productId: string; quantity: number; subtotalCents: number }>>`
      SELECT i."productId", SUM(i.quantity)::int AS quantity,
             SUM(i.quantity::bigint * i."unitPriceCents")::float8 AS "subtotalCents"
      FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
      WHERE o.status = 'APPROVED' AND o."createdAt" >= ${since}
      GROUP BY i."productId" ORDER BY quantity DESC, "subtotalCents" DESC, i."productId" LIMIT ${limit}`;
    const products = await db.product.findMany({
      where: { id: { in: rows.map(({ productId }) => productId) } },
      include: { category: true },
    });
    const byId = new Map(products.map((product) => [product.id, product]));
    return rows.flatMap(({ productId, ...sales }) => {
      const product = byId.get(productId);
      return product ? [{ product, ...sales }] : [];
    });
  },

  async salesBySeller(since: Date): Promise<SalesReport['sellers']> {
    const rows = await db.$queryRaw<Array<{ sellerId: string; orderCount: number; totalCents: number }>>`
      SELECT "sellerId", COUNT(*)::int AS "orderCount", SUM("totalCents")::float8 AS "totalCents"
      FROM "Order" WHERE status = 'APPROVED' AND "createdAt" >= ${since}
      GROUP BY "sellerId" ORDER BY SUM("totalCents") DESC, "sellerId"`;
    const users = await db.user.findMany({
      where: { id: { in: rows.map(({ sellerId }) => sellerId) } },
      select: publicFields,
    });
    const byId = new Map(users.map((user) => [user.id, user]));
    return rows.flatMap(({ sellerId, ...sales }) => {
      const seller = byId.get(sellerId);
      return seller ? [{ seller, ...sales }] : [];
    });
  },

  lowStock(limit: number): Promise<Product[]> {
    return db.product.findMany({
      where: { active: true, stock: { lte: db.product.fields.lowStockThreshold } },
      include: { category: true },
      orderBy: [{ stock: 'asc' }, { name: 'asc' }],
      take: limit,
    });
  },
});
