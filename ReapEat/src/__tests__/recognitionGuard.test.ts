/**
 * Guard: only src/integrations/recognition touches the native text-recognition module, and
 * app code never uses the fake recognizer (a missing module must fail loudly).
 */
export {};
declare const __dirname: string;
const fs = require('fs');
const path = require('path');
const SRC = path.resolve(__dirname, '..');

const walk = (dir: string, out: string[] = []): string[] => {
  for (const e of fs.readdirSync(dir)) {
    const full = path.join(dir, e);
    if (fs.statSync(full).isDirectory()) {
      if (e !== '__tests__') {
        walk(full, out);
      }
    } else if (/\.tsx?$/.test(e)) {
      out.push(full);
    }
  }
  return out;
};
const rel = (f: string) => path.relative(SRC, f);

describe('recognition guard', () => {
  const files = walk(SRC);
  const outsideRecognition = files.filter(
    (f: string) => !rel(f).startsWith(path.join('integrations', 'recognition')),
  );

  it('scans real files', () => {
    expect(rel(files[0])).toBeTruthy();
    expect(
      files.map(rel),
    ).toContain(path.join('integrations', 'recognition', 'TextRecognizer.ts'));
  });

  it('no screen, component, hook or other file outside the recognition folder reads the native module', () => {
    const hits = outsideRecognition.filter((f: string) =>
      /ReapEatTextRecognizer|NativeTextRecognizer/.test(
        fs.readFileSync(f, 'utf8'),
      ),
    );
    expect(hits.map(rel)).toEqual([]);
  });

  it('no file outside the recognition folder uses FakeTextRecognizer or testSupport fakes', () => {
    const hits = outsideRecognition.filter((f: string) =>
      /FakeTextRecognizer/.test(fs.readFileSync(f, 'utf8')),
    );
    expect(hits.map(rel)).toEqual([]);
  });

  it('createTextRecognizer does not mention the fake', () => {
    const src = fs.readFileSync(
      path.join(SRC, 'integrations', 'recognition', 'TextRecognizer.ts'),
      'utf8',
    );
    const body = src.slice(src.indexOf('export function createTextRecognizer'));
    expect(body).not.toMatch(/Fake/);
  });
});
