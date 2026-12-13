# DATA-08: extending the local test batch for the five weak baskets, 2026-12-12

Paths: APP = `reap-eat/ReapEat`, R = `reapeat-catalog-research` (sibling folder outside the repository), P = `R/data06d-pilot`.
Evidence level: implemented and auto-verified (Jest, Python, commands). **Nothing was run on a simulator screen or a phone, no native code changed, no network was used by the work or by the tests.**
Public admission: **0 recipes.** Every entry of the batch still has `admitted: false`; inclusion in the test build is the separate flag `testBuild`.

## 1. Result in one table

Goal: at least one fitting recipe at N <= 1 for each of the five weak baskets, with the original matching rules and the baskets unchanged.

| Basket (DATA-07 name) | Before (N=0/1/2) | After (N=0/1/2) | Goal at N <= 1 |
|---|---|---|---|
| spinach + potatoes (`spinach-potato`) | 0/0/1 | 1/1/2 | **met** (Potato Chips) |
| root vegetables (`root-veg`) | 0/0/1 | 1/1/2 | **met** (Potato Chips) |
| cabbage + onion + carrots (`cabbage`) | 0/0/0 | 0/0/1 | **not met on the current data** (Fårikål needs N=2) |
| chicken + rice (`chicken-dinner`) | 0/0/2 | 0/0/2 | **not met** |
| pasta + tomatoes (`pasta-tomato`) | 0/0/1 | 0/0/1 | **not met** |

Two of five baskets reach the goal. Section 6 says what is missing for the other three. The other five baskets are unchanged.

Read the two "met" rows with care:
- **Potato Chips has no amounts** (`Potatoes`, `Vegetable oil`, `Salt`, all unknown). Its potatoes can never be "short", so it fits at N=0 for any stock that holds potatoes. The goal is met formally. It is weak evidence of coverage.
- **The recipes were chosen by running them against these same baskets.** The table therefore overstates how well the batch covers baskets in general. I did not change a basket, a rule or a stock to help a result.

## 2. How the recipes were chosen

Script: `P/build_data08.py` (steps `pool`, `select`, `build`), the real search and matcher in `APP/__tests__/batchSelectionProbe.test.ts` (research only, skipped without env vars), the ten baskets in one shared module `APP/src/testSupport/coverageBaskets.ts` (values copied unchanged).

Rule, written before the first probe (full text in the docstring of `build_data08.py` and in `P/out/data08/selection-data08.json`):
1. A recipe is a candidate for a basket when `match()` with N = 1 (pantry staples on) lists it, i.e. it needs **at most one purchase**.
2. Rank: more searched products used, lower missing count, fewer required lines without a usable quantity, fewer lines + steps, then id.
3. Add until two recipes of the batch fit the basket at N <= 1, at most three new per basket.
4. Skip a recipe that fails the readability checks of `build_test_batch.py` or that I judged not to be a dish.

**Two amendments, made after the first probe, which I want you to see:**
- **Rule 5, tiers.** The first probe used only the 183 recipes that DATA-06d calls eligible (minus the 27 already in the batch, 153 left, "tier A"). It found nothing at N <= 1 for chicken + rice and for cabbage. I then also allowed "tier B": recipes DATA-06d excluded **only** by an agent heuristic that does not make a shopping list wrong: `notSimple`, `notAMeal` (title regex) and `reviewFinding:listedButNotInSteps`. That added 89 recipes (pool 242). **Never relaxed:** your rules (A or B line, generic product, two products in one line, licence, owner exclusion) and every finding that could leave a list incomplete or a record doubtful (`stepUsesUnlistedIngredient`, `doubtfulSectionOutsideList`, `possibleDuplicate`, `pageEditedSincePin`). Tier B recipes rank after tier A and were read by hand.
- **Rule 6, cabbage scenario.** No cabbage recipe fits the cabbage basket at N <= 1, but you asked for a check of a cabbage in the Cook-with-this path. So one recipe with a cabbage product was added: the pool recipe with a cabbage product and the fewest required lines (Fårikål, 5 lines; the next ones have 13 and 16). It is **not counted as meeting the goal**.

Probe result at N <= 1 (pool, then judgement):

| Basket | Found at N <= 1 | Kept | Left out, and why |
|---|---|---|---|
| spinach-potato | Potato Chips (A, 0 missing), Potatoes Anna (A, 1 missing) | Potato Chips | **Potatoes Anna: data defect.** "4 potatoes, optionally peeled" is flagged `optional` because of the word "optionally", which refers to peeling. The recipe would pass with no potatoes at home and the list would not tell the user to buy them. For the normalizer (DATA-02). |
| root-veg | the same two, plus Carrot Jam (B) | Potato Chips | Carrot Jam: a preserve, not a dish |
| pasta-tomato | Toum, a garlic sauce (A) | none | a condiment, not a dish |
| chicken-dinner | Rice Milk (B) | none | a drink, not a dish |
| cabbage | none | (rule 6: Fårikål) | |

