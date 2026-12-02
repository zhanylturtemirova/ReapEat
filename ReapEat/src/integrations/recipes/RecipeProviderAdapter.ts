import { Recipe, RecipeSummary } from '../../types';

/**
 * Recipe source behind an interface. Screens never call a provider directly.
 * Failures throw: NetworkUnavailableError (no answer) or RecipeProviderError (bad answer).
 * A search that finds nothing resolves with an empty array.
 */
export interface RecipeProviderAdapter {
  searchByIngredient(ingredient: string): Promise<RecipeSummary[]>;
  getRecipeDetail(id: string): Promise<Recipe>;
}

/** Proposals (design.md): the provider's rate limits are UNKNOWN, so the caps are constants. */
export const MAX_SEARCH_REQUESTS = 3;
/** Recipes opened by the first search and by each "Check more" tap (one batch). */
export const MAX_DETAIL_REQUESTS = 10;
/**
 * Hard limit of recipe lookups for one search, over all batches (first search plus loadMore).
 * Polite use of a free key whose rate limit is UNKNOWN. Change it here only; the hook, the
 * screen texts and the tests read this constant.
 */
export const MAX_TOTAL_DETAIL_REQUESTS = 60;
