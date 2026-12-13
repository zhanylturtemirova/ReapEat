---
inclusion: always
---

# Technology — Reap & Eat

State on 2026-12-02 (previous sync 2026-11-30). UNKNOWN means nobody has checked it. Do not fill in an unknown from memory. AUTHOR-REPORTED means the author said it and no agent observed it.

## Stack in the project

| Layer | Choice (exact version) | Status |
| --- | --- | --- |
| App framework | React Native 0.88.1, React 19.3.0, TypeScript 6.0.3 | in use |
| Camera | react-native-vision-camera 4.7.3 (with react-native-nitro-modules 0.37.2) | used by `src/components/ScanCameraView.tsx` and `ScanCaptureView.tsx` (live preview and photo capture), `src/integrations/camera/cameraAccess.ts` (permission, loaded lazily with `require`; `src/__tests__/cameraGuard.test.ts`) and the dev screen `FeasibilityVisionScreen.tsx`. Run on the author's iPhone 17 since 2026-12-01: the permission dialog and the in-app camera scan worked (AUTHOR-REPORTED, no agent observed it; photo quality and speed unmeasured). The simulator has no camera. Version 5 was reported in the task 0.1 execution summary as blocked by a missing `NitroImage` pod; no file records this and it was not rechecked |
| Database | react-native-sqlite-storage 6.0.1, `@types/react-native-sqlite-storage` 6.0.5 | schema version 2 (`DB_VERSION = 2`). On the iOS 26.5 simulator: real writes by `InventoryService.add` (2026-11-24 and 2026-11-30, including three lots from Add by photo, still there after a relaunch), a hand-made v1 file migrated to v2 (`RENAME COLUMN` inferred from the table layout, the app does not log the branch), and `deduct` through S10 on 2026-11-26 (quantities changed exactly as listed, a double confirm left one `cooking_sessions` row, a repeated session id raised `DuplicateCookingSessionError`). `InsufficientStockError` against real SQLite is Jest only. On the author's iPhone 17 a manual add persists after closing and reopening (AUTHOR-REPORTED). Nothing else on a phone. Edit and remove (`update`, `remove`) ran on the simulator on 2026-12-01 (sqlite3 before and after) |
| Preferences | @react-native-async-storage/async-storage 3.1.1, key `@reapeat/user_preferences` | in use |
| IDs | uuid 11.1.0, react-native-get-random-values 2.1.0 | in use. `react-native-get-random-values` is imported first in `index.js`: uuid v4 failed under Hermes with `crypto.getRandomValues() not supported` on the simulator. Installed with the author's approval, pinned exactly; the pod links (`Podfile.lock`) |
| Navigation | @react-navigation native 7.5.1, bottom-tabs 7.21.0, stack 7.12.1, with react-native-screens 4.30.1, gesture-handler 3.5.0, safe-area-context 5.11.1 | bottom tabs in use; the stack and gesture-handler are installed but unused |
| HTTP | axios 1.21.0 | used only inside `src/integrations/recipes/TheMealDBAdapter.ts` |
| Other installed | @react-native-community/masked-view 0.1.11, @react-native/new-app-screen 0.88.1 | template leftovers, not used by the app |
| Icons | react-native-vector-icons 10.3.0 | installed, font linking on iOS not checked |
| Tests | Jest 29.7.0, `@react-native/jest-preset`, @testing-library/react-native 12.9.0 | in use (1123 tests in 60 suites on 2026-12-02, re-run after commit 70e2784; `tsc` and lint exit 0). Three test files (`SavedRecipes`, `Settings`, `HeaderControls`) use `waitFor` and `configure({ asyncUtilTimeout: 5000 })` after the SavedRecipes "Remove from the list" test failed in some full parallel runs; repeated full runs and `--runInBand` were run afterwards. `fast-check` is NOT installed, so no property test exists; installing it needs the author's approval (Q14) |
| Lint and format | ESLint 8.57.1 (`@react-native/eslint-config`), Prettier 2.8.8 | in use |

Toolchain (versions as recorded on 2026-11-19, not rechecked; npm 11.18.0 was seen again on 2026-11-30): Node v24.18.0, npm 11.18.0, Xcode 26.6 (contains only the iOS 26.5 SDK), CocoaPods. Deployment target iOS 18.0 (Podfile and Xcode project). Runtime dependencies are pinned exactly. Several dev dependencies use `^` ranges (`jest`, `@testing-library/react-native` and others).

