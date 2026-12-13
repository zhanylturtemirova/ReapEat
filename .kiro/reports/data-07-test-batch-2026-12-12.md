# DATA-07: local test batch for the offline test build, 2026-12-12

Paths: APP = `reap-eat/ReapEat`, R = `reapeat-catalog-research` (sibling folder outside the repository).
Evidence level of everything below: implemented and auto-verified (Jest, Python, commands, a simulator Debug build). **Nothing was run on a simulator screen or a phone by me, and nothing is device-verified.**
Public admission: **0 recipes.** All 25 entries have `admitted: false`. Inclusion in the test build is a separate flag (`testBuild: true`). The owner has made no text or photo decision for any candidate, and no owner-decisions file was created.

## 1. The batch

Source of the batch: the 27 candidates of `R/data06d-pilot/candidates.json` (catalog data `wikibooks-v3` `3.3.1-draft`). New script `R/data06d-pilot/build_test_batch.py` (reuses `build_package.load_candidates` and `admission.check/to_recipe`; it does not touch the 1000-recipe collector). Output in `R/data06d-pilot/out/test-batch/`: `catalog-test-batch.json`, `test-batch-report.json` (per recipe: source URL, revision link, authors link, named contributors, licence, version, change note, unknown and "to taste" lines, photo state, public admission state, blockers) and `test-batch-report.md`. Catalog id `wikibooks-test`, version `3.3.1-test1`. Copy in the app: `APP/src/dev/data/wikibooks-test-batch.json` (61 KB, Debug only).

Checks for each recipe (all run by the script):
- Source version: pinned wikitext checksum equals the manifest; revision id is in the revision URL; the pinned revision is the latest live revision (`pinnedIsLatest`, `pinnedEqualsLiveChecked` from the candidate record); 0 discrepancies between the stored draft and the pinned text.
- Text rights: licence CC BY-SA 4.0 (accepted list), authors (history) link present, no outside-source phrase on the page, no maintenance template.
- Composition: ingredient and step counts equal the wikitext counts, one procedure section, every ingredient line has a derived product name.
- Readability (added for this batch): title and steps free of wiki markup, every step has at least 4 letters, every ingredient has a name and a measure text, an unknown quantity has no unit, the source URL is an `https://en.wikibooks.org/` link.
- Quantities: produced by `admission.to_recipe`. A line without a usable number keeps `quantity: null`, `unit: ''` and the measure text as written. In this batch 76 of the 130 ingredient lines have an unknown quantity; "Salt, to taste" stays required and unknown.
- Text changes recorded on every recipe: "Converted from the pinned wikitext to structured lines by the ReapEat collector; product names derived by rules; measures kept as written; no step text changed."
- Photos: **none in any recipe.** All 27 photos are marked doubtful or not visually checked in `candidates.json` (3 have a candidate file: Champorado, Omelette of Breadcrumbs, Tzatziki). Match to the dish and the right to use are confirmed for none, so every card is without a photo.
- Stated servings are not carried (the app has none): Spaghetti Aglio e Olio `1–2`, Microwaved Basmati Rice `1`, Tuwo Shinkafa `3–6`, Acorn Crusted Salmon `2 servings`.

### Included in the test build (25), public admission: none

