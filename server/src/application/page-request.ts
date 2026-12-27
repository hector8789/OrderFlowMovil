import { z } from 'zod';
import { DomainError } from '../domain/errors.ts';
import { decodeCursor } from '../persistence/pagination.ts';

const MAX_PAGE_SIZE = 100;

export interface PageRequest {
  first: number;
  after?: string | null | undefined;
}

export function parsePageRequest({ first, after }: PageRequest): { first: number; afterId: string | null } {
  if (first < 1 || first > MAX_PAGE_SIZE) {
    throw new DomainError('BAD_USER_INPUT', `"first" debe estar entre 1 y ${MAX_PAGE_SIZE}`);
  }
  if (!after) return { first, afterId: null };
  const afterId = z.uuid().safeParse(decodeCursor(after));
  if (!afterId.success) throw new DomainError('BAD_USER_INPUT', 'Cursor inválido');
  return { first, afterId: afterId.data };
}
