import { DomainError } from '../domain/errors.ts';
import type { User } from '../domain/models.ts';

export function requireAdmin(user: User): void {
  if (user.role !== 'ADMIN') throw new DomainError('FORBIDDEN', 'Esta acción es solo para administradores');
}