| wiki page id | title | source revision | ingredient / step lines | unknown qty | "to taste" | stated servings |
|---|---|---|---|---|---|---|
| 205037 | Coleslaw II | 4630333 | 9 / 4 | 3 | 0 | - |
| 45266 | Ragi Dosa (South Indian Millet and Rice Pancake) | 4526639 | 4 / 5 | 1 | 1 | - |
| 457015 | Tubani (Nigerian Corn and Soybean Fritter) | 4505838 | 7 / 3 | 2 | 0 | - |
| 456803 | Irio (Kenyan Mashed Potatoes with Veggies) | 4505757 | 6 / 4 | 6 | 0 | - |
| 299146 | Russian Salad | 4518159 | 7 / 4 | 1 | 0 | - |
| 156566 | Simple Spaghetti | 4525181 | 5 / 7 | 3 | 0 | - |
| 308380 | Spaghetti Aglio e Olio | 4505815 | 5 / 6 | 5 | 0 | 1–2 |
| 112566 | Penne with Hearty Meat Sauce | 4525011 | 6 / 7 | 4 | 0 | - |
| 447283 | Asondo (Nigerian Dried Sweet Potatoes) | 4229141 | 2 / 3 | 2 | 0 | - |
| 446463 | Boiled Sweet Potato | 4494688 | 3 / 5 | 3 | 0 | - |
| 21191 | Vegetable Soup | 4523475 | 7 / 2 | 4 | 0 | - |
| 139294 | Fried Chicken and Fried Potatoes | 4507415 | 5 / 6 | 3 | 2 | - |
| 281314 | Microwaved Basmati Rice | 4513028 | 3 / 5 | 1 | 0 | 1 |
| 132675 | Loco Moco (Rice with Egg and Hamburger) | 4512955 | 4 / 4 | 3 | 0 | - |
| 446249 | Tuwo Shinkafa (Nigerian Mashed Rice) | 4603846 | 2 / 7 | 1 | 0 | 3–6 |
| 464982 | Champorado (Chocolate Rice Porridge) | 4517854 | 5 / 5 | 3 | 0 | - |
| 92850 | Poached Egg | 4500505 | 2 / 5 | 2 | 0 | - |
| 457044 | Fried Plantain and Egg | 4512197 | 4 / 4 | 4 | 0 | - |
| 360917 | Omelette of Breadcrumbs | 4517804 | 6 / 3 | 4 | 0 | - |
| 446973 | Nigerian Egg Stew | 4518664 | 6 / 5 | 2 | 1 | - |
| 266778 | Acorn Crusted Salmon | 4512396 | 3 / 9 | 2 | 0 | 2 servings |
| 128463 | Tzatziki | 4519035 | 8 / 5 | 3 | 1 | - |
| 291664 | Kanachi (Armenian Herb Salad) | 4518146 | 7 / 4 | 7 | 0 | - |
| 456250 | Guacamole (Chile-Free) | 4517631 | 7 / 4 | 3 | 1 | - |
| 257890 | Kabab Barg (Persian Grilled Meat) | 4516302 | 7 / 4 | 4 | 0 | - |

Each page URL is `https://en.wikibooks.org/wiki/Cookbook:<title>`, authors link `...?action=history`, revision link `https://en.wikibooks.org/w/index.php?oldid=<revision>`. Full per-recipe record (named contributors, machine warnings, "to taste" and optional lines): `R/data06d-pilot/out/test-batch/test-batch-report.json`.

### Deferred (2), with the reason
| wiki page id | title | reason |
|---|---|---|
| 462086 | Sauerkraut II | Preserve: the steps say to check daily and wait until sour, so it is not a cook-now dish for the Cook tab. **Agent judgement; the machine checks passed.** |
| 219421 | Stuffing | A filling for roasted poultry, not a dish on its own; the steps assume a chicken or turkey. **Agent judgement; the machine checks passed.** |

Deferral is not rejection and is not an owner decision. The 2 reasons live in `SOFT_DEFERRALS` in `build_test_batch.py`; the owner may overrule them. Other recipes weak for shortage maths but kept in: Kanachi (7 of 7 lines without amount), Irio (6 of 6), Asondo (2 of 2), Fried Plantain and Egg (4 of 4): they match by presence only.

### Public admission status (separate)
All 27 candidates: owner text decision admit/reject **pending**, owner photo decision keep/none **pending**. Open owner questions from `stage-1-catalog-and-matching-2026-12-09.md` stay open: "to taste" lines stay required with unknown quantity (Ragi Dosa, Fried Chicken and Fried Potatoes, Nigerian Egg Stew, Tzatziki, Guacamole), stated servings not carried, the count-word rule (47 lines went from pcs to unknown), optional line inside a required position.

