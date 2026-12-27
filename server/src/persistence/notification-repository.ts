import type { NotificationDraft } from '../domain/models.ts';
import type { Db } from './prisma.ts';

export interface ClaimedNotification extends NotificationDraft {
  id: string;
  attempts: number;
  tokens: string[];
}

export const createNotificationRepository = (db: Db) => ({
  async enqueue(notifications: NotificationDraft[]): Promise<void> {
    await db.notification.createMany({ data: notifications });
  },

  /**
   * Toma un lote y pospone su siguiente intento. Si el proceso muere a mitad del
   * envío, el lote vuelve a estar disponible al vencer `retryAt`. SKIP LOCKED
   * permite tener varios servidores sin que envíen lo mismo.
   */
  async claimPending(limit: number, now: Date, retryAt: Date): Promise<ClaimedNotification[]> {
    const claimed = await db.$queryRaw<Array<{ id: string }>>`
      UPDATE "Notification" SET attempts = attempts + 1, "nextAttemptAt" = ${retryAt}
      WHERE id IN (
        SELECT id FROM "Notification" WHERE "nextAttemptAt" <= ${now}
        ORDER BY "createdAt" LIMIT ${limit} FOR UPDATE SKIP LOCKED
      )
      RETURNING id`;
    const rows = await db.notification.findMany({
      where: { id: { in: claimed.map(({ id }) => id) } },
      include: { user: { select: { devices: { select: { token: true } } } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(({ user, ...notification }) => ({
      ...notification,
      tokens: user.devices.map(({ token }) => token),
    }));
  },

  /** Con null ya no se vuelve a intentar. */
  async schedule(ids: readonly string[], nextAttemptAt: Date | null): Promise<void> {
    if (ids.length > 0) await db.notification.updateMany({ where: { id: { in: [...ids] } }, data: { nextAttemptAt } });
  },

  async saveTickets(tickets: Array<{ id: string; token: string }>): Promise<void> {
    if (tickets.length > 0) await db.pushTicket.createMany({ data: tickets, skipDuplicates: true });
  },

  findTicketsBefore(date: Date, limit: number) {
    return db.pushTicket.findMany({ where: { createdAt: { lte: date } }, orderBy: { createdAt: 'asc' }, take: limit });
  },

  async deleteTickets(ids: readonly string[]): Promise<void> {
    if (ids.length > 0) await db.pushTicket.deleteMany({ where: { id: { in: [...ids] } } });
  },
});
