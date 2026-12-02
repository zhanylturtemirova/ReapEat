/**
 * InventoryService — CRUD + atomic deduction for the user's ingredient inventory.
 * Requirements: R3.3, R3.4, R10.2, R10.3, R10.4
 */
import { v4 as uuidv4 } from 'uuid';
import {
  Ingredient,
  DateType,
  InsufficientStockError,
  DuplicateCookingSessionError,
  InvalidIngredientDateError,
} from '../types';
import {
  fromStoredSeconds,
  isValidDate,
  toStoredDay,
  toStoredSeconds,
} from '../domain/nearDate';
import { getDatabase } from './db';

// ─── Row ↔ Domain mapping ──────────────────────────────────────────────────

interface IngredientRow {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  expiry_date: number | null; // Unix seconds of the local day at 12:00, or null
  manufacture_date: number | null; // same convention
  date_type: string;
  is_sample: number; // 0 or 1
}

/** Version 1 rows (before the migration) carry the date under the old name. */
type AnyRow = Omit<IngredientRow, 'expiry_date' | 'manufacture_date'> & {
  expiry_date?: number | null;
  manufacture_date?: number | null;
  packaging_date?: number | null;
};

export function rowToIngredient(row: AnyRow): Ingredient {
  const expiry = row.expiry_date ?? row.packaging_date ?? null;
  return {
    id: row.id,
    name: row.name,
    quantity: row.quantity,
    unit: row.unit,
    expiryDate: fromStoredSeconds(expiry),
    manufactureDate: fromStoredSeconds(row.manufacture_date ?? null),
    dateType: row.date_type as DateType,
    isSample: row.is_sample === 1,
  };
}

/**
 * Normalises before saving (R22.4, R22.5): 'unknown' stores an empty expiry date;
 * 'useby' and 'bestbefore' need a valid expiry date. Dates become the local day at 12:00.
 */
export function normaliseIngredient(i: Ingredient): Ingredient {
  const manufactureDate = isValidDate(i.manufactureDate)
    ? toStoredDay(i.manufactureDate)
    : null;
  if (i.dateType === 'unknown') {
    return { ...i, expiryDate: null, manufactureDate };
  }
  if (!isValidDate(i.expiryDate)) {
    throw new InvalidIngredientDateError(i.id, i.dateType);
  }
  return { ...i, expiryDate: toStoredDay(i.expiryDate), manufactureDate };
}

function ingredientToRow(input: Ingredient): IngredientRow {
  const i = normaliseIngredient(input);
  return {
    id: i.id,
    name: i.name,
    quantity: i.quantity,
    unit: i.unit,
    expiry_date: toStoredSeconds(i.expiryDate),
    manufacture_date: toStoredSeconds(i.manufactureDate),
    date_type: i.dateType,
    is_sample: i.isSample ? 1 : 0,
  };
}

// ─── Service ───────────────────────────────────────────────────────────────

export const InventoryService = {
  async allIngredients(): Promise<Ingredient[]> {
    const db = await getDatabase();
    const [results] = await db.executeSql(
      'SELECT * FROM ingredients ORDER BY created_at ASC;',
      [],
    );
    const rows: Ingredient[] = [];
    for (let i = 0; i < results.rows.length; i++) {
      rows.push(rowToIngredient(results.rows.item(i) as AnyRow));
    }
    return rows;
  },

  async add(ingredients: Ingredient[]): Promise<void> {
    if (ingredients.length === 0) return;
    // Normalise everything first so one invalid lot saves nothing.
    const prepared = ingredients.map(ingredientToRow);
    const db = await getDatabase();
    await db.transaction(tx => {
      for (const row of prepared) {
        tx.executeSql(
          `INSERT OR REPLACE INTO ingredients
           (id, name, quantity, unit, expiry_date, manufacture_date, date_type, is_sample, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, strftime('%s', 'now'));`,
          [
            row.id,
            row.name,
            row.quantity,
            row.unit,
            row.expiry_date,
            row.manufacture_date,
            row.date_type,
            row.is_sample,
          ],
        );
      }
    });
  },

  async update(ingredient: Ingredient): Promise<void> {
    const db = await getDatabase();
    const row = ingredientToRow(ingredient);
    await db.executeSql(
      `UPDATE ingredients SET
         name = ?, quantity = ?, unit = ?, expiry_date = ?,
         manufacture_date = ?, date_type = ?, is_sample = ?, updated_at = strftime('%s', 'now')
       WHERE id = ?;`,
      [
        row.name,
        row.quantity,
        row.unit,
        row.expiry_date,
        row.manufacture_date,
        row.date_type,
        row.is_sample,
        row.id,
      ],
    );
  },

  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    await db.executeSql('DELETE FROM ingredients WHERE id = ?;', [id]);
  },

  /**
   * Atomically deduct amounts from inventory.
   * - Validates ALL amounts before writing ANY (atomic).
   * - If cookingSessionId was already confirmed, nothing is changed and DuplicateCookingSessionError is thrown.
   * @throws InsufficientStockError if any amount exceeds available quantity.
   * @throws DuplicateCookingSessionError if session already confirmed.
   */
  async deduct(
    amounts: Record<string, number>, // ingredientId → amount to deduct
    cookingSessionId: string,
  ): Promise<void> {
    const db = await getDatabase();

    // 1. Check for duplicate session
    const [sessionRows] = await db.executeSql(
      'SELECT confirmed FROM cooking_sessions WHERE id = ?;',
      [cookingSessionId],
    );
    if (
      sessionRows.rows.length > 0 &&
      sessionRows.rows.item(0).confirmed === 1
    ) {
      throw new DuplicateCookingSessionError(cookingSessionId);
    }

    // 2. Load current quantities for all affected ingredients
    const ids = Object.keys(amounts);
    if (ids.length === 0) return;

    const placeholders = ids.map(() => '?').join(', ');
    const [ingRows] = await db.executeSql(
      `SELECT id, quantity FROM ingredients WHERE id IN (${placeholders});`,
      ids,
    );

    const currentQty: Record<string, number> = {};
    for (let i = 0; i < ingRows.rows.length; i++) {
      const r = ingRows.rows.item(i);
      currentQty[r.id] = r.quantity;
    }

    // 3. Validate ALL amounts before writing anything (atomic guard)
    for (const [id, amount] of Object.entries(amounts)) {
      const available = currentQty[id] ?? 0;
      if (amount > available) {
        throw new InsufficientStockError(id, amount, available);
      }
    }

    // 4. Apply deductions and record session in a single transaction
    await db.transaction(tx => {
      for (const [id, amount] of Object.entries(amounts)) {
        tx.executeSql(
          `UPDATE ingredients
           SET quantity = quantity - ?, updated_at = strftime('%s', 'now')
           WHERE id = ?;`,
          [amount, id],
        );
      }
      // Mark session as confirmed
      tx.executeSql(
        `INSERT OR REPLACE INTO cooking_sessions (id, confirmed, confirmed_at)
         VALUES (?, 1, strftime('%s', 'now'));`,
        [cookingSessionId],
      );
    });
  },

  async clearSampleIngredients(): Promise<void> {
    const db = await getDatabase();
    await db.executeSql('DELETE FROM ingredients WHERE is_sample = 1;', []);
  },

  /** Generate a new ingredient with a fresh UUID. */
  createNew(partial: Omit<Ingredient, 'id'>): Ingredient {
    return { id: uuidv4(), ...partial };
  },
};
