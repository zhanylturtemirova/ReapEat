# DATA-06b: optional ingredients outside N, and the comparison repeated with a TheMealDB control sample

Date 2026-12-07. Commands only; Xcode and Simulator not opened. Default source stays TheMealDB (`useRecipeSearch.ts:105`), Release unchanged, nothing published, no record admitted (0 of 1000).

## 1. Optional ingredients
App changes (uncommitted):
- `src/types/index.ts`: `RecipeIngredient.optional?: boolean` (absent = required, old behaviour); `MatchedLine.optional`.
- `src/domain/recipeMatching.ts`: a position whose lines are all optional never counts toward N (missing or short). Ranking, dates, pantry and unknown-quantity rules unchanged.
- `src/domain/savedRecipe.ts`: `parseStoredRecipe` accepts the field only as a boolean.
- `src/domain/recipeResultText.ts`: `optionalItemTexts`, group `Optional (not counted)`; optional positions leave Missing, uses groups, pantry and unverified notes.
- `src/domain/recipeDetailText.ts`: S08 line state "Optional · not in your fridge / in your fridge / not enough".
- Card and S08 join the optional group like Missing. Steering: `.kiro/steering/recipe-rules.md`, section "Optional ingredients".
Catalog side: `data05-admission/admission.py` writes `optional: true` only for an explicit optional hint (line, heading, parent line); `validate_package` rejects any other value. Comparison catalog 3.1: 121 optional lines in 80 recipes.

Checks:
- New Jest: `src/domain/__tests__/optionalIngredients.test.ts` (11), 1 screen test in `MatchGroupsScreens.test.tsx`, 1 in `LocalCatalogAdapter.test.ts`.
- Palatschinken (wikibooks:101906, revision 4535125, lines copied as extracted) with eggs, milk, flour, butter: passes at **N=0**, missingCount 0; Optional group lists rum ("not in your fridge") and mineral water ("pantry staple", existing rule: "water" is a staple word). Without the field: fails at N=0 and counts rum (old behaviour).
- Saved and read back (fresh service): field kept, the match is identical; opened from Saved it shows "Missing: nothing" and the Optional group. A non-boolean value makes the row unreadable instead of silently required.
- "To taste" alone is not optional (test). A position with one required and one optional line stays required (test).
- All earlier tests unchanged and green: `npx jest --no-coverage` 67 suites passed + 1 skipped, 1190 tests; `npx tsc --noEmit` 0; `npm run lint` 0. Catalog tests: collector 85, normalizer 70, admission 19, catalog-v3 10, all OK.

## 2. Defects found while checking shortages, fixed with regressions (normalizer-v2/3)
Reading the matched results showed wrong shortage reasons caused by names, not by matching:
| Defect | Example | Fix |
| --- | --- | --- |
| "X or to taste" left "or" in the name, so salt was not a pantry staple and counted as missing | 470265 Kuli-kuli "½–1 teaspoon salt or to taste" → `salt or` | conjunctions at the edges of a name are dropped |
| State words joined by "and" left "and" | "2 cups peeled and diced potatoes" → `and potato` | same |
| Two products in one line read as one name | "Salt and ground black pepper to taste", "Tahini and water" | status `unknown`, reason `twoProductsInOneLine`, parts listed, not guessed ("half and half" stays a product) |
| "or more / or less" read as part of the name | "1 teaspoon or more of salt" → `or more of salt` | kept as an approximate measure qualifier |
Effect on the 1000: machine-passed 452 → **442** (10 recipes now have a two-products line to decide), names with a stray "and/or" in the comparison catalog 25 → 0 (only "half and half" left). Set rebuilt as catalog version 3.1-draft; the frozen sources and v1/v2 are unchanged (hash test).

## 3. Comparison repeated
Same 5 baskets, pantry on, N = 0/1/2, the app's `searchBySelectedNames` and `match()`, **same budgets for both sources**: 3 names per search, first batch of 10 opened, and up to the app's total cap of 60 opened.

TheMealDB control sample: `themealdb-control-2026-12-07/` (research folder only, not published, outside every repository). Recorded once with TheMealDB's public test key, which its own pages allow for development use (`.kiro/reports/recipe-source-decision-2026-12-02.md`, api.php and terms_of_use.php). Exactly the app's requests: 12 filter calls and 221 lookups (233 requests, 1 s apart, `record.py`, `manifest.json`), replayed through the real `TheMealDBAdapter`; an unrecorded request fails the run. It is a one-day snapshot of the first 60 ranked recipes per basket, not the live service and not a random sample of its database.

