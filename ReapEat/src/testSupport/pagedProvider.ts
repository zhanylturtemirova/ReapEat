/**
 * A fake RecipeProviderAdapter with many search hits, for the paging tests of S07 (Jest only,
 * never imported by app code). It stands in for TheMealDB: it proves counting, batching and
 * failure handling, not what the live service returns.
 *
 * Every search hit "m<i>" (i from 1) is a recipe "Milk dish i" that needs 100 ml Milk plus
 * extra products the test inventory does not have. By default every recipe needs 5 extras,
 * so with only Milk in stock it misses 5 ingredients. `extrasByIndex` overrides that for
 * single recipes (for example recipe 25 with 2 extras fits N=2).
 */
import { NetworkUnavailableError, Recipe, RecipeSummary } from '../types';
import { RecipeProviderAdapter } from '../integrations/recipes';

const EXTRA_NAMES = [
  'Cabbage',
  'Leek',
  'Truffle',
  'Saffron',
  'Quince',
  'Fennel',
  'Lentils',
  'Walnuts',
];

export interface PagedProvider {
  adapter: RecipeProviderAdapter;
  /** Every request in order: "search:<name>" or "detail:<id>". */
  calls: string[];
  searchCalls(): string[];
  detailCalls(): string[];
  /** Detail lookups of these ids throw a network error until removed. */
  failDetailIds: Set<string>;
  /** Searches throw a network error while true. */
  failSearch: boolean;
}

export function createPagedProvider(
  total = 112,
  extrasByIndex: Record<number, number> = {},
  defaultExtras = 5,
): PagedProvider {
  const calls: string[] = [];
  const state: PagedProvider = {
    calls,
    searchCalls: () => calls.filter(c => c.startsWith('search:')),
    detailCalls: () => calls.filter(c => c.startsWith('detail:')),
    failDetailIds: new Set<string>(),
    failSearch: false,
    adapter: {
      async searchByIngredient(name: string): Promise<RecipeSummary[]> {
        calls.push(`search:${name}`);
        if (state.failSearch) {
          throw new NetworkUnavailableError('recipeSearch');
        }
        return Array.from({ length: total }, (_, k) => ({
          id: `m${k + 1}`,
          title: `Milk dish ${k + 1}`,
          imageURL: null,
        }));
      },
      async getRecipeDetail(id: string): Promise<Recipe> {
        calls.push(`detail:${id}`);
        if (state.failDetailIds.has(id)) {
          throw new NetworkUnavailableError('recipeDetail');
        }
        const index = Number(id.slice(1));
        const extras = extrasByIndex[index] ?? defaultExtras;
        const unknown = { type: 'unknown' } as const;
        return {
          id,
          title: `Milk dish ${index}`,
          imageURL: null,
          cookingTimeMinutes: null,
          servings: null,
          steps: ['Cook it.'],
          ingredients: [
            {
              name: 'Milk',
              quantity: 100,
              unit: 'ml',
              measureText: '100ml',
              allergenStatus: unknown,
            },
            ...EXTRA_NAMES.slice(0, extras).map(name => ({
              name,
              quantity: 100,
              unit: 'g',
              measureText: '100g',
              allergenStatus: unknown,
            })),
          ],
          sourceURL: null,
          sourceName: 'fake',
          isDemo: false,
          nutrition: null,
        };
      },
    },
  };
  return state;
}
