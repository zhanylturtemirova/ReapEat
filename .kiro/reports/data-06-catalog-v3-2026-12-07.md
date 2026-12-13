# DATA-06: catalog v3 (all 1000) and local vs TheMealDB comparison

Date 2026-12-07. Research folder and one skipped-by-default app test only. No admission, no publication, no paid API, no signing change; Xcode and Simulator not opened. Machine checks are not approvals: every record is `reviewStatus: draft`, `admitted: false`, `releaseApproved: false`.

## 1. Versioned set and what stayed frozen
- New set: `v3-draft/` (`recipes-v3.json` schema `reapeat-catalog-intermediate/3`, `defect-queue.jsonl`, `comparison-catalog.json`, `summary.json` with file hashes, `source-comparison.json`). Built by `catalog-v3/build_v3.py` with `collector-v1/2` and `normalizer-v2/2`.
- Unchanged and checked by hash (`catalog-v3/pre-change-hashes.sha256`, tested): `recipes-1000-draft.json` (sha256 `47b4d9d0…`), the baseline, `v1-draft/` and `v2-draft/` (now frozen evidence; build scripts and tests write to their own folders).

## 2. Systemic fixes from batch30, with regressions
| Defect | Fix | Effect on 1000 | Tests |
| --- | --- | --- | --- |
| `__NOTOC__` read as an ingredient line | magic words `__X__` are excluded with reason, removed inside lines | 2 recipes (4935, 259514) | collector `Batch30Regressions` |
| "Serves 4–6:" inside the ingredient list | servings/yield lines move to `statedYieldLines` (never parsed into numbers) | 2 (19383, 156566) | same |
| `=== Procedure ===` nested under `== Ingredients ==` turned steps into ingredients | the ingredient region stops at a nested procedure heading | 1 (483949, 15 step lines) | `NestedProcedure` |
| Measure context of bare words | coriander: "ground/powder/seed" in the line → coriander seed; "bunch/sprig/leaves/fresh/chopped" → coriander leaf; both or neither → ambiguous. Pepper with a spice measure (tsp, pinch, "to taste", ground) is narrowed to black/white pepper but stays ambiguous | e.g. 457548, 86404, 281974 resolved; pepper lines still need a decision | normalizer `Batch30Regressions` |
| Alternatives | "such as / e.g." examples are no longer read as A-or-B; parts made by another recipe (filling, dough, batter, marinade, glaze, frosting, icing) get status `subRecipe`; "ground beef or lamb" lists the reading "ground lamb" but does not choose | 461080 → subRecipe; 456968 lists 3 readings | same |
| Ingredient only in the steps / listed but never used | reported, never added or removed: `stepUsesUnlistedIngredient`, `listedButNotInSteps` (staples oil, salt, water, sugar, pepper are info only) | 141 and 72 recipes with review items | v3 tests |
| Non-food lines | wood, charcoal, foil, skewers … in a product name → `nonFoodLine` | 6 recipes (smoking wood) | v3 tests |
| Generic names in admission | `generic` is now a warning (owner rule: exact or reviewed match), `subRecipe` blocks | — | admission tests |

Test runs: collector 85 tests OK, normalizer 66 OK, admission 17 OK, catalog-v3 9 OK.

## 3. Checks on all 1000 (`summary.json`)
| Result | Records |
| --- | --- |
| machinePassed (no blocker or fix finding) | **452** |
| needsFix | 505 |
| machineFailed (blocker) | 43 |
| searchable (specific product names, no blocking line, has steps) | 537 |
| in `comparison-catalog.json` (machinePassed and searchable) | 452 |
| admitted | **0** |

Source: pinned text equals the live text of the pinned revision for all 1000 (live API 2026-12-07); 999 pinned revisions are still the latest, 1 page was edited since the pin (127132, review). Checksums match the manifest for all.

Defect queue (`defect-queue.jsonl`, 1286 items, each with a revision link):
| Severity | Code | Recipes | Example |
| --- | --- | --- | --- |
| blocker | maintenanceTemplate | 25 | 483760 "Incomplete recipe" |
| blocker | outsideSourceNamed | 11 | 404203 Foodista |
| blocker | data01Exclusion | 8 | 56657 steps only in gallery |
| fix | lineAmbiguous | 286 | 483760 "500 g clams or mussels" |
| fix | lineAlternativeGroup | 239 | 393530 "jaggery or raw sugar" (package has no A-or-B field) |
| fix | citesWebPage | 60 | 393530 cites orissadiary.com: text rights to check |
| fix | lineUnknown | 43 | 38143 "2 young chickens weighing 1.2 kg" |
| fix | optionalLineAmbiguous/Unknown | 26 | 78658 "Ketchup or a brown sauce (optional)" |
| fix | stepCountOrKind | 21 | 166463 14 extracted, 12 numbered |
| fix | lineSubRecipe | 15 | 470079 "Filling as desired" |
| fix | nonIngredientLineInList | 8 | 462333 a prose note in the list |
| fix | procedureSections / ingredientCountMismatch | 7 / 7 | 4696 two procedures; 159967 35 vs 5 |
| fix | nonFoodLine | 6 | 207539 hickory wood chips |
| fix | noSteps / noSpecificProduct | 4 / 2 | |
| fix | stepsDisagreeWithList, subRecipeOrNonFood (agent reading) | 1 / 1 | 456951, 200524 |
| review | listedButNotInSteps / stepUsesUnlistedIngredient | 72 / 141 | heuristic, includes false hits ("cream" as a verb, "lemon-coloured") |
| review | doubtfulSectionOutsideList, possibleDuplicate, pageEditedSincePin | 11 / 2 / 1 | 439565 ≈ 439567 |
Info only (not queued): 160 generic names, 103 title-variant groups, 11 book references, 2 yield lines.

