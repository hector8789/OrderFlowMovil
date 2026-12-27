import { DatabaseSync } from 'node:sqlite';
import type { SqlDatabase, SqlValue } from '@/storage/sql-database';

/** SQLite real, para probar las consultas y no una imitación de ellas. */
export function openTestDatabase(): SqlDatabase {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql) => db.exec(sql),
    runAsync: async (sql, params) => db.prepare(sql).run(...params),
    getAllAsync: async <T,>(sql: string, params: SqlValue[]) => db.prepare(sql).all(...params) as T[],
  };
}
