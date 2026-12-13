# DATA-06c: quantities, before and after
Date 2026-12-09. Background work only: Xcode, Simulator and Kiro were not opened; no network, no commit, no code change. Every number comes from the files named in the text or from the commands in section 7.

Levels used in this report:
- **Implemented**: the code or data exists.
- **Auto-verified**: a command passed (exit code given).
- **Device-verified**: seen on a physical iPhone. **Nothing in this report is device-verified.** Everything here is Jest, Python tests, and offline replay of recorded data.

Evidence files (R = `reapeat-catalog-research`): before = `R/v3-draft/source-comparison-2.json`, `DATA-06b-REPORT.md`, `quantity-before.json`. After = `source-comparison-3.json`, `quantity-after.json`, `shortage-check-3.md`.

## 1. What changed

Catalog (`R/data05-admission/admission.py`, header lines 15 to 21 and 35 to 37, `quantity_of` lines 72 to 85):
- Catalog version 3.1-draft became 3.2-draft (`quantity-before.json`, `quantity-after.json`).
- `quantity` is now also written for mg, lb, cup, tbsp and tsp (before: only g, kg, ml, l and a plain count). A "1 cup plus 2 tbsp" line gets no quantity.
- New field `equivalents`: only amounts the SOURCE states in a bracket beside one plain leading measure ("1 cup (240 ml)" gives 240 ml). Units g, kg, ml, l, lb. Never computed, never from a range, an approximation, oz or a fluid ounce.
- Record statuses are unchanged: machinePassed 442, needsFix 515, machineFailed 43, before and after. Admitted: 0 of 1000.

App (`ReapEat/src/domain/recipeMatching.ts`, `recipeResultText.ts`): the matcher compares the main unit when the stock has its family. Otherwise it uses the first stated equivalent whose family the stock has (`usedEquivalent`, `comparedWith`). Otherwise the line is `quantityNotVerified` with reason `noQuantity` or `unitNotComparable`. Neither reason counts toward N. The card names the equivalent used and explains cups against grams. This code was already in the app before this report; this report did not change it.

Rules that stay as they were:
- cup, tbsp and tsp are kept but compare only with the same unit word.
- oz is never converted (`recipeMatching.ts:70`, test group e).
- There is no density or spoon-size conversion.
- The parser reads only ½ ¼ ¾ ⅓ ⅔ (`measureParser.ts:111-117`). ⅛ ⅜ ⅝ ⅞ are not parsed.
- TheMealDB gives no equivalents: `equivalentLines` and `linesUsingEquivalent` are 0 in every TheMealDB row.

## 2. Before → after

### 2.1 Comparison catalog (442 recipes, 3118 lines, `quantity-*.json`)
| | Before (3.1) | After (3.2) |
| --- | --- | --- |
| Lines with a usable quantity | 824 | 2156 |
| Lines without | 2294 | 962 |
| g / kg / l / ml / pcs | 210 / 32 / 18 / 51 / 513 | 210 / 32 / 18 / 51 / 513 |
| lb | 0 | 54 |
| cup | 0 | 561 |
| tbsp | 0 | 274 |
| tsp | 0 | 443 |
| Lines with equivalents | 0 | 214 (in 82 recipes) |
| Lines with an equivalent but no main quantity | 0 | 50 |
| Without quantity: unit dropped | 1379 | 47 (oz 45, tbsp 2) |

All 1000 records (for context): usable quantity 2109 of 8214 before, 5496 of 8214 after; lines with equivalents 0 and 597.

### 2.2 The DATA-06b figure "1834 of 2621"
It is not a catalog count. It is the lines of the recipes opened in the five local baskets at cap 60, summed over the five baskets for one N, repeats counted (the three N values in `source-comparison-2.json` each give 2621 lines; 7863 = 3 × 2621, and 5502 = 3 × 1834 with no usable quantity). Using the same method on `source-comparison-3.json` (`rows[].composition`, cap 60, 5 baskets): **713 of 2621 lines (27 %) have no usable quantity**, down from 1834 of 2621 (70 %). TheMealDB sample, same method: 437 of 3394, unchanged (the catalog change does not touch it). The catalog figure (824 to 2156) and this figure are different counts and must not be compared with each other.

