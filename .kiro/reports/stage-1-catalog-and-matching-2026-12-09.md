# Stage 1: catalog admission pilot and matching, 2026-12-09

Paths: APP = `reap-eat/ReapEat`, R = `reapeat-catalog-research` (sibling of `reap-eat`, outside the repository).
Admitted recipes: **0**. No owner-decisions file was created or edited. `Release` still builds `new TheMealDBAdapter()` (`ReapEat/src/state/useRecipeSearch.ts:105`).
Evidence level of everything below: implemented and auto-verified (commands, Jest, Python, offline replay of recorded data). Nothing is device-verified.

## Automated checks (Jest, offline replay, Python)

### 1. Admission pilot (R/data06d-pilot, catalog `wikibooks-v3` `3.3.1-draft`)
Source: `R/data06d-pilot/admission-report.md` (rebuilt 2026-12-09; the only change is the version string).
- Pool 442 machine-passed drafts, 183 eligible, **27 candidates** picked with seed 20261207 (139 ingredient lines in total). Nothing is admitted; machine checks are not approval.
- Discrepancies between the stored draft and the pinned wikitext: **0** in all 27.
- Excluded from the pilot:
  - **A or B lines** ("the app has no field for alternatives"): 82 required lines in 64 records, listed one by one in the report. Examples: Palatschinken `150 g flour (wheat or spelt)`, Pancakes `250 ml ... milk (substitute buttermilk ...)`, Spanakopita `fresh spinach or ... frozen spinach`, Stuffed Peppers `ground meat (either beef, lamb, or pork)`.
  - **Other exclusions**: 79 lines in 72 records, of which 70 are generic product names (`oil`, `flour`, `topping`, ...) and 9 are two products in one line (`salt and pepper` type). Also excluded by reason code (a record can have several): notAMeal 80, notSimple 56, review findings 79 + 102 + 4 + 1. Shanghai Noodles (`wikibooks:404206`) is excluded by the owner.
- **Owner decisions needed**, per candidate: text admit or reject (all 27); photo keep or none (all 27); additionally "to taste" lines stay required with unknown quantity (confirm) for Nigerian Egg Stew, Tzatziki, Guacamole and others; stated servings the app does not carry (Spaghetti Aglio e Olio `1–2`, Microwaved Basmati Rice `1`, Tuwo Shinkafa `3–6`, Acorn Crusted Salmon `2 servings`).
- **Photo column**: 22 doubtful -> empty (page photo is not the recipe photo, metadata issue, or not visually checked), **3 candidate** (Champorado `File:Champorado.jpg`, Omelette of Breadcrumbs `File:Tortilla de pan rallado.jpg`, Tzatziki `File:Tzatziki01.jpg`), **2 none** (the page has no photo). `isAIGenerated` is null for all. A photo stays empty in doubt.
- **Empty package**: `build_package.py` with no decisions file prints `EMPTY PACKAGE (valid, 0 entries): no decisions file found. 27 of 27 candidates pending, 0 rejected.` `out/catalog-package.json` and `out/package-report.json` are byte-identical to the files before this task.