## Commands

Run from `ReapEat/` (the repository path contains spaces; quote it).

| Purpose | Command |
| --- | --- |
| Type check | `npx tsc --noEmit` |
| Lint | `npm run lint` (runs `eslint .`) |
| Unit tests | `npx jest --no-coverage` |
| Metro bundler | `npm start` |
| Native pods | `cd ios && pod install` |
| Open in Xcode | `open ios/ReapEat.xcworkspace` (never the `.xcodeproj`) |
| Live TheMealDB check | `node scripts/themealdb-check.js` (31 live requests; see below) |
| Live recipe search from the Mac | `node scripts/liveRecipeSearch.js` (runs the adapter and matching against the live API) |

Jest is configured in `package.json` (`transformIgnorePatterns` lets Babel transform `@react-navigation`, `react-native-screens`, `react-native-safe-area-context` and `react-native-gesture-handler`; `"watchman": false` because watchman fails with a permissions error on this Mac; a `moduleNameMapper` points at the AsyncStorage 3.x mock). Any screen that imports `react-native-vision-camera` needs `jest.mock('react-native-vision-camera', ...)`; see `__tests__/App.test.tsx`.

## Native iOS files (`ios/ReapEat/`)

- `TextRecognizerModule.swift` and `TextRecognizerModule.m`: the app's own text-recognition module (class `ReapEatTextRecognizer`, Apple Vision `VNRecognizeTextRequest`, `RCT_EXTERN_MODULE`). Both are in the Xcode project (`project.pbxproj`). `Podfile`, `Podfile.lock` and `package.json` were not changed for it. Since 2026-12-01 the module also exports the constant `isSimulator` (`constantsToExport`, compiled in with `#if targetEnvironment(simulator)`); the developer sample-photo button needs `__DEV__` AND `isSimulator` true.
- `Info.plist`: `NSCameraUsageDescription` is set. `NSLocationWhenInUseUsageDescription` is an EMPTY string left from the template; the app uses no location. Remove it before any store release (not edited in the documentation sync).
- Signing: `DEVELOPMENT_TEAM` and `PRODUCT_BUNDLE_IDENTIFIER = com.zhanyl.reapeat` are now in `project.pbxproj` (Debug and Release). Other native files are template files (`AppDelegate.swift`, `SceneDelegate.swift`, `LaunchScreen.storyboard`, `PrivacyInfo.xcprivacy`, the asset catalogue).

## Local storage

- SQLite file `reapeat.db`: tables `ingredients` (v2 columns `expiry_date`, `manufacture_date`), `saved_recipes` (full recipe JSON, written and read by `SavedRecipesService` since 2026-12-02), `cooking_sessions` (duplicate-confirmation guard), `schema_version`. Opened through `getDatabase()` in `src/storage/db.ts`. Version 2 migration: rename `packaging_date` to `expiry_date`, add `manufacture_date`, in one transaction (fallback: add the column and copy).
- Evidence: real writes, the v1-to-v2 migration and the cooking deduction were observed on the iOS 26.5 simulator only. Lots that reach quantity 0 stay in the table; the Fridge and Cook lists hide them. Nothing was run on a physical iPhone. Edit and remove were run on the simulator on 2026-12-01. Saved recipes (save, relaunch, recompute, remove) were run with real SQLite on the simulator on 2026-12-02 (`.kiro/reports/screenshots-saved-2026-12-02/`, temporary driver); offline behaviour is Jest only.
- Preferences: one JSON blob in AsyncStorage, merged with `DEFAULT_USER_PREFERENCES` on read. The Cook tab stores its N value there (read back after a relaunch on the simulator).
- Cooking session state (current step) lives in memory only (`src/state/cookingSession.tsx`). The Selected_Ingredients also live in memory only.

## Recognition (built; Mac, simulator and Jest levels; phone photos recognised on the Mac; no on-phone output captured)