## 2. How the batch is wired (APP)
- `src/integrations/recipes/LocalCatalogAdapter.ts`: entries gain an optional `testBuild` flag, separate from `admitted`. The constructor takes `{ scope: 'admitted' | 'testBuild' }`. Default scope `admitted` behaves as before (the test batch serves **0** recipes there). Scope `testBuild` serves exactly the flagged entries and never reads `admitted`.
- `src/dev/localTestBatch.ts` (new) loads the JSON. `src/dev/devRecipeSource.ts` gains the source `'batch'` (stored under the existing Debug key `@reapeat/dev_recipe_source`; `'themealdb'` stays the default).
- `src/dev/DevRecipeSourceBox.tsx`: a second switch "Developer: local test batch (Wikibooks)" next to the existing pilot switch (pilot behaviour unchanged). The note under the switches says: no network, not publicly admitted, no fallback to TheMealDB.
- `src/screens/CookScreen.tsx`: the type of the Debug source widened to include `'batch'` (3 lines). The Fridge and Cook tabs are the normal ones: with the switch on, `adapterFor('batch')` is passed to the results screen. There is **no fallback**: `useRecipeSearch` is given the adapter and never builds a `TheMealDBAdapter` in that case; an empty result is the normal empty state.
- Explicit local mode = the Debug switch (a choice the tester makes and that is stored). Release has no switch: `src/state/useRecipeSearch.ts:111` still builds `new TheMealDBAdapter()` and the production bundle contains none of the batch (section 5).
- Guard: `releaseBundleGuard.test.ts` regex now also names `localTestBatch`.

Simulator build: Debug configuration for the iOS Simulator (SDK `iphonesimulator`) built from the command line, signing off (`CODE_SIGNING_ALLOWED=NO`), in `/tmp` derived data, nothing launched. Run it: Metro in `ReapEat/` (`npx react-native start`), install and run with `npx react-native run-ios --simulator "iPhone 17"`, then Cook tab, bottom of the screen, switch "Developer: local test batch (Wikibooks)". The first run reads the stored choice asynchronously; wait for the note "Recipe source: local test batch" before tapping Find recipes.

## 3. End-to-end check without network (Jest, `__tests__/DevTestBatch.test.tsx`, 8 tests)
Through the real `<App />` with `__DEV__` true; axios and fetch throw and **every test asserts they were never called** (so TheMealDB is not reached, also when nothing is found). Inventory is a read-only mock; saved recipes use the real `SavedRecipesService` over the fake table. The recipe is the real batch recipe **Omelette of Breadcrumbs** (4 eggs, 25 g breadcrumbs, garlic and parsley without a usable amount, salt and olive oil as pantry staples).

| Scenario (Fridge: eggs with a near Use by date, Cook with this) | N | Result |
|---|---|---|
| eggs 4, breadcrumbs 25 g, garlic, parsley | 0 | recipe present; no "To buy" group (enough at home is not a purchase); "Uses selected: egg", "Also uses from your fridge: breadcrumb"; "Check quantity": garlic and parsley named with their recipe measure |
| eggs 4, garlic, parsley, no breadcrumbs | 0 | recipe absent |
| same stock | 1 | present, `To buy: breadcrumb: 25 g` |
| eggs 3, breadcrumbs 10 g, garlic, parsley | 1 | absent |
| same stock | 2 | present, `To buy: egg: 1 pcs (have 3 pcs, need 4 pcs); breadcrumb: 15 g (have 10 g, need 25 g)` |
| eggs 4, garlic | 2 | every shown recipe names the eggs under "Uses selected" or "Check quantity" |
| near-date Caviar (no recipe in the batch) | 2 | empty state with "Only recipes that use Caviar are shown", "Change missing allowed" and "Back to my selection"; no network error, no provider error |
| N=1 stock with eggs 4 | 1 | open the recipe: `To buy: breadcrumb: 25 g`, no photo, source "Wikibooks Cookbook"; save; unmount; a new `<App />`; Saved; open: source link, `Text: Wikibooks contributors (...action=history). Licence: CC BY-SA 4.0 ...`, `Version: wikibooks-test 3.3.1-test1, source version 4517804.`, change note, "No photo for this recipe."; no inventory write |