### 2. Countable rule, aligned (STEP A)
Rule (owner, 2026-12-07; draft list awaiting owner review): a bare number is pcs only when the **whole normalised name** (lower case, singular words) is on the list of 28 names. No head-word or last-word match: "egg noodles" and "russet potato" are not countable.
- App: `src/domain/countableProducts.ts` (`isCountableProduct`) already did this. Not changed.
- Python before: `is_countable` in `R/data05-admission/admission.py` also accepted a name that ENDED with a list entry ("russet potato"), and the JSON list had 31 names (extra "red/green/yellow bell pepper"). Now: `normalize_name` mirrors `normalizeIngredientName` and `is_countable` is a whole-name set lookup. `countable_products.json` `products` equals the app's 28 names exactly (a Python test parses the TypeScript file and compares). `notCountable` stays as documentation and is not read by code.
- Dried/canned guard: Python keeps `NOT_FRESH` (dried, dry, canned, tinned, ground, powdered, pickled, frozen). Does the app need it? The app sees only the measure text. TheMealDB measures never say "dried" before a bare count: in the recorded sample 5 of 2451 measure strings contain such a word (`2 tsp dried`, `½ tsp ground`, `3 tsp Dried`, `ground`) and every one has an explicit unit or no number, so none could become pcs. A line like `8 dried limes` could still hit the count-word path (`namesProduct`), so I added the same guard to `src/domain/measureParser.ts`: when the text after the number contains one of those words, a count is not assumed and the result is null (unknown quantity). An explicit unit is unaffected (`2 tsp dried` stays 2 tsp). Lines affected in the recorded sample: 0.
- Tests with the same table in both languages (35 name cases): `src/domain/__tests__/countableRule.test.ts` and `R/data05-admission/tests/test_countable.py` (`CASES`, "Change both together").
- Rebuild: `python3 build_v3.py` in `R/catalog-v3`. The output changed, so `CATALOG_VERSION` is now **`3.3.1-draft`** (build_v3.py, build_candidates.py). Compared with the previous 3.3 build: **47 lines in 35 recipes changed, out of 3,118 lines in 442 recipes; all 47 went from `pcs` to unknown quantity** (`measureText` kept). No other field of any recipe changed. Status counts, searchable count and `admitted: 0` are unchanged. Typical lines: `3 chicken eggs`, `1 large red bell pepper`, `2 plum tomatoes`, `4 medium russet potatoes`, `2 hard-boiled eggs`.
- **Difference that remains and needs an owner decision**: the app treats an explicit count word as pcs for any product ("2 soft-boiled eggs" for product "soft-boiled egg" would be pcs in `parseMeasure`). The catalog script has no count-word path: it looks only at a bare number and the product name. So "2 soft-boiled eggs" is now unknown in the catalog and pcs through the app parser. The catalog result is the more cautious one. I did not add a count-word path to Python.
- Pilot candidates after the rebuild: `select_candidates.py` re-run gives a byte-identical `selection.json`; `build_candidates.py` and `build_package.py` re-run. **All 27 candidates are unchanged** (same ids, same lines; none of the 47 changed lines belongs to a candidate; none dropped out). Only the top-level `catalogVersionOfData` and the version in `admission-report.md` changed. `owner-decisions-template.json`, `catalog-package.json` and `package-report.json` are byte-identical.

### 3. Matching scenarios (Jest, domain and screens; recorded or in-memory data)
`src/domain/__tests__/catalogScenarios.test.ts`
- N boundaries on the test toast: "N=0: butter missing, the toast is out; N=1: it is in with missingCount 1"; "two missing positions: out at N=1, in at N=2"; "everything in stock: in at N=0 with missingCount 0"; "a shortage of eggs counts once: 2 needed, 1 in stock, N=1 passes with one missing position".
- Comparable units: "150 g in stock against 200 g: short by 50 g, counted once"; "0.2 kg in stock against 200 g is enough (same family)".
- "to taste": "soy sauce absent: missing and counted; N=0 excludes, N=1 includes"; "soy sauce in the fridge: quantity not verified with reason noQuantity, not counted, never optional".
- Optional: "passes at N=0, rum listed apart, not in Missing".
- Alternatives: "margarine in stock does not satisfy the line: it counts as missing"; "the model has no alternatives field".
- Several lines of one product: "3 + 1 eggs against 2: one position, one count, one total sentence"; "a line that fits alone is not short on its own"; "a line that is too big alone keeps the word Missing"; "enough in total: both lines are available, nothing is short".
- Unit not comparable: `"1 cup" against 100 g, no stated equivalent: unitNotComparable, not counted toward N`.
- Bare number: "a bare "2" for egg is 2 pcs; for flour it is no quantity"; "matching: a stored bare number (quantity 2, no unit) is pcs for egg and noQuantity for flour".

`src/screens/__tests__/CatalogScenariosScreens.test.tsx`
- "card and S08: Uses selected, Also uses, Missing and Quantity not verified"; "card: one Missing entry for Eggs with the total; Flour is in Also uses"; "S08: the total once on the first egg line, the second line points to it"; "S08: a line that fits alone is not shown as Missing".

`src/domain/__tests__/unknownQuantities.test.ts`
- a. eggs: "fails at N=0 and passes at N=1 with missingCount 1"; b. flour: "recipe 500 g, stock 200 g: short by 300 g"; c. cups against grams: "is quantity not verified with reason unitNotComparable and not counted", "explains why", "a line without an amount gets reason noQuantity", "a stated equivalent of another kind than the stock is named in the reason"; d. source equivalent: "stock 500 ml: enough, with usedEquivalent", "stock 100 ml: short by 140 ml", "the main unit wins when the stock has its kind"; e. "oz against g stays unverified, and against l too", "lb compares with g and kg (mass by definition)"; g. "tbsp against tbsp compares", "tbsp against ml, cup against ml and tsp against tbsp stay unverified"; f. "keeps equivalents and the original line text" plus the rejection table.