### 2.3 Matched recipes, N = 0 / 1 / 2 (`rows[].matched`)
Same five baskets, pantry on, same search code and caps as DATA-06b. Cap 10 and TheMealDB are unchanged.
| Basket | Local, 10 | TheMealDB sample, 10 | Local, 60 before | Local, 60 after | TheMealDB sample, 60 |
| --- | --- | --- | --- | --- | --- |
| breakfast | 2 / 4 / 6 | 0 / 1 / 2 | 3 / 10 / 19 | 3 / 10 / 19 | 1 / 5 / 13 |
| chicken dinner | 0 / 0 / 1 | 0 / 0 / 0 | 0 / 2 / 5 | 0 / 2 / 5 | 0 / 0 / 0 |
| spinach + potato | 1 / 1 / 1 | 0 / 0 / 1 | 3 / 4 / **6** | 3 / 4 / **5** | 0 / 0 / 2 |
| pasta + tomato | 0 / 0 / 1 | 0 / 0 / 0 | 0 / 2 / 3 | 0 / 2 / 3 | 0 / 0 / 0 |
| root veg | 0 / 0 / 0 | 0 / 0 / 0 | 3 / 6 / **9** | 3 / 6 / **8** | 0 / 0 / 0 |

Of 75 rows, only the two bold ones differ. Everywhere else the matched ids are identical. The line counts and line states do change in other rows (see 2.4).

Dropped recipes: both rows lose the same one, **wikibooks-v3:139294 "Fried Chicken and Fried Potatoes"**, at N=2, cap 60.
- Before: the line "8 lbs potatoes" had no quantity (lb was dropped), so it was `quantityNotVerified` and not counted. The recipe had missingCount 2 (chicken and cumin missing) and passed at N=2.
- After: 8 lb = 3628.74 g. Basket stock: 1000 g potatoes (spinach + potato) and 2000 g (root veg). The line is `short` (short by 2628.74 g and 1628.74 g), the potato position is now missing, missingCount is 3, and the recipe leaves N=2.
- Cause: yes, a newly compared quantity that is now short. Source: `shortLines` in `source-comparison-3.json`, `lineMetrics` entries for both baskets, and `shortages` in `source-comparison-2.json` rows. Ids of all other matched recipes are unchanged.

### 2.4 Lines among matched recipes at N=2, cap 60 (`rows[].lineStates`)
| | Before | After |
| --- | --- | --- |
| Local: `quantityNotVerified` lines / all lines | 28 of 211 | 22 of 201 |
| TheMealDB sample | 24 of 99 | 24 of 99 |

The "after" line total is smaller because two recipes left the results.

### 2.5 Unverified lines, all opened recipes, five baskets, cap 60, one N (`lineMetrics`)
| | Local | TheMealDB sample |
| --- | --- | --- |
| Lines | 2621 | 3394 |
| noQuantity + unitNotComparable | 160 | 306 |
Unique unitNotComparable lines over all baskets and both caps: 534 (`shortage-check-3.md`; cup 172, tbsp 77, tsp 2 as unique lines there).

## 3. Per source
Counts below are the sum of the five normal baskets at cap 60, each recipe once per basket (`lineMetrics`, fields `linesTotal`, `linesWithParsedMeasure`, `linesComparableWithStock`). The cap-10 sums are in the JSON.

| | Local catalog 3.2 | TheMealDB sample |
| --- | --- | --- |
| Opened lines | 2621 | 3394 |
| Measures parsed (`linesWithParsedMeasure`) | 1943 | 2957 |
| Really comparable with the basket stock (`linesComparableWithStock`) | 249 | 335 |
| Lines that used a stated equivalent (`linesUsingEquivalent`) | 13 | 0 |

Local `linesUsingEquivalent` at cap 60 per basket: breakfast 10, chicken-dinner 0, spinach-potato 1, pasta-tomato 0, root-veg 2 (sum 13).

Notes:
- Local "parsed" 1943 is larger than 2621 − 713 = 1908 lines with a usable quantity. The two fields use different definitions and the 35-line gap was not traced. The usable-quantity figure (713 without) is the one used in 2.2.
- "Comparable" is far lower than "parsed" for both sources: most parsed lines are in a unit (cup, tbsp, tsp, pcs for garlic) that the basket stock does not have. Comparable is about 9.5 % (local) and 9.9 % (TheMealDB) of opened lines. It is not a measure of source quality.
- Basket stock is in g, ml and pcs. A cup or spoon line compares only through a stated equivalent. The local catalog has some (13 used); TheMealDB has none.