Apple Vision on the device, through the app's own native Swift module (task 37.1). Text recognition runs on a still image file (`VNRecognizeTextRequest`, accurate level, languages `de-DE` and `en-US`, language correction OFF by default, EXIF orientation passed). VisionCamera 4.7.3 provides the camera, not recognition. Pipeline in JS: `TextRecognizer` (`src/integrations/recognition/TextRecognizer.ts`) -> `RecognitionAdapter` (+ `labelExtractor`, `recognizedDraft`) -> `DateParser` -> `RecognizedProductDraft`, then S04 (Add) or `ProductMatcher` (Cook scan). Nothing falls back to a fake in the app.

What has been observed, by level (details: `ReapEat/docs/feasibility/vision-ocr-result.md`):
- **Mac** (Results 1 to 3, 3 German or Austrian products): 6 messenger JPEGs gave 1 of 3 date stamps exact; 5 camera HEIC close-ups gave 3 of 3 exact; all 5 printed net quantities exact. Language correction on gives confidence 1.0 on every line, so it is off.
- **Simulator** (Result 4, iPhone 17, iOS 26.5): the native module runs on still photos and returned the same date lines as the Mac on the close-ups; 1.3 to 1.7 s per image (not a phone figure). Add by photo and Cook scan ran on the real photos through a dev-only source (`__DEV__`).
- **Jest**: recorded real lines in `src/domain/__tests__/fixtures/` drive the parser, extractor, adapter and screens.
- **Physical iPhone 17 (Result 5 and author-reported):** 7 photos taken by the app camera on the phone were recognised on the Mac (not on the phone): 3 printed dates, 2 exact as date text, 1 split into three lines; 1 of 2 printed quantities exact. The author reports that the permission dialog and the camera scan worked and that a milk scan passed. The phone's own raw recognition output was NEVER captured, so accuracy and speed on the phone are unmeasured. The cookie box prefilled the name "Vollmilch" (small script on the box); the name rule is now "prefill only when one text unit is at least 1.2 times larger than every other, else leave empty and show chips", adjacent title lines are joined into one chip, and the quantity accepts NET WT, Inhalt and Füllmenge prefixes and ignores an imperial amount in parentheses. Known limits: "ECKERLMiX" is read as one word, so it no longer matches the saved "Schmelzkäse Eckerl Mix" (Q12); the juice front title and quantity were missed; a neck stamp splits into three lines. The photos are in `ReapEat/docs/feasibility/ocr-samples/` and its `device-2026-12-01/` folder (git-ignored, private).

Date keywords are English only; German keywords are the open decision Q3. Product names are matched as stored, with no fuzzy match and no translation (Q12, Q16). Standby: Google Cloud Vision free tier (limits not rechecked). It would send images off the device, which needs explicit user consent (requirement 13); it was not needed or evaluated.

## Recipe source: TheMealDB