`src/components/__tests__/RecipeResultCardQuantities.test.tsx`
- "shows the shortfall for 2 eggs against 1"; "shows the shortfall for 500 g flour against 200 g"; "explains cups against grams"; "says "no amount given" for a line without an amount"; "names the source equivalent used for a shortfall".

New in this task: `src/domain/__tests__/countableRule.test.ts` (35 whole-name cases, the 28-name count, bare-number parsing, the dried/canned guard cases, explicit units unaffected).

### 4. Persistence of source and licence (Jest, fake SQLite)
`src/storage/__tests__/SavedRecipesAttribution.test.ts`: "source URL, author, licence and photo credit survive a fresh storage read". The storage is the in-memory stand-in `fakeSavedRecipesDb`, not a SQLite file. The comparison test also reads one local and one TheMealDB saved copy back with the network function failing: both read back, and the local copy keeps source version and CC BY-SA 4.0.

### 5. Source comparison, same recorded TheMealDB sample (STEP B)
Command in "Commands". Output: `R/v3-draft/source-comparison-4.json` (`-2` and `-3` untouched). Kept: the 5 baskets, the 2 shortage baskets, budgets (3 names per search; first batch 10; app cap 60), N = 0/1/2, all earlier output fields (the file gains `extraBaskets`; `date` is 2026-12-09). The test is skipped without `REAPEAT_COMPARISON_CATALOG` (1 skipped test, confirmed).

New baskets (stock): **cabbage** White cabbage 1 pcs, Onion 2 pcs, Carrots 500 g, Potatoes 1 kg. **small-leftovers** Eggs 2 pcs, Rice 150 g, Onion 1 pcs, Tomatoes 2 pcs, Cheese 50 g. **quantity-short** Eggs 1 pcs, Pasta 100 g, Rice 100 g, Potatoes 200 g, Milk 100 ml. Only the first 3 names are searched, so Potatoes/Carrots (cabbage), Tomatoes/Cheese (small-leftovers) and Potatoes/Milk (quantity-short) are in the stock but not searched.

**TheMealDB sample result, stated plainly: all three new baskets are "not in control sample", at both caps. No numbers exist for them.** The sample has no `white_cabbage` filter list, and the first batch of small-leftovers and quantity-short needs recipe lookups 53514 and 53051 that were never recorded. The replay did not call the network and did not count the cells as zero matches. The adapter stops the slice at the first failed lookup, so the named lookup is the first miss, not the full list of misses. Recording more means a new TheMealDB recording, which this task did not do.

Columns: matched at N=0 / 1 / 2 | lines | lines with parsed measure | lines comparable with stock | states enough / short / missing / noQuantity / unitNotComparable / pantry / optional | multi-line totals.

Local catalog `3.3.1-draft` (machine-passed drafts, in memory, `admitted` stays false):

| basket | cap | opened of found | matched | lines | parsed | comparable | states | multi |
|---|---|---|---|---|---|---|---|---|
| cabbage | 10 | 10 of 87 | 0 / 0 / 1 | 120 | 65 | 10 | 8 / 2 / 77 / 1 / 10 / 18 / 4 | 1 |
| cabbage | 60 | 60 of 87 | 0 / 2 / 5 | 645 | 406 | 58 | 50 / 7 / 432 / 4 / 14 / 113 / 25 | 2 |
| small-leftovers | 10 | 10 of 144 | 0 / 0 / 2 | 102 | 68 | 16 | 13 / 3 / 58 / 2 / 3 / 19 / 4 | 0 |
| small-leftovers | 60 | 60 of 144 | 1 / 3 / 10 | 486 | 364 | 63 | 41 / 22 / 276 / 6 / 5 / 123 / 13 | 0 |
| quantity-short | 10 | 10 of 73 | 0 / 0 / 0 | 74 | 52 | 10 | 3 / 7 / 39 / 2 / 2 / 18 / 3 | 0 |
| quantity-short | 60 | 60 of 73 | 1 / 3 / 8 | 478 | 358 | 64 | 19 / 45 / 269 / 6 / 7 / 122 / 10 | 1 |

