/**
 * Test support only (not imported by the app). A small stateful fake of the SQLite database that
 * the REAL InventoryService talks to in Jest. It records every statement and applies the
 * statements InventoryService.deduct and allIngredients use. It proves the service's logic and
 * its statement shapes, not real SQLite (see the simulator check for that).
 *
 * Use in a test file:
 *   jest.mock('../../storage/db', () => require('../../testSupport/fakeInventoryDb').dbMockModule);
 */
import { Ingredient } from '../types';
import { toStoredSeconds } from '../domain/nearDate';

interface StoredRow {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  expiry_date: number | null;
  manufacture_date: number | null;
  date_type: string;
  is_sample: number;
}

export interface RecordedStatement {
  sql: string;
  params: unknown[];
  /** True for anything except a SELECT. */
  write: boolean;
}

const rows = new Map<string, StoredRow>();
const sessions = new Set<string>();
const statements: RecordedStatement[] = [];
const state = { failWrites: false };

const record = (sql: string, params: unknown[]) => {
  statements.push({ sql, params, write: !/^\s*SELECT/i.test(sql) });
};

const resultOf = (list: unknown[]) => ({
  rows: { length: list.length, item: (i: number) => list[i] },
});

const database = {
  executeSql: async (sql: string, params: unknown[] = []) => {
    record(sql, params);
    if (/SELECT \* FROM ingredients/i.test(sql)) {
      return [resultOf(Array.from(rows.values()))];
    }
    if (/SELECT confirmed FROM cooking_sessions/i.test(sql)) {
      return [resultOf(sessions.has(String(params[0])) ? [{ confirmed: 1 }] : [])];
    }
    if (/SELECT id, quantity FROM ingredients WHERE id IN/i.test(sql)) {
      const hit = (params as string[])
        .map(id => rows.get(id))
        .filter((r): r is StoredRow => r !== undefined)
        .map(r => ({ id: r.id, quantity: r.quantity }));
      return [resultOf(hit)];
    }
    if (/^\s*SELECT/i.test(sql)) {
      return [resultOf([])];
    }
    // InventoryService.update and .remove (S05) use plain executeSql writes.
    if (/^\s*UPDATE ingredients SET\s+name = \?/i.test(sql)) {
      if (state.failWrites) {
        statements.pop();
        throw new Error('disk full');
      }
      const row = rows.get(String(params[7]));
      if (row) {
        [
          row.name,
          row.quantity,
          row.unit,
          row.expiry_date,
          row.manufacture_date,
          row.date_type,
          row.is_sample,
        ] = params as [
          string,
          number,
          string,
          number | null,
          number | null,
          string,
          number,
        ];
      }
      return [resultOf([])];
    }
    if (/^\s*DELETE FROM ingredients WHERE id = \?/i.test(sql)) {
      if (state.failWrites) {
        statements.pop();
        throw new Error('disk full');
      }
      rows.delete(String(params[0]));
      return [resultOf([])];
    }
    throw new Error(`fakeInventoryDb: unsupported statement outside a transaction: ${sql}`);
  },
  transaction: async (fn: (tx: unknown) => void) => {
    if (state.failWrites) {
      throw new Error('disk full');
    }
    const pending: Array<{ sql: string; params: unknown[] }> = [];
    fn({
      executeSql: (sql: string, params: unknown[] = []) => {
        pending.push({ sql, params });
      },
    });
    // Apply all or nothing: validate first, then apply.
    for (const p of pending) {
      record(p.sql, p.params);
    }
    for (const { sql, params } of pending) {
      if (/UPDATE ingredients\s+SET quantity = quantity - \?/i.test(sql)) {
        const row = rows.get(String(params[1]));
        if (row) {
          row.quantity = row.quantity - Number(params[0]);
        }
      } else if (/INSERT OR REPLACE INTO cooking_sessions/i.test(sql)) {
        sessions.add(String(params[0]));
      } else {
        throw new Error(`fakeInventoryDb: unsupported transaction statement: ${sql}`);
      }
    }
  },
};

export const fakeDb = {
  reset() {
    rows.clear();
    sessions.clear();
    statements.length = 0;
    state.failWrites = false;
  },
  seed(lots: Ingredient[]) {
    for (const l of lots) {
      rows.set(l.id, {
        id: l.id,
        name: l.name,
        quantity: l.quantity,
        unit: l.unit,
        expiry_date: toStoredSeconds(l.expiryDate),
        manufacture_date: toStoredSeconds(l.manufactureDate),
        date_type: l.dateType,
        is_sample: l.isSample ? 1 : 0,
      });
    }
  },
  /** Marks a cooking session id as already confirmed (as if a deduct had run). */
  confirmSession(id: string) {
    sessions.add(id);
  },
  setFailWrites(on: boolean) {
    state.failWrites = on;
  },
  quantity(id: string): number | undefined {
    return rows.get(id)?.quantity;
  },
  /** A copy of the stored row, for exact assertions. */
  row(id: string): StoredRow | undefined {
    const r = rows.get(id);
    return r ? { ...r } : undefined;
  },
  has(id: string): boolean {
    return rows.has(id);
  },
  statements,
  writes: () => statements.filter(s => s.write),
  /** UPDATE ingredients statements, as [lotId, amount]. */
  deductions: () =>
    statements
      .filter(s => /UPDATE ingredients\s+SET quantity = quantity - \?/i.test(s.sql))
      .map(s => [String(s.params[1]), Number(s.params[0])] as [string, number]),
  sessionIdsUsed: () =>
    statements
      .filter(s => /SELECT confirmed FROM cooking_sessions/i.test(s.sql))
      .map(s => String(s.params[0])),
};

export const dbMockModule = {
  getDatabase: async () => database,
  closeDatabase: () => undefined,
};
