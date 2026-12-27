import type { Product } from '../domain/models.ts';
import type { StockMovementKind } from '../domain/stock-policy.ts';
import type { Db } from './prisma.ts';

export interface NewStockMovement {
  id: string;
  requestHash: string;
  reason: StockMovementKind;
  productId: string;
  userId: string;
  delta: number;
  recordedAt: Date;
}

export const createInventoryRepository = (db: Db) => ({
  findMovement(id: string) {
    return db.stockMovement.findUnique({
      where: { id },
      select: { userId: true, requestHash: true, product: { include: { category: true } } },
    });
  },

  /** Ajusta la existencia y deja el movimiento en la bitácora. Requiere una transacción. */
  async applyMovement(movement: NewStockMovement): Promise<Product> {
    await db.stockMovement.create({ data: movement });
    return db.product.update({
      where: { id: movement.productId },
      data: { stock: { increment: movement.delta } },
      include: { category: true },
    });
  },
});
