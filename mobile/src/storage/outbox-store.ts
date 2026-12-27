import type { OrderDraft, OrderIssue } from '@/domain/order-draft';
import { createStore, type ReadableStore } from '@/state/store';
import type { SqlDatabase } from './sql-database';

/**
 * - pending: espera envío.
 * - conflict: el servidor no pudo aceptarlo tal cual; el vendedor decide.
 * - failed: rechazado sin posibilidad de reintento automático.
 */
export type OutboxStatus = 'pending' | 'conflict' | 'failed';

export interface OutboxEntry {
  id: string;
  /** Por ahora solo hay pedidos; otras mutaciones offline usarán la misma cola. */
  kind: 'createOrder';
  draft: OrderDraft;
  status: OutboxStatus;
  attempts: number;
  issues: OrderIssue[];
  lastError: string | null;
}

interface OutboxRow {
  id: string;
  kind: 'createOrder';
  payload: string;
  status: OutboxStatus;
  attempts: number;
  issues: string | null;
  last_error: string | null;
}

/** Cola durable. SQLite se escribe primero; la copia en memoria solo alimenta la interfaz. */
export class OutboxStore implements ReadableStore<OutboxEntry[]> {
  private readonly entries = createStore<OutboxEntry[]>([]);
  private userId: string | null = null;

  constructor(private readonly db: SqlDatabase) {}

  get = () => this.entries.get();
  subscribe = (listener: () => void) => this.entries.subscribe(listener);

  /** Cada pedido pertenece a quien lo capturó: nunca se envía con la sesión de otra persona. */
  async openFor(userId: string | null): Promise<void> {
    this.userId = userId;
    await this.reload();
  }

  async add(draft: OrderDraft): Promise<void> {
    if (!this.userId) throw new Error('No hay sesión para guardar el pedido');
    await this.db.runAsync(
      `INSERT INTO outbox (id, user_id, kind, payload, status) VALUES (?, ?, 'createOrder', ?, 'pending')`,
      [draft.id, this.userId, JSON.stringify(draft)],
    );
    await this.reload();
  }

  async recordAttempt(id: string, error: string): Promise<void> {
    await this.update('UPDATE outbox SET attempts = attempts + 1, last_error = ? WHERE id = ?', [error, id]);
  }

  async markConflict(id: string, issues: OrderIssue[]): Promise<void> {
    await this.update(`UPDATE outbox SET status = 'conflict', issues = ?, last_error = NULL WHERE id = ?`, [
      JSON.stringify(issues),
      id,
    ]);
  }

  async markFailed(id: string, error: string): Promise<void> {
    await this.update(`UPDATE outbox SET status = 'failed', last_error = ? WHERE id = ?`, [error, id]);
  }

  /** Vuelve a la cola, con el contenido corregido si hubo conflicto. */
  async requeue(draft: OrderDraft): Promise<void> {
    await this.update(
      `UPDATE outbox SET status = 'pending', payload = ?, attempts = 0, issues = NULL, last_error = NULL WHERE id = ?`,
      [JSON.stringify(draft), draft.id],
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
      ? await this.db.getAllAsync<OutboxRow>('SELECT * FROM outbox WHERE user_id = ? ORDER BY seq', [userId])
      : [];
    if (userId !== this.userId) return;
    this.entries.set(
      rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        draft: JSON.parse(row.payload) as OrderDraft,
        status: row.status,
        attempts: row.attempts,
        issues: row.issues ? (JSON.parse(row.issues) as OrderIssue[]) : [],
        lastError: row.last_error,
      })),
    );
  }
}
