/**
 * Fixtures in ./fixtures are REAL TheMealDB responses recorded on the Mac with
 * scripts/recordThemealdbFixtures.js. The HTTP client is a fake that replays them.
 * These tests prove parsing and error handling, not that the live service still answers.
 */
import {
  NetworkUnavailableError,
  RecipeProviderError,
  RecipeSummary,
} from '../../../types';
import {
  HttpClient,
  mapMealToRecipe,
  splitInstructions,
  TheMealDBAdapter,
} from '../TheMealDBAdapter';
import {
  MAX_DETAIL_REQUESTS,
  MAX_SEARCH_REQUESTS,
  RecipeProviderAdapter,
} from '../RecipeProviderAdapter';
import { searchBySelectedNames } from '../searchBySelection';
import filterSpinach from './fixtures/filter-spinach.json';
import filterChicken from './fixtures/filter-chicken_breast.json';
import filterNone from './fixtures/filter-none.json';
import cannelloni from './fixtures/lookup-52849.json';
import waterzooi from './fixtures/lookup-53466.json';
import gratin from './fixtures/lookup-52780.json';

const LOOKUPS: Record<string, unknown> = {
  '52849': cannelloni,
  '53466': waterzooi,
  '52780': gratin,
};
const FILTERS: Record<string, unknown> = {
  spinach: filterSpinach,
  chicken_breast: filterChicken,
  zzzznotfood: filterNone,
};

function fakeClient(): HttpClient & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async get(url, config) {
      const i = config?.params?.i ?? '';
      calls.push(`${url.split('/').pop()}?i=${i}`);
      if (url.endsWith('filter.php')) {
        return { status: 200, data: FILTERS[i] ?? { meals: null } };
      }
      return { status: 200, data: LOOKUPS[i] ?? { meals: null } };
    },
  };
}

