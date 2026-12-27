import type { Db } from './prisma.ts';

export const createDeviceRepository = (db: Db) => ({
  /** Si otra persona usaba este teléfono, deja de recibir sus avisos aquí. */
  async assign(token: string, userId: string): Promise<void> {
    await db.pushDevice.upsert({ where: { token }, create: { token, userId }, update: { userId } });
  },

  async release(token: string, userId: string): Promise<void> {
    await db.pushDevice.deleteMany({ where: { token, userId } });
  },

  async removeTokens(tokens: readonly string[]): Promise<void> {
    if (tokens.length > 0) await db.pushDevice.deleteMany({ where: { token: { in: [...tokens] } } });
  },
});
