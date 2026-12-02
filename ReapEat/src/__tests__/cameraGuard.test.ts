/**
 * Guard: the camera module is loaded only by the scan path (R1.5: nothing asks for the camera
 * before the user taps Scan).
 *  - Only `ScanCameraView.tsx` (and the development-only FeasibilityVisionScreen) import
 *    `react-native-vision-camera` statically.
 *  - Only `integrations/camera/cameraAccess.ts` requires it lazily, for the permission calls.
 *  - Nobody imports `ScanCameraView` statically: `ScanCaptureView` requires it lazily.
 * Source scanning, like scanGuard: it catches the obvious route, not every possible one.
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

const STATIC_CAMERA = /from\s+['"]react-native-vision-camera['"]/;
const LAZY_CAMERA = /require\(\s*['"]react-native-vision-camera['"]\s*\)/;
const STATIC_VIEW = /from\s+['"][^'"]*ScanCameraView['"]/;
const LAZY_VIEW = /require\(\s*['"][^'"]*ScanCameraView['"]\s*\)/;

describe('camera guard', () => {
  it('finds the files it is meant to guard', () => {
    const names = files.map(rel);
    expect(names).toContain('components/ScanCameraView.tsx');
    expect(names).toContain('integrations/camera/cameraAccess.ts');
    expect(names).toContain('components/ScanCaptureView.tsx');
  });

  it('only ScanCameraView and the feasibility screen import the camera module statically', () => {
    const hits = files
      .filter((f: string) => STATIC_CAMERA.test(read(f)))
      .map(rel);
    expect(hits.sort()).toEqual([
      'components/ScanCameraView.tsx',
      'screens/FeasibilityVisionScreen.tsx',
    ]);
  });

  it('only cameraAccess requires the camera module lazily', () => {
    const hits = files
      .filter((f: string) => LAZY_CAMERA.test(read(f)))
      .map(rel);
    expect(hits).toEqual(['integrations/camera/cameraAccess.ts']);
  });

  it('nobody imports ScanCameraView statically; ScanCaptureView requires it lazily', () => {
    const staticHits = files
      .filter((f: string) => STATIC_VIEW.test(read(f)))
      .map(rel);
    expect(staticHits).toEqual([]);
    const lazyHits = files
      .filter((f: string) => LAZY_VIEW.test(read(f)))
      .map(rel);
    expect(lazyHits).toEqual(['components/ScanCaptureView.tsx']);
  });

  it('screens that do not scan never mention the camera module', () => {
    const allowed = new Set([
      'components/ScanCameraView.tsx',
      'components/ScanCaptureView.tsx',
      'integrations/camera/cameraAccess.ts',
      'screens/FeasibilityVisionScreen.tsx',
    ]);
    const hits = files
      .filter((f: string) => /vision-camera/.test(read(f)))
      .map(rel)
      .filter((n: string) => !allowed.has(n));
    expect(hits).toEqual([]);
  });

  it('the patterns catch what they should (so the guard is not vacuous)', () => {
    expect(
      STATIC_CAMERA.test(
        "import { Camera } from 'react-native-vision-camera';",
      ),
    ).toBe(true);
    expect(
      LAZY_CAMERA.test("const m = require('react-native-vision-camera');"),
    ).toBe(true);
    expect(STATIC_VIEW.test("import V from './ScanCameraView';")).toBe(true);
    expect(LAZY_VIEW.test("require('./ScanCameraView').default")).toBe(true);
    expect(STATIC_CAMERA.test("import x from './other';")).toBe(false);
  });
});