The target of two recipes per basket (rule 3) was not reached for any basket: each of the two met baskets has exactly one new recipe, because the second candidate (Potatoes Anna) was judged out.

I checked every `optional` line of the batch and the pool for the same defect. The only false one is Potatoes Anna. "optional but recommended" (Simple Spaghetti) is explicit in the source and correct.

## 3. What was added to the batch (27 recipes, was 25)

Catalog `wikibooks-test` version **`3.3.1-test2`** (was `3.3.1-test1`). Built by `P/build_data08.py build` into `P/out/test-batch-v2/` (`catalog-test-batch.json`, `test-batch-report.json/.md`, `new-candidates-for-admission.md`); copied unchanged to `APP/src/dev/data/wikibooks-test-batch.json` (66 KB, Debug only; the two files are byte-identical).

| id | Title | Tier | Revision | Authors | Licence | Lines / steps | Unknown amounts | Photo |
|---|---|---|---|---|---|---|---|---|
| `wikibooks-test:447607` | Potato Chips | A | [4503524](https://en.wikibooks.org/w/index.php?oldid=4503524) | [history](https://en.wikibooks.org/wiki/Cookbook:Potato_Chips?action=history) | CC BY-SA 4.0 | 3 / 10 | all 3 (`Potatoes`, `Vegetable oil`, `Salt`) | none |
| `wikibooks-test:469521` | Fårikål (Norwegian Lamb and Cabbage Stew) | B | [4630337](https://en.wikibooks.org/w/index.php?oldid=4630337) | [history](https://en.wikibooks.org/wiki/Cookbook:F%C3%A5rik%C3%A5l_(Norwegian_Lamb_and_Cabbage_Stew)?action=history) | CC BY-SA 4.0 | 5 / 6 | `6 dl water` (dl is not converted) | none |

- Same checks as DATA-07 for each: pinned wikitext checksum equals the manifest, revision id in the revision URL, 0 discrepancies between the stored draft and the pinned text, ingredient and step counts equal the wikitext, readability (no wiki markup, no empty step, unknown amount has no unit). Text changes recorded: "Converted from the pinned wikitext ... measures kept as written; no step text changed."
- Fårikål was in tier B because `listedButNotInSteps` flagged "mutton shoulder" and "whole black peppercorns". I read the six steps: they say "meat" and "salt and pepper", so the flag is a naming artefact and the list is complete (the steps also say "serve with boiled potatoes", a serving suggestion).
- **Photos: none.** The page photos (`File:Potato-Chips.jpg`, `File:Får_i_kål.jpg`) are marked doubtful in the research data; match to the dish and the right to use are not confirmed.
- **Not done for these two** (done for the first 27 in DATA-06d, needs the Wikibooks API): the live-revision check (is the pinned revision still the latest?) and the list of named contributors. The history link is the authoritative author list. Both are recorded in the report as "NOT DONE (needed before public admission)". This does not block the test build.
- The two deferred recipes of DATA-07 (Sauerkraut II, Stuffing) stay deferred.

## 4. Short list of new candidates for the public admission decision

Nothing here is admitted. Full detail: `P/out/test-batch-v2/new-candidates-for-admission.md`.

| Candidate | Why it is on the list | Owner decisions | Open points |
|---|---|---|---|
| Potato Chips | covers potatoes for two baskets | text admit or reject; photo none (confirm); confirm the three amounts stay unknown | It is a snack (deep-fried). The live revision check is still to do. |
| Fårikål | the only eligible recipe that names "white cabbage" | text admit or reject; photo none (confirm); confirm `6 dl water` stays unknown | Tier B (flag `listedButNotInSteps`, read by hand). A 3-hour mutton stew, 2 kg meat. The live revision check is still to do. |

The first 25 recipes of DATA-07 stay pending. Open owner questions of earlier reports are unchanged: "to taste" lines, stated servings, the count-word rule, an optional line inside a required position, the countable list.

## 5. The race after launch (the risk noted in DATA-07)

**Reproduced first.** `APP/__tests__/DevLocalModeRace.test.tsx` holds back the answer of the stored-source read with a gate on `AsyncStorage.getItem` (value taken when called, delivered late), so the early tap is exact. Before the fix, 4 of 5 tests failed:
- a tap on "Find recipes" before the read finished, with the batch chosen earlier: **`axios.get` (TheMealDB) was called once**, in the "Cook with this" path, in a plain selection, and with the older pilot source;
- the user turns the batch on while the stored value is still arriving: the late answer **flipped the switch back** to the stored source.

**Fix** (Debug code only):
- `src/screens/CookScreen.tsx`: the recipe source is now chosen at the moment of the tap and frozen into the search request, like the other fields. If the stored value has not been read or chosen yet, the tap waits for the read (`devSourceKnown`, `devSourceNow`, `changeDevSource`); a choice made while waiting wins. The adapter is passed as `request.adapter`; the old render-time `devAdapter` is removed. The module is still loaded by a single `require` inside `__DEV__ ?`, and its types are declared locally, so the normal build imports nothing from `src/dev`.
- `src/dev/DevRecipeSourceBox.tsx`: a late stored value no longer overrides a switch the user has already touched (`touched` ref).

**After the fix** all 5 tests pass: the early tap does not search, no request is made, no results screen appears, and after the read the local batch is searched ("To buy: breadcrumb: 25 g"); the pilot source is waited for in the same way; after the read the stored source is used at once; the user's choice is kept. Release guard (`releaseBundleGuard`), `DevLocalPilot`, `DevTestBatch` and `CookWithThis` still pass. Proven in Jest only; not observed on a simulator or a phone.

## 6. The same ten baskets, before and after (N = 0 / 1 / 2 matched)

Measured by one run of the real search and `match()` (first three selected names searched, pantry staples on, no allergy filter). Before = the 25-recipe batch of DATA-07 run through the same code now; its 20 rows equal the numbers recorded in DATA-07 (`R/v3-draft/batch-coverage-5.json`, 0 mismatches). Cap 10 and cap 60 give identical numbers for all ten (at most 8 recipes are found per basket). TheMealDB = the recorded control sample of 2026-12-07 replayed offline at cap 60 (60 of 92 to 288 found opened); a snapshot, not the live service. Output: `R/v3-draft/batch-coverage-6.json`.

| Basket | Recipes found | Before | After | TheMealDB control |
|---|---|---|---|---|
| breakfast | 5 | 1/2/2 | 1/2/2 | 1/5/13 |
| chicken-dinner | 5 | 0/0/2 | 0/0/2 | 0/0/0 |
| spinach-potato | 5 | 0/0/1 | **1/1/2** | 0/0/2 |
| pasta-tomato | 5 | 0/0/1 | 0/0/1 | 0/0/0 |
| root-veg | 7 | 0/0/1 | **1/1/2** | 0/0/0 |
| breakfast-short | 5 | 1/2/2 | 1/2/2 | 0/2/6 |
| eggs-one | 5 | 1/2/2 | 1/2/2 | 0/1/4 |
| cabbage | 5 | 0/0/0 | 0/0/**1** | **not in control sample** |
| small-leftovers | 8 | 1/2/5 | 1/2/5 | **not in control sample** |
| quantity-short | 6 | 1/2/3 | 1/2/3 | **not in control sample** |

TheMealDB has no numbers for the last three: the recording lacks `white_cabbage` and some recipe lookups, and nothing new was recorded. That is "no data", not zero.

### What is missing for the three baskets that do not reach the goal

Nearest recipes from the probe (missing counts under the unchanged rules):

| Basket | Nearest recipe | Missing | What it would need |
|---|---|---|---|
| cabbage | Fårikål (now in the batch) | 2 | mutton shoulder 2000 g and whole black peppercorn 5 tsp. The stock is "White cabbage 1 pcs" and the recipe says "2 kg white cabbage": pieces against kilograms cannot be compared, so the cabbage line is "Check quantity", not enough. |
| chicken + rice | French Onioned Chicken (tier B, not in the batch) | 2 | egg and french-fried onion, both without a stated amount. In the batch: Ragi Dosa (needs ragi and urad dal) and Kabab Barg (lamb and saffron). No recipe that uses chicken breast needs fewer than two other products. |
| pasta + tomatoes | Spaghetti Aglio e Olio (in the batch) | 2 | spaghetti and Italian parsley, because the stock is called "Pasta" and the recipe's product is "spaghetti". |

Where the supply is lost (recipes of the 1000-record draft that name the product as an ingredient line; `R/data06d-pilot/out/data08/gap-analysis.txt`):

| Product (exact product name unless "any") | Recipes | Not machine-passed | Machine-passed but cut by an owner rule or a list-breaking finding | Tier B | Tier A | In the batch |
|---|---|---|---|---|---|---|
| chicken breast | 10 | 3 | 2 | 2 | 3 | 0 |
| any chicken | 63 | 37 | 16 | 2 | 7 | 1 |
| rice | 30 | 19 | 3 | 4 | 2 | 2 |
| pasta | **2** | 2 | 0 | 0 | 0 | 0 |
| any pasta / spaghetti / penne / macaroni / noodle | 31 | 24 | 2 | 1 | 1 | 3 |
| tomato | 92 | 63 | 17 | 3 | 8 | 1 |
| white cabbage | **2** | 1 | 0 | 1 | 0 | 1 |
| any cabbage | 24 | 13 | 6 | 3 | 0 | 2 |
| spinach | 13 | 5 | 5 | 1 | 2 | 0 |
| potato | 73 | 47 | 12 | 4 | 6 | 5 |

(The "In the batch" column counts the 27 recipes of the batch, whether pilot or new.)

Findings:
1. **The biggest loss is before this task:** 515 of the 1000 drafts are `needsFix` and 43 `machineFailed`, so most recipes with these products never reach the pool (tomato 63 of 92, chicken 37 of 63, spaghetti-type pasta 24 of 31).
2. **Whole-name matching is a barrier for two baskets.** Only 2 recipes in the draft name a product exactly "pasta", and only 2 exactly "white cabbage". The stock "Pasta" does not match "spaghetti", and "White cabbage" does not match "cabbage". A **diagnostic only, not one of the ten baskets and not counted**: with the stock named "Spaghetti" instead of "Pasta", the pasta basket would give 1/2/2 (Spaghetti Aglio e Olio and Simple Spaghetti, both at N <= 1). With the stock named "Cabbage" instead of "White cabbage", the cabbage basket still gives 0/0/0, so for cabbage the barrier is the data (too few recipes), not the name. The matching rule ("no fuzzy match", Q12/Q16) was left alone, as asked. Whether a product-family alias (pasta covers spaghetti) is wanted is an owner decision.
3. **For chicken + rice, the data is the barrier:** the recipes that exist need two or more further products, or are out because of an A-or-B line, a generic name or a finding that could leave the list incomplete.
4. What would reach the goal: a pasta alias decision (pasta), more cabbage and chicken recipes through the normalizer (`needsFix`), or relaxing a rule I did not touch. I did not do any of these.

## 7. "Cook with this" with a cabbage, and no network

`APP/__tests__/DevTestBatch.test.tsx` (12 tests, was 8). Through the real `<App />`, Debug build, `__DEV__` true, axios and fetch **throw**, and an `afterEach` asserts that neither was ever called (so TheMealDB is not reached, also when nothing is found).

| Scenario (Fridge, near-date lot, "Cook with this", local batch) | N | Result |
|---|---|---|
| White cabbage 2 kg at home, whole black peppercorns 30 g, no mutton | 0 | Fårikål absent |
| same | 1 | present; `Uses selected: white cabbage`; `To buy: mutton shoulder: 2000 g`; peppercorns in `Check quantity` (5 tsp against 30 g cannot be compared); opens with the same list, source "Wikibooks Cookbook", no photo |
| White cabbage 1 pcs (the basket's own lot), onion, carrots | 1 | empty state: "Only recipes that use White cabbage are shown", with "Change missing allowed" and "Back to my selection"; no network error |
| same | 2 | present; `To buy: mutton shoulder: 2000 g; whole black peppercorn: 5 tsp`; `Check quantity: white cabbage (2 kg white cabbage)`; **not** listed as "Uses selected" because 1 piece against 2 kg is not comparable |
| Fårikål saved, app restarted, opened from Saved | | `Licence: CC BY-SA 4.0`, `Version: wikibooks-test 3.3.1-test2, source version 4630337.`, "No photo for this recipe." |
| Potatoes 2 kg near date, Cook with this | 0 | Potato Chips present; no "To buy"; `Check quantity: potato (Potatoes): quantity needs checking (no amount given)`; no "Uses selected" (enough is not claimed) |

## 8. Commands and results (2026-12-12)

APP (`reap-eat/ReapEat`):
- `npx tsc --noEmit -p .`: exit 0.
- `npx eslint .`: **0 errors, 6 warnings** (the same six `eslint-disable` warnings in `src/dev/cookingLine/` copies as before). One new error found on the way (an unused import in my test) was fixed.
- `npx jest` (full): **82 suites passed, 2 skipped** (the two research-only suites that need env vars), **1420 tests passed, 2 skipped**. New or changed: `__tests__/DevLocalModeRace.test.tsx` (5), `__tests__/DevTestBatch.test.tsx` (12, +4), `__tests__/testBatchCoverage.test.ts` (5), `__tests__/batchSelectionProbe.test.ts` (1, research), `src/dev/__tests__/localTestBatch.test.ts` (10, +2); `releaseBundleGuard` passes.
- Research runs with env vars (probe and before/after): 1 and 5 tests passed; they wrote `probe-results.json` and `batch-coverage-6.json`.
- Production bundle `npx react-native bundle --platform ios --dev false`: exit 0, 1,588,627 bytes. Search results 0 for: `wikibooks-test`, `Fårikål`, `Potato Chips`, `Omelette of Breadcrumbs`, `Cookbook:`, `dev-recipe-source-batch-switch`, `readDevRecipeSource`; control strings present: `Cook with this` 1, `Check quantity` 1. `src/state/useRecipeSearch.ts:111` still builds `new TheMealDBAdapter()`: Release behaviour unchanged.

R (`reapeat-catalog-research`):
- `python3 build_data08.py pool` / `select` / `build` in `data06d-pilot`: pool 242 (A 153, B 89); 2 chosen; batch v2 27 included, 2 deferred, public admission 0.
- `python3 -m unittest discover -s tests` in `data06d-pilot`: **27 tests OK** (19 before + 8 new in `tests/test_build_data08.py`). Other suites: data05-admission 46, catalog-v3 10, collector-v1 85, normalizer-v2 70, all OK.
- The refactor of `build_candidates.py` (the loop body is now `candidate_record`) left `candidates.json`, `admission-report.md`, `owner-decisions-template.json`, `selection.json`, `out/catalog-package.json`, `out/package-report.json` and `out/test-batch/catalog-test-batch.json` byte-identical (SHA-256 before and after), and a test compares all 27 records with the old output.

## 9. Not checked

- A simulator or phone run of anything here (the Debug switch, the race, the cabbage path, layout of long Wikibooks lines, Dynamic Type, VoiceOver). No simulator build was made in this task; no native file changed.
- The live revision check and contributor names of the two new recipes (Wikibooks API; not used, to keep the work offline).
- TheMealDB numbers for `cabbage`, `small-leftovers`, `quantity-short`.
- Photos: none checked or added.

## 10. What remains before Release switches to the local catalog

1. Owner decisions: text and photo for each recipe (the 25 of DATA-07 and the two new ones), "to taste" lines, stated servings, the count-word rule, the optional-inside-required rule, the countable list, and whether tier B recipes may be admitted.
2. The live revision check and contributor names for the two new recipes.
3. The normalizer defect: "optionally peeled" sets `optional` on the main ingredient (Potatoes Anna). Fix it in DATA-02 before that recipe can be reconsidered.
4. A decision on a product-family alias (pasta covers spaghetti, cabbage and white cabbage), or more recipes through the `needsFix` queue. Three of five weak baskets still have no recipe at N <= 1.
5. A Release path that loads only publicly admitted entries (`scope: 'admitted'`), a decision on TheMealDB as fallback, and an updated `releaseBundleGuard`. The Debug-only source choice is not that path.
6. A simulator or phone pass of the Debug switch and the race fix.

## 11. Changed files

APP: `src/screens/CookScreen.tsx` (source frozen at tap; waits for the stored value), `src/dev/DevRecipeSourceBox.tsx` (`touched`), `src/dev/data/wikibooks-test-batch.json` (27 recipes, `3.3.1-test2`), `src/dev/__tests__/localTestBatch.test.ts`, `__tests__/DevTestBatch.test.tsx`, `__tests__/testBatchCoverage.test.ts`; new: `src/testSupport/coverageBaskets.ts`, `__tests__/batchSelectionProbe.test.ts`, `__tests__/DevLocalModeRace.test.tsx`.
R: `data06d-pilot/build_candidates.py` (`candidate_record` extracted, output unchanged); new: `data06d-pilot/build_data08.py`, `data06d-pilot/tests/test_build_data08.py`, `data06d-pilot/out/data08/*` (probe pool and results, selection, gap analysis), `data06d-pilot/out/test-batch-v2/*`, `v3-draft/batch-coverage-6.json`. Not touched: `candidates.json`, `selection.json`, `out/catalog-package.json` (still the empty package), `out/test-batch/` (the DATA-07 batch), any owner-decisions file, the collector, the 1000-recipe drafts.
Steering and handoff text that this change makes stale (not edited): the Debug source list in `tech.md` and `recipe-rules.md` (source `batch`, `testBuild` flag and scope, the race fix).
