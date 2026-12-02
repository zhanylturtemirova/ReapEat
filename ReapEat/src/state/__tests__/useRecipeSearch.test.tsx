/**
 * useRecipeSearch with the real TheMealDBAdapter replaying recorded TheMealDB responses
 * (src/testSupport/fixtureRecipes.ts). Proves orchestration and matching rules, not that the
 * live service still answers, and nothing about a device.
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Ingredient } from '../../types';
import { RecipeSearchParams, useRecipeSearch } from '../useRecipeSearch';
import { MAX_DETAIL_REQUESTS } from '../../integrations/recipes';
import {
  GRATIN_ID,
  TEST_NOW,
  WATERZOOI_ID,
  createFixtureProvider,
  gratinInventory,
  testDay,
  testLot,
} from '../../testSupport/fixtureRecipes';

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

function params(
  provider: ReturnType<typeof createFixtureProvider>,
  selected: Ingredient[],
  inventory: Ingredient[],
  over: Partial<RecipeSearchParams> = {},
): RecipeSearchParams {
  return {
    adapter: provider.adapter,
    selectedLots: selected,
    inventory,
    thresholdN: 0,
    pantryEnabled: true,
    allergyFilter: [],
    now: TEST_NOW,
    ...over,
  };
}

const ids = (results: Array<{ recipe: { id: string } }>) =>
  results.map(r => r.recipe.id);

describe('useRecipeSearch', () => {
  it('starts loading, then returns only the recipe that fits N=0 (strict)', async () => {
    const provider = createFixtureProvider();
    const inv = gratinInventory();
    const { result } = renderHook(() =>
      useRecipeSearch(params(provider, inv.selected, inv.all)),
    );
    expect(result.current.status).toBe('loading');
    expect(result.current.results).toEqual([]);
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(ids(result.current.results)).toEqual([GRATIN_ID]);
    expect(result.current.results[0].missingCount).toBe(0);
    expect(result.current.results[0].usedSelectedNames.sort()).toEqual([
      'Chicken breast',
      'Spinach',
    ]);
    expect(result.current.capped).toBe(false);
    expect(result.current.searchedNames).toEqual(['Spinach', 'Chicken breast']);
    // Two searches (one per name) and three distinct lookups, nothing else.
    expect(provider.calls.filter(c => c.startsWith('filter'))).toEqual([
      'filter.php?i=spinach',
      'filter.php?i=chicken_breast',
    ]);
    expect(provider.calls.filter(c => c.startsWith('lookup'))).toHaveLength(3);
  });

  it('a larger N includes more recipes, ranked by selected products used then missing count', async () => {
    const provider = createFixtureProvider();
    const inv = gratinInventory();
    const { result } = renderHook(() =>
      useRecipeSearch(
        params(provider, inv.selected, inv.all, { thresholdN: 10 }),
      ),
    );
    await waitFor(() => expect(result.current.status).toBe('ready'));
    // With this stock Cannelloni misses more positions than the largest N (10).
    expect(ids(result.current.results)).toEqual([GRATIN_ID, WATERZOOI_ID]);
    expect(result.current.fetchedCount).toBe(3);
    for (const r of result.current.results) {
      expect(r.missingCount).toBeLessThanOrEqual(10);
      expect(r.allergenIncomplete).toBe(true); // TheMealDB gives no allergen data
    }
  });

  it('changing N re-matches without a new request', async () => {
    const provider = createFixtureProvider();
    const inv = gratinInventory();
    const { result, rerender } = renderHook(
      (p: RecipeSearchParams) => useRecipeSearch(p),
      {
        initialProps: params(provider, inv.selected, inv.all, {
          thresholdN: 0,
        }),
      },
    );
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const requests = provider.calls.length;
    expect(ids(result.current.results)).toEqual([GRATIN_ID]);
    rerender(params(provider, inv.selected, inv.all, { thresholdN: 10 }));
    expect(ids(result.current.results)).toEqual([GRATIN_ID, WATERZOOI_ID]);
    expect(provider.calls.length).toBe(requests);
  });

  it('an expired Use by lot does not count as stock (R27): the recipe is excluded at N=0, included at N=1 with the item missing', async () => {
    const provider = createFixtureProvider();
    const expired = testLot('l-potatoes', 'Potatoes', 1000, 'g', {
      expiryDate: testDay(-2),
      dateType: 'useby',
    });
    const inv = gratinInventory({ potatoes: expired });
    const strict = renderHook(() =>
      useRecipeSearch(
        params(provider, inv.selected, inv.all, { thresholdN: 0 }),
      ),
    );
    await waitFor(() => expect(strict.result.current.status).toBe('empty'));
    expect(strict.result.current.fetchedCount).toBe(3);

    const loose = renderHook(() =>
      useRecipeSearch(
        params(provider, inv.selected, inv.all, { thresholdN: 1 }),
      ),
    );
    await waitFor(() => expect(loose.result.current.status).toBe('ready'));
    const gratin = loose.result.current.results.find(
      r => r.recipe.id === GRATIN_ID,
    );
    expect(gratin?.missingCount).toBe(1);
    const potatoes = gratin?.lines.find(l => l.ingredient.name === 'Potatoes');
    expect(potatoes?.state).toBe('missing');
    expect(potatoes?.onlyExpiredLots).toBe(true);
  });

  it('a Use by date equal to today is not expired', async () => {
    const provider = createFixtureProvider();
    const today = testLot('l-potatoes', 'Potatoes', 1000, 'g', {
      expiryDate: testDay(0),
      dateType: 'useby',
    });
    const inv = gratinInventory({ potatoes: today });
    const { result } = renderHook(() =>
      useRecipeSearch(params(provider, inv.selected, inv.all)),
    );
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(ids(result.current.results)).toEqual([GRATIN_ID]);
  });

  it('reports empty when nothing fits, with the number of recipes that were fetched', async () => {
    const provider = createFixtureProvider();
    const only = testLot('l-spinach', 'Spinach', 300, 'g');
    const { result } = renderHook(() =>
      useRecipeSearch(params(provider, [only], [only])),
    );
    await waitFor(() => expect(result.current.status).toBe('empty'));
    expect(result.current.fetchedCount).toBe(2);
    expect(result.current.errorMessage).toBeNull();
  });

  it('reports empty without any request when no product is selected', async () => {
    const provider = createFixtureProvider();
    const { result } = renderHook(() =>
      useRecipeSearch(params(provider, [], [])),
    );
    await waitFor(() => expect(result.current.status).toBe('empty'));
    expect(provider.calls).toEqual([]);
  });

  it('four selected names: the 4th is skipped and reported as an incomplete search', async () => {
    const provider = createFixtureProvider();
    const lots = [
      testLot('a', 'Spinach', 1, 'pcs'),
      testLot('b', 'Chicken breast', 1, 'pcs'),
      testLot('c', 'Garlic', 1, 'pcs'),
      testLot('d', 'Rice', 1, 'pcs'),
    ];
    const { result } = renderHook(() =>
      useRecipeSearch(params(provider, lots, lots, { thresholdN: 10 })),
    );
    await waitFor(() => expect(result.current.status).not.toBe('loading'));
    expect(result.current.capped).toBe(true);
    expect(result.current.searchedNames).toEqual([
      'Spinach',
      'Chicken breast',
      'Garlic',
    ]);
    expect(result.current.skippedNames).toEqual(['Rice']);
    expect(provider.calls.filter(c => c.includes('rice'))).toEqual([]);
  });

  it('two lots with the same name are one search name', async () => {
    const provider = createFixtureProvider();
    const lots = [
      testLot('a', 'Spinach', 1, 'pcs'),
      testLot('b', 'spinach', 1, 'pcs'),
    ];
    const { result } = renderHook(() =>
      useRecipeSearch(params(provider, lots, lots)),
    );
    await waitFor(() => expect(result.current.status).not.toBe('loading'));
    expect(result.current.capped).toBe(false);
    expect(provider.calls.filter(c => c.startsWith('filter'))).toHaveLength(1);
  });

  it('exposes the detail cap constant used by the search', () => {
    expect(MAX_DETAIL_REQUESTS).toBe(10);
  });

  describe('failures (R28.8, R7.5)', () => {
    it('a network failure gives networkError with no results', async () => {
      const provider = createFixtureProvider();
      provider.failWith = 'network';
      const inv = gratinInventory();
      const { result } = renderHook(() =>
        useRecipeSearch(
          params(provider, inv.selected, inv.all, { thresholdN: 10 }),
        ),
      );
      await waitFor(() => expect(result.current.status).toBe('networkError'));
      expect(result.current.results).toEqual([]);
    });

    it('a provider failure gives providerError with the specific message and no results', async () => {
      const provider = createFixtureProvider();
      provider.failWith = 'provider';
      const inv = gratinInventory();
      const { result } = renderHook(() =>
        useRecipeSearch(
          params(provider, inv.selected, inv.all, { thresholdN: 10 }),
        ),
      );
      await waitFor(() => expect(result.current.status).toBe('providerError'));
      expect(result.current.errorMessage).toMatch(/HTTP 429/);
      expect(result.current.results).toEqual([]);
    });

    it('a failure in the second request never shows the first request as results', async () => {
      const provider = createFixtureProvider();
      const real = provider.adapter;
      const flaky = {
        searchByIngredient: real.searchByIngredient.bind(real),
        getRecipeDetail: jest
          .fn()
          .mockImplementationOnce(real.getRecipeDetail.bind(real))
          .mockRejectedValue(new Error('detail failed')),
      };
      const inv = gratinInventory();
      const { result } = renderHook(() =>
        useRecipeSearch({
          ...params(provider, inv.selected, inv.all, { thresholdN: 10 }),
          adapter: flaky,
        }),
      );
      await waitFor(() => expect(result.current.status).toBe('providerError'));
      expect(result.current.results).toEqual([]);
      expect(result.current.errorMessage).toBe('detail failed');
    });

    it('retry searches again and recovers', async () => {
      const provider = createFixtureProvider();
      provider.failWith = 'network';
      const inv = gratinInventory();
      const { result } = renderHook(() =>
        useRecipeSearch(params(provider, inv.selected, inv.all)),
      );
      await waitFor(() => expect(result.current.status).toBe('networkError'));
      provider.failWith = null;
      act(() => result.current.retry());
      expect(result.current.status).toBe('loading');
      await waitFor(() => expect(result.current.status).toBe('ready'));
      expect(ids(result.current.results)).toEqual([GRATIN_ID]);
    });

    it('retry after a network failure can fail again with a provider error', async () => {
      const provider = createFixtureProvider();
      provider.failWith = 'network';
      const inv = gratinInventory();
      const { result } = renderHook(() =>
        useRecipeSearch(params(provider, inv.selected, inv.all)),
      );
      await waitFor(() => expect(result.current.status).toBe('networkError'));
      provider.failWith = 'provider';
      act(() => result.current.retry());
      await waitFor(() => expect(result.current.status).toBe('providerError'));
    });
  });
});
