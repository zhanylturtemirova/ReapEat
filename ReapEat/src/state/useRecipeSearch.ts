/**
 * Recipe search for S07 (tasks 17.1, R7, R24.5, R27, R28). Screens never call a provider:
 * they use this hook. The hook has no import of the storage layer, so searching can never
 * write to the Inventory (R28.9).
 *
 * Flow: selected lots -> names -> searchBySelectedNames (network, once per search) ->
 * match() with the full inventory (pure; expired Use by lots are excluded there, R27).
 * The network step depends only on the names and the adapter. N, pantry, allergy filter and
 * inventory are applied by match() on the fetched recipes, so they never cost a request.
 * Any adapter failure ends in an error status with no results (R28.8, R7.5).
 *
 * No servings, no time and no scaling (author decision 2026-11-26).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ingredient,
  NetworkUnavailableError,
  RecipeMatchResult,
} from '../types';
import { match } from '../domain/recipeMatching';
import { normalizeIngredientName } from '../domain/ingredientName';
import {
  MAX_DETAIL_REQUESTS,
  MAX_TOTAL_DETAIL_REQUESTS,
  RankedSummary,
  RecipeProviderAdapter,
  SearchCandidate,
  TheMealDBAdapter,
  openRankedSlice,
  rankBySelectedNames,
} from '../integrations/recipes';

export type RecipeSearchStatus =
  | 'loading'
  | 'ready'
  | 'empty'
  | 'networkError'
  | 'providerError';

export interface CappedInfo {
  /** True when not every found recipe was opened, or a chosen name was not searched (R28.8). */
  capped: boolean;
  searchedNames: string[];
  skippedNames: string[];
  /** Found recipes that are not opened yet (total found minus opened). */
  skippedCandidateCount: number;
}

/** Why no more recipes can be opened: all of them are open, or the total cap was reached. */
export type StopReason = 'all' | 'cap' | null;

export interface RecipeSearchParams {
  /** Default: TheMealDBAdapter. Tests pass a fake. */
  adapter?: RecipeProviderAdapter;
  selectedLots: readonly Ingredient[];
  /** The whole inventory, not only the selected lots (R28.3). */
  inventory: readonly Ingredient[];
  thresholdN: number;
  pantryEnabled: boolean;
  allergyFilter: readonly string[];
  now: Date;
  /**
   * "Cook with this": product names every shown recipe must use (and have in stock). Applied after
   * match(), so N, pantry and the allergy filter are unchanged and no request is added.
   */
  mustUseNames?: readonly string[];
}

export interface RecipeSearchState extends CappedInfo {
  status: RecipeSearchStatus;
  results: RecipeMatchResult[];
  /** Specific failure text for the two error statuses, otherwise null. */
  errorMessage: string | null;
  /** How many full recipes were opened so far, before N and the allergy filter. */
  fetchedCount: number;
  /** Distinct recipes the provider returned for the searched names (opened or not). */
  totalFound: number;
  /** Size of the next "Check more" batch. 0 when nothing more can be opened. */
  nextBatchSize: number;
  stopReason: StopReason;
  /** True while a "Check more" batch is loading. */
  loadingMore: boolean;
  /** True when the last batch failed. What was opened before stays in `results`. */
  loadMoreFailed: boolean;
  /**
   * Opens the next batch of ranked recipes (no new search). Only ever called by the user's
   * tap; the hook never calls it itself. Calling it again after a failure is the retry.
   */
  loadMore: () => void;
  retry: () => void;
}

const NO_CAP: CappedInfo = {
  capped: false,
  searchedNames: [],
  skippedNames: [],
  skippedCandidateCount: 0,
};

const NO_MORE = {
  totalFound: 0,
  nextBatchSize: 0,
  stopReason: null,
  loadingMore: false,
  loadMoreFailed: false,
} as const;

let defaultAdapter: RecipeProviderAdapter | null = null;
function getDefaultAdapter(): RecipeProviderAdapter {
  if (defaultAdapter === null) {
    defaultAdapter = new TheMealDBAdapter();
  }
  return defaultAdapter;
}

interface DoneState {
  kind: 'done';
  searchedNames: string[];
  skippedNames: string[];
  /** Every found recipe, ranked once by the first search. Later batches reuse it. */
  ranked: RankedSummary[];
  /** Opened recipes, in the order they were opened. */
  opened: SearchCandidate[];
  loadingMore: boolean;
  loadMoreFailed: boolean;
}

type Fetched =
  | { kind: 'loading' }
  | DoneState
  | { kind: 'error'; network: boolean; message: string };

/** Next batch size: one batch, never past what was found or past the total cap. */
export function nextBatchSizeFor(opened: number, totalFound: number): number {
  const limit = Math.min(totalFound, MAX_TOTAL_DETAIL_REQUESTS);
  return Math.max(0, Math.min(MAX_DETAIL_REQUESTS, limit - opened));
}

/** Distinct names of the selected lots, in selection order. Exposed for the screen and tests. */
export function selectedLotNames(lots: readonly Ingredient[]): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const lot of lots) {
    const name = lot.name.trim();
    const key = name.toLowerCase();
    if (name !== '' && !seen.has(key)) {
      seen.add(key);
      names.push(name);
    }
  }
  return names;
}

