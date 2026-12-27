import type { Conflict, Operation } from '@/domain/operation';
import type { OutboxStore } from '@/storage/outbox-store';

export type SendOutcome =
  | { kind: 'accepted' }
  | { kind: 'conflict'; conflict: Conflict }
  /** El servidor lo rechazó y reintentar no lo arreglará. */
  | { kind: 'rejected'; message: string }
  | { kind: 'unauthenticated' }
  | { kind: 'unreachable'; message: string }
  | { kind: 'serverError'; message: string }
  /** La sesión terminó a mitad del envío. */
  | { kind: 'aborted' };

export type SendOperation = (operation: Operation, signal: AbortSignal) => Promise<SendOutcome>;

export type DrainResult = 'done' | 'retryLater' | 'unauthenticated' | 'aborted';

export const MAX_SERVER_ERRORS = 5;

/**
 * Envía la cola en orden. Un conflicto o rechazo no detiene a las demás operaciones;
 * la falta de red sí, porque las siguientes fallarían igual.
 *
 * Si la app muere entre la respuesta y `remove`, la operación se reenvía
 * con el mismo id y el servidor devuelve el resultado original: nunca se duplica.
 */
export async function drainOutbox(
  outbox: OutboxStore,
  send: SendOperation,
  signal: AbortSignal,
): Promise<DrainResult> {
  let result: DrainResult = 'done';

  for (const entry of outbox.get().filter(({ status }) => status === 'pending')) {
    if (signal.aborted) return 'aborted';
    const outcome = await send(entry, signal);

    switch (outcome.kind) {
      case 'accepted':
        await outbox.remove(entry.id);
        break;
      case 'conflict':
        await outbox.markConflict(entry.id, outcome.conflict);
        break;
      case 'rejected':
        await outbox.markFailed(entry.id, outcome.message);
        break;
      case 'serverError':
        await outbox.recordAttempt(entry.id, outcome.message);
        if (entry.attempts + 1 >= MAX_SERVER_ERRORS) {
          await outbox.markFailed(entry.id, outcome.message);
        } else {
          result = 'retryLater';
        }
        break;
      case 'unreachable':
        return 'retryLater';
      case 'unauthenticated':
      case 'aborted':
        return outcome.kind;
    }
  }
  return result;
}
