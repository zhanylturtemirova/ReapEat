import { Recipe, RecipeSummary } from '../../types';
import { normalizeIngredientName } from '../../domain/ingredientName';
import {
  MAX_DETAIL_REQUESTS,
  MAX_SEARCH_REQUESTS,
  RecipeProviderAdapter,
} from './RecipeProviderAdapter';

export interface SearchCaps {
  maxSearchRequests: number;
  maxDetailRequests: number;
}

export interface SearchCandidate {
  recipe: Recipe;
  /** Selected names (as given) whose search returned this recipe. */
  matchedNames: string[];
}

export interface SelectionSearchResult {
  /** Full recipes, ranked by number of selected names matched (more first). */
  candidates: SearchCandidate[];
  /** Names that were searched. */
  searchedNames: string[];
  /** Names left out because of MAX_SEARCH_REQUESTS (R28.8). */
  skippedNames: string[];
  /** Recipes found by the searches but not fetched in detail because of MAX_DETAIL_REQUESTS. */
  skippedCandidateCount: number;
  /** True when either cap cut the list: the screen must say the search was not complete. */
  capped: boolean;
}

/** A found recipe that is not opened yet (title only), with the names that found it. */
export interface RankedSummary {
  summary: RecipeSummary;
  matchedNames: string[];
}

export interface RankedSearch {
  /** Every distinct recipe found, best first: more selected names matched, then provider order. */
  ranked: RankedSummary[];
  searchedNames: string[];
  skippedNames: string[];
}

/**
 * Step 1: one search per distinct selected name (up to the cap), merged by recipe id and
 * ranked by names matched. Only search requests, no recipe is opened. A failure rejects.
 */
export async function rankBySelectedNames(
  adapter: RecipeProviderAdapter,
  selectedNames: string[],
  maxSearchRequests: number = MAX_SEARCH_REQUESTS,
): Promise<RankedSearch> {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const raw of selectedNames) {
    const key = normalizeIngredientName(raw);
    if (key !== '' && !seen.has(key)) {
      seen.add(key);
      names.push(raw);
    }
  }
  const searchedNames = names.slice(0, maxSearchRequests);
  const skippedNames = names.slice(maxSearchRequests);

  const merged = new Map<
    string,
    { summary: RecipeSummary; names: string[]; order: number }
  >();
  for (const name of searchedNames) {
    const found = await adapter.searchByIngredient(name);
    for (const summary of found) {
      const entry = merged.get(summary.id);
      if (entry) {
        if (!entry.names.includes(name)) {
          entry.names.push(name);
        }
      } else {
        merged.set(summary.id, { summary, names: [name], order: merged.size });
      }
    }
  }

  const ranked = Array.from(merged.values())
    .sort((a, b) => b.names.length - a.names.length || a.order - b.order)
    .map(e => ({ summary: e.summary, matchedNames: e.names }));
  return { ranked, searchedNames, skippedNames };
}

export interface SliceResult {
  /** Recipes opened before any failure, in order. */
  candidates: SearchCandidate[];
  /** Set when a lookup failed. The recipes opened before it are still in `candidates`. */
  error: unknown | null;
}

/**
 * Step 2: open `count` already-ranked summaries starting at `from`, one request after the
 * other (polite to the free provider). Never searches again. It does not throw: a failure
 * stops the slice and is returned with the recipes opened so far, so a later batch can keep
 * what is already shown (R28.8: the caller must then not call the search complete).
 */
export async function openRankedSlice(
  adapter: RecipeProviderAdapter,
  ranked: readonly RankedSummary[],
  from: number,
  count: number,
): Promise<SliceResult> {
  const candidates: SearchCandidate[] = [];
  for (const entry of ranked.slice(from, from + count)) {
    try {
      const recipe = await adapter.getRecipeDetail(entry.summary.id);
      candidates.push({ recipe, matchedNames: entry.matchedNames });
    } catch (e) {
      return { candidates, error: e };
    }
  }
  return { candidates, error: null };
}

/**
 * First search: rankBySelectedNames, then open the top `maxDetailRequests`. Any adapter
 * failure rejects the whole call: partial results are never returned as a complete search
 * (R28.8). Sequential requests keep the load on the free provider low. The hook uses the two
 * steps separately so that "Check more" needs no new search.
 */
export async function searchBySelectedNames(
  adapter: RecipeProviderAdapter,
  selectedNames: string[],
  caps: SearchCaps = {
    maxSearchRequests: MAX_SEARCH_REQUESTS,
    maxDetailRequests: MAX_DETAIL_REQUESTS,
  },
): Promise<SelectionSearchResult> {
  const { ranked, searchedNames, skippedNames } = await rankBySelectedNames(
    adapter,
    selectedNames,
    caps.maxSearchRequests,
  );
  const skippedCandidateCount = Math.max(
    0,
    ranked.length - caps.maxDetailRequests,
  );
  const { candidates, error } = await openRankedSlice(
    adapter,
    ranked,
    0,
    caps.maxDetailRequests,
  );
  if (error !== null) {
    throw error;
  }

  return {
    candidates,
    searchedNames,
    skippedNames,
    skippedCandidateCount,
    capped: skippedNames.length > 0 || skippedCandidateCount > 0,
  };
}
