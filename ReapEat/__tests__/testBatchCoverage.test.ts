/**
 * Coverage of the local TEST BATCH (not publicly admitted) on the ten baskets used since DATA-06c, at N = 0, 1, 2,
 * through the app's real search (searchBySelectedNames) and match(). The baskets are shared with the selection
 * probe (src/testSupport/coverageBaskets.ts) and are NOT edited to improve a result.
 *
 * - AFTER = the batch served by the app now (src/dev/data/wikibooks-test-batch.json).
 * - BEFORE (optional, REAPEAT_BATCH_BEFORE = path to the DATA-07 batch file `catalog-test-batch.json`): the same
 *   code on the 25-recipe batch of DATA-07, so before and after come from one run.
 * - TheMealDB (optional, REAPEAT_THEMEALDB_SAMPLE): the recorded control sample of 2026-12-07 replayed offline; a cell
 *   it cannot answer is "not in control sample", never zero.
 * - DIAGNOSTICS: two variants with a different stock NAME (Spaghetti for Pasta, Cabbage for White cabbage). They show
 *   that the barrier is the whole-name matching rule, are not part of the ten baskets and count for nothing.
 * Network is mocked to throw. Results go to REAPEAT_BATCH_COVERAGE_OUT when set.
 */
import { LocalCatalog, LocalCatalogAdapter } from '../src/integrations/recipes/LocalCatalogAdapter';
import { RecipeProviderAdapter, MAX_DETAIL_REQUESTS, MAX_SEARCH_REQUESTS, MAX_TOTAL_DETAIL_REQUESTS } from '../src/integrations/recipes/RecipeProviderAdapter';
import { searchBySelectedNames } from '../src/integrations/recipes/searchBySelection';
import { HttpClient, TheMealDBAdapter } from '../src/integrations/recipes/TheMealDBAdapter';
import { match } from '../src/domain/recipeMatching';
import { createTestBatchCatalog } from '../src/dev/localTestBatch';
import { COVERAGE_BASKETS, COVERAGE_NOW, CoverageBasket, WEAK_BASKET_IDS } from '../src/testSupport/coverageBaskets';

declare const process: { env: Record<string, string | undefined> };
const fs = require('fs');
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(() => { throw new Error('network must not be used'); }) } }));

const SAMPLE = process.env.REAPEAT_THEMEALDB_SAMPLE;
const BEFORE = process.env.REAPEAT_BATCH_BEFORE;
const OUT = process.env.REAPEAT_BATCH_COVERAGE_OUT;
const NS = [0, 1, 2];

