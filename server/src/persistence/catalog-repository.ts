import type { Customer, Page, Product } from '../domain/models.ts';
import { cursorArgs, toPage } from './pagination.ts';
import type { Db } from './prisma.ts';

export const createCatalogRepository = (db: Db) => ({
  async listActiveProducts(first: number, afterId: string | null): Promise<Page<Product>> {
    const rows = await db.product.findMany({
      where: { active: true },
      include: { category: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      ...cursorArgs(first, afterId),
    });
    return toPage(rows, first);
  },

  listCustomers(): Promise<Customer[]> {
    return db.customer.findMany({ orderBy: { name: 'asc' } });
  },

  async customerExists(id: string): Promise<boolean> {
    return (await db.customer.count({ where: { id } })) > 0;
  },

  findProduct(id: string): Promise<Product | null> {
    return db.product.findUnique({ where: { id }, include: { category: true } });
  },

  setImage(id: string, imageKey: string): Promise<Product> {
    return db.product.update({ where: { id }, data: { imageKey }, include: { category: true } });
  },

  /**
   * Lee productos y bloquea sus filas hasta el final de la transacción.
   * El orden por id evita interbloqueos entre pedidos que comparten productos.
   */
  async lockProducts(ids: readonly string[]): Promise<Product[]> {
    await db.$queryRaw`SELECT id FROM "Product" WHERE id = ANY(${ids}::uuid[]) ORDER BY id FOR UPDATE`;
    return db.product.findMany({ where: { id: { in: [...ids] } }, include: { category: true } });
  },
});
