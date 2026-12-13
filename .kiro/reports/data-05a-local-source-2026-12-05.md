# DATA-05a: local recipe source on synthetic test data

Date 2026-12-05. Branch `catalog-audit`, uncommitted (no commit, no push, no publication, no paid service, no new dependency). Proposal-stage roadmap task.

## Scope kept
- The app's working source is unchanged: `useRecipeSearch` still creates `TheMealDBAdapter` by default (`src/state/useRecipeSearch.ts:105`). Nothing in the app creates `LocalCatalogAdapter`.
- No Wikibooks text, photo or record is in the app. The test catalog is original synthetic data written for tests. Shanghai Noodles (404206) and all 1000 Wikibooks drafts stay out; the catalog research folder is untouched.
- User data: no schema change, no migration, no SQL change. `saved_recipes` rows keep their JSON; an older row without the new field parses as before (tested).
- Pre-existing uncommitted release-cleanup changes (DevSamplePicker, ScanCameraView, devSamplePhotos, CookScreen, releaseBundleGuard, DevSamplePickerBox) were not touched.

## Files
New:
- `ReapEat/src/integrations/recipes/LocalCatalogAdapter.ts`: `LocalCatalogAdapter` implements the existing `RecipeProviderAdapter`; `validateLocalCatalog`, `LocalCatalogError`, `LOCAL_CATALOG_FORMAT_VERSION = 1`. In-memory, no network, no storage, ships no recipes.
- `ReapEat/src/testSupport/localTestCatalog.ts`: synthetic catalog `localtest` v1 (Test Egg Toast and Test Egg Rice without photo, Test Tomato Pasta with a photo URL on the reserved domain `example.invalid`, one not-admitted entry). Test-only; `releaseBundleGuard` rule (d) fails if app code imports `testSupport`.
- `ReapEat/src/integrations/recipes/__tests__/LocalCatalogAdapter.test.ts` (22 tests).
- `ReapEat/src/screens/__tests__/LocalCatalogScreens.test.tsx` (3 tests).

Changed:
- `ReapEat/src/types/index.ts`: new `RecipeAttribution`; optional `Recipe.attribution`.
- `ReapEat/src/domain/savedRecipe.ts`: `parseStoredRecipe` validates `attribution` when present (absent stays valid).
- `ReapEat/src/domain/recipeDetailText.ts`: `creditLines()` and `NO_PHOTO_CREDIT_TEXT`.
- `ReapEat/src/screens/RecipeDetailScreen.tsx`: a credits block (`detail-credits`) under "Source", only when a recipe has attribution. TheMealDB recipes render as before (tested).
- `ReapEat/src/integrations/recipes/index.ts`: exports the adapter.

## Adapter rules
- Only `admitted: true` entries are found or opened; a missing flag means not admitted; opening an excluded or unknown id throws `RecipeProviderError`.
- Search compares whole names after `normalizeIngredientName` on both sides: "Eggs", "egg" and " EGG " find the same recipes; "oil" does not find "olive oil"; "bre" and "soy" find nothing.
- A catalog is rejected as a whole when: format version differs, catalog id or version is missing, an id lacks the `<catalogId>:` prefix or repeats, attribution is missing or belongs to another catalog version, text authors or licence are empty, a photo URL has no photo credits or credits have no photo, or a recipe fails `parseStoredRecipe`.
- Returned recipes are copies.

## Checks (Mac, 2026-12-05)
| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 (before and after) |
| `npm run lint` | exit 0, no warnings (before and after) |
| `npx jest --no-coverage` | before: 61 suites, 1129 tests passed. After: 63 suites, 1154 tests passed (25 new). The `act(...)` console warnings come from existing suites (RecipeResultsScreen, CookFlow), not from the new ones |

What the new tests prove (Jest, axios and fetch mocked to throw, so any network call fails):
- Search by product through the existing `searchBySelectedNames`, then the existing `match()`:
  - stock eggs 2, bread 2 slices, rice 500 g; N=0 returns nothing (each recipe has one missing position);
  - N=1 returns Test Egg Toast (missing Butter) and Test Egg Rice (missing Soy sauce, written "to taste", quantity null), each missingCount 1;
  - 1 egg for 2 needed plus no butter gives missingCount 2 (excluded at N=1, included at N=2).
- Card without photo: S08 shows `detail-image-blank`, no image, "Source: ReapEat test catalog", credits with "No photo for this recipe.", and the "no link" text.
- Offline re-read: three recipes (one TheMealDB fixture, two local) saved by separate service instances, then listed and opened through a fresh service (stand-in for restart) with network throwing. Attribution is equal to what was saved; S11 shows the blank image box and source; S08 from S11 shows the credits. The TheMealDB recipe comes back unchanged and without credits.
- A stored row with a broken attribution is counted as unreadable and not deleted; an old row without attribution parses.

## Verified on a device
Nothing. No simulator or iPhone run was done for DATA-05a. The adapter is not wired into the app, so a device run could not reach it anyway. Not proven: real SQLite with the new field, airplane mode, layout and Dynamic Type of the credits block, VoiceOver reading order.

## Limits and next steps (not done)
1. Wiring a local catalog into the app (choice of source, mixed results with TheMealDB, no hidden network fallback) is a separate decision.
2. A real catalog file needs admitted records: today the five DATA-04 candidates are only ready for manual review, none is admitted; the Wikibooks licence questions are open.
3. Photos: an image URL is not offline availability; no photo cache exists. Tests only show the blank box when there is no URL.
4. The credits text is a plain block; its wording and layout were not reviewed against the design or by a person.