describe('TheMealDBAdapter.getRecipeDetail (real fixtures)', () => {
  it('maps the Spinach & Ricotta Cannelloni lookup', async () => {
    const r = await new TheMealDBAdapter(fakeClient()).getRecipeDetail('52849');
    expect(r.id).toBe('52849');
    expect(r.title).toBe('Spinach & Ricotta Cannelloni');
    expect(r.imageURL).toMatch(/^https:\/\//);
    expect(r.servings).toBeNull();
    expect(r.cookingTimeMinutes).toBeNull();
    expect(r.isDemo).toBe(false);
    expect(r.nutrition).toBeNull();
    expect(r.sourceURL).toBe(
      'https://www.bbcgoodfood.com/recipes/531632/spinach-and-ricotta-cannelloni',
    );
    expect(r.sourceName).toBe('bbcgoodfood.com');
    expect(r.youtubeURL).toMatch(/youtube\.com/);
    expect(r.steps.length).toBeGreaterThan(1);
    expect(r.ingredients.length).toBeGreaterThan(5);
    expect(r.ingredients.every(i => i.allergenStatus.type === 'unknown')).toBe(
      true,
    );
    const bunch = r.ingredients.find(i => i.measureText === 'Bunch');
    expect(bunch).toMatchObject({ quantity: null });
    const cans = r.ingredients.find(i => i.measureText === '3 400g Cans');
    expect(cans).toMatchObject({ quantity: 3, unit: 'can' });
  });

  it('maps measures of the chicken recipes', async () => {
    const a = new TheMealDBAdapter(fakeClient());
    const w = await a.getRecipeDetail('53466');
    expect(w.ingredients).toHaveLength(15);
    expect(w.ingredients.find(i => i.name === 'Potatoes')).toMatchObject({
      quantity: 100,
      unit: 'g',
    });
    expect(w.ingredients.find(i => i.name === 'Cream')).toMatchObject({
      quantity: 1.5,
      unit: 'cup',
    });
    expect(w.ingredients.find(i => i.name === 'Salt')?.quantity).toBeNull();
    const g = await a.getRecipeDetail('52780');
    expect(g.ingredients.find(i => i.name === 'Olive Oil')).toMatchObject({
      quantity: 2,
      unit: 'tbsp',
    });
    expect(g.ingredients.find(i => i.name === 'Parmesan')?.quantity).toBeNull();
    expect(g.youtubeURL).not.toBeNull();
  });

  it('keeps youtubeURL null when the provider has an empty string', () => {
    const meal = (waterzooi as unknown as { meals: Record<string, string>[] })
      .meals[0];
    expect(meal.strYoutube).toBeDefined();
    expect(mapMealToRecipe({ ...meal, strYoutube: '' }).youtubeURL).toBeNull();
  });

  it('falls back to the TheMealDB page and name when strSource is empty', () => {
    const meal = (cannelloni as unknown as { meals: Record<string, string>[] })
      .meals[0];
    for (const strSource of ['', '   ', 'not a url']) {
      const r = mapMealToRecipe({ ...meal, strSource });
      expect(r.sourceURL).toBe('https://www.themealdb.com/meal/52849');
      expect(r.sourceName).toBe('TheMealDB');
    }
    expect(mapMealToRecipe({ ...meal, strSource: null }).sourceName).toBe(
      'TheMealDB',
    );
  });

  it('rejects an unknown id with a provider error, not a fake recipe', async () => {
    await expect(
      new TheMealDBAdapter(fakeClient()).getRecipeDetail('0'),
    ).rejects.toBeInstanceOf(RecipeProviderError);
  });

  it('splits instructions into lines and drops bare STEP labels', () => {
    expect(
      splitInstructions('STEP 1\r\nBoil.\r\n\r\nSTEP 2\r\nServe.'),
    ).toEqual(['Boil.', 'Serve.']);
  });
});

describe('TheMealDBAdapter.searchByIngredient', () => {
  it('maps the real spinach filter response', async () => {
    const client = fakeClient();
    const list = await new TheMealDBAdapter(client).searchByIngredient(
      'spinach',
    );
    expect(list).toHaveLength(10);
    expect(list[0]).toEqual({
      id: filterSpinach.meals[0].idMeal,
      title: filterSpinach.meals[0].strMeal,
      imageURL: filterSpinach.meals[0].strMealThumb,
    });
    expect(client.calls).toEqual(['filter.php?i=spinach']);
  });

  it('writes multi-word names the way TheMealDB expects', async () => {
    const client = fakeClient();
    const list = await new TheMealDBAdapter(client).searchByIngredient(
      'Chicken Breast',
    );
    expect(client.calls).toEqual(['filter.php?i=chicken_breast']);
    expect(list).toHaveLength(17);
  });

  it('treats meals: null as an empty result', async () => {
    expect(filterNone).toEqual({ meals: null });
    await expect(
      new TheMealDBAdapter(fakeClient()).searchByIngredient('zzzznotfood'),
    ).resolves.toEqual([]);
  });

  it('does not call the provider for a blank name', async () => {
    const client = fakeClient();
    await expect(
      new TheMealDBAdapter(client).searchByIngredient('  '),
    ).resolves.toEqual([]);
    expect(client.calls).toEqual([]);
  });

  it('throws NetworkUnavailableError when the request fails without an answer', async () => {
    const client: HttpClient = {
      get: () =>
        Promise.reject(
          Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }),
        ),
    };
    const a = new TheMealDBAdapter(client);
    await expect(a.searchByIngredient('spinach')).rejects.toBeInstanceOf(
      NetworkUnavailableError,
    );
    await expect(a.getRecipeDetail('52849')).rejects.toMatchObject({
      name: 'NetworkUnavailableError',
      operation: 'recipeDetail',
    });
  });

  it('throws RecipeProviderError for an HTTP error status, a rate limit or a bad body', async () => {
    const http429: HttpClient = {
      get: () => Promise.reject({ response: { status: 429 } }),
    };
    await expect(
      new TheMealDBAdapter(http429).searchByIngredient('spinach'),
    ).rejects.toMatchObject({
      name: 'RecipeProviderError',
      status: 429,
    });
    for (const data of ['<html>', { nothing: 1 }, { meals: 'x' }, null]) {
      const bad: HttpClient = { get: async () => ({ status: 200, data }) };
      await expect(
        new TheMealDBAdapter(bad).searchByIngredient('spinach'),
      ).rejects.toBeInstanceOf(RecipeProviderError);
    }
    const http500: HttpClient = {
      get: async () => ({ status: 500, data: {} }),
    };
    await expect(
      new TheMealDBAdapter(http500).searchByIngredient('spinach'),
    ).rejects.toBeInstanceOf(RecipeProviderError);
  });
});