TheMealDB control sample: not in control sample (all six cells, see above).

27 pilot candidates (**candidates, not admitted**; in memory only; the whole pool is 5 to 9 recipes per basket, so cap 10 and cap 60 give the same numbers):

| basket | opened | matched | lines | parsed | comparable | states | multi |
|---|---|---|---|---|---|---|---|
| cabbage | 5 | 0 / 0 / 0 | 34 | 20 | 4 | 3 / 1 / 17 / 0 / 4 / 9 / 0 | 0 |
| small-leftovers | 9 | 1 / 2 / 5 | 47 | 20 | 7 | 5 / 2 / 22 / 3 / 1 / 13 / 1 | 0 |
| quantity-short | 6 | 1 / 2 / 3 | 26 | 10 | 3 | 0 / 3 / 11 / 3 / 1 / 7 / 1 | 0 |

The candidates were also run on the five older baskets and the two shortage baskets; those rows are in `source-comparison-4.json` (`extraBaskets.candidates`). Example: breakfast 1 / 2 / 2 matched, root-veg 0 / 0 / 1.

Reading the tables: the extended batch (60) finds recipes at N=1 and N=2 that the first batch (10) does not (cabbage 0 -> 2 at N=1, small-leftovers 0 -> 3, quantity-short 0 -> 3). At N=0 the local drafts give 0 or 1 recipes. Most lines are `missing` (the stock has 4 or 5 products); about one line in ten is comparable with the stock. These are counts on the recorded data and on drafts, not a quality ranking of the sources.

### 6. Hand check of short lines (STEP C)
Full text: `R/v3-draft/shortage-check-4.md`.

| Source | short lines (unique) | read | correct | wrong | questionable |
|---|---|---|---|---|---|
| Local catalog `3.3.1-draft` | 74 | 60 (seeded 20261207) | 57 | 0 | 3 |
| 27 pilot candidates (not admitted) | 6 | 6 | 6 | 0 | 0 |
| TheMealDB control sample | n/a (not in control sample) | 0 | n/a | n/a | n/a |

All 4 multi-line total entries (3 distinct) were read and the arithmetic checked (parts sum to needed, needed minus have equals shortfall): 3 correct arithmetic; one of them is questionable in meaning. Questionable: Paprika Chicken (`2 medium onions` + `1 onion (optional)` counted as 3 needed against 2, so the recipe fails N=0 although the required 2 onions are in stock; the written rule makes this result, the intent is doubtful) and Pancakes (the milk line offers a substitute that the app cannot represent). Details and the 14 unread lines are in the file. For TheMealDB there is no check for these baskets.

## Needs a physical iPhone
None of this was observed on a phone. Nothing here may be marked device-verified.
- **Restart persistence on a real device.** The attribution test uses an in-memory stand-in for SQLite. A saved catalog recipe (source URL, author, licence, photo credit, source version) must be saved, the app force-quit and reopened, and the data read back from the real file on the phone.
- **Card and S08 layout.** The result groups (Uses selected, Also uses, Missing, Quantity not verified, Optional), the total-shortage sentence ("need 4 pcs in total (3 pcs + 1 pcs)"), source and licence lines, and a photo credit, on a real screen.
- **Dynamic Type and VoiceOver.** The largest text sizes on S07 and S08 with long catalog lines (some source lines are over 80 characters) and the group lines; VoiceOver reading of the groups, the licence line and the photo credit; Reduce Motion is not involved.
- **Real search latency.** The Jest timings are in-process and offline. The latency of a real TheMealDB search over Wi-Fi and cellular, and of the local catalog on the phone, is unmeasured.
Also unverified: a Release build that runs without Metro, and any bundle size effect of shipping a catalog (no catalog is shipped; the production bundle contains no `devpilot` and no `Pilot ` string, see Commands).

