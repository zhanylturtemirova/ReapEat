/**
 * SavedRecipesService: the user's Saved_Recipes in the local `saved_recipes` table
 * (id, data_json, saved_at). Requirements R12.1, R12.4. No schema change: the table exists
 * since version 1. The database is injectable, so Jest runs the real service over a fake.
 *
 * Touches only `saved_recipes`. It never reads or writes `ingredients` and never calls the
 * network, so saving cannot change the inventory.
 */
import { Recipe } from '../types';
import {
  parseStoredRecipe,
  savedRecipeKey,
  serializeRecipe,
} from '../domain/savedRecipe';
import { fromUnixSeconds, toUnixSeconds } from '../domain/nearDate';
import { getDatabase } from './db';

export interface SavedRecipe {
  /** Storage key (`themealdb:<id>`), see savedRecipeKey. */
  key: string;
  recipe: Recipe;
  savedAt: Date;
}

export interface SavedRecipeList {
  /** Newest first. Unreadable rows are skipped. */
  recipes: SavedRecipe[];
  /** How many rows could not be read. The screen says so; nothing is deleted. */
  unreadable: number;
}

/** The part of the SQLite database this service uses. */
export interface SavedRecipesDb {
  executeSql(
    sql: string,
    params?: unknown[],
  ): Promise<
    Array<{ rows: { length: number; item: (i: number) => unknown } }>
  >;
}

export class SavedRecipeUnreadableError extends Error {
  constructor(public readonly key: string) {
    super(`Saved recipe ${key} could not be read`);
    this.name = 'SavedRecipeUnreadableError';
  }
}

interface Row {
  id: string;
  data_json: string;
  saved_at: number;
}

function rowsOf(res: {
  rows: { length: number; item: (i: number) => unknown };
}): Row[] {
  const out: Row[] = [];
  for (let i = 0; i < res.rows.length; i++) {
    out.push(res.rows.item(i) as Row);
  }
  return out;
}

function toSaved(row: Row): SavedRecipe {
  try {
    return {
      key: row.id,
      recipe: parseStoredRecipe(row.data_json),
      savedAt: fromUnixSeconds(Number(row.saved_at)),
    };
  } catch {
    throw new SavedRecipeUnreadableError(row.id);
  }
}

export interface SavedRecipesApi {
  save(recipe: Recipe): Promise<void>;
  unsave(key: string): Promise<void>;
  list(): Promise<SavedRecipeList>;
  isSaved(key: string): Promise<boolean>;
  get(key: string): Promise<SavedRecipe | null>;
}

export function createSavedRecipesService(
  openDb: () => Promise<SavedRecipesDb>,
  clock: () => Date = () => new Date(),
): SavedRecipesApi {
  return {
    /** Idempotent by key: a second save of the same recipe adds no row and keeps saved_at. */
    async save(recipe) {
      const db = await openDb();
      await db.executeSql(
        'INSERT OR IGNORE INTO saved_recipes (id, data_json, saved_at) VALUES (?, ?, ?)',
        [
          savedRecipeKey(recipe),
          serializeRecipe(recipe),
          toUnixSeconds(clock()),
        ],
      );
    },

    async unsave(key) {
      const db = await openDb();
      await db.executeSql('DELETE FROM saved_recipes WHERE id = ?', [key]);
    },

    /** Newest first; rowid breaks ties inside the same second. */
    async list() {
      const db = await openDb();
      const [res] = await db.executeSql(
        'SELECT id, data_json, saved_at FROM saved_recipes ORDER BY saved_at DESC, rowid DESC',
      );
      const recipes: SavedRecipe[] = [];
      let unreadable = 0;
      for (const row of rowsOf(res)) {
        try {
          recipes.push(toSaved(row));
        } catch {
          unreadable += 1;
        }
      }
      return { recipes, unreadable };
    },

    async isSaved(key) {
      const db = await openDb();
      const [res] = await db.executeSql(
        'SELECT id FROM saved_recipes WHERE id = ?',
        [key],
      );
      return res.rows.length > 0;
    },

    /** null when not saved. Throws SavedRecipeUnreadableError for a corrupt row. */
    async get(key) {
      const db = await openDb();
      const [res] = await db.executeSql(
        'SELECT id, data_json, saved_at FROM saved_recipes WHERE id = ?',
        [key],
      );
      const rows = rowsOf(res);
      return rows.length === 0 ? null : toSaved(rows[0]);
    },
  };
}

export const SavedRecipesService: SavedRecipesApi = createSavedRecipesService(
  getDatabase as () => Promise<SavedRecipesDb>,
);
