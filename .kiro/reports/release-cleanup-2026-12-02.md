# Release cleanup, 2026-12-02

Scope: keep development-only code and private test data out of the production JavaScript bundle. No change to the user journey, recipe source, app name, signing, bundle id, UIDeviceFamily, encryption keys or dependencies. No git command, nothing uploaded or published, nothing installed on a phone.

## 1. Cause and fix

Metro replaces `__DEV__` with `false` in a production bundle and drops dead branches before it collects dependencies. Two places defeated this:

1. `DevSamplePicker.tsx` required `../dev/devSamplePhotos` after an early `return` (`if (!__DEV__ || ...) return null`). The early return is not folded, so the file and the author's Mac path were bundled.
2. `CookScreen.tsx` required `./FeasibilityVisionScreen` behind a runtime state (`devOpen`), not `__DEV__`.

| File | Before | After |
| --- | --- | --- |
| `src/components/DevSamplePicker.tsx` | Full component (styles, JSX, the button text) plus a `require` after an early return | Thin wrapper (no hooks, no strings): `const Box = __DEV__ ? require('../dev/DevSamplePickerBox').default : null`. Header comment rewritten to state the real mechanism |
| `src/dev/DevSamplePickerBox.tsx` (new) | n/a | The real box: styles, JSX, text "Developer: use a sample photo from this Mac", static import of `./devSamplePhotos`. Same behaviour as before (renders only when the native module says `isSimulator`) |
| `src/dev/devSamplePhotos.ts` | Comment said a Release bundle does not include the file (false) | Comment describes the real mechanism and says the path is still in the public source. Data and path unchanged |
| `src/screens/CookScreen.tsx` | `devOpen ? require('./FeasibilityVisionScreen')` ; the `Modal` for it was always rendered | `__DEV__ ? (devOpen ? require(...) : null) : null`; the `Modal` sits inside `{__DEV__ ? ... : null}`. Debug behaviour identical |
| `src/components/ScanCameraView.tsx` | Comments named `FeasibilityVisionScreen` | Comments say "development-only Vision test screen" (comments survive an unminified bundle, so the literal name would have counted) |
| `src/__tests__/releaseBundleGuard.test.ts` (new) | n/a | Guard test, 6 tests (see 2) |

Existing tests were not changed. `DevSamplePicker.test`, `AddByPhoto`, `CookScan`, `Settings` still pass because they flip `__DEV__` at runtime and the wrapper evaluates `__DEV__` at render time. Jest tests still exercise the real box (in Jest `__DEV__` is true).

Other importers checked by grep: `ScanFlow.tsx` and `ScanCaptureView.tsx` import the wrapper (fine). `src/testSupport`, `fixtures` and `docs/feasibility` are imported only by tests (guard check d, and grep). The only `/Users/` in non-test source is `src/dev/devSamplePhotos.ts`.

## 2. Guard test `src/__tests__/releaseBundleGuard.test.ts`

Scans non-test source (`src/**` without `__tests__`, `App.tsx`, `index.js`): (a) no static import or export-from of `devSamplePhotos`, `DevSamplePickerBox`, `FeasibilityVisionScreen` outside `src/dev/` and the screen file; (b) every `require` of them has `__DEV__ ?`, `__DEV__ &&` or `if (__DEV__)` in the 250 characters before it, and the set of requiring files must be exactly `DevSamplePicker.tsx` and `CookScreen.tsx`; (c) no `/Users/` or `zhanylturtemirova` outside `src/dev/`; (d) no import of `testSupport`, `/fixtures/` or `docs/feasibility` from app code.
Limits: text scan, not a module graph; the 250-character window can be satisfied by an unrelated nearby `__DEV__`; a require built from a variable is invisible. The bundle count below is the real proof.

## 3. Info.plist decision: NOT changed

The author allowed removing the empty `NSLocationWhenInUseUsageDescription` only if location is used nowhere. It is not true:

- `src`, `App.tsx`, `index.js`, `ios/ReapEat/*.swift|.m`, `Podfile`, `Podfile.lock`, `package.json`: no CoreLocation, CLLocationManager, geolocation or expo-location use (grep). `PrivacyInfo.xcprivacy`: no location entry.
- `ios/Pods` holds only prebuilt React and Hermes frameworks (no location code).
- `node_modules/react-native-vision-camera/ios` (4.7.3, a linked dependency) contains `LocationProvider.swift`, `CLLocationManager+requestAccess.swift` (calls `requestWhenInUseAuthorization()`), `CameraSession+Location.swift`. The built simulator binary links `CoreLocation.framework` and contains CLLocationManager symbols (`strings -a ... | grep -ciE "CLLocationManager|CoreLocation"` = 42; `otool -L` lists CoreLocation).
- The app never sets `enableLocation` (grep in `src`: 0; library default `false`), so location is not requested at run time. But the code exists in the binary, so by the author's rule the key stays.
- Consequence for later: App Store Connect's static check may flag location API symbols without a purpose string, so removing the key could trigger a warning; an empty string may be flagged too. Options for the author: (1) keep as is; (2) replace the empty string with a true sentence, for example "Reap & Eat does not use your location."; (3) check the Vision Camera docs for a build flag that strips location. Not done: needs the author and touches native config.