Photos (metadata from Commons, 883 of 887 files returned): 535 records metadata OK, 398 with issues (373 photo is a Wikipedia illustration, not the recipe page's own; 23 author missing; 4 metadata not returned), 67 no photo. Visually checked by the agent: 39 (21 keep, 18 empty); **894 not looked at**. `isAIGenerated` stays null. Photo results never block a text.

## 4. Comparison (`__tests__/sourceComparison.test.ts`, results `v3-draft/source-comparison.json`)
Same 5 baskets, pantry on, N = 0/1/2, the app's own `searchBySelectedNames` (3 names, 10 recipes per batch) and `match()`. Run:
`REAPEAT_COMPARISON_CATALOG=…/v3-draft/comparison-catalog.json REAPEAT_COMPARISON_OUT=…/v3-draft/source-comparison.json npx jest --no-coverage __tests__/sourceComparison.test.ts` (skipped without the variable; in the normal suite it shows as 1 skipped).

Matched recipes (local = 452 machine-passed drafts, made servable in memory for this test only):
| Basket (selected) | Local, first batch of 10, N=0/1/2 | Local, up to the app total cap 60, N=0/1/2 | TheMealDB fixtures, N=0/1/2 |
| --- | --- | --- | --- |
| breakfast (eggs, milk, flour) | 1 / 4 / 6 (115 found) | 1 / 7 / 16 | 0 / 0 / 0 (no fixture) |
| chicken dinner (chicken breast, onion, rice) | 0 / 0 / 0 (95 found) | 0 / 0 / 2 | 0 / 0 / 0 (1 fixture recipe) |
| spinach + potato | 1 / 1 / 1 (33 found) | 3 / 4 / 6 | 0 / 0 / 0 (2 fixture recipes) |
| pasta + tomato + garlic | 0 / 0 / 1 (91 found) | 0 / 1 / 2 | 0 / 0 / 0 (no fixture) |
| root veg (potatoes, carrots, onion) | 0 / 0 / 0 (102 found) | 3 / 5 / 9 | 0 / 0 / 0 (no fixture) |
Empty results: local first batch 9 of 15 cells, local cap 60 4 of 15, fixtures 15 of 15.

Composition and shortage reasons (local, cap 60, N=2): lines with an unverified quantity 23 of 174 in matched recipes (cups and spoons against kg/l stock, no quantity); shortages checked by reading 14 results: every listed shortage matches the recipe text and the basket under the current rules. Two rule effects showed up:
- **Optional lines count toward N in the app** (Palatschinken: "A few drops rum (optional)" is its one missing item). The app's `RecipeIngredient` has no optional field, so the owner rule "explicit optional is outside N" cannot be applied yet. 80 of the 452 have such lines.
- Garnish lines ("Fresh cilantro … for garnish") count as missing like any other line (15 of the 452).
Speed (in-process, no network for either): local search median 3–12 ms per basket; fixtures 0–1 ms. Network time of the live service is not measured.

Offline: local search works with the network failing; TheMealDB with the network failing returns `NetworkUnavailableError` (expected). Saved copies of both read back with the network failing; the local copy keeps source URL, revision 4525794 and CC BY-SA 4.0.

Limits of the comparison: TheMealDB here is 2 recorded filter lists and 3 recorded recipes, so its zeros measure the fixtures, not the service (a live run on 2026-12-02 found 112 recipes for "Milk", with 0 passing at N=2 after 30 opened). No live call was made. The local side uses drafts that are not admitted; the result says nothing about recipe correctness beyond the checks above.

## 5. App and release
- App change in this task: only the skipped-by-default comparison test. TheMealDB stays the default; Release unchanged. Production JS bundle: 0 hits for `wikibooks-v3`, `comparison-catalog`, `REAPEAT_COMPARISON`, `Wikibooks Cookbook`, `devpilot`.
- App checks: `npx tsc --noEmit` 0, `npm run lint` 0, `npx jest --no-coverage` 66 suites passed + 1 skipped, 1177 tests passed.
- Nothing was connected: 0 records are admitted (owner decisions in `data05-admission/owner-decisions.json` are all pending).

## 6. Blockers and next steps
1. Owner admission: 0 admitted. The 5 DATA-04 candidates are machinePassed in v3 and wait for text/photo decisions.
2. App rule gap: no optional flag (and no A-or-B group) in `RecipeIngredient`; until added, optional lines count toward N. Needs an owner decision to change matching.
3. 286 recipes have an ambiguous required line, 239 an A-or-B line: these need a person, not a rule.
4. 60 recipes cite a web page: text rights to check before any use.
5. 894 photos not visually checked.
6. Licence decision for CC BY-SA text and CC photos in the App Store build.
