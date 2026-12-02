---
inclusion: always
---

# Structure — Reap & Eat

## Two roots

- Repository root (`reap-eat/`): product docs, approved art, specs and all Kiro configuration. Kiro reads `.kiro/` only from here.
- `ReapEat/`: the React Native app. Run every build, test, lint and `pod install` command from this folder.

## Repository root

| Path | Contents |
| --- | --- |
| `README.md`, `KIRO-HANDOFF.md` | Entry points. Keep the handoff current |
| `docs/` | Product decisions, screens, design direction, acceptance examples |
| `design/approved-day-night.png` | Approved art direction (fridge screen). `design/kiro-trust-request.png` is only a dialog screenshot |
| `.kiro/specs/reap-eat-ios-app/` | `requirements.md`, `design.md`, `tasks.md` (+ `.config.kiro`, `tasks.meta.json`: execution history, do not edit by hand) |
| `.kiro/steering/`, `skills/`, `agents/`, `workflows/`, `hooks/`, `reports/` | Kiro configuration and review reports |

## App folder `ReapEat/`

Exists today (checked against the real file tree on 2026-12-02):

| Path | Contents |
| --- | --- |
| `App.tsx`, `index.js` | `App.tsx`: safe area, `ThemeProvider`, `RootNavigator`. `index.js` imports `react-native-get-random-values` first (uuid v4 needs it under Hermes). The old template is saved as `App.template.tsx.bak` |
| `src/navigation/` | `RootNavigator.tsx` (bottom tabs Fridge / Cook / Saved), `TabBar.tsx`, `types.ts`. No root stack yet: Add Product, S05, the scan screens, S07 to S10 and Settings open as full-screen modals or in-screen flows |
| `src/components/` | `Ghost` (variants `normal` and `reaper`), `GhostCostumeOff` (one-time costume-off sequence), `KitchenHeader` (interim kitchen art), `IngredientCard` (fixed-size card, `cardHeight()`), `CookLotCard`, `DatePill`, `PillButton`, `PlaceholderScreen`, `FoodImage`, `FoodThumb` (letter placeholder), `ProductDraftForm`, `RecipeResultCard`, `ScanCameraView`, `ScanCaptureView`, `ScanLotSummary`, `ScanMatchProposalView`, `LotPickerSheet` (S14), `DateReviewSheet`, `PhotoGhostOverlay`, `DevSamplePicker` (renders nothing unless `__DEV__` and the native constant `isSimulator`), `photoSource.ts`; tests in `__tests__/` (`DevSamplePicker`, `GhostCostumeOff`, `PhotoGhostOverlay`, `ProductCards`) |
| `src/domain/` | Pure logic, no React, no native modules: `nearDate.ts` (Date_Rules_Module), `ingredientName.ts` (name normaliser, `productNameTokens`, pantry staples `PANTRY_STAPLE_WORDS` and `PANTRY_STAPLE_NAMES`), `allergens.ts` (14 EU allergens, key format, custom allergen rules, honesty texts), `measureParser.ts`, `recipeMatching.ts`, `dateParser.ts`, `productMatcher.ts`, `labelExtractor.ts` (name and quantity candidates; rules in its header), `recognizedDraft.ts`, `reviewDraft.ts`, `cookScanQuery.ts`, `usageProposal.ts`, `cookingText.ts`, `productDraft.ts` (also the edit helpers `draftFromIngredient`, `buildEditedIngredient`, `draftsDiffer`), `recipeResultText.ts` (also the batching summary and button texts), `recipeDetailText.ts`, `thresholdLabel.ts`; tests in `__tests__/`, recorded real OCR lines in `__tests__/fixtures/` (including the 7 phone-camera photos as `dev-*`) |
| `src/integrations/recipes/` | `RecipeProviderAdapter.ts` (interface and caps: `MAX_SEARCH_REQUESTS` 3, `MAX_DETAIL_REQUESTS` 10, `MAX_TOTAL_DETAIL_REQUESTS` 60), `TheMealDBAdapter.ts` (only file that imports axios), `searchBySelection.ts`, `index.ts`; tests and recorded JSON fixtures in `__tests__/` and `__tests__/fixtures/` |
| `src/integrations/recognition/` | `TextRecognizer.ts` (interface, `NativeTextRecognizer`, `FakeTextRecognizer` for tests, `createTextRecognizer`, `isRunningOnSimulator`), `RecognitionAdapter.ts`, `index.ts`; tests in `__tests__/` |
| `src/integrations/camera/` | `cameraAccess.ts` (permission, camera module loaded lazily) |
| `src/data/` | `sampleFridge.ts`: in-memory sample food (`__tests__/sampleFridge.test.ts`) |
| `src/dev/` | `devSamplePhotos.ts`: development-only list of the author's sample photos, with an absolute Mac path; required only behind `__DEV__` (a Release bundle dropping it is unverified) |
| `src/state/` | `useFridge.ts`, `useCookSelection.ts` (Selected_Ingredients, in memory), `useRecipeSearch.ts` (first search and "Check more" batches), `useScanFlow.ts`, `useReviewDraft.ts` (S04), `useCookScanMatch.ts` (S13 and S14), `cookingSession.tsx` (in-memory cooking session); tests in `__tests__/` (`useCookSelection`, `useFridge`, `useRecipeSearch`, `useRecipeSearchPaging`, `useRecipeSearchPrefs`) |
| `src/types/` | Data models and error classes (`index.ts`), including `RecognizedProductDraft` and `FoundDate`; `__tests__/types.test.ts` |
| `src/storage/` | `db.ts` (schema v2, migration), `InventoryService.ts`, `UserPreferencesStore.ts`; tests in `__tests__/` |
| `src/theme/` | `tokens.ts`, `ThemeContext.tsx` (appearance Light / Dark / System, persisted), `typography.ts` (Georgia as the serif stand-in, Dynamic Type caps); tests incl. `contrast.test.ts` |
| `src/screens/` | `FridgeView` (presentational), `FridgeScreen` (opens Add, S05 and Settings), `AddProductScreen`, `ScanFlow` (S03 camera part), `ProductDraftScreen` (S04), `IngredientDetailScreen` (S05: edit and remove), `SettingsScreen` (S12 first version), `CookScreen`, `CookScanScreen` (S13), `RecipeResultsScreen` (S07 with batches), `RecipeDetailScreen` (S08), `CookingFlowScreen` and `CookingStepsScreen` (S09), `ConfirmUsageScreen` (S10), `CookingDoneScreen` (celebration card with the costume-off ghost), `SavedScreen` (honest placeholder), `FeasibilityVisionScreen` (reachable only from the Cook tab in development builds; remove before release); tests in `__tests__/` (`AddByPhoto`, `AddProductScreen`, `CookScan`, `CookingFlow`, `FridgeView`, `RecipeDetailScreen`, `RecipeResultsPaging`, `RecipeResultsScreen`) |
| `src/assets/reference/` | Interim art cut from `design/approved-day-night.png`: kitchen day and night, the costumed ghost `ghost-reaper.png`, the normal ghost `ghost-normal.png`, four food pictures (spinach, tomatoes, eggs, bread), four icons. `README.md` explains provenance. Not final assets |
| `src/testSupport/` | Shared by Jest tests only, never imported by app code: `fixtureRecipes.ts`, `fakeInventoryDb.ts` (in-memory SQL stand-in so the real `InventoryService` runs in Jest), `recordedRecognizer.ts` (replays recorded real Vision lines), `pagedProvider.ts` (a paged fake recipe provider for the batching tests) |
| `src/__tests__/` | Guard tests: `dateRulesGuard`, `recipeScreensGuard` (screens never call a recipe provider or axios; searching never reaches storage), `cameraGuard` (the camera module is loaded only lazily), `recognitionGuard`, `scanGuard` (scanning and matching have no write path to the inventory), `ghostGuard` (the costume appears only on the near-date surfaces and in the costume-off sequence) |
| `__tests__/` | App-level tests: `App.test.tsx`, `AddFlow.test.tsx`, `CookFlow.test.tsx`, `CookScanApp.test.tsx`, `EditFlow.test.tsx`, `Settings.test.tsx`, `entryPolyfill.test.ts` |
| `scripts/` | Node, shell and Swift helpers, not in the app bundle: `themealdb-check.js`, `liveRecipeSearch.js`, `liveMoreRecipes.js`, `recordThemealdbFixtures.js`, `vision-ocr-check.swift`, `vision-ocr-check-closeups.swift`, `vision-ocr-check-device-photos.swift`, `refimg.swift`, `extract-reference-assets.sh` |
| `docs/` | `FIRST_BUILD.md`, `RESIGN.md`, `feasibility/` (`themealdb-result.md`, `vision-ocr-result.md` with Results 1 to 5, `vision-ocr-raw-*.json` for 2026-11-30 and 2026-12-01, `build-log.md` still a template, `ocr-samples/` private photos incl. `device-2026-12-01/`, git-ignored) |
| `ios/ReapEat/` | Native iOS app files. Own code: `TextRecognizerModule.swift` and `TextRecognizerModule.m` (text recognition and the `isSimulator` constant). Template files: `AppDelegate.swift`, `SceneDelegate.swift`, `Info.plist` (camera usage text set; an empty location text is left from the template), `LaunchScreen.storyboard`, `PrivacyInfo.xcprivacy`, `Images.xcassets` |
| `ios/`, `android/` | Native projects. iOS is the target; Android is the unused template |

Evidence of simulator runs lives at the repository root in `.kiro/reports/screenshots-*/` (each with a README that says how the shots were taken; the folders are listed in `KIRO-HANDOFF.md`) and `.kiro/reports/themealdb-*`.

Planned, not created yet (proposed placement): the remaining screens (S01 Welcome, S06 as its own screen, S11 Saved Recipes), the missing parts of S12 (composition row, icon), a saved-recipe service, a root stack with first-launch routing, and `fast-check` property tests once the author approves the dependency. Portion scaling only if servings are reopened.

## Version control

`ReapEat/` is its own git repository (created by the React Native CLI, one commit, many uncommitted changes). The repository root is not under git, so `.kiro/`, `docs/` and `design/` have no history. The contest needs a public repository with genuine `.kiro` history; where to put it is the author's decision. The hook stamp `.kiro/hooks/.last-typescript-check` should be git-ignored.

## Conventions

- Imports use relative paths. TypeScript is strict via `@react-native/typescript-config`.
- Domain logic stays pure and free of React and native modules, so Jest can test it without mocks.
- Adapters hide providers behind interfaces; screens never call TheMealDB or Vision directly.
- Feasibility and evidence records live in `ReapEat/docs/feasibility/`.