Info.plist of the new build is byte-identical to the previous Release simulator build (`cmp`): `CFBundleDisplayName` ReapEat, `CFBundleIdentifier` com.zhanyl.reapeat, `MinimumOSVersion` 18.0, `UIDeviceFamily` [1,2], `NSCameraUsageDescription` unchanged. `ITSAppUsesNonExemptEncryption` still absent.

## 4. Checks

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 |
| `npx jest --no-coverage`, run 1 | exit 0, 1129 tests, 61 suites (was 1123 / 60; +6 guard tests) |
| `npx jest --no-coverage`, run 2 | exit 0, 1129 tests, 61 suites. A third run after cleanup: 1129 passed |
| Prettier on changed files | clean after formatting the new test |

## 5. Bundle proof

"Before" is the earlier Hermes artifact `/tmp/reapeat-dd-sim-release/.../main.jsbundle` read with `strings -a` (lossy: Hermes bytecode drops comments and local names, so the module name `devSamplePhotos` and `FeasibilityVisionScreen` in the before column are file/function names that survive only in part). "After JS" is the plain JS bundle from `npx react-native bundle --platform ios --dev false --minify false` (`/tmp/reapeat-prod-check.jsbundle`, 3,700,253 bytes, definitive for module inclusion). "After Hermes" is the new Release simulator `main.jsbundle` with `strings -a`.

| Forbidden string | Before (Hermes, strings) | After (plain JS) | After (Hermes, strings) |
| --- | --- | --- | --- |
| `devSamplePhotos` | 0 (lossy) | 0 | 0 |
| `DevSamplePicker` (wrapper name, allowed) | 1 | 6 | 1 |
| `FeasibilityVisionScreen` | 2 | 0 | 0 |
| `Developer: use a sample photo from this Mac` | 0 | 0 | 0 |
| `Developer: preview the cooking-done animation` | 0 | 0 | 0 |
| `/Users/` | 1 | 0 | 0 |
| `zhanylturtemirova` | 1 | 0 | 0 |
| `ocr-samples` | 1 | 0 | 0 |
| `IMG_33` | 4 | 0 | 0 |
| `photo_2026-11-30` | 4 | 0 | 0 |
| `Documents/funds` | 1 | 0 | 0 |
| UUID `.jpg` names | 0 | 0 | 0 |
| `SAMPLE_FILES`, `samplePath`, `DevSamplePickerBox`, `FeasibilityVision`, `Photo captured` | not counted | 0 | 0 (`Photo captured`) |

The one remaining match for "DevSamplePicker" is the wrapper function. A line `var Feasibility = null;` remains in the JS bundle (the folded variable). `main.jsbundle` size: 2,336,238 bytes before, 2,326,798 after (about 9.4 KB less).

## 6. Simulator evidence (fresh simulator `reapeat-clean-release-test`, iOS 26.5, iPhone 17 type; the author's simulator 41EC80DD... and her Metro were not touched)

- Driver build (`/tmp/reapeat-dd-sim-release-driver`, Release, no Metro): a temporary `useEffect` in `FridgeScreen.tsx` called `navigation.navigate` and `setSettingsOpen` on timers (10 s Cook, 20 s Saved, 30 s Fridge, 40 s Allergens and settings, 50 s close). Screenshots (`/tmp/reapeat-shots/drv-*.png`) showed Fridge empty state, Cook ("Nothing to cook with yet"), Saved ("Your saved recipes live here"), and "Allergens and settings". **All navigation in this run was driver-run; no real tap was made.** The log stream captured 7 lines, none with crash, exception or error.
- Driver removed: `FridgeScreen.tsx` restored from backup, `cmp` identical, sha1 `b9785c0325bfc7edbfb0850d3d2e7ade026fe132` as before; grep for `harness|driver` (excluding `useNativeDriver`) in `src`, `App.tsx`, `index.js`, `__tests__`: 0 matches.
- Clean build (`/tmp/reapeat-dd-sim-release-clean`, built after the cleanup): installed on the same temporary simulator, launched, 20 s wait, screenshot shows the Fridge empty state with header controls and tab bar (`clean-20s.png`). Process alive; no crash report found. Not driver-navigated.
- Temporary simulator deleted (name verified before deleting; `simctl list` shows 0 `reapeat-clean*`).
- `lipo -info` of the main executable: `x86_64 arm64`. Build exit 0 (`BUILD SUCCEEDED`).

