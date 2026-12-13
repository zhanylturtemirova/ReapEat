/**
 * DATA-09: quality of the local test batch on the ten baskets plus the three CONTROL baskets, at N = 0, 1, 2.
 * For every basket and N it lists every match of the real search and `match()` and says whether it counts as a FULL
 * DISH (src/testSupport/fullDish.ts, rules D1 to D4). Counter-examples (matches that do not count) are listed with
 * the rule they break. Baskets, N, allergy rules and units are untouched; network is mocked to throw.
 * REAPEAT_QUALITY_OUT writes the table; REAPEAT_BATCH_FILE measures another batch file (the BEFORE state).
 */
import { LocalCatalog, LocalCatalogAdapter } from '../src/integrations/recipes/LocalCatalogAdapter';
import { MAX_SEARCH_REQUESTS, MAX_TOTAL_DETAIL_REQUESTS } from '../src/integrations/recipes/RecipeProviderAdapter';
import { searchBySelectedNames } from '../src/integrations/recipes/searchBySelection';
import { match } from '../src/domain/recipeMatching';
import { buildShoppingList, toBuyLineText, checkLineText } from '../src/domain/shoppingList';
import { createTestBatchCatalog } from '../src/dev/localTestBatch';
import registryFile from '../src/dev/data/wikibooks-test-batch-dishes.json';
import { COVERAGE_BASKETS, COVERAGE_NOW, CoverageBasket } from '../src/testSupport/coverageBaskets';
import { CONTROL_BASKETS } from '../src/testSupport/controlBaskets';
import { DishRegistry, judgeFullDish } from '../src/testSupport/fullDish';

declare const process: { env: Record<string, string | undefined> };
const fs = require('fs');
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(() => { throw new Error('network must not be used'); }) } }));

const OUT = process.env.REAPEAT_QUALITY_OUT;
const FILE = process.env.REAPEAT_BATCH_FILE;
const registry = registryFile as unknown as DishRegistry;
const ALL: CoverageBasket[] = [...COVERAGE_BASKETS, ...CONTROL_BASKETS];

async function measure(adapter: LocalCatalogAdapter) {
  const rows = [];
  for (const b of ALL) {
    const search = await searchBySelectedNames(adapter, b.selected, { maxSearchRequests: MAX_SEARCH_REQUESTS, maxDetailRequests: MAX_TOTAL_DETAIL_REQUESTS });
    const recipes = search.candidates.map(c => c.recipe);
    const perN: Record<string, unknown> = {};
    for (const n of [0, 1, 2]) {
      const m = match(recipes, b.fridge, { thresholdN: n, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, COVERAGE_NOW);
      const items = m.map(r => {
        const v = judgeFullDish(r, registry, b.fridge, COVERAGE_NOW);
        const list = buildShoppingList(r, b.fridge, COVERAGE_NOW);
        return {
          id: r.recipe.id, title: r.recipe.title, missingCount: r.missingCount, counted: v.counted, failed: v.failed,
          toBuy: list.toBuy.map(toBuyLineText), toCheck: list.toCheck.map(checkLineText),
        };
      });
      perN[`N${n}`] = { matched: items.length, fullDishes: items.filter(i => i.counted).length, items };
    }
    rows.push({ basket: b.id, control: CONTROL_BASKETS.includes(b), searched: b.selected.slice(0, MAX_SEARCH_REQUESTS), found: recipes.length, ...perN });
  }
  return rows;
}

describe('batch quality: matches versus full dishes', () => {
  const catalog = FILE ? (JSON.parse(fs.readFileSync(FILE, 'utf8')) as LocalCatalog) : createTestBatchCatalog();
  const adapter = new LocalCatalogAdapter(catalog, { scope: 'testBuild' });

  it('every recipe of the batch is classed in the registry', () => {
    const ids = createTestBatchCatalog().entries.map(e => e.recipe.id);
    for (const id of ids) {
      expect(registry.recipes[id]).toBeDefined();
    }
    for (const [id, e] of Object.entries(registry.recipes)) {
      if (e.class === 'main') {
        expect((e.mainProducts ?? []).length).toBeGreaterThan(0);
      }
      expect(typeof id).toBe('string');
    }
  });

  it('measures all thirteen baskets and writes the table', async () => {
    const rows = await measure(adapter);
    expect(rows).toHaveLength(13);
    for (const r of rows as unknown as Array<Record<string, { matched: number; fullDishes: number }>>) {
      // a full dish is always a match, and a match at a smaller N is a match at a larger N
      for (const n of ['N0', 'N1', 'N2']) {
        expect(r[n].fullDishes).toBeLessThanOrEqual(r[n].matched);
      }
      expect(r.N0.matched).toBeLessThanOrEqual(r.N1.matched);
      expect(r.N1.matched).toBeLessThanOrEqual(r.N2.matched);
      expect(r.N0.fullDishes).toBeLessThanOrEqual(r.N1.fullDishes);
      expect(r.N1.fullDishes).toBeLessThanOrEqual(r.N2.fullDishes);
    }
    if (OUT) {
      fs.writeFileSync(OUT, JSON.stringify({ date: '2026-12-13', recipes: adapter.size, rows }, null, 1));
    }
  });
});
