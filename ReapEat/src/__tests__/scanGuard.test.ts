/**
 * Guard: the scan and recognition code cannot write to the inventory (R25.6, R21.3).
 *  - `productMatcher.ts`, the recognition integration, and the pure draft and extractor files
 *    import no storage code at all.
 *  - Any file that belongs to the scan flow (name contains "Scan", "Recognition" or
 *    "ProductMatcher", in screens, components, state, domain or integrations) may read the
 *    inventory but must not call a write method on it: add, update, remove, deduct,
 *    clearSampleIngredients. The Add flow saves through its own screen and is not a scan file.
 * Source scanning, like dateRulesGuard: it catches the obvious route, not every possible one.
 */
// @types/node is not installed, so Node modules are loaded untyped (no dependency added).
// The export makes this file a module, so its names do not clash with dateRulesGuard.test.ts.
export {};
declare const __dirname: string;
const fs = require('fs');
const path = require('path');
interface DirEntry {
  name: string;
  isDirectory(): boolean;
}

const SRC = path.resolve(__dirname, '..');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e: DirEntry) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      return e.name === '__tests__' ? [] : walk(full);
    }
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });
}

const STORAGE_IMPORT = /from\s+['"][^'"]*\/storage(\/[^'"]*)?['"]/;
const WRITE_CALL =
  /nventor\w*\s*(?:\)|\?)?\.\s*(add|update|remove|deduct|clearSampleIngredients)\s*\(/;

const read = (f: string): string => fs.readFileSync(f, 'utf8');
const rel = (f: string): string => path.relative(SRC, f);
const files: string[] = walk(SRC);

const NO_STORAGE = files.filter(
  (f: string) =>
    /domain[\\/](productMatcher|labelExtractor|recognizedDraft)\.ts$/.test(f) ||
    /integrations[\\/]recognition[\\/]/.test(f),
);
const SCAN_FILES = files.filter((f: string) =>
  /(scan|recognition|productmatcher)/i.test(path.basename(f)),
);

describe('scan guard', () => {
  it('finds the files it is meant to guard', () => {
    const names = NO_STORAGE.map(rel).join(' ');
    expect(names).toContain(path.join('domain', 'productMatcher.ts'));
    expect(names).toContain(path.join('domain', 'recognizedDraft.ts'));
    expect(names).toContain('RecognitionAdapter.ts');
    expect(SCAN_FILES.map(rel).join(' ')).toContain('productMatcher.ts');
  });

  it('matcher, extractor, draft builder and recognition import no storage code', () => {
    const hits = NO_STORAGE.filter((f: string) => STORAGE_IMPORT.test(read(f)));
    expect(hits.map(rel)).toEqual([]);
  });

  it('scan files never call an inventory write method', () => {
    const hits = SCAN_FILES.filter((f: string) => WRITE_CALL.test(read(f)));
    expect(hits.map(rel)).toEqual([]);
  });

  it('the patterns catch what they should (so the guard is not vacuous)', () => {
    expect(
      STORAGE_IMPORT.test("import { x } from '../storage/InventoryService';"),
    ).toBe(true);
    expect(STORAGE_IMPORT.test("import { x } from '../../storage/db';")).toBe(
      true,
    );
    expect(STORAGE_IMPORT.test("import { x } from '../domain/nearDate';")).toBe(
      false,
    );
    expect(WRITE_CALL.test('await inventoryService.add([lot]);')).toBe(true);
    expect(WRITE_CALL.test('InventoryService.deduct(a, b)')).toBe(true);
    expect(WRITE_CALL.test('await inventory.update(lot)')).toBe(true);
    expect(
      WRITE_CALL.test('const all = await inventory.allIngredients();'),
    ).toBe(false);
    expect(WRITE_CALL.test('selected.add(id)')).toBe(false);
  });
});

/**
 * Cook scan (S13/S14, tasks 40 and 41, R25.6): the modules below may read the inventory through
 * `allIngredients` only. They cannot call add, update, remove, deduct, createNew or
 * clearSampleIngredients, and they cannot reach the Add flow. "Add it" is a callback: the
 * caller (CookScreen) opens the existing Add review, which lives in other modules.
 */
const COOK_SCAN_MODULES = [
  path.join('screens', 'CookScanScreen.tsx'),
  path.join('components', 'ScanMatchProposalView.tsx'),
  path.join('components', 'ScanLotSummary.tsx'),
  path.join('components', 'LotPickerSheet.tsx'),
  path.join('components', 'DateReviewSheet.tsx'),
  path.join('components', 'PhotoGhostOverlay.tsx'),
  path.join('domain', 'cookScanQuery.ts'),
  path.join('state', 'useCookScanMatch.ts'),
];
const cookScanFiles = COOK_SCAN_MODULES.map(m => path.join(SRC, m));
/** Source without comments, so a sentence in a comment cannot trip the patterns. */
const code = (f: string): string =>
  read(f)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
// A member call of a write name, or a bare mention of the names that only the inventory has.
const ANY_WRITE_NAME =
  /\.\s*(add|update|remove|deduct|createNew|clearSampleIngredients)\s*\(|\b(createNew|clearSampleIngredients|deduct)\b/;
const STORAGE_REF = /InventoryService\s*\.\s*(\w+)/g;

describe('cook scan guard (R25.6)', () => {
  it('finds every module it guards', () => {
    for (const f of cookScanFiles) {
      expect(fs.existsSync(f)).toBe(true);
    }
  });

  it('no write method name appears in the cook scan code at all', () => {
    const hits = cookScanFiles
      .filter((f: string) => ANY_WRITE_NAME.test(code(f)))
      .map(rel);
    expect(hits).toEqual([]);
  });

  it('the only InventoryService member they reference is allIngredients', () => {
    const used: string[] = [];
    for (const f of cookScanFiles) {
      for (const m of code(f).matchAll(STORAGE_REF)) {
        used.push(`${rel(f)}: ${m[1]}`);
      }
    }
    expect(used).toEqual([
      `${path.join('screens', 'CookScanScreen.tsx')}: allIngredients`,
    ]);
  });

  it('only CookScanScreen imports storage, and no cook scan module imports the Add flow or the draft form', () => {
    const storageImporters = cookScanFiles
      .filter((f: string) => STORAGE_IMPORT.test(code(f)))
      .map(rel);
    expect(storageImporters).toEqual([
      path.join('screens', 'CookScanScreen.tsx'),
    ]);
    const addFlow =
      /from\s+['"][^'"]*\/(AddProductScreen|ProductDraftScreen|ProductDraftForm|productDraft|useReviewDraft)['"]/;
    expect(
      cookScanFiles.filter((f: string) => addFlow.test(code(f))).map(rel),
    ).toEqual([]);
  });

  it('the Add review is opened by CookScreen, not by a cook scan module', () => {
    const cookScreen = code(path.join(SRC, 'screens', 'CookScreen.tsx'));
    expect(cookScreen).toMatch(/ProductDraftScreen/);
    expect(cookScreen).toMatch(/CookScanScreen/);
  });

  it('the overlay takes its ghost decision from the Date_Rules_Module and compares no dates itself', () => {
    const overlay = code(path.join(SRC, 'components', 'PhotoGhostOverlay.tsx'));
    expect(overlay).toMatch(
      /import\s*\{[^}]*\bisNearDate\b[^}]*\}\s*from\s*'..\/domain\/nearDate'/,
    );
    expect(overlay).toMatch(/isNearDate\(\s*lot\s*,\s*now\s*\)/);
    expect(overlay).not.toMatch(/getExpiryState|daysUntil|getUsableDate/);
  });

  it('the patterns catch what they should', () => {
    expect(ANY_WRITE_NAME.test('selection.add(id)')).toBe(true);
    expect(ANY_WRITE_NAME.test('InventoryService.deduct(a)')).toBe(true);
    expect(ANY_WRITE_NAME.test('onAddIt(draft)')).toBe(false);
    expect(ANY_WRITE_NAME.test('label="Add it"')).toBe(false);
    expect(ANY_WRITE_NAME.test('const { createNew } = InventoryService')).toBe(
      true,
    );
    expect(ANY_WRITE_NAME.test('readInventory()')).toBe(false);
    expect('InventoryService.allIngredients()'.match(STORAGE_REF)).toHaveLength(
      1,
    );
  });
});