Also: the batch switch writes only its own key and leaves user preferences alone; with `__DEV__` false the switch is absent.

## 4. Coverage on the baskets used before (APP `__tests__/testBatchCoverage.test.ts`, output `R/v3-draft/batch-coverage-5.json`)
Matched recipes at N = 0 / 1 / 2 through the real search (first 3 selected names searched) and `match()`, local batch of 25 recipes (all opened: 4 to 8 recipes found per basket, so cap 10 and cap 60 are equal for it). TheMealDB column: recorded control sample of 2026-12-07 replayed through the real adapter, cap 60 (60 recipes opened out of 92 to 288 found); a snapshot, not the live service.

| basket | searched names | found | N=0 | N=1 | N=2 | TheMealDB control N=0/1/2 |
|---|---|---|---|---|---|---|
| breakfast | Eggs, Milk, Flour | 5 | 1 | 2 | 2 | 1/5/13 |
| chicken-dinner | Chicken breast, Onion, Rice | 5 | 0 | 0 | 2 | 0/0/0 |
| spinach-potato | Spinach, Potatoes | 4 | 0 | 0 | 1 | 0/0/2 |
| pasta-tomato | Pasta, Tomatoes, Garlic | 5 | 0 | 0 | 1 | 0/0/0 |
| root-veg | Potatoes, Carrots, Onion | 6 | 0 | 0 | 1 | 0/0/0 |
| breakfast-short | Eggs, Milk, Flour | 5 | 1 | 2 | 2 | 0/2/6 |
| eggs-one | Eggs, Milk, Flour | 5 | 1 | 2 | 2 | 0/1/4 |
| cabbage | White cabbage, Onion, Carrots | 4 | 0 | 0 | 0 | **not in control sample** |
| small-leftovers | Eggs, Rice, Onion | 8 | 1 | 2 | 5 | **not in control sample** |
| quantity-short | Eggs, Pasta, Rice | 6 | 1 | 2 | 3 | **not in control sample** |

For the three new baskets TheMealDB has no numbers: the sample lacks `white_cabbage` and some recipe lookups; this task did not record anything new (no network). It is not "0 matches".

Where matching is weak (findings from the numbers above):
- **cabbage: 0 / 0 / 0.** The batch has no recipe that uses white cabbage as a named product (the 4 found come from Onion and Carrots), and the 3 name cap leaves Potatoes unsearched.
- **chicken-dinner, pasta-tomato, root-veg, spinach-potato: nothing at N≤1** (1 to 2 recipes at N=2). The batch has few chicken, pasta, spinach and potato dishes among 25 recipes, and most ingredient lines are not comparable with stock, so many recipes fail on missing positions.
- **egg baskets are the strong spot** (1 / 2 / 2 up to 1 / 2 / 5), but the recipes that match at N≤1 are mostly very short ones (Poached Egg, Fried Plantain and Egg) whose amounts are unknown, so they match by presence only.
- TheMealDB gives more at N=1 and N=2 where it has hundreds of recipes (breakfast 5 and 13), and nothing for 4 of the other baskets in the first 60 opened. Small samples; not a quality ranking.
- The batch is 25 recipes. It is a breadth test of the wiring, not a usable catalog for users.

## 5. Results of commands (APP, 2026-12-12)
- `npx tsc --noEmit -p .`: exit 0, no errors.
- `npx eslint .`: 0 errors, 6 warnings (the same 6 `eslint-disable` warnings in `src/dev/cookingLine/` copies as before).
- `npx jest` (full): 81 suites passed, 1 skipped (the source comparison needing env vars), **1406 tests passed**, 1 skipped.
  New or changed tests: `__tests__/DevTestBatch.test.tsx` (8), `__tests__/testBatchCoverage.test.ts` (2), `src/dev/__tests__/localTestBatch.test.ts` (8); `releaseBundleGuard` still passes.
