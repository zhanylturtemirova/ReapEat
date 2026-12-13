/**
 * Reproducible comparison of the local catalog adapter and the existing TheMealDB adapter on the
 * same baskets and N = 0, 1, 2, through the app's real search (searchBySelectedNames, default caps)
 * and match(). Runs ONLY when REAPEAT_COMPARISON_CATALOG points to a comparison catalog file
 * (research folder, never part of the app); otherwise the suite is skipped.
 *
 * - Local: the machine-passed Wikibooks drafts of catalog v3. Their entries say admitted: false; they
 *   are treated as servable IN MEMORY for this measurement only. This is not an admission and the
 *   file is not shipped.
 * - TheMealDB: the recorded fixtures (2 filter lists, 3 recipe lookups). It is NOT the live service:
 *   any other name returns "no meals", and the detail list is cut to the 3 recorded recipes. Counts for
 *   TheMealDB therefore measure the fixtures, not the service.
 * Network is mocked to throw for the local runs; speed is in-process time, not network time.
 * - TheMealDB control sample (optional, REAPEAT_THEMEALDB_SAMPLE): live responses recorded once with the
 *   development key for exactly the requests the app makes, replayed through the real adapter with the same
 *   budgets (10 and 60 opened) and the same N rules. A snapshot of one day, not the live service.
 * - DATA-07 (2026-12-09): three more baskets (cabbage, small-leftovers, quantity-short) for the local catalog,
 *   the control sample and the 27 pilot candidates (candidates.json, in memory only, "candidates, not admitted").
 *   A search or lookup the control sample does not hold is recorded as "not in control sample"; the replay never
 *   calls the network and never counts such a cell as zero matches.
 * Results: JSON at REAPEAT_COMPARISON_OUT.
 */
import axios from 'axios';
import { LocalCatalog, LocalCatalogAdapter } from '../src/integrations/recipes/LocalCatalogAdapter';
import { RecipeProviderAdapter } from '../src/integrations/recipes/RecipeProviderAdapter';
import { searchBySelectedNames } from '../src/integrations/recipes/searchBySelection';
import { MAX_DETAIL_REQUESTS, MAX_SEARCH_REQUESTS, MAX_TOTAL_DETAIL_REQUESTS } from '../src/integrations/recipes/RecipeProviderAdapter';
import { availableLots, familyOf, match } from '../src/domain/recipeMatching';
import { normalizeIngredientName } from '../src/domain/ingredientName';
import { createSavedRecipesService } from '../src/storage/SavedRecipesService';
import { createFakeSavedRecipesDb } from '../src/testSupport/fakeSavedRecipesDb';
import { createFixtureProvider } from '../src/testSupport/fixtureRecipes';
import { HttpClient, TheMealDBAdapter } from '../src/integrations/recipes/TheMealDBAdapter';
import { Ingredient, Recipe, RecipeMatchResult } from '../src/types';

declare const process: { env: Record<string, string | undefined> };
const fs = require('fs');
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(() => { throw new Error('network must not be used'); }) } }));

const CATALOG = process.env.REAPEAT_COMPARISON_CATALOG;
const OUT = process.env.REAPEAT_COMPARISON_OUT;
/** Folder recorded by reapeat-catalog-research/themealdb-control-2026-12-07/record.py (development key, not published). */
const SAMPLE = process.env.REAPEAT_THEMEALDB_SAMPLE;