Shortages determined correctly, by the hand check (`shortage-check-3.md`). It is my reading, not a second program:
- Short lines: 65 read of 265 unique (source, basket, recipe, line): **59 correct, 0 wrong, 6 questionable** (none changes N). The 65 are a seeded random 60 plus every line that used an equivalent (8, three already in the 60).
- unitNotComparable lines: 20 read of 534, all with a true reason (17 plain, 3 true with a note). A program over all 534 found 0 lines whose unit or equivalent is in the stock's family.
- **TheMealDB lines were part of the pool.** Of the 265 unique short lines, my count from `lineMetrics` is 112 local and 153 TheMealDB by (basket, recipe, line); the file does not record how many of the 65 read were TheMealDB. The 18 questionable "Eggs 2" / "Eggs 3 Large" lines in the hand check are TheMealDB lines, so TheMealDB was read. Per-source correctness rates were not computed and the 8 equivalent lines are all local. The 200 unread short lines were not recomputed by a second program.
- Lines in state ok or missing were not read one by one.

## 4. Shortage scenarios
Jest, `ReapEat/src/domain/__tests__/unknownQuantities.test.ts` (pass in the full run, section 7):
| Scenario | Test | Lines | Result |
| --- | --- | --- | --- |
| 1 egg of 2 | `a. eggs: short by 1 pcs, counts once` > `fails at N=0 and passes at N=1 with missingCount 1` | 35-46 | N=0 excluded; N=1 included, missingCount 1, "Eggs: need 2 pcs, have 1 pcs, short by 1 pcs" |
| Less flour, same unit | `b. flour in the same unit` > `recipe 500 g, stock 200 g: short by 300 g` | 48-54 | missingCount 1, "short by 300 g" |
| Cups against grams, no equivalent | `c. cups against grams, no equivalent` > `is quantity not verified with reason unitNotComparable and not counted`, `explains why` | 56-74 | state quantityNotVerified, missingCount 0, text "recipe in cup, your stock in g; no equivalent given" |
| Cup with ml equivalent | `d. source equivalent` > `stock 500 ml: enough, with usedEquivalent`, `stock 100 ml: short by 140 ml`, `the main unit wins when the stock has its kind` | 96-119 | 500 ml: ok; 100 ml: short, "need 240 ml, have 100 ml, short by 140 ml (compared using source equivalent 240 ml)" |
Also: group e (oz never converted; lb compares with g), lines 121-135; group g (tbsp only with tbsp), lines 137-153. Card text: `src/components/__tests__/RecipeResultCardQuantities.test.tsx` lines 34, 39, 44, 52, 57. Catalog side: `R/data05-admission/tests/test_quantities.py` lines 46 (cup with ml bracket), 52 (tbsp, tsp kept), 57 (oz never converted).

Baskets with little stock (`source-comparison-3.json`, `shortBaskets`, `shortageRows`; matched at N = 0 / 1 / 2):
| Basket (stock) | Local, 10 | Local, 60 | TheMealDB sample, 10 | TheMealDB sample, 60 |
| --- | --- | --- | --- | --- |
| breakfast-short (eggs 1, milk 200 ml, flour 100 g, butter 50 g) | 0 / 0 / 2 | 1 / 3 / 9 | 0 / 0 / 0 | 0 / 2 / 6 |
| eggs-one (eggs 1, milk 1 l, flour 1 kg) | 0 / 3 / 5 | 1 / 6 / 13 | 0 / 0 / 0 | 0 / 1 / 4 |
For comparison, the full breakfast basket (eggs 6) matches 3 / 10 / 19 locally at cap 60. In `lineMetrics`, `short` lines at cap 60: breakfast 2, breakfast-short 62, eggs-one 37 (local); 4, 87, 47 (TheMealDB sample). These are offline replays, not a live service.

## 5. Open decision for the owner: bare numbers
- Code reads a bare number as pcs. "2" and "3 Large" give `pcs`: `ReapEat/src/domain/measureParser.ts:183` (number with nothing after it) and `:190-191` (a descriptor such as "large" or "sliced" is a count). The catalog does the same for a number with no letters: `R/data05-admission/admission.py:84-85`.
- Steering says the opposite for the app: `.kiro/steering/recipe-rules.md:41`: "...a line without a usable quantity ("Bunch", "pinch", "to taste", "2" with no unit)" is flagged "quantity not verified". `.kiro/steering/tech.md:80` lists `"2" with no unit` among the free-text measures.
- Effect: a TheMealDB line like "Eggs 2" or "Eggs 3 Large" is compared as pieces. For eggs this is what a cook means and the results match `source-comparison-2.json`, but it differs from the written rule. 18 of the 65 hand-checked short lines are of this kind. I did not change either side. The owner decides: keep pcs (and fix the steering text), or make a bare number unverified.

