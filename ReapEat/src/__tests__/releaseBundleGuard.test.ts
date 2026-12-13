/**
 * Guard: development-only code and private test data must not reach the production bundle.
 * Metro replaces `__DEV__` with `false` for a production bundle and folds the dead branch, so a
 * dev-only module is dropped only when it is loaded by a `require` inside an `__DEV__`
 * conditional. A static `import`, an `export ... from`, or a `require` that sits behind a runtime
 * state or an early `return` is kept (that was the defect found on 2026-12-02).
 *
 * Checks, on non-test source (`src/**` without `__tests__`, plus App.tsx and index.js):
 *  (a) no static `import` or `export ... from` of devSamplePhotos, DevSamplePickerBox or
 *      FeasibilityVisionScreen, except inside `src/dev/` and the FeasibilityVisionScreen file;
 *  (b) every `require` of those modules has `__DEV__ ?`, `__DEV__ &&` or `if (__DEV__)` within the
 *      250 characters before it;
 *  (c) no '/Users/' or 'zhanylturtemirova' outside `src/dev/`;
 *  (d) nothing imports `testSupport`, a `fixtures` folder or `docs/feasibility`.
 * Limits: this is text scanning, not a module graph. The 250-character window can be satisfied by
 * an unrelated `__DEV__` nearby, and a require built from a variable is not seen. The definitive
 * proof is the production bundle (`npx react-native bundle --dev false`, then grep), recorded in
 * .kiro/reports/release-cleanup-2026-12-02.md.
 */
export {};
declare const __dirname: string;
const fs = require('fs');
const path = require('path');
interface DirEntry {
  name: string;
  isDirectory(): boolean;
}
const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');
function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e: DirEntry) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      return e.name === '__tests__' ? [] : walk(full);
    }
    return /\.(tsx?|js)$/.test(e.name) ? [full] : [];
  });
}
const files: string[] = [
  ...walk(SRC),
  path.join(ROOT, 'App.tsx'),
  path.join(ROOT, 'index.js'),
];
const read = (f: string): string => fs.readFileSync(f, 'utf8');
const rel = (f: string): string =>
  path.relative(ROOT, f).split(path.sep).join('/');
const inDev = (f: string): boolean => rel(f).startsWith('src/dev/');

const TARGET =
  '(?:devSamplePhotos|DevSamplePickerBox|FeasibilityVisionScreen|localPilotCatalog|devRecipeSource|DevRecipeSourceBox|CookingLineScreen|ShoppingCallScreen|localTestBatch)';
const STATIC_TARGET = new RegExp(
  `(?:import|export)[^;]*?from\\s+['"][^'"]*${TARGET}['"]|import\\s+['"][^'"]*${TARGET}['"]`,
);
const REQUIRE_TARGET = new RegExp(
  `require\\(\\s*['"][^'"]*${TARGET}['"]\\s*\\)`,
  'g',
);
const DEV_COND = /__DEV__\s*\?|__DEV__\s*&&|if\s*\(\s*__DEV__\s*\)/;

describe('release bundle guard', () => {
  it('finds the files it is meant to guard', () => {
    const names = files.map(rel);
    expect(names).toContain('src/components/DevSamplePicker.tsx');
    expect(names).toContain('src/screens/CookScreen.tsx');
    expect(names).toContain('src/dev/devSamplePhotos.ts');
    expect(names).toContain('src/dev/DevSamplePickerBox.tsx');
  });

  it('(a) no static import or export-from of a dev-only module outside src/dev', () => {
    const hits = files
      .filter(f => !inDev(f) && !f.endsWith('FeasibilityVisionScreen.tsx'))
      .filter(f => STATIC_TARGET.test(read(f)))
      .map(rel);
    expect(hits).toEqual([]);
  });

  it('(b) every require of a dev-only module sits inside an __DEV__ conditional', () => {
    const requirers: string[] = [];
    const bad: string[] = [];
    for (const f of files) {
      if (inDev(f)) {
        continue;
      }
      const text = read(f);
      for (const m of text.matchAll(REQUIRE_TARGET)) {
        requirers.push(rel(f));
        const before = text.slice(Math.max(0, (m.index ?? 0) - 250), m.index);
        if (!DEV_COND.test(before)) {
          bad.push(`${rel(f)}: ${m[0]}`);
        }
      }
    }
    // The known loaders must be seen, otherwise the check proves nothing. CookScreen loads five
    // dev modules: the Vision screen, the recipe-source switch, the pilot source (DATA-05), the
    // Cooking Line demo and the Shopping Call simulation.
    expect(requirers.sort()).toEqual([
      'src/components/DevSamplePicker.tsx',
      'src/screens/CookScreen.tsx',
      'src/screens/CookScreen.tsx',
      'src/screens/CookScreen.tsx',
      'src/screens/CookScreen.tsx',
      'src/screens/CookScreen.tsx',
    ]);
    expect(bad).toEqual([]);
  });

  it('(c) no absolute Mac path or account name outside src/dev', () => {
    const hits = files
      .filter(f => !inDev(f))
      .filter(f => /\/Users\/|zhanylturtemirova/.test(read(f)))
      .map(rel);
    expect(hits).toEqual([]);
  });

  it('(d) app code never imports test support, fixtures or the feasibility docs', () => {
    const IMPORT_PRIVATE =
      /(?:from|require\()\s*['"][^'"]*(?:testSupport|\/fixtures\/|docs\/feasibility)[^'"]*['"]/;
    const hits = files
      .filter(f => !rel(f).startsWith('src/testSupport/'))
      .filter(f => IMPORT_PRIVATE.test(read(f)))
      .map(rel);
    expect(hits).toEqual([]);
  });

  it('the dev module keeps the path (so check (c) is not vacuous)', () => {
    expect(read(path.join(SRC, 'dev', 'devSamplePhotos.ts'))).toMatch(
      /\/Users\//,
    );
  });
});