Adapter: `src/integrations/recipes/TheMealDBAdapter.ts` behind `RecipeProviderAdapter`, with `searchBySelection.ts` (cap 3 product names and 10 recipe lookups for the first batch, by author decision 2026-11-26; S07 then opens 10 more per tap up to `MAX_TOTAL_DETAIL_REQUESTS` = 60, constants in `RecipeProviderAdapter.ts`; the provider's rate limit is UNKNOWN). Verified in Jest with recorded fixtures, by a live run from the Mac, and with real network on the simulator. Not run on a physical iPhone.

Confirmed by 31 live requests on 2026-11-26 from the Mac (`ReapEat/docs/feasibility/themealdb-result.md`, script `ReapEat/scripts/themealdb-check.js`):
- `https://www.themealdb.com/api/json/v1/1/filter.php?i=<ingredient>` returns title, thumbnail URL and id. An unknown name returns HTTP 200 with `meals` null.
- `.../lookup.php?i=<id>` returns instructions, up to 20 ingredient names with 20 free-text measures, source URL and YouTube URL. The lookup response has 53 keys (identical for the two ids checked).
- At least 407 distinct meal ids appeared across the filter responses. No throttling in 31 requests, no rate-limit headers.

Known gaps:
- No servings, no cooking time, no allergens, no nutrition. The first version shows none of them and does no scaling (author decision 2026-11-26).
- Measures are free text ("3 tbsp", "Bunch", "3 400g Cans", "pinch", "2" with no unit). A bare number is pcs only for a product on the draft countable list (`src/domain/countableProducts.ts`), otherwise an unknown quantity; "2 eggs" is pcs (rules in `recipe-rules.md`).
- One ingredient per search. Intersecting several ingredients happens in the app.
- English names only. TheMealDB needs "milk", not "Vollmilch", and a German product name returns nothing. No translation exists (open question Q16).

UNKNOWN: the request rate limit (the terms mention one, no number found), the catalogue size (at least 407 meals), the price of a supporter key, and whether the premium key keeps the same response shapes. The provider's own page describes the free test key as for development and educational use and says a public app-store release requires becoming a supporter (paid, by PayPal). That would break the EUR 0 budget at release time. Whether a test build on the author's own iPhones counts as a public release is our reading, not the provider's statement. Standby provider: Spoonacular (free tier about 150 requests a day, reported to need a credit card; not evaluated). The author decides.

## Scripts

`ReapEat/scripts/`: `themealdb-check.js` (live API check), `liveRecipeSearch.js` (live search through the adapter), `liveMoreRecipes.js` (live measurement of how many recipes pass N after 10, 20 and 30 are opened), `recordThemealdbFixtures.js` (records the Jest fixtures), `vision-ocr-check.swift`, `vision-ocr-check-closeups.swift` and `vision-ocr-check-device-photos.swift` (Mac OCR runs on the sample photos and on the phone-camera photos; compile with `swiftc`), `refimg.swift` and `extract-reference-assets.sh` (cut the interim art from the approved reference image). The copies of the first check and its summary helper in `.kiro/reports/` are the evidence from the original run.

## Devices and verification

- iPhone 17 (author-reported iOS 27.0.1, later 27.2.1) is paired to the Mac and runs the app since 2026-12-01. iPhone 18: author-reported, never tried, OS version and exact model UNKNOWN. The iPhone XR is no longer a target. Results from the phone are AUTHOR-REPORTED unless a file says an agent captured them (none does).
- Xcode 26.6 (iOS 26.5 SDK) built and installed a Debug build on the iPhone 17 (per the sync brief of 2026-12-02; the install log was not re-read). How it copes with iOS 27.x beyond "it installed" is not recorded.
- Signing: free Apple ID, team 8LA8QBPBLG, bundle id `com.zhanyl.reapeat`, Xcode Managed Profile valid until 2026-12-07 (7-day limit; re-sign steps in `ReapEat/docs/RESIGN.md`). Developer Mode is on. The `codesign` keychain prompt did not block the build in the end; the login keychain was not reset and must not be. Install path: `xcodebuild` then `xcrun devicectl device install app`; steps that worked are in `ReapEat/docs/FIRST_BUILD.md`. A Debug build loads its JavaScript from Metro on the Mac over the same Wi-Fi (author-reported); later JS changes arrive through Metro. A Release build that runs without Metro was never made: a command-line Release build failed at code signing in a non-GUI shell (`errSecInternalComponent` on `hermesvm.framework`), so none was installed (observed during the working session on 2026-12-02, not recorded in an earlier repository document). Also observed that day: the phone showed an old UI because the installed Debug build had the Mac's old Wi-Fi address baked in (`ip.txt`), so it could not reach Metro and ran its cached bundle; rebuilding and running from Xcode regenerated `ip.txt` and the new UI appeared (author-reported). If the phone shows old UI, check that the Mac and the phone are on the same network and rebuild from Xcode.
- Expo: Expo Go cannot run this app (custom Swift module, SQLite and camera libraries need native code; Expo's documentation says Expo Go supports only libraries in the Expo SDK or without custom native code). No written React Native against Expo comparison exists (Q22).
- Simulator run (2026-11-19): Xcode 26.6 built the Debug app for the iPhone 17 simulator (iOS 26.5) and it ran with Metro. Start Metro with its input detached (`npx react-native start < /dev/null`); a Metro started as a plain background job is frozen by the OS and the app shows "No script URL provided". No physical device had been used at that date (see the Devices lines above for the later phone runs).
- Simulator: no camera and no way to tap from the tools used so far. It can check layout, navigation, themes, SQLite, AsyncStorage and the native OCR module on still photos. Screenshots since 2026-11-24 came from temporary harnesses or drivers that called the same hooks and views and were deleted afterwards; each screenshot README says so. Camera capture, permissions, camera photo quality and real-world speed need a physical iPhone. Never report a device result from a simulator or a Jest run. No agent has observed the phone: no on-device screenshot or raw recognition output is recorded.
