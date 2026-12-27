import { OutboxStore } from '@/storage/outbox-store';
import { prepareDatabase, type SqlDatabase } from '@/storage/sql-database';
import { movement, orderOperation } from '@/testing/fixtures';
import { openTestDatabase } from '@/testing/node-sqlite';
import { drainOutbox, MAX_SERVER_ERRORS, type SendOperation, type SendOutcome } from '../sync-engine';

let db: SqlDatabase;
let outbox: OutboxStore;
const { signal } = new AbortController();

async function openOutbox(userId: string): Promise<OutboxStore> {
  const store = new OutboxStore(db);
  await store.openFor(userId);
  return store;
}

/** Responde según el id de la operación y registra el orden de envío. */
function fakeServer(outcomes: Record<string, SendOutcome>): { sent: string[]; send: SendOperation } {
  const sent: string[] = [];
  return {
    sent,
    send: async ({ payload }) => {
      sent.push(payload.id);
      return outcomes[payload.id] ?? { kind: 'accepted' };
    },
  };
}

beforeEach(async () => {
  db = openTestDatabase();
  await prepareDatabase(db);
  outbox = await openOutbox('ana');
  for (const id of ['a', 'b', 'c']) await outbox.add(orderOperation(id));
});

const statuses = () => outbox.get().map(({ id, status }) => [id, status]);

test('envía en el orden en que se capturaron y vacía la cola', async () => {
  const server = fakeServer({});
  expect(await drainOutbox(outbox, server.send, signal)).toBe('done');
  expect(server.sent).toEqual(['a', 'b', 'c']);
  expect(outbox.get()).toEqual([]);
});

test('sin red se detiene y conserva todo lo que falta', async () => {
  const server = fakeServer({ b: { kind: 'unreachable', message: '' } });
  expect(await drainOutbox(outbox, server.send, signal)).toBe('retryLater');
  expect(server.sent).toEqual(['a', 'b']);
  expect(statuses()).toEqual([['b', 'pending'], ['c', 'pending']]);
});

test('un conflicto espera al vendedor sin bloquear a los demás, y no se reenvía solo', async () => {
  const issues = [{ productId: 'coffee', reason: 'INSUFFICIENT_STOCK', availableQuantity: 1, unitPriceCents: 1000, taxRateBps: 1600 }] as const;
  const server = fakeServer({ a: { kind: 'conflict', conflict: [...issues] } });
  expect(await drainOutbox(outbox, server.send, signal)).toBe('done');
  expect(statuses()).toEqual([['a', 'conflict']]);
  expect(outbox.get()[0]?.conflict).toEqual(issues);

  await drainOutbox(outbox, server.send, signal);
  expect(server.sent).toEqual(['a', 'b', 'c']);
});

test('un pedido que siempre rompe al servidor termina como rechazado', async () => {
  const server = fakeServer({ a: { kind: 'serverError', message: 'Error interno' } });
  for (let i = 1; i < MAX_SERVER_ERRORS; i++) {
    expect(await drainOutbox(outbox, server.send, signal)).toBe('retryLater');
  }
  expect(statuses()).toEqual([['a', 'pending']]);
  expect(await drainOutbox(outbox, server.send, signal)).toBe('done');
  expect(outbox.get()[0]).toMatchObject({ status: 'failed', lastError: 'Error interno' });
});

test('con la sesión expirada no pierde ni marca nada', async () => {
  const server = fakeServer({ a: { kind: 'unauthenticated' } });
  expect(await drainOutbox(outbox, server.send, signal)).toBe('unauthenticated');
  expect(statuses()).toEqual([['a', 'pending'], ['b', 'pending'], ['c', 'pending']]);
});

test('la cola sobrevive al reinicio, mezcla operaciones y cada vendedor ve solo la suya', async () => {
  const count = { kind: 'recordMovement', payload: movement('COUNT', 7) } as const;
  await outbox.add(count);
  expect((await openOutbox('ana')).get().map(({ kind, payload }) => ({ kind, payload }))).toEqual([
    orderOperation('a'), orderOperation('b'), orderOperation('c'), count,
  ]);
  expect((await openOutbox('luis')).get()).toEqual([]);
});
