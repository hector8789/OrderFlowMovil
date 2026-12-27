import type { Conflict, Operation } from '@/domain/operation';
import type { OrderIssue } from '@/domain/order-draft';
import type { MovementConflict } from '@/domain/stock-movement';
import { createStore, type ReadableStore } from '@/state/store';
import type { SqlDatabase } from './sql-database';

/**
 * - pending: espera envío.
 * - conflict: el servidor no pudo aceptarla tal cual; el vendedor decide.
 * - failed: rechazada sin posibilidad de reintento automático.
 */
export type OutboxStatus = 'pending' | 'conflict' | 'failed';

interface EntryState {
  id: string;
  status: OutboxStatus;
  attempts: number;
  lastError: string | null;
}

export type OrderEntry = EntryState & Extract<Operation, { kind: 'createOrder' }> & { conflict: OrderIssue[] | null };
export type MovementEntry = EntryState &
  Extract<Operation, { kind: 'recordMovement' }> & { conflict: MovementConflict | null };
export type OutboxEntry = OrderEntry | MovementEntry;

interface OutboxRow {
  id: string;
  kind: Operation['kind'];
  payload: string;
  status: OutboxStatus;
  attempts: number;
  conflict: string | null;
  last_error: string | null;
}

const SELECT = 'SELECT id, kind, payload, status, attempts, issues AS conflict, last_error FROM outbox';

/** Cola durable. SQLite se escribe primero; la copia en memoria solo alimenta la interfaz. */
export class OutboxStore implements ReadableStore<OutboxEntry[]> {
  private readonly entries = createStore<OutboxEntry[]>([]);
  private userId: string | null = null;

  constructor(private readonly db: SqlDatabase) {}

  get = () => this.entries.get();
  subscribe = (listener: () => void) => this.entries.subscribe(listener);

  /** Cada operación pertenece a quien la capturó: nunca se envía con la sesión de otra persona. */
  async openFor(userId: string | null): Promise<void> {
    this.userId = userId;
    await this.reload();
  }

  async add({ kind, payload }: Operation): Promise<void> {
    if (!this.userId) throw new Error('No hay sesión para guardar la operación');
    await this.update(`INSERT INTO outbox (id, user_id, kind, payload, status) VALUES (?, ?, ?, ?, 'pending')`, [
      payload.id,
      this.userId,
      kind,
      JSON.stringify(payload),
    ]);
  }

  async recordAttempt(id: string, error: string): Promise<void> {
    await this.update('UPDATE outbox SET attempts = attempts + 1, last_error = ? WHERE id = ?', [error, id]);
  }

  async markConflict(id: string, conflict: Conflict): Promise<void> {
    await this.update(`UPDATE outbox SET status = 'conflict', issues = ?, last_error = NULL WHERE id = ?`, [
      JSON.stringify(conflict),
      id,
    ]);
  }

  async markFailed(id: string, error: string): Promise<void> {
    await this.update(`UPDATE outbox SET status = 'failed', last_error = ? WHERE id = ?`, [error, id]);
  }

  /** Vuelve a la cola, con el contenido corregido si hubo conflicto. */
  async requeue({ payload }: Operation): Promise<void> {
    await this.update(
      `UPDATE outbox SET status = 'pending', payload = ?, attempts = 0, issues = NULL, last_error = NULL WHERE id = ?`,
      [JSON.stringify(payload), payload.id],
    );
  }

  async remove(id: string): Promise<void> {
    await this.update('DELETE FROM outbox WHERE id = ?', [id]);
  }

  private async update(sql: string, params: Array<string | null>): Promise<void> {
    await this.db.runAsync(sql, params);
    await this.reload();
  }

  private async reload(): Promise<void> {
    const { userId } = this;
    const rows = userId
      ? await this.db.getAllAsync<OutboxRow>(`${SELECT} WHERE user_id = ? ORDER BY seq`, [userId])
      : [];
    if (userId !== this.userId) return;
    this.entries.set(rows.map(toEntry));
  }
}

function toEntry({ id, kind, payload, status, attempts, conflict, last_error }: OutboxRow): OutboxEntry {
  return {
    id,
    kind,
    payload: JSON.parse(payload),
    status,
    attempts,
    conflict: conflict ? JSON.parse(conflict) : null,
    lastError: last_error,
    // `kind` determina la forma de `payload` y `conflict`; solo esta clase escribe la tabla.
  } as OutboxEntry;
}
