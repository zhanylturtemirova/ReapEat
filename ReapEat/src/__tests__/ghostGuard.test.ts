/**
 * Guard: the costumed ghost means "near or passed date" only (design steering, R26). The costume
 * may appear only on the three near-date surfaces and inside the one-time "costume comes off"
 * sequence of the celebration card. Every other ghost is the normal one. Source scanning: it
 * catches the obvious routes (the variant prop and the raw asset), not every possible one.
 */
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
const files: string[] = walk(SRC);
const read = (f: string): string => fs.readFileSync(f, 'utf8');
const rel = (f: string): string =>
  path.relative(SRC, f).split(path.sep).join('/');

const NEAR_DATE_SURFACES = [
  'components/IngredientCard.tsx', // Fridge card
  'components/CookLotCard.tsx', // Cook lot card
  'components/PhotoGhostOverlay.tsx', // Cook scan result
];
const COSTUME_OFF = 'components/GhostCostumeOff.tsx'; // costume shown briefly, then removed

describe('ghost guard', () => {
  it('uses the reaper variant only on near-date surfaces and the costume-off sequence', () => {
    const users = files
      .filter(f => /variant=["']reaper["']/.test(read(f)))
      .map(rel)
      .sort();
    expect(users).toEqual([...NEAR_DATE_SURFACES, COSTUME_OFF].sort());
  });
  it('reads the raw costume asset only in Ghost.tsx', () => {
    const users = files
      .filter(f => /\bghostReaper\b|ghost-reaper\.png/.test(read(f)))
      .map(rel)
      .filter(f => f !== 'assets/reference/index.ts');
    expect(users).toEqual(['components/Ghost.tsx']);
  });
  it('every other <Ghost> is the normal variant', () => {
    for (const f of files) {
      const src = read(f);
      const tags = src.match(/<Ghost\b[^>]*>/g) ?? [];
      for (const tag of tags) {
        const isReaper = /variant=["']reaper["']/.test(tag);
        if (isReaper) {
          expect([...NEAR_DATE_SURFACES, COSTUME_OFF]).toContain(rel(f));
        } else {
          expect(tag).toMatch(/variant=["']normal["']/);
        }
      }
    }
  });
  it('the calm empty states (Fridge, Cook, S07) ask for the normal ghost', () => {
    const want: Record<string, string> = {
      'screens/FridgeView.tsx': 'fridge-empty-ghost',
      'screens/CookScreen.tsx': 'cook-empty-ghost',
      'screens/RecipeResultsScreen.tsx': 'results-empty-ghost',
    };
    for (const [file, id] of Object.entries(want)) {
      const src = read(path.join(SRC, file));
      const tag = (src.match(/<Ghost\b[^>]*>/g) ?? []).find(t =>
        t.includes(id),
      );
      expect(tag).toBeDefined();
      expect(tag).toMatch(/variant=["']normal["']/);
    }
  });
});
