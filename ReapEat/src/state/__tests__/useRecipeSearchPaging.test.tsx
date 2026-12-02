/**
 * Batched opening of recipes in useRecipeSearch (2026-12-02). A fake provider with 112 search
 * hits records every request. This proves counting, batching, the caps and failure handling
 * in Jest. It says nothing about the live service, a device or the network of a phone.
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { RecipeSearchParams, useRecipeSearch } from '../useRecipeSearch';
import {
  MAX_DETAIL_REQUESTS,
  MAX_TOTAL_DETAIL_REQUESTS,
} from '../../integrations/recipes';
import { TEST_NOW, testLot } from '../../testSupport/fixtureRecipes';
import {
  PagedProvider,
  createPagedProvider,
} from '../../testSupport/pagedProvider';

jest.mock('../../storage/InventoryService', () => ({
  InventoryService: {
    allIngredients: jest.fn(),
    add: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    deduct: jest.fn(),
    clearSampleIngredients: jest.fn(),
  },
}));

const milk = testLot('l-milk', 'Milk', 500, 'ml');

function params(
  provider: PagedProvider,
  over: Partial<RecipeSearchParams> = {},
): RecipeSearchParams {
  return {
    adapter: provider.adapter,
    selectedLots: [milk],
    inventory: [milk],
    thresholdN: 4,
    pantryEnabled: true,
    allergyFilter: [],
    now: TEST_NOW,
    ...over,
  };
}

const ids = (results: Array<{ recipe: { id: string } }>) =>
  results.map(r => r.recipe.id);

async function loadMoreAndWait(
  result: { current: ReturnType<typeof useRecipeSearch> },
  expectedOpened: number,
) {
  act(() => result.current.loadMore());
  await waitFor(() => expect(result.current.fetchedCount).toBe(expectedOpened));
}

describe('constants', () => {
  it('batch size 10, total cap 60', () => {
    expect(MAX_DETAIL_REQUESTS).toBe(10);
    expect(MAX_TOTAL_DETAIL_REQUESTS).toBe(60);
  });
});

describe('first search is unchanged', () => {
  it('makes 1 search call and 10 detail calls, and knows all 112 found', async () => {
    const provider = createPagedProvider(112);
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('empty'));
    expect(provider.searchCalls()).toEqual(['search:Milk']);
    expect(provider.detailCalls()).toEqual(
      Array.from({ length: 10 }, (_, k) => `detail:m${k + 1}`),
    );
    expect(result.current.fetchedCount).toBe(10);
    expect(result.current.totalFound).toBe(112);
    expect(result.current.nextBatchSize).toBe(10);
    expect(result.current.stopReason).toBeNull();
    expect(result.current.capped).toBe(true);
    expect(result.current.skippedCandidateCount).toBe(102);
  });

  it('never loads more by itself', async () => {
    const provider = createPagedProvider(112);
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('empty'));
    await act(async () => {
      await new Promise<void>(r => setTimeout(r, 50));
    });
    expect(provider.detailCalls()).toHaveLength(10);
    expect(provider.searchCalls()).toHaveLength(1);
  });
});

describe('loadMore', () => {
  it('opens exactly the next 10 with zero new searches', async () => {
    const provider = createPagedProvider(112);
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('empty'));
    await loadMoreAndWait(result, 20);
    expect(provider.searchCalls()).toHaveLength(1);
    expect(provider.detailCalls()).toHaveLength(20);
    expect(provider.detailCalls().slice(10)).toEqual(
      Array.from({ length: 10 }, (_, k) => `detail:m${k + 11}`),
    );
    expect(result.current.loadingMore).toBe(false);
  });

  it('a second tap while a batch is loading starts no second batch', async () => {
    const provider = createPagedProvider(112);
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('empty'));
    act(() => {
      result.current.loadMore();
      result.current.loadMore();
    });
    expect(result.current.loadingMore).toBe(true);
    await waitFor(() => expect(result.current.fetchedCount).toBe(20));
    expect(provider.detailCalls()).toHaveLength(20);
  });

  it('the 6th batch hits the total cap of 60 and no more can be opened', async () => {
    const provider = createPagedProvider(112);
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('empty'));
    for (const opened of [20, 30, 40, 50]) {
      await loadMoreAndWait(result, opened);
      expect(result.current.stopReason).toBeNull();
    }
    expect(result.current.nextBatchSize).toBe(10);
    await loadMoreAndWait(result, 60);
    expect(result.current.nextBatchSize).toBe(0);
    expect(result.current.stopReason).toBe('cap');
    expect(result.current.totalFound).toBe(112);
    expect(provider.detailCalls()).toHaveLength(60);
    // A further call does nothing.
    act(() => result.current.loadMore());
    await act(async () => {
      await new Promise<void>(r => setTimeout(r, 20));
    });
    expect(provider.detailCalls()).toHaveLength(60);
    expect(provider.searchCalls()).toHaveLength(1);
  });

  it('the last partial batch has its own size and ends with "all"', async () => {
    const provider = createPagedProvider(25);
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('empty'));
    expect(result.current.nextBatchSize).toBe(10);
    await loadMoreAndWait(result, 20);
    expect(result.current.nextBatchSize).toBe(5);
    await loadMoreAndWait(result, 25);
    expect(result.current.nextBatchSize).toBe(0);
    expect(result.current.stopReason).toBe('all');
    expect(result.current.capped).toBe(false);
    expect(provider.detailCalls()).toHaveLength(25);
  });

  it('few recipes found: first search opens all and no button is needed', async () => {
    const provider = createPagedProvider(7);
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('empty'));
    expect(result.current.fetchedCount).toBe(7);
    expect(result.current.nextBatchSize).toBe(0);
    expect(result.current.stopReason).toBe('all');
  });
});

describe('matches from later batches', () => {
  // Recipe 25 needs only 2 extras and recipe 45 only 4. Every other recipe needs 5.
  const extras = { 25: 2, 45: 4 };

  it('N=4: nothing in batch 1, recipe 25 after batch 3, recipe 45 after batch 5', async () => {
    const provider = createPagedProvider(112, extras);
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('empty'));
    await loadMoreAndWait(result, 20);
    expect(result.current.results).toEqual([]);
    await loadMoreAndWait(result, 30);
    expect(ids(result.current.results)).toEqual(['m25']);
    expect(result.current.status).toBe('ready');
    await loadMoreAndWait(result, 40);
    await loadMoreAndWait(result, 50);
    expect(ids(result.current.results)).toEqual(['m25', 'm45']);
  });

  it('N=2 finds only recipe 25, and a larger N is applied without a request', async () => {
    const provider = createPagedProvider(112, extras);
    const { result, rerender } = renderHook(
      (p: RecipeSearchParams) => useRecipeSearch(p),
      { initialProps: params(provider, { thresholdN: 2 }) },
    );
    await waitFor(() => expect(result.current.status).toBe('empty'));
    await loadMoreAndWait(result, 20);
    await loadMoreAndWait(result, 30);
    expect(ids(result.current.results)).toEqual(['m25']);
    const requests = provider.calls.length;
    rerender(params(provider, { thresholdN: 6 }));
    expect(result.current.results).toHaveLength(30);
    rerender(params(provider, { thresholdN: 0 }));
    expect(result.current.results).toEqual([]);
    expect(provider.calls.length).toBe(requests);
  });

  it('ranking rule: a later batch can interleave (fewer missing ranks first)', async () => {
    // Recipe 5 misses 4 ingredients, recipe 15 (opened later) misses 1.
    const provider = createPagedProvider(112, { 5: 4, 15: 1 });
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(ids(result.current.results)).toEqual(['m5']);
    await loadMoreAndWait(result, 20);
    expect(ids(result.current.results)).toEqual(['m15', 'm5']);
  });

  it('pantry and allergy changes re-match without any request', async () => {
    const provider = createPagedProvider(112, { 3: 1 });
    const { result, rerender } = renderHook(
      (p: RecipeSearchParams) => useRecipeSearch(p),
      { initialProps: params(provider, { thresholdN: 1 }) },
    );
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const requests = provider.calls.length;
    rerender(params(provider, { thresholdN: 1, pantryEnabled: false }));
    expect(ids(result.current.results)).toEqual(['m3']);
    // TheMealDB gives no allergen data, so a known-allergen filter excludes nothing here.
    rerender(params(provider, { thresholdN: 1, allergyFilter: ['peanuts'] }));
    expect(ids(result.current.results)).toEqual(['m3']);
    expect(provider.calls.length).toBe(requests);
  });
});

describe('failures', () => {
  it('a failure in a later batch keeps what was opened and is never "complete"', async () => {
    const provider = createPagedProvider(112, { 3: 1 });
    const { result } = renderHook(() =>
      useRecipeSearch(params(provider, { thresholdN: 1 })),
    );
    await waitFor(() => expect(result.current.status).toBe('ready'));
    provider.failDetailIds.add('m15');
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.loadMoreFailed).toBe(true));
    // m11 to m14 were opened before the failure and are kept.
    expect(result.current.fetchedCount).toBe(14);
    expect(ids(result.current.results)).toEqual(['m3']);
    expect(result.current.status).toBe('ready');
    expect(result.current.capped).toBe(true);
    expect(result.current.stopReason).toBeNull();
    expect(result.current.totalFound).toBe(112);
  });

  it('the retry continues at the failed recipe and recovers, with no new search', async () => {
    const provider = createPagedProvider(112);
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('empty'));
    provider.failDetailIds.add('m15');
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.loadMoreFailed).toBe(true));
    provider.failDetailIds.clear();
    act(() => result.current.loadMore());
    expect(result.current.loadMoreFailed).toBe(false);
    await waitFor(() => expect(result.current.fetchedCount).toBe(24));
    expect(result.current.loadMoreFailed).toBe(false);
    expect(provider.searchCalls()).toHaveLength(1);
    // m11..m14 once, m15 twice (failed, then opened). The retry opens 10 more from where it stopped (15 to 24).
    expect(provider.detailCalls().filter(c => c === 'detail:m15')).toHaveLength(
      2,
    );
    expect(provider.detailCalls().filter(c => c === 'detail:m11')).toHaveLength(
      1,
    );
  });

  it('a failure in the first search is an error state with no results (R28.8)', async () => {
    const provider = createPagedProvider(112);
    provider.failSearch = true;
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('networkError'));
    expect(result.current.results).toEqual([]);
    expect(result.current.fetchedCount).toBe(0);
    expect(result.current.nextBatchSize).toBe(0);
  });

  it('a failure while opening the first batch is also an error state with no results', async () => {
    const provider = createPagedProvider(112);
    provider.failDetailIds.add('m4');
    const { result } = renderHook(() => useRecipeSearch(params(provider)));
    await waitFor(() => expect(result.current.status).toBe('networkError'));
    expect(result.current.results).toEqual([]);
    expect(result.current.nextBatchSize).toBe(0);
  });
});
