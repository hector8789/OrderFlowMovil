import type { Page } from '../domain/models.ts';

const encodeCursor = (id: string): string => Buffer.from(id).toString('base64url');
export const decodeCursor = (cursor: string): string => Buffer.from(cursor, 'base64url').toString();

/** Recibe hasta `first + 1` filas; la sobrante solo indica que hay otra página. */
export function toPage<T extends { id: string }>(rows: T[], first: number): Page<T> {
  const nodes = rows.slice(0, first);
  const last = nodes.at(-1);
  return {
    nodes,
    pageInfo: { hasNextPage: rows.length > first, endCursor: last ? encodeCursor(last.id) : null },
  };
}

export function cursorArgs(first: number, afterId: string | null) {
  return { take: first + 1, ...(afterId ? { cursor: { id: afterId }, skip: 1 } : {}) };
}