/** Replays the recorded sample through the REAL TheMealDBAdapter. An unrecorded request fails loudly. */
function replayHttp(dir: string): HttpClient {
  return {
    async get(url: string, config?: { params?: { i?: string } }) {
      const i = String(config?.params?.i ?? '');
      const kind = url.endsWith('filter.php') ? 'filter' : 'lookup';
      const file = `${dir}/${kind}/${i}.json`;
      if (!fs.existsSync(file)) throw new Error(`not recorded: ${kind} ${i}`);
      return { status: 200, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
    },
  } as unknown as HttpClient;
}
/**
 * Same replay, but an unrecorded request does not fail the run: it is remembered in `misses` and answered with a
 * rejection (the adapter turns it into its normal failure). The caller then reports the cell as "not in control sample".
 * Nothing here touches the network.
 */
function replayHttpTracking(dir: string): { http: HttpClient; misses: string[] } {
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
const NOW = new Date(2026, 11, 7, 12);
const lot = (id: string, name: string, quantity: number, unit: string): Ingredient => ({
  id, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false,
});
const BASKETS: Array<{ id: string; selected: string[]; fridge: Ingredient[] }> = [
  { id: 'breakfast', selected: ['Eggs', 'Milk', 'Flour'], fridge: [lot('b1', 'Eggs', 6, 'pcs'), lot('b2', 'Milk', 1, 'l'), lot('b3', 'Flour', 1, 'kg'), lot('b4', 'Butter', 250, 'g')] },
  { id: 'chicken-dinner', selected: ['Chicken breast', 'Onion', 'Rice'], fridge: [lot('c1', 'Chicken breast', 4, 'pcs'), lot('c2', 'Onion', 3, 'pcs'), lot('c3', 'Rice', 1, 'kg'), lot('c4', 'Garlic', 6, 'pcs'), lot('c5', 'Potatoes', 1, 'kg')] },
  { id: 'spinach-potato', selected: ['Spinach', 'Potatoes'], fridge: [lot('s1', 'Spinach', 300, 'g'), lot('s2', 'Potatoes', 1, 'kg'), lot('s3', 'Onion', 2, 'pcs'), lot('s4', 'Cheese', 200, 'g')] },
  { id: 'pasta-tomato', selected: ['Pasta', 'Tomatoes', 'Garlic'], fridge: [lot('p1', 'Pasta', 500, 'g'), lot('p2', 'Tomatoes', 6, 'pcs'), lot('p3', 'Garlic', 6, 'pcs'), lot('p4', 'Olive oil', 500, 'ml')] },
  { id: 'root-veg', selected: ['Potatoes', 'Carrots', 'Onion'], fridge: [lot('r1', 'Potatoes', 2, 'kg'), lot('r2', 'Carrots', 1, 'kg'), lot('r3', 'Onion', 3, 'pcs')] },
];
const NS = [0, 1, 2];
/** Shortage baskets (DATA-06c): the stock is deliberately small so many lines come out "short". */
const SHORT_BASKETS: Array<{ id: string; selected: string[]; fridge: Ingredient[] }> = [
  { id: 'breakfast-short', selected: ['Eggs', 'Milk', 'Flour'], fridge: [lot('x1', 'Eggs', 1, 'pcs'), lot('x2', 'Milk', 200, 'ml'), lot('x3', 'Flour', 100, 'g'), lot('x4', 'Butter', 50, 'g')] },
  { id: 'eggs-one', selected: ['Eggs', 'Milk', 'Flour'], fridge: [lot('y1', 'Eggs', 1, 'pcs'), lot('y2', 'Milk', 1, 'l'), lot('y3', 'Flour', 1, 'kg')] },
];
/** N used to look at EVERY line of the opened recipes: nothing is filtered out, each recipe once. */
const ALL_N = 1000000;
/** DATA-07 baskets (2026-12-09). Only the first 3 selected names are searched (MAX_SEARCH_REQUESTS). */
const EXTRA_BASKETS: Array<{ id: string; selected: string[]; fridge: Ingredient[] }> = [
  { id: 'cabbage', selected: ['White cabbage', 'Onion', 'Carrots', 'Potatoes'], fridge: [lot('k1', 'White cabbage', 1, 'pcs'), lot('k2', 'Onion', 2, 'pcs'), lot('k3', 'Carrots', 500, 'g'), lot('k4', 'Potatoes', 1, 'kg')] },
  { id: 'small-leftovers', selected: ['Eggs', 'Rice', 'Onion', 'Tomatoes', 'Cheese'], fridge: [lot('l1', 'Eggs', 2, 'pcs'), lot('l2', 'Rice', 150, 'g'), lot('l3', 'Onion', 1, 'pcs'), lot('l4', 'Tomatoes', 2, 'pcs'), lot('l5', 'Cheese', 50, 'g')] },
  { id: 'quantity-short', selected: ['Eggs', 'Pasta', 'Rice', 'Potatoes', 'Milk'], fridge: [lot('q1', 'Eggs', 1, 'pcs'), lot('q2', 'Pasta', 100, 'g'), lot('q3', 'Rice', 100, 'g'), lot('q4', 'Potatoes', 200, 'g'), lot('q5', 'Milk', 100, 'ml')] },
];

function lineStats(results: RecipeMatchResult[]) {
  const s = { lines: 0, ok: 0, missing: 0, short: 0, quantityNotVerified: 0, pantry: 0 };
  for (const r of results) for (const l of r.lines) { s.lines += 1; s[l.state] += 1; }
  return s;
}

async function run(source: string, adapter: RecipeProviderAdapter, maxDetailRequests: number = MAX_DETAIL_REQUESTS) {
  const caps = { maxSearchRequests: MAX_SEARCH_REQUESTS, maxDetailRequests };
  const rows: unknown[] = [];
  for (const b of BASKETS) {
    let search;
    let error: string | null = null;
    const t0 = Date.now();
    try { search = await searchBySelectedNames(adapter, b.selected, caps); } catch (e) { error = String((e as Error).name || e); }
    const searchMs = Date.now() - t0;
    // Median of 5 more runs (in-process time; no network for either source here).
    const times: number[] = [];
    for (let k = 0; k < 5 && !error; k++) { const t = Date.now(); await searchBySelectedNames(adapter, b.selected, caps); times.push(Date.now() - t); }
    times.sort((x, y) => x - y);
    const recipes = search ? search.candidates.map(c => c.recipe) : [];
    const allLines = recipes.flatMap(r => r.ingredients);
    const composition = { recipes: recipes.length, lines: allLines.length, noUsableQuantity: allLines.filter(l => l.quantity === null).length,
      optionalLines: allLines.filter(l => l.optional === true).length, withImageURL: recipes.filter(r => r.imageURL !== null).length };
    for (const n of NS) {
      const t1 = Date.now();
      const out = match(recipes, b.fridge, { thresholdN: n, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, NOW);
      rows.push({
        source, basket: b.id, n, error, searchedNames: search?.searchedNames ?? [], opened: recipes.length,
        foundBeforeCap: search ? recipes.length + search.skippedCandidateCount : 0, capped: search?.capped ?? false,
        matched: out.length, empty: out.length === 0, missingCounts: out.map(r => r.missingCount),
        lineStates: lineStats(out), ids: out.map(r => r.recipe.id),
        shortages: out.slice(0, 6).map(r => ({ id: r.recipe.id, missingCount: r.missingCount, lines: r.lines.filter(l => l.state !== 'ok' && l.state !== 'pantry').map(l => `${l.state}: ${l.ingredient.measureText ?? l.ingredient.name}`) })), titles: out.slice(0, 5).map(r => r.recipe.title), searchMs, searchMedianMs: times.length ? times[2] : null, matchMs: Date.now() - t1, maxDetailRequests, composition,
      });
    }
  }
  return rows;
}

/**
 * Line metrics over ALL opened recipes (match at ALL_N, so no recipe is dropped and each counts once).
 * Line states are exclusive: optional first (a position all of whose lines say "optional"), then the
 * matcher state. comparable = the main unit or a stated equivalent is in a unit family the stock of that
 * product has (availableLots, same name normalisation as match()).
 */
function analyse(source: string, recipes: Recipe[], b: { id: string; fridge: Ingredient[]; selected: string[] }, maxDetailRequests: number) {
  const stockFamilies = new Map<string, Set<string>>();
  for (const l of availableLots(b.fridge, NOW)) {
    const k = normalizeIngredientName(l.name);
    stockFamilies.set(k, (stockFamilies.get(k) ?? new Set()).add(familyOf(l.unit).key));
  }
  const all = match(recipes, b.fridge, { thresholdN: ALL_N, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, NOW);
  const states = { enough: 0, short: 0, missing: 0, unverifiedNoQuantity: 0, unverifiedUnitNotComparable: 0, pantry: 0, optional: 0 };
  let lines = 0, parsed = 0, comparable = 0, usedEquivalentLines = 0, equivalentLines = 0;
  const shortLines: unknown[] = [];
  const unitNotComparableSamples: unknown[] = [];
  let positionInvariantViolations = 0;
  for (const r of all) {
    const shortPositions = new Set<string>();
    for (const l of r.lines) {
      lines += 1;
      const ing = l.ingredient;
      const hasEq = (ing.equivalents ?? []).length > 0;
      if (hasEq) equivalentLines += 1;
      if ((ing.quantity !== null && ing.unit !== '') || hasEq) parsed += 1;
      const fams = stockFamilies.get(normalizeIngredientName(ing.name));
      if (fams && ((ing.quantity !== null && fams.has(familyOf(ing.unit).key)) || (ing.equivalents ?? []).some(e => fams.has(familyOf(e.unit).key)))) comparable += 1;
      if (l.usedEquivalent) usedEquivalentLines += 1;
      if (l.optional) states.optional += 1;
      else if (l.state === 'ok') states.enough += 1;
      else if (l.state === 'short') states.short += 1;
      else if (l.state === 'missing') states.missing += 1;
      else if (l.state === 'pantry') states.pantry += 1;
      else if (l.unverifiedReason === 'noQuantity') states.unverifiedNoQuantity += 1;
      else states.unverifiedUnitNotComparable += 1;
      if (l.state === 'quantityNotVerified' && l.unverifiedReason === 'unitNotComparable') {
        unitNotComparableSamples.push({ recipeId: r.recipe.id, line: ing.measureText ?? null, name: ing.name, quantity: ing.quantity, unit: ing.unit, equivalents: ing.equivalents ?? [], stockUnits: l.stockUnits ?? [] });
      }
      if (l.state === 'short' || l.state === 'missing') if (!l.optional) shortPositions.add(normalizeIngredientName(ing.name) || ing.name);
      if (l.state === 'short') {
        const key = normalizeIngredientName(ing.name);
        const sf = r.shortfalls.filter(f => normalizeIngredientName(f.ingredientName) === key);
        shortLines.push({
          recipeId: r.recipe.id, title: r.recipe.title, position: key, optional: l.optional, positionMissingCount: r.missingCount,
          line: ing.measureText ?? null, name: ing.name, lineQuantity: ing.quantity, lineUnit: ing.unit, equivalents: ing.equivalents ?? [],
          usedEquivalent: l.usedEquivalent === true, comparedWith: l.comparedWith ?? null,
          position_needed: sf.map(f => f.needed), position_have: sf.map(f => f.available), position_shortfall: sf.map(f => f.needed - f.available), unit: sf.map(f => f.unit),
        });
      }
    }
    // N counts distinct positions once: missingCount must equal the distinct required short/missing positions.
    if (shortPositions.size !== r.missingCount) positionInvariantViolations += 1;
  }
  return { source, basket: b.id, maxDetailRequests, opened: recipes.length, recipesMeasured: all.length, linesTotal: lines,
    linesWithParsedMeasure: parsed, linesComparableWithStock: comparable, equivalentLines, linesUsingEquivalent: usedEquivalentLines,
    states, positionInvariantViolations, shortLines, unitNotComparableSamples };
}

async function runMetrics(source: string, adapter: RecipeProviderAdapter, maxDetailRequests: number, baskets: typeof BASKETS) {
  const caps = { maxSearchRequests: MAX_SEARCH_REQUESTS, maxDetailRequests };
  const out: ReturnType<typeof analyse>[] = [];
  const rows: unknown[] = [];
  for (const b of baskets) {
    const search = await searchBySelectedNames(adapter, b.selected, caps);
    const recipes = search.candidates.map(c => c.recipe);
    out.push(analyse(source, recipes, b, maxDetailRequests));
    for (const n of NS) {
      const m = match(recipes, b.fridge, { thresholdN: n, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, NOW);
      rows.push({ source, basket: b.id, n, opened: recipes.length, matched: m.length, maxDetailRequests });
    }
  }
  return { out, rows };
}

/** Positions whose total shortfall adds up two or more recipe lines (IngredientShortfall.parts). Checked arithmetic: sum(parts) = needed. */
function multiLineTotals(recipes: Recipe[], b: { fridge: Ingredient[]; selected: string[] }) {
  const all = match(recipes, b.fridge, { thresholdN: ALL_N, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, NOW);
  const out: unknown[] = [];
  for (const r of all) {
    for (const f of r.shortfalls) {
      if (f.parts && f.parts.length > 1) {
        const sum = f.parts.reduce((x, y) => x + y, 0);
        out.push({ recipeId: r.recipe.id, title: r.recipe.title, position: f.ingredientName, parts: f.parts, needed: f.needed, available: f.available, unit: f.unit,
          shortBy: f.needed - f.available, partsSumEqualsNeeded: Math.abs(sum - f.needed) < 1e-9,
          lines: r.recipe.ingredients.filter(l => normalizeIngredientName(l.name) === normalizeIngredientName(f.ingredientName)).map(l => l.measureText ?? `${l.quantity} ${l.unit}`) });
      }
    }
  }
  return out;
}

type Basket = { id: string; selected: string[]; fridge: Ingredient[] };
/**
 * One source, one cap, one basket. `misses` is filled by a tracking replay (control sample only). When it is not
 * empty the cell is "not in control sample": no counts are reported, so a missing recording can never look like
 * "0 recipes matched".
 */
async function extraCell(source: string, adapter: RecipeProviderAdapter, cap: number, b: Basket, misses: string[] = []) {
  const caps = { maxSearchRequests: MAX_SEARCH_REQUESTS, maxDetailRequests: cap };
  let search;
  let error: string | null = null;
  try { search = await searchBySelectedNames(adapter, b.selected, caps); } catch (e) { error = String((e as Error).name || e); }
  const searchedNames = b.selected.slice(0, MAX_SEARCH_REQUESTS);
  if (misses.length > 0) {
    return { source, basket: b.id, cap, status: 'not in control sample', searchedNames, notInSample: [...new Set(misses)] };
  }
  if (error || !search) return { source, basket: b.id, cap, status: 'error', error, searchedNames };
  const recipes = search.candidates.map(c => c.recipe);
  const matched: Record<string, number> = {};
  for (const n of NS) matched[`N${n}`] = match(recipes, b.fridge, { thresholdN: n, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, NOW).length;
  const a = analyse(source, recipes, b, cap);
  const totals = multiLineTotals(recipes, b);
  return { source, basket: b.id, cap, status: 'ok', searchedNames, opened: recipes.length,
    foundBeforeCap: recipes.length + search.skippedCandidateCount, matched,
    linesTotal: a.linesTotal, linesWithParsedMeasure: a.linesWithParsedMeasure, linesComparableWithStock: a.linesComparableWithStock,
    states: a.states, positionInvariantViolations: a.positionInvariantViolations, multiLineTotals: totals, shortLines: a.shortLines };
}

async function extraRun(label: string, make: () => { adapter: RecipeProviderAdapter; misses?: string[] }, baskets: Basket[]) {
  const cells: Array<Awaited<ReturnType<typeof extraCell>>> = [];
  for (const [capName, cap] of [['first batch (10)', MAX_DETAIL_REQUESTS], ['up to app total cap (60)', MAX_TOTAL_DETAIL_REQUESTS]] as Array<[string, number]>) {
    for (const b of baskets) {
      const m = make();
      cells.push(await extraCell(`${label} ${capName}`, m.adapter, cap, b, m.misses));
    }
  }
  return cells;
}

const suite = CATALOG ? describe : describe.skip;
suite('source comparison (research only)', () => {
  it('runs both sources on the same baskets and writes the results', async () => {
    const file = JSON.parse(fs.readFileSync(CATALOG as string, 'utf8')) as LocalCatalog & { comparisonOnly?: boolean };
    expect(file.comparisonOnly).toBe(true);
    expect(file.entries.every(e => e.admitted === false)).toBe(true);
    // In memory only: served for the measurement; the file keeps admitted: false.
    const local = new LocalCatalogAdapter({ ...file, entries: file.entries.map(e => ({ ...e, admitted: true })) });
    const fx = createFixtureProvider();
    const localRows = await run('local-v3 first batch (10)', local);
    const localRows60 = await run('local-v3 up to app total cap (60)', local, MAX_TOTAL_DETAIL_REQUESTS);
    const mealdbRows = await run('themealdb-fixtures (3 recipes, not representative)', fx.adapter);
    const sampleRows = SAMPLE
      ? [...(await run('themealdb-sample first batch (10)', new TheMealDBAdapter(replayHttp(SAMPLE)))),
         ...(await run('themealdb-sample up to app total cap (60)', new TheMealDBAdapter(replayHttp(SAMPLE)), MAX_TOTAL_DETAIL_REQUESTS))]
      : [];
    if (SAMPLE) expect((sampleRows as Array<{ error: string | null }>).every(r => r.error === null)).toBe(true);
    // Offline: local search with network failing; TheMealDB fixtures with network failing.
    (axios.get as jest.Mock).mockClear();
    const offlineLocal = await searchBySelectedNames(local, ['Eggs']).then(r => ({ ok: true, opened: r.candidates.length }), e => ({ ok: false, error: String(e) }));
    expect((axios.get as jest.Mock)).not.toHaveBeenCalled();
    fx.failWith = 'network';
    const offlineMealdb = await searchBySelectedNames(fx.adapter, ['Spinach']).then(r => ({ ok: true, opened: r.candidates.length }), e => ({ ok: false, error: (e as Error).name }));
    fx.failWith = null;
    // Saved copy read back with no network, for one recipe of each source.
    const fake = createFakeSavedRecipesDb();
    const svc = createSavedRecipesService(async () => fake.db);
    const firstLocal = (await searchBySelectedNames(local, ['Eggs'])).candidates[0].recipe;
    const firstMeal = (await searchBySelectedNames(fx.adapter, ['Spinach'])).candidates[0].recipe;
    await svc.save(firstLocal); await svc.save(firstMeal);
    fx.failWith = 'network';
    const list = await createSavedRecipesService(async () => fake.db).list();
    const savedLocal = list.recipes.find(r => r.key === firstLocal.id)!.recipe;
    const savedMeal = list.recipes.find(r => r.recipe.id === firstMeal.id)!.recipe;
    const offline = {
      localSearchWithoutNetwork: offlineLocal, mealdbSearchWithoutNetwork: offlineMealdb,
      savedReadWithoutNetwork: list.unreadable === 0 && list.recipes.length === 2,
      localSavedKeepsSourceVersionAndLicence: savedLocal.attribution?.sourceVersion !== undefined && savedLocal.attribution?.textLicense === 'CC BY-SA 4.0',
      localSavedSource: { sourceName: savedLocal.sourceName, sourceURL: savedLocal.sourceURL, version: savedLocal.attribution?.sourceVersion },
      mealdbSavedSource: { sourceName: savedMeal.sourceName, sourceURL: savedMeal.sourceURL },
    };
    expect(offline.savedReadWithoutNetwork).toBe(true);
    expect(offline.localSavedKeepsSourceVersionAndLicence).toBe(true);
    expect(offlineLocal.ok).toBe(true);
    expect(offlineMealdb.ok).toBe(false);
    // DATA-06c: line metrics on all baskets and the two shortage baskets, for both sources, caps 10 and 60.
    const metricInputs: Array<[string, RecipeProviderAdapter, number]> = [
      ['local first batch (10)', local, MAX_DETAIL_REQUESTS], ['local up to app total cap (60)', local, MAX_TOTAL_DETAIL_REQUESTS],
    ];
    if (SAMPLE) {
      metricInputs.push(['themealdb-sample first batch (10)', new TheMealDBAdapter(replayHttp(SAMPLE)), MAX_DETAIL_REQUESTS],
        ['themealdb-sample up to app total cap (60)', new TheMealDBAdapter(replayHttp(SAMPLE)), MAX_TOTAL_DETAIL_REQUESTS]);
    }
    const lineMetrics: ReturnType<typeof analyse>[] = [];
    const shortageRows: unknown[] = [];
    for (const [name, adapter, cap] of metricInputs) {
      const a = await runMetrics(name, adapter, cap, [...BASKETS, ...SHORT_BASKETS]);
      lineMetrics.push(...a.out);
      shortageRows.push(...a.rows.filter(r => SHORT_BASKETS.some(b => b.id === (r as { basket: string }).basket)));
    }
    expect(lineMetrics.every(m => m.positionInvariantViolations === 0)).toBe(true);
    // DATA-07: new baskets for three sources. Local and candidates use the in-memory catalog; the sample is replayed offline.
    const candidatesPath = process.env.REAPEAT_PILOT_CANDIDATES ?? `${(CATALOG as string).replace(/\/v3-draft\/[^/]*$/, '')}/data06d-pilot/candidates.json`;
    let candidatesSource: unknown = 'candidates.json not found: third source not run';
    let candidateAdapter: LocalCatalogAdapter | null = null;
    if (fs.existsSync(candidatesPath)) {
      const cdoc = JSON.parse(fs.readFileSync(candidatesPath, 'utf8')) as { candidates: Array<{ id: string }> };
      // candidates.json lists ids ("wikibooks:462086") and facts; the recipes are the machine-passed drafts of the comparison catalog.
      const wanted = new Set(cdoc.candidates.map(c => `wikibooks-v3:${c.id.split(':')[1]}`));
      const picked = file.entries.filter(e => wanted.has(e.recipe.id));
      expect(picked.length).toBe(cdoc.candidates.length);
      candidateAdapter = new LocalCatalogAdapter({ ...file, entries: picked.map(e => ({ ...e, admitted: true })) });
      candidatesSource = { file: 'data06d-pilot/candidates.json', recipes: picked.length, label: 'candidates, not admitted: in memory only, admitted stays false in every file' };
    }
    const ALL_BASKETS_FOR_CANDIDATES = [...BASKETS, ...SHORT_BASKETS, ...EXTRA_BASKETS];
    const extra = {
      note: 'DATA-07. Cap 10 = first batch, cap 60 = after "Check more" up to the app total cap. A cell "not in control sample" means the recorded sample lacks a search or recipe lookup this basket needs (no network was used); it is NOT zero matches.',
      baskets: EXTRA_BASKETS.map(b => ({ id: b.id, selected: b.selected, searched: b.selected.slice(0, MAX_SEARCH_REQUESTS), fridge: b.fridge.map(l => `${l.name} ${l.quantity} ${l.unit}`) })),
      candidatesSource,
      local: await extraRun('local-v3', () => ({ adapter: local }), EXTRA_BASKETS),
      themealdbSample: SAMPLE ? await extraRun('themealdb-sample', () => { const t = replayHttpTracking(SAMPLE); return { adapter: new TheMealDBAdapter(t.http), misses: t.misses }; }, EXTRA_BASKETS) : 'REAPEAT_THEMEALDB_SAMPLE not set',
      candidates: candidateAdapter ? await extraRun('candidates-not-admitted', () => ({ adapter: candidateAdapter as LocalCatalogAdapter }), ALL_BASKETS_FOR_CANDIDATES) : candidatesSource,
    };
    for (const c of [...extra.local, ...(Array.isArray(extra.themealdbSample) ? extra.themealdbSample : []), ...(Array.isArray(extra.candidates) ? extra.candidates : [])]) {
      expect(['ok', 'not in control sample']).toContain(c.status);
      if (c.status === 'ok') expect(c.positionInvariantViolations).toBe(0);
    }
    expect((axios.get as jest.Mock)).not.toHaveBeenCalled();
    if (Array.isArray(extra.themealdbSample)) expect(extra.themealdbSample.some(c => c.source.includes('themealdb') && c.basket === 'cabbage' && c.status === 'not in control sample')).toBe(true);
    const result = { date: '2026-12-09', extraBaskets: extra, localRecipes: local.size, baskets: BASKETS.map(b => ({ id: b.id, selected: b.selected, fridge: b.fridge.map(l => `${l.name} ${l.quantity} ${l.unit}`) })),
      ns: NS, sample: SAMPLE ?? null, rows: [...localRows, ...localRows60, ...sampleRows, ...mealdbRows], offline,
      shortBaskets: SHORT_BASKETS.map(b => ({ id: b.id, selected: b.selected, fridge: b.fridge.map(l => `${l.name} ${l.quantity} ${l.unit}`) })),
      lineMetricsNote: `Computed over all opened recipes (match at N=${ALL_N}, each recipe once). States are exclusive: optional first, then the matcher state.`,
      lineMetrics, shortageRows };
    if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
    expect(localRows.length).toBe(BASKETS.length * NS.length);
  }, 60000);
});