Other questionable items from the hand check (`shortage-check-3.md`):
1. Position short by a SUM of lines: every line of the position gets state `short`, even one that alone would fit ("Egg 1" against 1 egg in 53414 and 53434). N is right; the per-line state is coarser (5 hand-checked indexes).
2. "1¼ cup (300 g / 3 dl) flour" (index 62): the source figure 300 g looks too high; the app follows the source, as the rule requires. "3 dl" is dropped (dl is not a known unit).
3. "1 stick (4 oz / 113 g) butter" (index 39): stick is unknown, so the line is compared only through the stated 113 g. Correct only because the source gave grams.
4. Index 14 and 59: the line shown differs from the position total (7 eggs against the 6 shown; "Egg 1" with a shortfall of 6). Same cause as item 1.
5. Preparation words read as units ("4 Mashed", beaten, seperated, pounded, cut, yolk): 29 of the 534 unitNotComparable lines. They stay unverified and are never counted as short.
6. Cloves against garlic stocked in pcs are not compared (clove matches only clove). Conservative, not wrong.

## 6. Limits
- 0 of 1000 records are admitted. Owner decisions are still pending (`R/data05-admission/owner-decisions.json`). The 442 local recipes are machine-passed drafts, made servable in memory for the comparison only.
- TheMealDB's free test key is described by the provider as for development and education, not for an App Store release (`.kiro/steering/tech.md`, UNKNOWN price of a supporter key). The sample here is a one-day replay, not the live service.
- The Release build still uses TheMealDB: `src/state/useRecipeSearch.ts:105` `defaultAdapter = new TheMealDBAdapter();`. The local catalog is not wired into the app.
- All results are Jest or offline replay (`__tests__/sourceComparison.test.ts` plus recorded data). No simulator run, no iPhone run. Layout, text on the card on a screen, VoiceOver and Dynamic Type were not checked.
- 200 of 265 short lines were not read; no second implementation of the matcher exists.
- The hand check is mine. The 3.2-draft numbers describe the 442 comparison recipes and five fixed baskets, not general quality.
- No recipe or result here is allergy-safe or food-safe. A matched recipe only means the basket covers its required lines under the rules above. TheMealDB gives no allergen data.

## 7. Commands to reproduce and results of this run
App (from `ReapEat/`; path contains spaces):
| Command | Result |
| --- | --- |
| `cd ReapEat && npx tsc --noEmit` | exit 0 |
| `cd ReapEat && npm run lint` | exit 0 |
| `cd ReapEat && npx jest --no-coverage` | exit 0. 69 suites passed, 1 skipped; 1228 tests passed, 1 skipped (1229) |
| `cd ReapEat && npx react-native bundle --platform ios --dev false --minify false --entry-file index.js --bundle-output /tmp/x.jsbundle --assets-dest /tmp/xa` | exit 0 ("Done writing bundle output", 27 asset files) |
| `grep -c devpilot /tmp/x.jsbundle` | 0 |
| `grep -c "Pilot " /tmp/x.jsbundle` | 0 |
| `grep -n "new TheMealDBAdapter" src/state/useRecipeSearch.ts` | `105:    defaultAdapter = new TheMealDBAdapter();` |

Research folder (R), `python3 -m unittest discover -s tests` in each folder:
| Folder | Result |
| --- | --- |
| `collector-v1` | 85 tests OK, exit 0 |
| `normalizer-v2` | 70 tests OK, exit 0 |
| `data05-admission` | 35 tests OK, exit 0 |
| `catalog-v3` | 10 tests OK, exit 0 |
| `shasum -a 256 -c catalog-v3/pre-change-hashes.sha256` (from R) | 12 of 12 files OK, exit 0 |

Regenerating the comparison (not re-run here; the JSON files were read as recorded): `REAPEAT_COMPARISON_CATALOG=<R>/v3-draft/comparison-catalog.json REAPEAT_THEMEALDB_SAMPLE=<R>/themealdb-control-2026-12-07 REAPEAT_COMPARISON_OUT=<R>/v3-draft/source-comparison-3.json npx jest --no-coverage __tests__/sourceComparison.test.ts` from `ReapEat/`.
The numbers in sections 2.2 to 2.5 and 3 were computed from the JSON with a short Python script over `rows` and `lineMetrics`; the script was not saved.
