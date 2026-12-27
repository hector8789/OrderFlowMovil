export type SqlValue = string | number | null;

/** Lo que la app usa de expo-sqlite. Las pruebas lo implementan con el SQLite de Node. */
export interface SqlDatabase {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlValue[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: SqlValue[]): Promise<T[]>;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS kv (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS outbox (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    payload TEXT NOT NULL,
    status TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    issues TEXT,
    last_error TEXT
  );
  CREATE INDEX IF NOT EXISTS outbox_by_user ON outbox (user_id, seq);
`;

export async function prepareDatabase(db: SqlDatabase): Promise<void> {
  // WAL conserva lo ya confirmado aunque el sistema cierre la app a mitad de otra escritura.
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync(SCHEMA);
}
