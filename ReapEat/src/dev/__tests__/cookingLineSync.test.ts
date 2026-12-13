/**
 * The dialogue code in src/dev/cookingLine is a copy of the reapeat-cooking-line repository.
 * When that sibling repository is present next to this one, the copies must match it (only the
 * header and the import suffix differ). If it is absent, the check is skipped and says so.
 */
export {};
declare const __dirname: string;
const fs = require('fs');
const path = require('path');

const MARKER = '// ---- BEGIN COPY ----\n';
const SIBLING = path.resolve(
  __dirname,
  '../../../../../reapeat-cooking-line/src',
);
const COPY = path.resolve(__dirname, '../cookingLine');

const PAIRS: Array<[string, string]> = [
  ['engine.ts', 'engine.ts'],
  ['recipe.ts', 'recipe.ts'],
  ['recipes/tomatoGarlicToast.ts', 'tomatoGarlicToast.ts'],
];

const normalize = (s: string) =>
  s.replace(/from "\.\.?\/recipe(\.ts)?"/g, 'from "./recipe"');

describe('Cooking Line copy', () => {
  const present = fs.existsSync(SIBLING);
  (present ? it : it.skip).each(PAIRS)(
    '%s matches the reapeat-cooking-line original',
    (orig: string, copy: string) => {
      const original = fs.readFileSync(path.join(SIBLING, orig), 'utf8');
      const copied = fs.readFileSync(path.join(COPY, copy), 'utf8');
      const body = copied.slice(copied.indexOf(MARKER) + MARKER.length);
      expect(copied).toContain(MARKER);
      expect(body).toBe(normalize(original));
    },
  );

  it('the copies do not import Twilio or WebSocket code', () => {
    for (const [, copy] of PAIRS) {
      const text = fs.readFileSync(path.join(COPY, copy), 'utf8');
      expect(text).not.toMatch(/twilio|from ['"]ws['"]/i);
    }
  });
});
