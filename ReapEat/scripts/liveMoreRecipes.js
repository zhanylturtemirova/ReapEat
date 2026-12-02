/**
 * Live run of batched opening from the Mac (Milk only, first search plus 2 "Check more" batches).
 *   node scripts/liveMoreRecipes.js
 * Uses the real TheMealDB free key: 1 search + 30 lookups, sequential. Not part of the app bundle.
 * It runs the same integration functions the hook uses (rankBySelectedNames, openRankedSlice,
 * nextBatchSizeFor logic) and match(); it does not render React. Mac result, not a device.
 * The inventory is a TEST INPUT: Milk 500 ml only.
 */
const path = require('path');
const Module = require('module');
const babel = require('@babel/core');

Module._extensions['.ts'] = function (module_, filename) {
  const out = babel.transformFileSync(filename, {
    babelrc: false,
    configFile: false,
    presets: ['module:@react-native/babel-preset'],
  });
  module_._compile(out.code, filename);
};

const src = p => require(path.join(__dirname, '..', 'src', p));
const { TheMealDBAdapter } = src('integrations/recipes/TheMealDBAdapter.ts');
const { rankBySelectedNames, openRankedSlice } = src(
  'integrations/recipes/searchBySelection.ts',
);
const { MAX_DETAIL_REQUESTS, MAX_TOTAL_DETAIL_REQUESTS } = src(
  'integrations/recipes/RecipeProviderAdapter.ts',
);
const { match } = src('domain/recipeMatching.ts');

const now = new Date();
const inventory = [
  {
    id: 'live-milk',
    name: 'Milk',
    quantity: 500,
    unit: 'ml',
    dateType: 'unknown',
    expiryDate: null,
    manufactureDate: null,
    isSample: false,
  },
];

let requests = { search: 0, detail: 0 };
const real = new TheMealDBAdapter();
const adapter = {
  searchByIngredient: n => {
    requests.search += 1;
    return real.searchByIngredient(n);
  },
  getRecipeDetail: id => {
    requests.detail += 1;
    return real.getRecipeDetail(id);
  },
};

const passAt = (opened, n) =>
  match(
    opened.map(c => c.recipe),
    inventory,
    {
      thresholdN: n,
      pantryEnabled: true,
      allergyFilter: [],
      selectedNames: ['Milk'],
    },
    now,
  ).length;

async function main() {
  const opened = [];
  const report = (label, ms) => {
    console.log(
      `${label}: requests so far search=${requests.search} detail=${
        requests.detail
      } | opened ${opened.length} | batch time ${ms} ms | pass N=2: ${passAt(
        opened,
        2,
      )}, N=4: ${passAt(opened, 4)}, N=6: ${passAt(opened, 6)}`,
    );
  };
  let t = Date.now();
  const found = await rankBySelectedNames(adapter, ['Milk']);
  const first = await openRankedSlice(
    adapter,
    found.ranked,
    0,
    MAX_DETAIL_REQUESTS,
  );
  if (first.error) throw first.error;
  opened.push(...first.candidates);
  console.log(`total found for Milk: ${found.ranked.length}`);
  report('first search', Date.now() - t);
  for (let b = 1; b <= 2; b++) {
    t = Date.now();
    const size = Math.min(
      MAX_DETAIL_REQUESTS,
      Math.min(found.ranked.length, MAX_TOTAL_DETAIL_REQUESTS) - opened.length,
    );
    const slice = await openRankedSlice(
      adapter,
      found.ranked,
      opened.length,
      size,
    );
    opened.push(...slice.candidates);
    if (slice.error) console.log('batch error:', slice.error.message);
    report(`loadMore ${b}`, Date.now() - t);
  }
  const ids = new Set(opened.map(c => c.recipe.id));
  console.log(`distinct opened ids: ${ids.size}`);
}

main().catch(e => {
  console.error('FAILED:', e.name, e.message);
  process.exit(1);
});