describe('searchBySelectedNames', () => {
  function stub(
    summaries: Record<string, RecipeSummary[]>,
  ): RecipeProviderAdapter & { searches: string[]; details: string[] } {
    const searches: string[] = [];
    const details: string[] = [];
    return {
      searches,
      details,
      async searchByIngredient(i) {
        searches.push(i);
        return summaries[i] ?? [];
      },
      async getRecipeDetail(id) {
        details.push(id);
        return mapMealToRecipe({
          idMeal: id,
          strMeal: `Meal ${id}`,
          strIngredient1: 'X',
          strMeasure1: '1',
        });
      },
    };
  }
  const s = (id: string): RecipeSummary => ({ id, title: id, imageURL: null });

  it('exposes the documented caps', () => {
    expect(MAX_SEARCH_REQUESTS).toBe(3);
    expect(MAX_DETAIL_REQUESTS).toBe(10);
  });

  it('merges the real spinach and chicken_breast lists and cuts details at the cap', async () => {
    const client = fakeClient();
    const real = new TheMealDBAdapter(client);
    const detailIds: string[] = [];
    // Only 3 lookups are recorded, so every detail request returns the recorded 52849 lookup.
    const adapter: RecipeProviderAdapter = {
      searchByIngredient: i => real.searchByIngredient(i),
      getRecipeDetail: id => {
        detailIds.push(id);
        return real.getRecipeDetail('52849');
      },
    };
    const res = await searchBySelectedNames(adapter, [
      'spinach',
      'chicken_breast',
    ]);
    const spinachIds = filterSpinach.meals.map(m => m.idMeal);
    const chickenIds = filterChicken.meals.map(m => m.idMeal);
    // The two real lists share no recipe, so ranking keeps search order.
    expect(spinachIds.filter(id => chickenIds.includes(id))).toEqual([]);
    expect(detailIds).toEqual(spinachIds);
    expect(res.candidates).toHaveLength(10);
    expect(res.candidates.every(c => c.matchedNames[0] === 'spinach')).toBe(
      true,
    );
    expect(res.skippedCandidateCount).toBe(17);
    expect(res.capped).toBe(true);
    expect(res.searchedNames).toEqual(['spinach', 'chicken_breast']);
    expect(client.calls.filter(c => c.startsWith('filter'))).toHaveLength(2);
  });

  it('caps searches at MAX_SEARCH_REQUESTS and reports it', async () => {
    const a = stub({ a: [s('1')], b: [s('2')], c: [s('3')], d: [s('4')] });
    const res = await searchBySelectedNames(a, ['a', 'b', 'c', 'd', 'e']);
    expect(a.searches).toEqual(['a', 'b', 'c']);
    expect(res.skippedNames).toEqual(['d', 'e']);
    expect(res.capped).toBe(true);
    expect(res.candidates.map(c => c.recipe.id)).toEqual(['1', '2', '3']);
  });

  it('caps detail requests at MAX_DETAIL_REQUESTS and reports it', async () => {
    const many = Array.from({ length: 14 }, (_v, i) => s(String(i)));
    const a = stub({ a: many });
    const res = await searchBySelectedNames(a, ['a']);
    expect(a.details).toHaveLength(10);
    expect(res.skippedCandidateCount).toBe(4);
    expect(res.capped).toBe(true);
  });

  it('reports no cap when nothing was cut, and skips duplicate and blank names', async () => {
    const a = stub({ eggs: [s('1')] });
    const res = await searchBySelectedNames(a, ['eggs', 'Egg', '  ']);
    expect(a.searches).toEqual(['eggs']);
    expect(res.capped).toBe(false);
  });

  it('puts recipes matched by more names first, ties in search order', async () => {
    const a = stub({ a: [s('1'), s('2')], b: [s('3'), s('2')] });
    const res = await searchBySelectedNames(a, ['a', 'b']);
    expect(res.candidates.map(c => c.recipe.id)).toEqual(['2', '1', '3']);
  });

  it('returns an empty list when nothing is found', async () => {
    const res = await searchBySelectedNames(stub({}), ['a']);
    expect(res.candidates).toEqual([]);
    expect(res.capped).toBe(false);
  });

  it('rejects instead of returning partial results when one search fails', async () => {
    const a: RecipeProviderAdapter = {
      searchByIngredient: async i => {
        if (i === 'b') {
          throw new NetworkUnavailableError('recipeSearch');
        }
        return [s('1')];
      },
      getRecipeDetail: async () => {
        throw new Error('must not be reached');
      },
    };
    await expect(searchBySelectedNames(a, ['a', 'b'])).rejects.toBeInstanceOf(
      NetworkUnavailableError,
    );
  });

  it('rejects when a detail request fails', async () => {
    const a: RecipeProviderAdapter = {
      searchByIngredient: async () => [s('1'), s('2')],
      getRecipeDetail: async id => {
        if (id === '2') {
          throw new NetworkUnavailableError('recipeDetail');
        }
        return mapMealToRecipe({ idMeal: id });
      },
    };
    await expect(searchBySelectedNames(a, ['a'])).rejects.toBeInstanceOf(
      NetworkUnavailableError,
    );
  });
});