export function useRecipeSearch(params: RecipeSearchParams): RecipeSearchState {
  const { selectedLots, inventory, thresholdN, pantryEnabled, now } = params;
  const adapter = params.adapter ?? getDefaultAdapter();
  const allergyFilter = params.allergyFilter;

  const names = useMemo(() => selectedLotNames(selectedLots), [selectedLots]);
  // A string key: the effect must not restart because a new array with the same names arrived.
  const nameKey = JSON.stringify(names);

  const [fetched, setFetched] = useState<Fetched>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const run = useRef(0);
  const latest = useRef<Fetched>(fetched);
  latest.current = fetched;

  useEffect(() => {
    const id = ++run.current;
    const wanted = JSON.parse(nameKey) as string[];
    if (wanted.length === 0) {
      // Nothing selected: nothing to ask the provider.
      setFetched({
        kind: 'done',
        searchedNames: [],
        skippedNames: [],
        ranked: [],
        opened: [],
        loadingMore: false,
        loadMoreFailed: false,
      });
      return;
    }
    setFetched({ kind: 'loading' });
    // First search, exactly as before: the searches, then the first batch. Any failure
    // here is an error state with no results (R28.8).
    const first = async (): Promise<DoneState> => {
      const found = await rankBySelectedNames(adapter, wanted);
      const slice = await openRankedSlice(
        adapter,
        found.ranked,
        0,
        MAX_DETAIL_REQUESTS,
      );
      if (slice.error !== null) {
        throw slice.error;
      }
      return {
        kind: 'done',
        searchedNames: found.searchedNames,
        skippedNames: found.skippedNames,
        ranked: found.ranked,
        opened: slice.candidates,
        loadingMore: false,
        loadMoreFailed: false,
      };
    };
    first().then(
      done => {
        if (run.current === id) {
          setFetched(done);
        }
      },
      (e: unknown) => {
        if (run.current === id) {
          setFetched({
            kind: 'error',
            network: e instanceof NetworkUnavailableError,
            message: e instanceof Error ? e.message : 'Unknown error',
          });
        }
      },
    );
    return () => {
      // A newer run or an unmount makes this answer stale.
      run.current += 1;
    };
  }, [adapter, nameKey, attempt]);

  const retry = useCallback(() => setAttempt(a => a + 1), []);

  const loadMore = useCallback(() => {
    const cur = latest.current;
    if (cur.kind !== 'done' || cur.loadingMore) {
      return;
    }
    const size = nextBatchSizeFor(cur.opened.length, cur.ranked.length);
    if (size === 0) {
      return;
    }
    const id = run.current;
    const start = cur.opened.length;
    // Set at once so a second tap before the re-render cannot start a second batch.
    latest.current = { ...cur, loadingMore: true, loadMoreFailed: false };
    setFetched(latest.current);
    openRankedSlice(adapter, cur.ranked, start, size).then(slice => {
      if (run.current !== id) {
        return;
      }
      setFetched(prev =>
        prev.kind === 'done' && prev.ranked === cur.ranked
          ? {
              ...prev,
              opened: [...prev.opened, ...slice.candidates],
              loadingMore: false,
              loadMoreFailed: slice.error !== null,
            }
          : prev,
      );
    });
  }, [adapter]);

  const filterKey = JSON.stringify(allergyFilter);
  const mustUseKey = JSON.stringify(params.mustUseNames ?? []);
  const matched = useMemo(() => {
    if (fetched.kind !== 'done') {
      return [];
    }
    const must = (JSON.parse(mustUseKey) as string[])
      .map(n => normalizeIngredientName(n))
      .filter(n => n !== '');
    // Everything opened so far is matched again. A new batch can add recipes that rank above
    // ones already shown (more selected products used, or fewer missing), so new results can
    // interleave with the old ones. The list keeps its scroll offset: it is never reset.
    const all = match(
      fetched.opened.map(c => c.recipe),
      [...inventory],
      {
        thresholdN,
        pantryEnabled,
        allergyFilter: JSON.parse(filterKey) as string[],
        selectedNames: names,
      },
      now,
    );
    if (must.length === 0) {
      return all;
    }
    // usedSelectedNames lists a selected product only when the recipe uses it and it is in stock.
    return all.filter(r => {
      const used = r.usedSelectedNames.map(n => normalizeIngredientName(n));
      return must.every(m => used.includes(m));
    });
  }, [
    fetched,
    inventory,
    thresholdN,
    pantryEnabled,
    filterKey,
    names,
    now,
    mustUseKey,
  ]);

  if (fetched.kind === 'loading') {
    return {
      status: 'loading',
      results: [],
      errorMessage: null,
      fetchedCount: 0,
      ...NO_CAP,
      ...NO_MORE,
      loadMore,
      retry,
    };
  }
  if (fetched.kind === 'error') {
    return {
      status: fetched.network ? 'networkError' : 'providerError',
      results: [],
      errorMessage: fetched.network ? null : fetched.message,
      fetchedCount: 0,
      ...NO_CAP,
      ...NO_MORE,
      loadMore,
      retry,
    };
  }
  const totalFound = fetched.ranked.length;
  const openedCount = fetched.opened.length;
  const nextBatchSize = nextBatchSizeFor(openedCount, totalFound);
  const stopReason: StopReason =
    openedCount >= totalFound ? 'all' : nextBatchSize === 0 ? 'cap' : null;
  return {
    status: matched.length === 0 ? 'empty' : 'ready',
    results: matched,
    errorMessage: null,
    fetchedCount: openedCount,
    totalFound,
    nextBatchSize,
    stopReason,
    loadingMore: fetched.loadingMore,
    loadMoreFailed: fetched.loadMoreFailed,
    loadMore,
    capped: fetched.skippedNames.length > 0 || openedCount < totalFound,
    searchedNames: fetched.searchedNames,
    skippedNames: fetched.skippedNames,
    skippedCandidateCount: totalFound - openedCount,
    retry,
  };
}
