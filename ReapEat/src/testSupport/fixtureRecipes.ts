/**
 * Test support only (not imported by the app). Replays the REAL TheMealDB responses recorded in
 * src/integrations/recipes/__tests__/fixtures through the real TheMealDBAdapter, so tests
 * exercise the real mapping, source names and error classes. It proves nothing about the live
 * service. Lives outside __tests__ so Jest does not treat it as a suite.
 *
 * Only recipes with a recorded lookup can be fetched, so a search returns the recorded
 * summaries that have a lookup: spinach -> 52780, 52849; chicken breast -> 53466.
 */
import { Ingredient } from '../types';
import {
  HttpClient,
  TheMealDBAdapter,
} from '../integrations/recipes/TheMealDBAdapter';
import { RecipeProviderAdapter } from '../integrations/recipes/RecipeProviderAdapter';
import filterSpinach from '../integrations/recipes/__tests__/fixtures/filter-spinach.json';
import filterChicken from '../integrations/recipes/__tests__/fixtures/filter-chicken_breast.json';
import cannelloni from '../integrations/recipes/__tests__/fixtures/lookup-52849.json';
import waterzooi from '../integrations/recipes/__tests__/fixtures/lookup-53466.json';
import gratin from '../integrations/recipes/__tests__/fixtures/lookup-52780.json';

export const GRATIN_ID = '52780'; // Potato Gratin with Chicken, source instagram.com
export const CANNELLONI_ID = '52849'; // Spinach & Ricotta Cannelloni, source bbcgoodfood.com
export const WATERZOOI_ID = '53466'; // Belgian Waterzooi Chicken, source junedarville.com

const LOOKUPS: Record<string, unknown> = {
  [CANNELLONI_ID]: cannelloni,
  [WATERZOOI_ID]: waterzooi,
  [GRATIN_ID]: gratin,
};

function onlyLookedUp(filter: { meals: Array<{ idMeal: string }> }) {
  return { meals: filter.meals.filter(m => m.idMeal in LOOKUPS) };
}

const FILTERS: Record<string, unknown> = {
  spinach: onlyLookedUp(filterSpinach),
  chicken_breast: onlyLookedUp(filterChicken),
};

export type FixtureFailure = 'network' | 'provider' | null;

export interface FixtureHttp {
  http: HttpClient;
  /** Every request as "filter.php?i=spinach" or "lookup.php?i=52780". */
  calls: string[];
  /** Set to make every following request fail. 'network' = no answer, 'provider' = HTTP 429. */
  failWith: FixtureFailure;
}

export function createFixtureHttp(): FixtureHttp {
  const state: FixtureHttp = {
    calls: [],
    failWith: null,
    http: {
      async get(url, config) {
        const i = config?.params?.i ?? '';
        state.calls.push(`${url.split('/').pop()}?i=${i}`);
        if (state.failWith === 'network') {
          throw new Error('Network request failed');
        }
        if (state.failWith === 'provider') {
          throw { response: { status: 429 } };
        }
        if (url.endsWith('filter.php')) {
          return { status: 200, data: FILTERS[i] ?? { meals: null } };
        }
        return { status: 200, data: LOOKUPS[i] ?? { meals: null } };
      },
    },
  };
  return state;
}

export interface FixtureProvider {
  adapter: RecipeProviderAdapter;
  calls: string[];
  failWith: FixtureFailure;
}

export function createFixtureProvider(): FixtureProvider {
  const h = createFixtureHttp();
  // Getters keep calls and failWith shared with the http fake.
  return {
    adapter: new TheMealDBAdapter(h.http),
    get calls() {
      return h.calls;
    },
    get failWith() {
      return h.failWith;
    },
    set failWith(v: FixtureFailure) {
      h.failWith = v;
    },
  };
}

/** A saved lot for tests. Quantity and unit are free; the date is optional. */
export function testLot(
  id: string,
  name: string,
  quantity: number,
  unit: string,
  over: Partial<Ingredient> = {},
): Ingredient {
  return {
    id,
    name,
    quantity,
    unit,
    expiryDate: null,
    manufactureDate: null,
    dateType: 'unknown',
    isSample: false,
    ...over,
  };
}

/** Local noon, the day the fixtures tests pretend it is. */
export const TEST_NOW = new Date(2026, 10, 26, 12, 0, 0);
export const testDay = (offset: number) =>
  new Date(2026, 10, 26 + offset, 12, 0, 0);

/**
 * Stock that covers every counted position of Potato Gratin with Chicken, with the
 * selected products Spinach and Chicken breast among them.
 */
export function gratinInventory(over: { potatoes?: Ingredient } = {}) {
  const spinach = testLot('l-spinach', 'Spinach', 300, 'g', {
    expiryDate: testDay(5),
    dateType: 'useby',
  });
  const chicken = testLot('l-chicken', 'Chicken breast', 4, 'pcs', {
    expiryDate: testDay(2),
    dateType: 'useby',
  });
  const rest = [
    over.potatoes ?? testLot('l-potatoes', 'Potatoes', 1000, 'g'),
    testLot('l-onions', 'Onions', 5, 'pcs'),
    testLot('l-stock', 'Chicken stock', 500, 'ml'),
    testLot('l-creme', 'Creme fraiche', 2, 'pot'),
    testLot('l-parmesan', 'Parmesan', 100, 'g'),
    testLot('l-bacon', 'Bacon', 8, 'pcs'),
    testLot('l-peas', 'Peas', 200, 'g'),
  ];
  return {
    spinach,
    chicken,
    selected: [spinach, chicken],
    all: [spinach, chicken, ...rest],
  };
}
