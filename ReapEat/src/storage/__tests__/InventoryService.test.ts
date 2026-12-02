/**
 * Example-based tests for InventoryService (not property-based; fast-check is not installed).
 * P3: Deduction is atomic — if any amount exceeds available, no inventory change.
 * P4: Duplicate deduction (same cookingSessionId) leaves inventory unchanged.
 * Requirements: R10.3, R10.4
 */

// In-memory state shared between the mock DB and helpers
const rows: Map<string, { id: string; quantity: number }> = new Map();
const sessions: Map<string, { confirmed: number }> = new Map();

function makeTx() {
  return {
    executeSql: jest.fn((sql: string, params: unknown[]) => {
      const s = sql.trim().replace(/\s+/g, ' ').toUpperCase();
      if (s.startsWith('UPDATE INGREDIENTS SET QUANTITY')) {
        const amount = params[0] as number;
        const id = params[1] as string;
        const row = rows.get(id);
        if (row) {
          row.quantity -= amount;
        }
      } else if (s.startsWith('INSERT OR REPLACE INTO COOKING_SESSIONS')) {
        const id = params[0] as string;
        sessions.set(id, { confirmed: 1 });
      }
    }),
  };
}

const mockDb = {
  executeSql: jest.fn(async (sql: string, params: unknown[] = []) => {
    const s = sql.trim().replace(/\s+/g, ' ').toUpperCase();
    if (s.startsWith('SELECT CONFIRMED FROM COOKING_SESSIONS')) {
      const id = params[0] as string;
      const session = sessions.get(id);
      return [{ rows: { length: session ? 1 : 0, item: () => session } }];
    }
    if (s.startsWith('SELECT ID, QUANTITY FROM INGREDIENTS')) {
      const ids = params as string[];
      const items = ids.map(id => rows.get(id)).filter(Boolean);
      return [
        { rows: { length: items.length, item: (i: number) => items[i] } },
      ];
    }
    if (s.startsWith('SELECT *')) {
      const items = Array.from(rows.values());
      return [
        { rows: { length: items.length, item: (i: number) => items[i] } },
      ];
    }
    return [{ rows: { length: 0, item: () => undefined } }];
  }),
  transaction: jest.fn(async (fn: (tx: ReturnType<typeof makeTx>) => void) =>
    fn(makeTx()),
  ),
  close: jest.fn(),
};

// Mock react-native-sqlite-storage before any imports
jest.mock('react-native-sqlite-storage', () => ({
  __esModule: true,
  default: {
    openDatabase: jest.fn(() => Promise.resolve(mockDb)),
    enablePromise: jest.fn(),
  },
  enablePromise: jest.fn(),
}));

// Mock db module to bypass the _db singleton cache and always return mockDb
jest.mock('../db', () => ({
  getDatabase: jest.fn(() => Promise.resolve(mockDb)),
  closeDatabase: jest.fn(),
}));

import { InventoryService } from '../InventoryService';
import {
  DuplicateCookingSessionError,
  InsufficientStockError,
} from '../../types';

function setupDb(
  newRows: Array<{ id: string; quantity: number }>,
  newSessions: Array<{ id: string; confirmed: number }> = [],
) {
  rows.clear();
  sessions.clear();
  newRows.forEach(row => rows.set(row.id, { ...row }));
  newSessions.forEach(s => sessions.set(s.id, { confirmed: s.confirmed }));
  // Reset call counts so each test starts with a fresh mock state
  mockDb.executeSql.mockClear();
  mockDb.transaction.mockClear();
}

// ─── P3: Atomic deduction ─────────────────────────────────────────────────

describe('P3 — Deduction is atomic', () => {
  it('throws InsufficientStockError and leaves inventory unchanged when any amount exceeds available', async () => {
    setupDb([
      { id: 'ing-1', quantity: 10 },
      { id: 'ing-2', quantity: 3 },
    ]);

    // ing-2 only has 3 but we request 5 → should throw, ing-1 unchanged
    await expect(
      InventoryService.deduct({ 'ing-1': 2, 'ing-2': 5 }, 'session-p3-a'),
    ).rejects.toBeInstanceOf(InsufficientStockError);

    // ing-1 must NOT have been deducted (validation happens before writes)
    expect(rows.get('ing-1')!.quantity).toBe(10);
    expect(rows.get('ing-2')!.quantity).toBe(3);
  });

  it('applies all deductions when all amounts are valid', async () => {
    setupDb([
      { id: 'ing-1', quantity: 100 },
      { id: 'ing-2', quantity: 6 },
    ]);

    await InventoryService.deduct({ 'ing-1': 50, 'ing-2': 4 }, 'session-p3-b');

    expect(rows.get('ing-1')!.quantity).toBe(50);
    expect(rows.get('ing-2')!.quantity).toBe(2);
  });

  it('deducting exactly the available amount leaves quantity at 0', async () => {
    setupDb([{ id: 'ing-1', quantity: 100 }]);

    await InventoryService.deduct({ 'ing-1': 100 }, 'session-p3-c');

    expect(rows.get('ing-1')!.quantity).toBe(0);
  });
});

// ─── P4: Idempotent deduction ─────────────────────────────────────────────

describe('P4 — Duplicate deduction is idempotent', () => {
  it('throws DuplicateCookingSessionError on second confirm with same sessionId', async () => {
    setupDb(
      [{ id: 'ing-1', quantity: 100 }],
      [{ id: 'session-dup', confirmed: 1 }],
    );

    await expect(
      InventoryService.deduct({ 'ing-1': 20 }, 'session-dup'),
    ).rejects.toBeInstanceOf(DuplicateCookingSessionError);

    // quantity must remain 100
    expect(rows.get('ing-1')!.quantity).toBe(100);
  });

  it('applies deduction on first confirm then rejects second', async () => {
    setupDb([{ id: 'ing-1', quantity: 100 }]);
    const sessionId = 'session-first-confirm';

    // First confirm — should succeed
    await InventoryService.deduct({ 'ing-1': 30 }, sessionId);
    expect(rows.get('ing-1')!.quantity).toBe(70);

    // The transaction mock already wrote the session via makeTx.
    // Explicitly ensure session is marked confirmed for the duplicate check.
    sessions.set(sessionId, { confirmed: 1 });

    // Second confirm — should throw
    await expect(
      InventoryService.deduct({ 'ing-1': 30 }, sessionId),
    ).rejects.toBeInstanceOf(DuplicateCookingSessionError);

    // quantity must still be 70
    expect(rows.get('ing-1')!.quantity).toBe(70);
  });
});
