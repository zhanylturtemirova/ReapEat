/**
 * DATA-08 selection probe (research only). Runs ONLY when REAPEAT_PROBE_POOL points to the probe pool written by
 * `reapeat-catalog-research/data06d-pilot/build_data08.py pool` and REAPEAT_PROBE_OUT names the result file.
 * For each of the five weak baskets it asks the app's real search (searchBySelectedNames) and match() (N = 1,
 * pantry staples on, no allergy filter) which recipes of the pool fit, and records for each: missing count, which
 * selected products it uses, what would have to be bought (shopping list) and how many required lines have no
 * usable quantity. It also records the same for the CURRENT test batch. Both lists go up to 3 missing products so
 * that the report can show how close the nearest recipe is when none fits at N <= 1.
 * The pool is served in memory (admitted flag set for the measurement only). Network is mocked to throw.
 */
import { LocalCatalog, LocalCatalogAdapter } from '../src/integrations/recipes/LocalCatalogAdapter';
import { MAX_SEARCH_REQUESTS } from '../src/integrations/recipes/RecipeProviderAdapter';
import { searchBySelectedNames } from '../src/integrations/recipes/searchBySelection';
import { match } from '../src/domain/recipeMatching';
import { buildShoppingList, toBuyLineText } from '../src/domain/shoppingList';
import { createTestBatchCatalog } from '../src/dev/localTestBatch';
import { COVERAGE_BASKETS, COVERAGE_NOW, WEAK_BASKET_IDS, CoverageBasket } from '../src/testSupport/coverageBaskets';

declare const process: { env: Record<string, string | undefined> };
const fs = require('fs');
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(() => { throw new Error('network must not be used'); }) } }));

const POOL = process.env.REAPEAT_PROBE_POOL;
const OUT = process.env.REAPEAT_PROBE_OUT;
const suite = POOL && OUT ? describe : describe.skip;
const ALL = 1000;
const key = (id: string) => `wikibooks:${id.split(':')[1]}`;

/** Recipes found by the search that need at most `maxMissing` purchases (match() with that N). */
async function fitting(adapter: LocalCatalogAdapter, b: CoverageBasket, maxMissing = 3) {
  const search = await searchBySelectedNames(adapter, b.selected, { maxSearchRequests: MAX_SEARCH_REQUESTS, maxDetailRequests: ALL });
  const recipes = search.candidates.map(c => c.recipe);
  const found = match(recipes, b.fridge, { thresholdN: maxMissing, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, COVERAGE_NOW);
  return { opened: recipes.length, found };
}
function describeFit(r: ReturnType<typeof match>[number], b: CoverageBasket) {
  const list = buildShoppingList(r, b.fridge, COVERAGE_NOW);
  const required = r.recipe.ingredients.filter(i => !i.optional);
  return {
    id: key(r.recipe.id), title: r.recipe.title, missingCount: r.missingCount, usedSelected: r.usedSelectedNames,
    toBuy: list.toBuy.map(toBuyLineText), toCheck: list.toCheck.length,
    requiredLines: required.length, unknownRequired: required.filter(i => i.quantity === null).length,
  };
}

suite('batch selection probe (research only)', () => {
  it('lists every pool recipe that fits each weak basket at N <= 1', async () => {
    const file = JSON.parse(fs.readFileSync(POOL as string, 'utf8')) as LocalCatalog;
    const pool = new LocalCatalogAdapter({ ...file, entries: file.entries.map(e => ({ ...e, admitted: true })) });
    const batch = new LocalCatalogAdapter(createTestBatchCatalog(), { scope: 'testBuild' });
    const baskets: Record<string, unknown> = {};
    const existing: Record<string, unknown> = {};
    for (const b of COVERAGE_BASKETS.filter(x => WEAK_BASKET_IDS.includes(x.id))) {
      const p = await fitting(pool, b);
      baskets[b.id] = { searched: b.selected.slice(0, MAX_SEARCH_REQUESTS), opened: p.opened, candidates: p.found.map(r => describeFit(r, b)) };
      const e = await fitting(batch, b);
      existing[b.id] = { opened: e.opened, candidates: e.found.map(r => describeFit(r, b)) };
    }
    fs.writeFileSync(OUT as string, JSON.stringify({ date: '2026-12-12', now: COVERAGE_NOW.toISOString(), poolSize: file.entries.length, note: 'candidates and existing list every recipe with missingCount <= 3', baskets, existing }, null, 1));
    expect(Object.keys(baskets).sort()).toEqual([...WEAK_BASKET_IDS].sort());
  });
});
