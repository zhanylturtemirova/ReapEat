/**
 * LocalCatalogAdapter (DATA-05a): a RecipeProviderAdapter over a recipe catalog held in memory.
 * No network, no storage. The catalog is passed in by the caller; this module ships no recipes.
 * The app still uses TheMealDBAdapter by default (useRecipeSearch); nothing wires this in yet.
 *
 * Rules:
 * - Only entries with `admitted: true` are searchable or openable. A not-admitted entry behaves
 *   as if it did not exist (RecipeProviderError on open).
 * - Search matches whole normalised ingredient names (normalizeIngredientName on both sides):
 *   "Eggs" finds "egg", but "oil" does not find "olive oil" and "bread" does not find
 *   "breadcrumbs". No fuzzy match, no head-word match.
 * - Every entry must carry attribution (source, version, licence, photo credits). A catalog that
 *   breaks a rule is rejected as a whole with LocalCatalogError, so a bad file cannot half-load.
 * - Returned recipes are copies; the caller cannot change the catalog.
 */
import { Recipe, RecipeProviderError, RecipeSummary } from '../../types';
import { normalizeIngredientName } from '../../domain/ingredientName';
import { parseStoredRecipe, serializeRecipe } from '../../domain/savedRecipe';
import { RecipeProviderAdapter } from './RecipeProviderAdapter';

export const LOCAL_CATALOG_FORMAT_VERSION = 1;

export interface LocalCatalogEntry {
  recipe: Recipe;
  /** PUBLIC admission: the owner admitted the text. Explicit allowlist flag. Default is not admitted. */
  admitted: boolean;
  /**
   * Inclusion in a TEST build (DATA-07). Separate from `admitted`: a test-build entry passed the
   * machine checks but the owner has not decided. Read only by an adapter built with
   * `scope: 'testBuild'`; the default scope ignores it.
   */
  testBuild?: boolean;
}

/** Which entries an adapter serves: publicly admitted ones (default) or the test-build batch. */
export type LocalCatalogScope = 'admitted' | 'testBuild';

export interface LocalCatalog {
  formatVersion: number;
  catalogId: string;
  catalogVersion: string;
  entries: LocalCatalogEntry[];
}

export class LocalCatalogError extends Error {
  constructor(detail: string) {
    super(`Local recipe catalog rejected: ${detail}`);
    this.name = 'LocalCatalogError';
  }
}

const ID_PART = /^[a-z0-9][a-z0-9-]*$/;

/** Throws LocalCatalogError when the catalog cannot be used. Returns validated copies. */
export function validateLocalCatalog(catalog: LocalCatalog): LocalCatalogEntry[] {
  if (catalog.formatVersion !== LOCAL_CATALOG_FORMAT_VERSION) {
    throw new LocalCatalogError(`unsupported format version ${String(catalog.formatVersion)}`);
  }
  if (!ID_PART.test(catalog.catalogId) || catalog.catalogVersion.trim() === '') {
    throw new LocalCatalogError('catalog id or version missing');
  }
  const prefix = `${catalog.catalogId}:`;
  const seen = new Set<string>();
  return catalog.entries.map((entry, i) => {
    const r = entry.recipe;
    const where = `entry ${i} (${r?.id ?? 'no id'})`;
    let copy: Recipe;
    try {
      copy = parseStoredRecipe(serializeRecipe(r));
    } catch {
      throw new LocalCatalogError(`${where} is not a valid recipe`);
    }
    if (!copy.id.startsWith(prefix) || !ID_PART.test(copy.id.slice(prefix.length))) {
      throw new LocalCatalogError(`${where} id must look like "${prefix}<name>"`);
    }
    if (seen.has(copy.id)) {
      throw new LocalCatalogError(`${where} duplicate id`);
    }
    seen.add(copy.id);
    const a = copy.attribution;
    if (!a || a.catalogId !== catalog.catalogId || a.catalogVersion !== catalog.catalogVersion) {
      throw new LocalCatalogError(`${where} attribution missing or for another catalog`);
    }
    if (a.textAuthors.trim() === '' || a.textLicense.trim() === '') {
      throw new LocalCatalogError(`${where} text authors or licence missing`);
    }
    if ((copy.imageURL === null) !== (a.photo === null)) {
      throw new LocalCatalogError(`${where} photo and photo credits must both be present or both absent`);
    }
    if (copy.sourceName.trim() === '') {
      throw new LocalCatalogError(`${where} source name missing`);
    }
    return {
      recipe: copy,
      admitted: entry.admitted === true,
      testBuild: entry.testBuild === true,
    };
  });
}

const copyOf = (r: Recipe): Recipe => parseStoredRecipe(serializeRecipe(r));

export class LocalCatalogAdapter implements RecipeProviderAdapter {
  private readonly admitted: Recipe[];

  /**
   * `scope` 'admitted' (default) serves only publicly admitted entries. 'testBuild' serves the
   * entries flagged `testBuild` and nothing else; `admitted` is not consulted, so a test batch is
   * never mistaken for public admission by the default scope.
   */
  constructor(catalog: LocalCatalog, options: { scope?: LocalCatalogScope } = {}) {
    const scope = options.scope ?? 'admitted';
    this.admitted = validateLocalCatalog(catalog)
      .filter(e => (scope === 'testBuild' ? e.testBuild === true : e.admitted))
      .map(e => e.recipe);
  }

  /** Number of recipes that can be found and opened. */
  get size(): number {
    return this.admitted.length;
  }

  async searchByIngredient(ingredient: string): Promise<RecipeSummary[]> {
    const key = normalizeIngredientName(ingredient);
    if (key === '') {
      return [];
    }
    return this.admitted
      .filter(r => r.ingredients.some(i => normalizeIngredientName(i.name) === key))
      .map(r => ({ id: r.id, title: r.title, imageURL: r.imageURL }));
  }

  async getRecipeDetail(id: string): Promise<Recipe> {
    const found = this.admitted.find(r => r.id === id);
    if (!found) {
      throw new RecipeProviderError('recipeDetail', null, `no admitted local recipe ${id}`);
    }
    return copyOf(found);
  }
}
