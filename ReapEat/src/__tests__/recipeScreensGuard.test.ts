/**
 * Guard (R28.1): screens and components never call a recipe provider or axios. The hook is the
 * only place that knows the default adapter. Searching must not reach the storage layer, so it
 * cannot write to the Inventory (R28.9).
 */
export {}; // makes this file a module, so its names do not clash with dateRulesGuard
// @types/node is not installed, so Node modules are loaded untyped (no dependency added).
declare const __dirname: string;
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '..');
const read = (rel: string): string =>
  fs.readFileSync(path.join(SRC, rel), 'utf8');
const listTsx = (dir: string): string[] =>
  fs
    .readdirSync(path.join(SRC, dir))
    .filter((f: string) => /\.tsx?$/.test(f))
    .map((f: string) => path.join(dir, f));

describe('recipe screens guard', () => {
  const uiFiles = [...listTsx('screens'), ...listTsx('components')];

  it('scans real files', () => {
    expect(uiFiles).toContain(path.join('screens', 'RecipeResultsScreen.tsx'));
    expect(uiFiles).toContain(path.join('components', 'RecipeResultCard.tsx'));
    expect(uiFiles).toContain(path.join('screens', 'RecipeDetailScreen.tsx'));
  });

  it.each([
    ['axios', /\baxios\b/],
    ['TheMealDBAdapter', /TheMealDBAdapter/],
    ['searchBySelectedNames', /searchBySelectedNames/],
    ['themealdb.com URL', /themealdb\.com/i],
  ])('no screen or component mentions %s', (_name, re) => {
    const hits = uiFiles.filter((f: string) => re.test(read(f)));
    expect(hits).toEqual([]);
  });

  it('the detail screen makes no network call of its own (only Linking opens links)', () => {
    const src = read(path.join('screens', 'RecipeDetailScreen.tsx'));
    expect(src).not.toMatch(/\bfetch\(|XMLHttpRequest|useRecipeSearch/);
  });

  it('only the Confirm Usage screen (S10) calls deduct; no other file under src changes stock after cooking', () => {
    const all: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(path.join(SRC, dir))) {
        const rel = path.join(dir, e);
        if (fs.statSync(path.join(SRC, rel)).isDirectory()) {
          if (e !== '__tests__') {
            walk(rel);
          }
        } else if (/\.tsx?$/.test(e)) {
          all.push(rel);
        }
      }
    };
    walk('.');
    const callers = all.filter((f: string) => /\.deduct\(/.test(read(f)));
    // InventoryService itself defines deduct (no call); only S10 calls it.
    expect(callers).toEqual([path.join('screens', 'ConfirmUsageScreen.tsx')]);
  });

  it('the hook and the results screen never import the storage layer', () => {
    for (const f of [
      path.join('state', 'useRecipeSearch.ts'),
      path.join('screens', 'RecipeResultsScreen.tsx'),
      path.join('screens', 'RecipeDetailScreen.tsx'),
      path.join('components', 'RecipeResultCard.tsx'),
    ]) {
      expect(read(f)).not.toMatch(/from '\.\.\/storage/);
    }
  });

  it('saved recipes: the detail screen and the search hook stay storage-free; only saved_recipes is touched', () => {
    // S08 gets the Save toggle through props; S07 and S11 reach storage only through the hook.
    expect(read(path.join('screens', 'RecipeDetailScreen.tsx'))).not.toMatch(
      /from '\.\.\/(storage|state\/useSavedRecipes)/,
    );
    expect(read(path.join('state', 'useRecipeSearch.ts'))).not.toMatch(
      /useSavedRecipes|SavedRecipesService/,
    );
    for (const f of [
      path.join('screens', 'SavedRecipesScreen.tsx'),
      path.join('screens', 'SavedScreen.tsx'),
      path.join('state', 'useSavedRecipes.ts'),
    ]) {
      expect(read(f)).not.toMatch(
        /\baxios\b|\bfetch\(|TheMealDBAdapter|\.deduct\(|\.add\(|\.update\(/,
      );
    }
    const service = read(path.join('storage', 'SavedRecipesService.ts'));
    expect(service).not.toMatch(/\bingredients\b.*(INSERT|UPDATE|DELETE|FROM)/i);
    expect(service).not.toMatch(/(FROM|INTO|UPDATE)\s+ingredients/i);
  });

  it('the saved-recipe screens read the fridge only to read it (no write method)', () => {
    const src = read(path.join('screens', 'SavedRecipesScreen.tsx'));
    expect(src).toMatch(/InventoryService\.allIngredients\(\)/);
    expect(src).not.toMatch(
      /InventoryService\.(add|update|remove|deduct|clearSampleIngredients)\b/,
    );
  });
});
