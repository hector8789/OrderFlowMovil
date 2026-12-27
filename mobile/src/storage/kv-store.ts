import type { SqlDatabase } from './sql-database';

export function createKvStore(db: SqlDatabase) {
  return {
    async get<T>(key: string): Promise<T | null> {
      const [row] = await db.getAllAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [key]);
      if (!row) return null;
      try {
        return JSON.parse(row.value) as T;
      } catch {
        return null;
      }
    },
    async set(key: string, value: unknown): Promise<void> {
      await db.runAsync(
        'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
        [key, JSON.stringify(value)],
      );
    },
    async remove(key: string): Promise<void> {
      await db.runAsync('DELETE FROM kv WHERE key = ?', [key]);
    },
  };
}

export type KvStore = ReturnType<typeof createKvStore>;
