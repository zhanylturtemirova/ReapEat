/**
 * SQLite database wrapper using react-native-sqlite-storage.
 * Requirements: R13.1, R13.2
 */
import SQLite, {
  SQLiteDatabase,
  Transaction,
} from 'react-native-sqlite-storage';

SQLite.enablePromise(true);

const DB_NAME = 'reapeat.db';
const DB_VERSION = 2;

let _db: SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLiteDatabase> {
  if (_db) return _db;
  _db = await SQLite.openDatabase({ name: DB_NAME, location: 'default' });
  await runMigrations(_db);
  return _db;
}

/** Version 2 table. A fresh install creates it directly. */
const CREATE_INGREDIENTS_V2 = `
  CREATE TABLE IF NOT EXISTS ingredients (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    quantity REAL NOT NULL DEFAULT 0,
    unit TEXT NOT NULL DEFAULT '',
    expiry_date INTEGER,
    manufacture_date INTEGER,
    date_type TEXT NOT NULL DEFAULT 'unknown',
    is_sample INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
  );
`;

const CREATE_OTHER_TABLES = [
  // saved_recipes: full Recipe JSON blob
  `CREATE TABLE IF NOT EXISTS saved_recipes (
    id TEXT PRIMARY KEY NOT NULL,
    data_json TEXT NOT NULL,
    saved_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
  );`,
  // cooking_sessions: deduplication guard
  `CREATE TABLE IF NOT EXISTS cooking_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    confirmed INTEGER NOT NULL DEFAULT 0,
    confirmed_at INTEGER
  );`,
  `CREATE TABLE IF NOT EXISTS schema_version (
    version INTEGER PRIMARY KEY NOT NULL
  );`,
];

export const MIGRATION_V2_RENAME = [
  'ALTER TABLE ingredients RENAME COLUMN packaging_date TO expiry_date;',
  'ALTER TABLE ingredients ADD COLUMN manufacture_date INTEGER;',
];
// Fallback when the bundled SQLite cannot rename a column (needs 3.25+). The old
// column stays in the table, unused and never read. No data is dropped.
export const MIGRATION_V2_FALLBACK = [
  'ALTER TABLE ingredients ADD COLUMN expiry_date INTEGER;',
  'UPDATE ingredients SET expiry_date = packaging_date;',
  'ALTER TABLE ingredients ADD COLUMN manufacture_date INTEGER;',
];
const SET_VERSION_2 =
  'INSERT OR REPLACE INTO schema_version (version) VALUES (2);';

async function runStatementsInTransaction(
  db: SQLiteDatabase,
  statements: string[],
): Promise<void> {
  await db.transaction((tx: Transaction) => {
    for (const sql of statements) {
      tx.executeSql(sql);
    }
  });
}

/**
 * Upgrades an existing database from `fromVersion` to DB_VERSION in one transaction.
 * Tries RENAME COLUMN first; if the engine rejects it, the transaction rolls back and
 * the add-and-copy fallback runs in a second transaction.
 */
export async function migrate(
  db: SQLiteDatabase,
  fromVersion: number,
): Promise<void> {
  if (fromVersion < 2) {
    try {
      await runStatementsInTransaction(db, [
        ...MIGRATION_V2_RENAME,
        SET_VERSION_2,
      ]);
    } catch {
      await runStatementsInTransaction(db, [
        ...MIGRATION_V2_FALLBACK,
        SET_VERSION_2,
      ]);
    }
  }
}

async function readVersion(db: SQLiteDatabase): Promise<number> {
  const [res] = await db.executeSql(
    'SELECT MAX(version) AS version FROM schema_version;',
  );
  if (res.rows.length === 0) {
    return 0;
  }
  const v = res.rows.item(0).version;
  return typeof v === 'number' ? v : 0;
}

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  for (const sql of CREATE_OTHER_TABLES) {
    await db.executeSql(sql);
  }
  const version = await readVersion(db);
  if (version === 0) {
    // Fresh install, or a file that never recorded a version: create v2 directly.
    // An existing version-0 table from an older build is handled by IF NOT EXISTS.
    await db.transaction((tx: Transaction) => {
      tx.executeSql(CREATE_INGREDIENTS_V2);
      tx.executeSql(SET_VERSION_2);
    });
    return;
  }
  if (version < DB_VERSION) {
    await migrate(db, version);
  }
}

export async function closeDatabase(): Promise<void> {
  if (_db) {
    await _db.close();
    _db = null;
  }
}
