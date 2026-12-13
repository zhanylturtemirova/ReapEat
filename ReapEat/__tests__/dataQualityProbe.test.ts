/**
 * DATA-09 candidate probe (research only). Runs ONLY when REAPEAT_PROBE_POOL points to the candidate pool written by
 * `reapeat-catalog-research/data09-quality/ingest_curated.py` and REAPEAT_PROBE_OUT names the result file.
 * Every pool recipe is run through the app's real search and `match()` on the thirteen baskets (the ten and the three
 * controls, unchanged) at N = 0 to 4 (3 and 4 only to show how far the nearest dishes are; the result counts N <= 1),
 * and judged by rules D2 to D4. D1 (is it a main dish) and the main products are
 * NOT known yet, so a provisional registry is used: every recipe `main`, every required line a main product. The
 * survivors are then read by hand and classed for real. Network is mocked to throw.
 */
import { LocalCatalog, LocalCatalogAdapter } from '../src/integrations/recipes/LocalCatalogAdapter';
import { MAX_SEARCH_REQUESTS } from '../src/integrations/recipes/RecipeProviderAdapter';
import { searchBySelectedNames } from '../src/integrations/recipes/searchBySelection';
import { match } from '../src/domain/recipeMatching';
import { buildShoppingList, toBuyLineText, checkLineText } from '../src/domain/shoppingList';
import { COVERAGE_BASKETS, COVERAGE_NOW, CoverageBasket } from '../src/testSupport/coverageBaskets';
import { CONTROL_BASKETS } from '../src/testSupport/controlBaskets';
import { DishRegistry, judgeFullDish } from '../src/testSupport/fullDish';

declare const process: { env: Record<string, string | undefined> };
const fs = require('fs');
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(() => { throw new Error('network must not be used'); }) } }));

const POOL = process.env.REAPEAT_PROBE_POOL;
const OUT = process.env.REAPEAT_PROBE_OUT;
const suite = POOL && OUT ? describe : describe.skip;
const ALL: CoverageBasket[] = [...COVERAGE_BASKETS, ...CONTROL_BASKETS];
const ALL_RECIPES = 1000;

suite('data quality probe (research only)', () => {
  it('lists, per basket and N, every pool recipe that fits and the rules it breaks', async () => {
    const file = JSON.parse(fs.readFileSync(POOL as string, 'utf8')) as LocalCatalog;
    const adapter = new LocalCatalogAdapter(file, { scope: 'testBuild' });
    const registry: DishRegistry = { recipes: {} };
    for (const e of file.entries) {
      registry.recipes[e.recipe.id] = {
        title: e.recipe.title, class: 'main', reason: 'provisional (probe)',
        mainProducts: e.recipe.ingredients.filter(i => !i.optional).map(i => i.name),
      };
    }
    const rows = [];
    for (const b of ALL) {
      const search = await searchBySelectedNames(adapter, b.selected, { maxSearchRequests: MAX_SEARCH_REQUESTS, maxDetailRequests: ALL_RECIPES });
      const recipes = search.candidates.map(c => c.recipe);
      const perN: Record<string, unknown> = {};
      for (const n of [0, 1, 2, 3, 4]) {
        const m = match(recipes, b.fridge, { thresholdN: n, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, COVERAGE_NOW);
        perN[`N${n}`] = m.map(r => {
          const v = judgeFullDish(r, registry, b.fridge, COVERAGE_NOW);
          const list = buildShoppingList(r, b.fridge, COVERAGE_NOW);
          return {
            id: r.recipe.id, title: r.recipe.title, missingCount: r.missingCount, usedSelected: r.usedSelectedNames, passesD2toD4: v.counted, failed: v.failed,
            toBuy: list.toBuy.map(toBuyLineText), toCheck: list.toCheck.map(checkLineText),
          };
        });
      }
      rows.push({ basket: b.id, control: CONTROL_BASKETS.includes(b), searched: b.selected.slice(0, MAX_SEARCH_REQUESTS), found: recipes.length, ...perN });
    }
    // DIAGNOSTIC ONLY (not a basket, not counted, no substitution in the app): the same basket with ONE stock name
    // written the way the recipes write it, to measure what the whole-name rule costs.
    const variant = (id: string, from: string, to: string): CoverageBasket => {
      const b = ALL.find(x => x.id === id)!;
      return { id: `${id} [${from} written as ${to}]`, selected: b.selected.map(n => (n === from ? to : n)), fridge: b.fridge.map(l => (l.name === from ? { ...l, name: to } : l)) };
    };
    const diagnostics = [];
    for (const v of [variant('cabbage', 'White cabbage', 'Cabbage'), variant('cabbage', 'White cabbage', 'Green cabbage'),
                     variant('pasta-tomato', 'Pasta', 'Spaghetti'), variant('pasta-tomato', 'Pasta', 'Macaroni')]) {
      const search = await searchBySelectedNames(adapter, v.selected, { maxSearchRequests: MAX_SEARCH_REQUESTS, maxDetailRequests: ALL_RECIPES });
      const recipes = search.candidates.map(c => c.recipe);
      const out: Record<string, unknown> = { basket: v.id, found: recipes.length };
      for (const n of [0, 1, 2]) {
        const m = match(recipes, v.fridge, { thresholdN: n, pantryEnabled: true, allergyFilter: [], selectedNames: v.selected }, COVERAGE_NOW);
        out[`N${n}`] = m.map(r => ({ title: r.recipe.title, missingCount: r.missingCount, passesD2toD4: judgeFullDish(r, registry, v.fridge, COVERAGE_NOW).counted }));
      }
      diagnostics.push(out);
    }
    // Real shortages: every pool recipe with the basket's anchor product, whatever its missing count (N = 99 only to LIST
    // them; nothing is counted from this).
    const ANCHORS: Record<string, string[]> = {
      cabbage: ['cabbage', 'white cabbage', 'green cabbage', 'red cabbage', 'napa cabbage'],
      'chicken-dinner': ['chicken breast', 'chicken breast half', 'chicken breast fillet', 'chicken'],
      'pasta-tomato': ['pasta', 'spaghetti', 'elbow macaroni', 'linguine', 'fusilli', 'rigatoni pasta', 'mostaccioli pasta', 'lasagna pasta', 'penne pasta'],
    };
    const shortages: Record<string, unknown[]> = {};
    for (const [id, anchors] of Object.entries(ANCHORS)) {
      const b = ALL.find(x => x.id === id)!;
      const keys = new Set(anchors);
      const recipes = file.entries.map(e => e.recipe).filter(r => r.ingredients.some(i => !i.optional && keys.has(i.name)));
      const m = match(recipes, b.fridge, { thresholdN: 99, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, COVERAGE_NOW);
      shortages[id] = m.map(r => {
        const list = buildShoppingList(r, b.fridge, COVERAGE_NOW);
        return { id: r.recipe.id, title: r.recipe.title, missingCount: r.missingCount, toBuy: list.toBuy.map(toBuyLineText), toCheck: list.toCheck.map(checkLineText) };
      }).sort((x, y) => x.missingCount - y.missingCount);
    }
    fs.writeFileSync(OUT as string, JSON.stringify({ date: '2026-12-13', poolSize: file.entries.length, rows, diagnostics, shortages }, null, 1));
    expect(rows).toHaveLength(13);
  });
});