## Changed files
App (`ReapEat/`):
- `src/domain/measureParser.ts`: `NOT_FRESH` guard for count assumptions (no change to units).
- `src/domain/__tests__/countableRule.test.ts` (new).
- `__tests__/sourceComparison.test.ts`: new baskets, tracking replay ("not in control sample"), candidates source, multi-line totals; skipped without the env var.
Research (`reapeat-catalog-research/`):
- `data05-admission/admission.py` (whole-name `is_countable`, `normalize_name`), `data05-admission/countable_products.json` (28 names, rule text), `data05-admission/tests/test_countable.py`.
- `catalog-v3/build_v3.py` (version `3.3.1-draft`), `data06d-pilot/build_candidates.py` (version string).
- Regenerated: `v3-draft/recipes-v3.json`, `v3-draft/comparison-catalog.json`, `v3-draft/defect-queue.jsonl`, `v3-draft/summary.json`, `data06d-pilot/candidates.json` (top-level version only), `data06d-pilot/admission-report.md` (version line only), `data06d-pilot/selection.json` (identical content).
- New: `v3-draft/source-comparison-4.json`, `v3-draft/shortage-check-4.md`.
- This report: `reap-eat/.kiro/reports/stage-1-catalog-and-matching-2026-12-09.md`.
Not touched: `.kiro/specs/`, any owner-decisions file, steering, `KIRO-HANDOFF.md`, `package.json`, the frozen `v1-draft/` and `v2-draft/` files, `recipes-1000-draft.json`.
Steering and handoff updates this change needs (I cannot edit them): `recipe-rules` count-rule paragraph (28 names; the dried/canned guard in `parseMeasure`; the catalog script now matches whole names); `tech` Tests row (1312 tests in 74 suites, 1 skipped); `KIRO-HANDOFF.md` state (catalog `3.3.1-draft`, pilot unchanged).

## Commands
Run from `ReapEat/` (exit code, result):
- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0.
- `npx jest --no-coverage` (full): exit 0. Test Suites: 73 passed, 1 skipped, 74 total. Tests: 1311 passed, 1 skipped, 1312 total. The skipped one is the source comparison (needs the env var).
- Comparison with env vars: `cd "$APP" && REAPEAT_COMPARISON_CATALOG="$R/v3-draft/comparison-catalog.json" REAPEAT_THEMEALDB_SAMPLE="$R/themealdb-control-2026-12-07" REAPEAT_COMPARISON_OUT="$R/v3-draft/source-comparison-4.json" npx jest --no-coverage __tests__/sourceComparison.test.ts`: exit 0, 1 passed. Without the env vars: 1 skipped.
- `npx react-native bundle --platform ios --dev false --minify false --entry-file index.js --bundle-output /tmp/x.jsbundle --assets-dest /tmp/xa`: exit 0 (3,726,991 bytes). `grep -c devpilot /tmp/x.jsbundle`: 0. `grep -c "Pilot " /tmp/x.jsbundle`: 0. (I could not delete the earlier `/tmp` output first: `rm` is blocked for this agent; the bundle command overwrote it.)
- `grep -n "new TheMealDBAdapter" src/state/useRecipeSearch.ts`: `105:    defaultAdapter = new TheMealDBAdapter();`.
Run from R:
- `python3 -m unittest discover -s tests`: collector-v1 85 tests OK; normalizer-v2 70 OK; data05-admission 46 OK; catalog-v3 10 OK; data06d-pilot 12 OK. Total 223.
- `shasum -a 256 -c catalog-v3/pre-change-hashes.sha256`: 12 of 12 OK, before and after the rebuild.
- `python3 build_v3.py` (catalog-v3), `python3 build_candidates.py` and `python3 build_package.py` (data06d-pilot), and `python3 select_candidates.py` (selection identical).

## Open decisions
1. **Count word versus whole name.** The app reads "2 soft-boiled eggs" as pcs through the explicit count word. The catalog script reads it as unknown because "soft-boiled egg" is not a listed name. 47 catalog lines in 35 recipes went from pcs to unknown. Keep the catalog cautious, or add a count-word path to the script?
2. **Optional line inside a required position.** `1 onion (optional)` next to `2 medium onions` is added to the required total (Paprika Chicken fails N=0 with 2 onions in stock). Should the optional amount be left out of the position's required total?
3. **Countable list** is still a draft awaiting owner review (28 names; "bell pepper" is listed, "red bell pepper" and "green bell pepper" are not).
4. **Candidates**: text admit/reject and photo keep/none for all 27; confirmation of "to taste" lines and of not carrying stated servings.
5. **A or B lines** (82 lines, 64 records) stay out until the app has a way to represent alternatives (or the owner accepts a rule).
6. **TheMealDB comparison for the new baskets** needs a new recording of `white_cabbage` and the missing lookups (53514, 53051 and possibly more). Not done: this task forbids a new recording.
7. TheMealDB release terms and rate limit remain unknown (Q6, Q7).