Run: `REAPEAT_COMPARISON_CATALOG=…/v3-draft/comparison-catalog.json REAPEAT_THEMEALDB_SAMPLE=…/themealdb-control-2026-12-07 REAPEAT_COMPARISON_OUT=…/v3-draft/source-comparison-2.json npx jest --no-coverage __tests__/sourceComparison.test.ts`. Results: `v3-draft/source-comparison-2.json`.

Matched recipes, N=0 / 1 / 2:
| Basket | Local, 10 opened | TheMealDB sample, 10 opened | Local, up to 60 | TheMealDB sample, up to 60 |
| --- | --- | --- | --- | --- |
| breakfast (eggs, milk, flour) | 2 / 4 / 6 (110 found) | 0 / 1 / 2 (213 found) | 3 / 10 / 19 | 1 / 5 / 13 |
| chicken dinner (chicken breast, onion, rice) | 0 / 0 / 1 (93) | 0 / 0 / 0 (245) | 0 / 2 / 5 | 0 / 0 / 0 |
| spinach + potato | 1 / 1 / 1 (34) | 0 / 0 / 1 (92) | 3 / 4 / 6 | 0 / 0 / 2 |
| pasta + tomato + garlic | 0 / 0 / 1 (86) | 0 / 0 / 0 (235; "pasta" returns 0) | 0 / 2 / 3 | 0 / 0 / 0 |
| root veg (potatoes, carrots, onion) | 0 / 0 / 0 (99) | 0 / 0 / 0 (288) | 3 / 6 / 9 | 0 / 0 / 0 |
Empty results (of 5 baskets) at N=0/1/2: local-10 3/3/1, sample-10 5/4/3, local-60 2/0/0, sample-60 4/4/3. Old fixtures (3 recipes): 5/5/5; reported separately and not counted as a result for either side.

Shortage correctness: all shortage reasons of the matched results at N=2, cap 60, were read against the recipe text and the basket: 26 local and 8 TheMealDB results. After the fixes in section 2 every listed shortage is a line the basket does not contain under the current rules; missingCount equals the number of missing required positions (optional ones are listed, not counted, e.g. 470265: 3 missing lines, 2 optional, count 1). No "short" state occurred: the baskets hold enough of each product, so quantity comparison is covered by unit tests, not by this run. Before the fixes, salt in 470265 was a false shortage.

Composition quality (opened recipes, cap 60):
| | Local | TheMealDB sample |
| --- | --- | --- |
| lines with no usable quantity | 1834 of 2621 (70 %) | 437 of 3394 (13 %) |
| lines marked optional | 80 | 0 (the API has no such field) |
| unverified lines among matched recipes at N=2 | 28 of 211 | 24 of 99 |
The local share is high because the package stores a number only for g, kg, ml, l or a plain count; cups and spoons keep their text. TheMealDB's parser keeps cup/tbsp numbers, but they still compare only with the same unit word, so against stock in g or l they end up "quantity not verified" too (24 of 99). Both sides use the same matching rules. The local recipes are 442 machine-passed drafts, none admitted; they are made servable in memory for this test only.

Speed (in-process, median of 5): local 3–6 ms, sample replay 1–3 ms per search. Live network time is not measured.

Offline: local search works with the network failing; TheMealDB returns `NetworkUnavailableError`. Saved copies of both read back with the network failing; the local copy keeps source URL, revision and licence.

## 4. Photo checks (limits)
- Local comparison catalog: no photos at all (`imageURL` null), by design until a person decides.
- TheMealDB sample: 60 of 60 opened recipes per basket have a thumbnail URL; `strCreativeCommonsConfirmed` is null for all 221 recorded meals, so the licence of each image is unknown; the terms require crediting TheMealDB as the source. Images were not downloaded or looked at.
- Catalog v3: Commons metadata for 883 files, 894 photos not visually checked by anyone.

## 5. Blockers
1. 0 records admitted; owner decisions pending.
2. TheMealDB's test key may not be used for an App Store release (unchanged); the control sample is development use only.
3. No A-or-B field yet (237 recipes) and 289 recipes with an ambiguous required line, 10 more with a two-products line: these need a person.
4. Licence decision for CC BY-SA text and CC photos; 894 photos not looked at.
