/**
 * Guard: every date comparison lives in src/domain/nearDate.ts (R26.2, R24.2).
 * Scans non-test sources under src/ for date arithmetic and date-field reads.
 */
// @types/node is not installed, so Node modules are loaded untyped (no dependency added).
declare const __dirname: string;
const fs = require('fs');
const path = require('path');
interface DirEntry {
  name: string;
  isDirectory(): boolean;
}

const SRC = path.resolve(__dirname, '..');
const ALLOWED = path.join('domain', 'nearDate.ts');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e: DirEntry) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      return e.name === '__tests__' ? [] : walk(full);
    }
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });
}

const FORBIDDEN: Array<[string, RegExp]> = [
  ['getTime()', /\.getTime\s*\(/],
  ['Date.now()', /Date\.now\s*\(/],
  ['new Date() comparison', /new Date\([^)]*\)\s*[<>]/],
  ['expiryDate comparison', /expiryDate\s*(<=|>=|<|>|-)\s/],
];

describe('date rules guard', () => {
  const files = walk(SRC).filter((f: string) => !f.endsWith(ALLOWED));

  it('scans real files', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(FORBIDDEN)('no %s outside src/domain/nearDate.ts', (_n, re) => {
    const hits = files.filter((f: string) =>
      re.test(fs.readFileSync(f, 'utf8')),
    );
    expect(hits.map((f: string) => path.relative(SRC, f))).toEqual([]);
  });
});
