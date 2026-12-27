import type { User } from '../domain/models.ts';
import type { Db } from './prisma.ts';

/** Todo menos la contraseña. */
export const publicFields = { id: true, name: true, email: true, role: true } as const;

export const createUserRepository = (db: Db) => ({
  findById(id: string): Promise<User | null> {
    return db.user.findUnique({ where: { id }, select: publicFields });
  },

  async listIds(): Promise<string[]> {
    return (await db.user.findMany({ select: { id: true } })).map(({ id }) => id);
  },

  findCredentials(email: string): Promise<(User & { passwordHash: string }) | null> {
    return db.user.findUnique({ where: { email }, select: { ...publicFields, passwordHash: true } });
  },
});
