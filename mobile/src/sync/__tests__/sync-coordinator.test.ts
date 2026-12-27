import { retryDelay, SyncCoordinator, type SyncTasks } from '../sync-coordinator';
import type { DrainResult } from '../sync-engine';

const settle = () => jest.advanceTimersByTimeAsync(0);

function fakeTasks(drainResults: DrainResult[] = []) {
  const calls: string[] = [];
  const tasks: SyncTasks = {
    drain: async () => {
      calls.push('drain');
      return drainResults.shift() ?? 'done';
    },
    refresh: async () => {
      calls.push('refresh');
      return 'done';
    },
  };
  return { calls, tasks };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('primero envía y después descarga', async () => {
  const { calls, tasks } = fakeTasks();
  const sync = new SyncCoordinator();
  sync.start(tasks);
  await settle();
  expect(calls).toEqual(['drain', 'refresh']);
  expect(sync.get().phase).toBe('idle');
});

test('sin conexión no intenta nada; al volver sincroniza de inmediato', async () => {
  const { calls, tasks } = fakeTasks();
  const sync = new SyncCoordinator();
  sync.setOnline(false);
  sync.start(tasks);
  sync.request();
  await settle();
  expect(calls).toEqual([]);
  sync.setOnline(true);
  await settle();
  expect(calls).toEqual(['drain', 'refresh']);
});

test('un pedido creado durante un ciclo provoca otro al terminar, nunca en paralelo', async () => {
  const { calls, tasks } = fakeTasks();
  const sync = new SyncCoordinator();
  sync.start(tasks);
  sync.request();
  sync.request();
  await settle();
  expect(calls).toEqual(['drain', 'refresh', 'drain', 'refresh']);
});

test('si falla, reintenta solo después de esperar', async () => {
  const { calls, tasks } = fakeTasks(['retryLater']);
  const sync = new SyncCoordinator();
  sync.start(tasks);
  await settle();
  expect(sync.get().phase).toBe('waitingRetry');
  expect(calls).toEqual(['drain']);
  await jest.advanceTimersByTimeAsync(2_000);
  expect(calls).toEqual(['drain', 'drain', 'refresh']);
  expect(sync.get().phase).toBe('idle');
});

test('al cerrar sesión cancela lo que está en curso y no reintenta', async () => {
  let aborted = false;
  const sync = new SyncCoordinator();
  sync.start({
    drain: (signal) =>
      new Promise((resolve) => {
        signal.addEventListener('abort', () => {
          aborted = true;
          resolve('aborted');
        });
      }),
    refresh: async () => 'done',
  });
  await settle();
  sync.stop();
  await settle();
  expect(aborted).toBe(true);
  expect(sync.get().phase).toBe('idle');
  expect(jest.getTimerCount()).toBe(0);
});

test('la espera crece con cada fallo y tiene tope de 5 minutos', () => {
  const longest = () => 1;
  expect([1, 2, 3, 20].map((failures) => retryDelay(failures, longest))).toEqual([2_000, 4_000, 8_000, 300_000]);
  expect(retryDelay(1, () => 0)).toBe(1_000);
});
