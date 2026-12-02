/**
 * Migration SQL steps against a mocked database. This proves the order and the
 * fallback logic only. It does not prove the SQL is valid; see the simulator check.
 */
jest.mock('react-native-sqlite-storage', () => ({
  __esModule: true,
  default: { openDatabase: jest.fn(), enablePromise: jest.fn() },
  enablePromise: jest.fn(),
}));

import {
  migrate,
  runMigrations,
  MIGRATION_V2_RENAME,
  MIGRATION_V2_FALLBACK,
} from '../db';

type Tx = { executeSql: (sql: string, p?: unknown[]) => void };

function makeDb(opts: { version: number | null; failOn?: string }) {
  const committed: string[][] = [];
  const direct: string[] = [];
  const db = {
    executeSql: jest.fn(async (sql: string) => {
      direct.push(sql);
      if (sql.includes('MAX(version)')) {
        return [
          {
            rows: {
              length: opts.version === null ? 0 : 1,
              item: () => ({ version: opts.version }),
            },
          },
        ];
      }
      return [{ rows: { length: 0, item: () => undefined } }];
    }),
    transaction: jest.fn(async (fn: (tx: Tx) => void) => {
      const stmts: string[] = [];
      fn({
        executeSql: (sql: string) => {
          stmts.push(sql);
        },
      });
      if (opts.failOn && stmts.some(s => s.includes(opts.failOn as string))) {
        throw new Error('simulated SQLite error; rolled back');
      }
      committed.push(stmts);
    }),
  };
  return { db: db as never, committed, direct };
}

describe('migrate to version 2', () => {
  it('renames, adds the column and records version 2 in one transaction', async () => {
    const { db, committed } = makeDb({ version: 1 });
    await migrate(db, 1);
    expect(committed).toHaveLength(1);
    expect(committed[0]).toEqual([
      'ALTER TABLE ingredients RENAME COLUMN packaging_date TO expiry_date;',
      'ALTER TABLE ingredients ADD COLUMN manufacture_date INTEGER;',
      'INSERT OR REPLACE INTO schema_version (version) VALUES (2);',
    ]);
  });

  it('uses add-and-copy in a second transaction when RENAME COLUMN fails', async () => {
    const { db, committed } = makeDb({ version: 1, failOn: 'RENAME COLUMN' });
    await migrate(db, 1);
    expect(committed).toHaveLength(1); // the failed one never committed
    expect(committed[0]).toEqual([
      ...MIGRATION_V2_FALLBACK,
      'INSERT OR REPLACE INTO schema_version (version) VALUES (2);',
    ]);
    expect(committed[0].join(' ')).not.toMatch(/DROP|DELETE/);
    expect(MIGRATION_V2_RENAME[0]).toMatch(/RENAME COLUMN/);
  });

  it('does nothing from version 2', async () => {
    const { db, committed } = makeDb({ version: 2 });
    await migrate(db, 2);
    expect(committed).toHaveLength(0);
  });
});

describe('runMigrations', () => {
  it('upgrades a version 1 file', async () => {
    const { db, committed } = makeDb({ version: 1 });
    await runMigrations(db);
    expect(committed).toHaveLength(1);
    expect(committed[0][0]).toMatch(/RENAME COLUMN/);
  });

  it('creates the v2 table directly on a fresh file', async () => {
    const { db, committed } = makeDb({ version: null });
    await runMigrations(db);
    expect(committed).toHaveLength(1);
    expect(committed[0][0]).toMatch(/expiry_date INTEGER/);
    expect(committed[0][0]).toMatch(/manufacture_date INTEGER/);
    expect(committed[0][0]).not.toMatch(/packaging_date/);
  });

  it('leaves a version 2 file alone', async () => {
    const { db, committed } = makeDb({ version: 2 });
    await runMigrations(db);
    expect(committed).toHaveLength(0);
  });
});
