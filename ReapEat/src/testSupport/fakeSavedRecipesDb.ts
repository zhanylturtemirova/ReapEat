/**
 * Test support only (not imported by app code). A small stateful fake of the `saved_recipes`
 * table that the REAL SavedRecipesService talks to in Jest. It records every statement. It
 * proves the service's logic and statement shapes, not real SQLite (the simulator run does).
 *
 * Use as an injected database (`createSavedRecipesService(() => fake.db)`) or as a module mock:
 *   jest.mock('../../storage/db', () => require('../../testSupport/fakeSavedRecipesDb').dbMockModule);
 */
import { RecordedStatement } from './fakeInventoryDb';

interface SavedRow {
  id: string;
  data_json: string;
  saved_at: number;
  rowid: number;
}

const resultOf = (list: unknown[]) => ({
  rows: { length: list.length, item: (i: number) => list[i] },
});

export function createFakeSavedRecipesDb() {
  const rows = new Map<string, SavedRow>();
  const statements: RecordedStatement[] = [];
  const state = { failWrites: false, failReads: false, nextRowid: 1 };

  const db = {
    executeSql: async (sql: string, params: unknown[] = []) => {
      const isSelect = /^\s*SELECT/i.test(sql);
      if (isSelect && state.failReads) {
        throw new Error('database unavailable');
      }
      if (!isSelect && state.failWrites) {
        throw new Error('disk full');
      }
      statements.push({ sql, params, write: !isSelect });
      if (/^\s*INSERT OR IGNORE INTO saved_recipes/i.test(sql)) {
        const [id, json, at] = params as [string, string, number];
        if (!rows.has(id)) {
          rows.set(id, {
            id,
            data_json: json,
            saved_at: at,
            rowid: state.nextRowid++,
          });
        }
        return [resultOf([])];
      }
      if (/^\s*DELETE FROM saved_recipes WHERE id = \?/i.test(sql)) {
        rows.delete(String(params[0]));
        return [resultOf([])];
      }
      if (/^\s*SELECT id, data_json, saved_at FROM saved_recipes WHERE id/i.test(sql)) {
        const r = rows.get(String(params[0]));
        return [resultOf(r ? [{ ...r }] : [])];
      }
      if (/^\s*SELECT id, data_json, saved_at FROM saved_recipes ORDER BY/i.test(sql)) {
        const all = Array.from(rows.values()).sort(
          (a, b) => b.saved_at - a.saved_at || b.rowid - a.rowid,
        );
        return [resultOf(all.map(r => ({ ...r })))];
      }
      if (/^\s*SELECT id FROM saved_recipes WHERE id/i.test(sql)) {
        return [resultOf(rows.has(String(params[0])) ? [{ id: params[0] }] : [])];
      }
      if (isSelect && /FROM ingredients/i.test(sql)) {
        return [resultOf([])];
      }
      throw new Error(`fakeSavedRecipesDb: unsupported statement: ${sql}`);
    },
  };

  return {
    db,
    statements,
    writes: () => statements.filter(s => s.write),
    /** Every statement that mentions a table other than saved_recipes. */
    otherTableStatements: () =>
      statements.filter(s => !/saved_recipes/i.test(s.sql)),
    count: () => rows.size,
    keys: () => Array.from(rows.keys()),
    json: (key: string) => rows.get(key)?.data_json,
    /** Puts a row in as it is, for example a corrupt one. */
    insertRaw(id: string, dataJson: string, savedAt: number) {
      rows.set(id, {
        id,
        data_json: dataJson,
        saved_at: savedAt,
        rowid: state.nextRowid++,
      });
    },
    setFailWrites(on: boolean) {
      state.failWrites = on;
    },
    setFailReads(on: boolean) {
      state.failReads = on;
    },
    reset() {
      rows.clear();
      statements.length = 0;
      state.failWrites = false;
      state.failReads = false;
      state.nextRowid = 1;
    },
  };
}

export const sharedFakeSavedDb = createFakeSavedRecipesDb();

/** For `jest.mock('.../storage/db', ...)`: serves the shared fake. */
export const dbMockModule = {
  getDatabase: async () => sharedFakeSavedDb.db,
  closeDatabase: () => undefined,
};