- `REAPEAT_THEMEALDB_SAMPLE=... REAPEAT_BATCH_COVERAGE_OUT=... npx jest __tests__/testBatchCoverage.test.ts`: 2 passed, wrote `R/v3-draft/batch-coverage-5.json`.
- Research side (R/data06d-pilot): `python3 build_test_batch.py`: 25 included, 2 deferred, public admission 0. `python3 -m unittest discover -s tests`: 19 tests OK (12 earlier + 7 new in `tests/test_build_test_batch.py`).
- Production JS bundle (`npx react-native bundle --platform ios --dev false`): exit 0, 1,588,479 bytes. Search results: `wikibooks-test` 0, `Omelette of Breadcrumbs` 0, `Cookbook:` 0, `dev-recipe-source-batch-switch` 0, `wikibooks-pilot` 0, control `Cook with this` 1. `src/state/useRecipeSearch.ts:111`: `defaultAdapter = new TheMealDBAdapter();` (Release default unchanged).
- Simulator Debug build: see section 6.

## 6. What was not checked
- Nothing on a simulator screen or a phone: card layout with long Wikibooks lines, Dynamic Type, VoiceOver, the real SQLite restart (the restart test uses an in-memory stand-in), the feel of the switch.
- The Cook tab reads the stored source choice asynchronously after it mounts; a very fast tap on Find recipes right after launch could still search with the previous choice. Not observed, not tested on a device.
- TheMealDB numbers for cabbage, small-leftovers and quantity-short (no recording).
- Photos: none checked or added. Image rights for the 3 candidate photos need the owner and a visual check.

## 7. What remains before Release switches to the local catalog
1. Owner decisions: text admit or reject for each recipe, photo keep or none, the "to taste" lines, stated servings, the count-word rule, the optional-inside-required rule, the countable list. Only then can a package with `admitted: true` exist (`build_package.py` with the owner's decisions file).
2. A larger batch: 25 recipes give 0 results at N≤1 for most non-egg baskets. Decide the target size and the allowed gaps (cabbage, chicken, pasta) before the switch.
3. Wire Release: replace the Debug-only loading (`__DEV__`-guarded `require`) by a Release path that loads only publicly admitted entries (`scope: 'admitted'`), keep TheMealDB as an explicit decision (fallback, or none), and update `releaseBundleGuard` and the production bundle check.
4. Source credits UI in Release: licence, authors link and change note are shown in S08 and Saved (already built); check them on a phone with large text.
5. Real device passes: restart persistence on a phone, Dynamic Type, VoiceOver, search latency.
6. Paid TheMealDB key is not needed for the local mode; the TheMealDB release terms (Q6, Q7) stay open if it remains a source.
7. Files outside this change that need updating by the owner: steering `tech.md`/`recipe-rules.md` (new `testBuild` flag and scope, Debug source `batch`).

## 8. Changed files
APP: `src/integrations/recipes/LocalCatalogAdapter.ts` (flag and scope), `src/dev/devRecipeSource.ts`, `src/dev/DevRecipeSourceBox.tsx`, `src/screens/CookScreen.tsx` (type only), `src/__tests__/releaseBundleGuard.test.ts` (regex); new: `src/dev/localTestBatch.ts`, `src/dev/data/wikibooks-test-batch.json`, `src/dev/__tests__/localTestBatch.test.ts`, `__tests__/DevTestBatch.test.tsx`, `__tests__/testBatchCoverage.test.ts`.
R: new `data06d-pilot/build_test_batch.py`, `data06d-pilot/tests/test_build_test_batch.py`, `data06d-pilot/out/test-batch/*`, `v3-draft/batch-coverage-5.json`. Not touched: the collector, `candidates.json`, `selection.json`, `out/catalog-package.json` (still the empty package), any owner-decisions file, the 1000-recipe drafts.