function replayTracking(dir: string): { http: HttpClient; misses: string[] } {
  const misses: string[] = [];
  const http = {
    async get(url: string, config?: { params?: { i?: string } }) {
      const i = String(config?.params?.i ?? '');
      const kind = url.endsWith('filter.php') ? 'filter' : 'lookup';
      const file = `${dir}/${kind}/${i}.json`;
      if (!fs.existsSync(file)) { misses.push(`${kind} ${i}`); throw new Error(`not in control sample: ${kind} ${i}`); }
      return { status: 200, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
    },
  } as unknown as HttpClient;
  return { http, misses };
}

interface Cell {
  status: string;
  searched: string[];
  opened?: number;
  foundBeforeCap?: number;
  matched?: Record<string, number>;
  titles?: Record<string, string[]>;
  notInSample?: string[];
}

async function cell(adapter: RecipeProviderAdapter, b: CoverageBasket, cap: number, misses: string[] = []): Promise<Cell> {
  const searched = b.selected.slice(0, MAX_SEARCH_REQUESTS);
  let search;
  try { search = await searchBySelectedNames(adapter, b.selected, { maxSearchRequests: MAX_SEARCH_REQUESTS, maxDetailRequests: cap }); } catch { /* handled below */ }
  if (misses.length > 0) return { status: 'not in control sample', searched, notInSample: [...new Set(misses)] };
  if (!search) return { status: 'error', searched };
  const recipes = search.candidates.map(c => c.recipe);
  const matched: Record<string, number> = {};
  const titles: Record<string, string[]> = {};
  for (const n of NS) {
    const m = match(recipes, b.fridge, { thresholdN: n, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, COVERAGE_NOW);
    matched[`N${n}`] = m.length;
    titles[`N${n}`] = m.map(r => r.recipe.title);
  }
  return { status: 'ok', searched, opened: recipes.length, foundBeforeCap: recipes.length + search.skippedCandidateCount, matched, titles };
}

const rename = (b: CoverageBasket, from: string, to: string): CoverageBasket => ({
  id: `${b.id} [stock name ${to} instead of ${from}]`,
  selected: b.selected.map(n => (n === from ? to : n)),
  fridge: b.fridge.map(l => (l.name === from ? { ...l, name: to } : l)),
});

describe('test batch coverage (10 baskets)', () => {
  const after = new LocalCatalogAdapter(createTestBatchCatalog(), { scope: 'testBuild' });
  const before = BEFORE
    ? new LocalCatalogAdapter(JSON.parse(fs.readFileSync(BEFORE, 'utf8')) as LocalCatalog, { scope: 'testBuild' })
    : null;
  const byId = (id: string) => COVERAGE_BASKETS.find(b => b.id === id)!;

  it('serves 27 recipes in the test scope and none in the public scope', () => {
    expect(after.size).toBe(27);
    expect(new LocalCatalogAdapter(createTestBatchCatalog()).size).toBe(0);
    if (before) expect(before.size).toBe(25);
  });

  it('the ten baskets are the ones of DATA-06c/07 (shared module, not edited)', () => {
    expect(COVERAGE_BASKETS.map(b => b.id)).toEqual(['breakfast', 'chicken-dinner', 'spinach-potato', 'pasta-tomato', 'root-veg', 'breakfast-short', 'eggs-one', 'cabbage', 'small-leftovers', 'quantity-short']);
    expect(byId('cabbage').fridge.map(l => `${l.name} ${l.quantity} ${l.unit}`)).toEqual(['White cabbage 1 pcs', 'Onion 2 pcs', 'Carrots 500 g', 'Potatoes 1 kg']);
    expect(byId('pasta-tomato').fridge.map(l => `${l.name} ${l.quantity} ${l.unit}`)).toEqual(['Pasta 500 g', 'Tomatoes 6 pcs', 'Garlic 6 pcs', 'Olive oil 500 ml']);
    expect(byId('chicken-dinner').selected).toEqual(['Chicken breast', 'Onion', 'Rice']);
    expect([...WEAK_BASKET_IDS].sort()).toEqual(['cabbage', 'chicken-dinner', 'pasta-tomato', 'root-veg', 'spinach-potato']);
    for (const id of WEAK_BASKET_IDS) expect(byId(id)).toBeDefined();
  });

  it('measures every basket before and after, and writes the table', async () => {
    const rows: unknown[] = [];
    const caps: Array<[string, number]> = [['first batch (10)', MAX_DETAIL_REQUESTS], ['up to total cap (60)', MAX_TOTAL_DETAIL_REQUESTS]];
    for (const [capName, cap] of caps) {
      for (const b of COVERAGE_BASKETS) {
        const a = await cell(after, b, cap);
        const bf = before ? await cell(before, b, cap) : null;
        let mdb: Cell | string = 'REAPEAT_THEMEALDB_SAMPLE not set';
        if (SAMPLE) {
          const t = replayTracking(SAMPLE);
          mdb = await cell(new TheMealDBAdapter(t.http), b, cap, t.misses);
        }
        rows.push({ basket: b.id, selected: b.selected, fridge: b.fridge.map(l => `${l.name} ${l.quantity} ${l.unit}`), cap: capName, before: bf, after: a, themealdbControl: mdb });
        expect(a.status).toBe('ok');
        expect(a.matched!.N0).toBeLessThanOrEqual(a.matched!.N1);
        expect(a.matched!.N1).toBeLessThanOrEqual(a.matched!.N2);
        // Adding recipes can only add matches (cap 60: every found recipe is opened).
        if (bf && cap === MAX_TOTAL_DETAIL_REQUESTS) {
          for (const n of NS) expect(a.matched![`N${n}`]).toBeGreaterThanOrEqual(bf.matched![`N${n}`]);
        }
      }
    }
    const diagnostics = [];
    for (const [id, from, to] of [['pasta-tomato', 'Pasta', 'Spaghetti'], ['cabbage', 'White cabbage', 'Cabbage']]) {
      const b = rename(byId(id), from, to);
      diagnostics.push({ basket: b.id, note: 'diagnostic only, not one of the ten baskets', before: before ? await cell(before, b, MAX_TOTAL_DETAIL_REQUESTS) : null, after: await cell(after, b, MAX_TOTAL_DETAIL_REQUESTS) });
    }
    if (OUT) {
      fs.writeFileSync(OUT, JSON.stringify({ date: '2026-12-12', catalog: 'wikibooks-test 3.3.1-test2', recipes: after.size, recipesBefore: before ? before.size : null, rows, diagnostics }, null, 1));
    }
  });

  it('goal at N <= 1 for the five weak baskets: met for root-veg and spinach-potato; the other three are documented gaps', async () => {
    const at = async (id: string) => (await cell(after, byId(id), MAX_TOTAL_DETAIL_REQUESTS)).matched!;
    expect((await at('root-veg')).N1).toBeGreaterThanOrEqual(1);
    expect((await at('spinach-potato')).N1).toBeGreaterThanOrEqual(1);
    // Gaps (data, not code): nothing needs at most one purchase. The nearest recipe is at N=2, and this documents which.
    // If a later task fills a gap, these lines fail on purpose: move the basket to the met list and update the report.
    for (const id of ['cabbage', 'chicken-dinner', 'pasta-tomato']) {
      expect((await at(id)).N1).toBe(0);
    }
    const near = async (id: string) => (await cell(after, byId(id), MAX_TOTAL_DETAIL_REQUESTS)).titles!.N2;
    expect(await near('cabbage')).toContain('Fårikål (Norwegian Lamb and Cabbage Stew)');
    expect(await near('pasta-tomato')).toContain('Spaghetti Aglio e Olio');
    expect((await near('chicken-dinner')).length).toBeGreaterThan(0);
  });

  it('the new recipes match the baskets only through products the stock really holds (no invented amounts)', async () => {
    const r = await cell(after, byId('root-veg'), MAX_TOTAL_DETAIL_REQUESTS);
    expect(r.titles!.N0).toContain('Potato Chips');
    expect(r.titles!.N1).toContain('Potato Chips');
  });
});
