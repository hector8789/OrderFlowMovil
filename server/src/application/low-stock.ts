import type { Product } from '../domain/models.ts';
import { crossedLowStock, lowStockNotification } from '../domain/notifications.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import { createNotificationRepository } from '../persistence/notification-repository.ts';
import { createUserRepository } from '../persistence/user-repository.ts';

/** Avisa a todo el equipo: quien vende deja de prometer piezas y quien compra resurte. */
export async function enqueueLowStockAlerts(
  tx: Prisma.TransactionClient,
  changes: ReadonlyArray<{ product: Product; stockAfter: number }>,
): Promise<void> {
  const low = changes.filter(({ product, stockAfter }) => crossedLowStock(product, stockAfter));
  if (low.length === 0) return;
  const userIds = await createUserRepository(tx).listIds();
  await createNotificationRepository(tx).enqueue(
    low.flatMap(({ product, stockAfter }) => userIds.map((userId) => lowStockNotification(product, stockAfter, userId))),
  );
}
