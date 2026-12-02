/**
 * Live end-to-end run of TheMealDBAdapter + searchBySelectedNames + match() from the Mac.
 *   node scripts/liveRecipeSearch.js
 * Not part of the app bundle. Uses the real network (TheMealDB free key, about 15 requests).
 * The inventory below is an inventory-shaped TEST INPUT, not the user's fridge.
 * This is a Mac result: not Jest, not the simulator, not a device.
 */
const path = require('path');
const Module = require('module');
const babel = require('@babel/core');

// Minimal TypeScript loader: compile .ts files on require with the app's Babel preset.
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
const { searchBySelectedNames } = src(
  'integrations/recipes/searchBySelection.ts',
);
const { match } = src('domain/recipeMatching.ts');

const now = new Date();
const day = offset =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
let n = 0;
const lot = (
  name,
  quantity,
  unit,
  dateType = 'unknown',
  expiryDate = null,
) => ({
  id: `live-${++n}`,
  name,
  quantity,
  unit,
  dateType,
  expiryDate,
  manufactureDate: null,
  isSample: false,
});

const inventory = [
  lot('Spinach', 200, 'g', 'useby', day(1)),
  lot('Chicken breast', 2, 'pcs', 'useby', day(0)),
  lot('Potatoes', 800, 'g'),
  lot('Onions', 3, 'pcs'),
  lot('Cream', 250, 'ml', 'bestbefore', day(5)),
  lot('Milk', 500, 'ml', 'useby', day(-2)), // expired Use by: must be ignored
];

async function main() {
  const adapter = new TheMealDBAdapter();
  const selected = ['spinach', 'chicken_breast'];
  const t0 = Date.now();
  const res = await searchBySelectedNames(adapter, selected);
  console.log('searched:', res.searchedNames.join(', '));
  console.log(
    `candidates fetched in full: ${res.candidates.length}; skipped by detail cap: ${res.skippedCandidateCount}; skipped names: ${res.skippedNames.length}; capped: ${res.capped}`,
  );
  console.log(`elapsed ${Date.now() - t0} ms`);
  console.log(
    'top candidates:',
    res.candidates
      .slice(0, 4)
      .map(c => `${c.recipe.title} [${c.matchedNames.join('+')}]`)
      .join(' | '),
  );

  const recipes = res.candidates.map(c => c.recipe);
  for (const thresholdN of [0, 3, 10]) {
    const out = match(
      recipes,
      inventory,
      {
        thresholdN,
        pantryEnabled: true,
        allergyFilter: [],
        selectedNames: selected,
      },
      now,
    );
    console.log(
      `\nN=${thresholdN}: ${out.length} of ${recipes.length} recipes pass`,
    );
    for (const r of out.slice(0, 3)) {
      const unverified = r.lines.filter(
        l => l.state === 'quantityNotVerified',
      ).length;
      console.log(
        `  - ${r.recipe.title} | used ${
          r.usedSelectedNames.join('+') || '-'
        } | missing ${r.missingCount} | shortfalls ${
          r.shortfalls
            .map(s => `${s.ingredientName} ${s.needed}/${s.available}${s.unit}`)
            .join(', ') || '-'
        } | unverified lines ${unverified} | allergenIncomplete ${
          r.allergenIncomplete
        }`,
      );
      console.log(`    source: ${r.recipe.sourceName} ${r.recipe.sourceURL}`);
    }
  }

  const sample = recipes[0];
  if (sample) {
    console.log(
      '\nsample recipe:',
      sample.title,
      '| servings',
      sample.servings,
      '| time',
      sample.cookingTimeMinutes,
    );
    console.log(
      '  youtube:',
      sample.youtubeURL,
      '| steps:',
      sample.steps.length,
    );
    console.log(
      '  measures:',
      sample.ingredients
        .slice(0, 6)
        .map(
          i =>
            `${i.name}=${JSON.stringify(i.measureText)}→${i.quantity}${i.unit}`,
        )
        .join('; '),
    );
    const page = `https://www.themealdb.com/meal/${sample.id}`;
    const r = await fetch(page, { method: 'GET', redirect: 'follow' });
    console.log(`  fallback page ${page} -> HTTP ${r.status}`);
  }
}

main().catch(e => {
  console.error('FAILED:', e.name, e.message);
  process.exit(1);
});
