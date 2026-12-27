import type { Prisma } from '../generated/prisma/client.ts';

/** Serializa los reintentos simultáneos de una misma operación. Se libera al terminar la transacción. */
export async function lockIdempotencyKey(tx: Prisma.TransactionClient, id: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 0))`;
}