## 7. Artifacts

| Artifact | Detail |
| --- | --- |
| `/Users/zhanylturtemirova/Documents/funds and grands/ReapEat-release-upload/ReapEat-simulator-cleaned.zip` | 23,224,845 bytes, sha256 `5a00e40989c63abb65aceeebab95f47452f620050c623ee6fc69baf1870d8954`. Made with `ditto -c -k --sequesterRsrc --keepParent` from the clean build. Not uploaded |
| `ReapEat-simulator.zip` (old, untouched) | 23,228,506 bytes, sha256 `d72edd4572a0e91023cf9d76a9b02ada1f421d040ae8a8788ccc4281e0737eff`. Still contains the author's Mac path. `INSTALL.txt` untouched (its hash and text still describe the old zip) |
| `/tmp/reapeat-prod-check.jsbundle` | plain JS production bundle, 3,700,253 bytes |

## 8. Physical iPhone

Nothing was run on a phone and nothing was installed (no `devicectl install`). I built, not installed, a Release device build: `xcodebuild ... -configuration Release -destination 'id=<CoreDevice id>' -derivedDataPath /tmp/reapeat-dd-release-clean build` finished with `BUILD SUCCEEDED`, exit 0 (the shell tool timed out once at 120 s, the process kept running and was polled to the end). `codesign -dv`: identifier com.zhanyl.reapeat, team 8LA8QBPBLG. `main.jsbundle` 2,326,787 bytes with 0 hits for `/Users/`, `zhanylturtemirova`, `ocr-samples`, `FeasibilityVisionScreen`, `devSamplePhotos`; no `ip.txt`. So command-line Release signing works in this shell now (the earlier `errSecInternalComponent` did not recur). Launch of a Release build on the phone remains author-reported only.

## 9. Limits

- Hermes `strings` is lossy; the plain JS bundle is the definitive module-inclusion proof, the Hermes counts are a consistency check.
- The absolute Mac path is still in the public SOURCE (`src/dev/devSamplePhotos.ts`) and in the git history after this commit. This task only removed it from the bundle.
- No real taps; navigation was driver-run on the simulator. Nothing is device-verified.
- Guard test is a text scan (see 2).
- The Debug path was verified by Jest only (the same buttons render with `__DEV__` true); I did not re-run Debug on the simulator.
- `FeasibilityVisionScreen.tsx` still exists in source and in Debug.

## 10. Later-task proposals (not done)

1. Move the absolute path to a git-ignored local config (for example `src/dev/devSamplePhotos.local.ts`, with a committed `.example`), so the public source has no `/Users/`.
2. Decide whether to delete `FeasibilityVisionScreen.tsx` and the Cook developer button (task 37.2); it is no longer in Release bundles.
3. Decide the `NSLocationWhenInUseUsageDescription` question (section 3).
4. Consider adding `releaseBundleGuard` to a release checklist together with the bundle command.

## 11. Documents that need an update (I did not edit them)

- `README.md`: "A Release build ... never made or tested" (contradicts its own simulator zip); "the development-only button is not in this Release build" is now true only for the new zip; the old zip and the hash in `INSTALL.txt` still contain the path; mention the cleaned zip and its sha256 if it replaces the old one.
- `KIRO-HANDOFF.md`: Q20 is answered (Release did not drop it before; it does now, proved by bundle); "Release build: none was ever installed" and the "UNVERIFIED" line; Q21 (location key): kept because Vision Camera links CoreLocation; test counts 1129 / 61; dev tooling line.
- `KIRO-USAGE.md` (line about "never made"), `tasks.md` (28.1 "no Release build"; 37.2), `.kiro/steering/tech.md` ("none was installed", `src/dev` line "a Release bundle dropping it is unverified", `Info.plist` location line, test count) and `structure.md` (`src/dev/` now holds `DevSamplePickerBox.tsx`; `DevSamplePicker` is a wrapper; new guard test).
- `.kiro/reports/release-readiness-2026-12-02.md`: D3, D4, P-06, P-07 are resolved in the bundle; P-05 stays open.

## 12. Open issues

- Old published zip still leaks the path (replace or re-upload is the author's decision).
- Empty location string stays (section 3).
- Other readiness items (icon, privacy URL, display name, iPad, encryption key, unused fonts) untouched by design.
