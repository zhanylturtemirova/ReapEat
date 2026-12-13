# DATA-09: quality of matching on the local catalog, 2026-12-13

Paths (checked with `pwd -P`): APP = `/Users/zhanylturtemirova/Documents/funds and grands/reap-eat/ReapEat` (git repo `reap-eat`, branch `catalog-audit`, HEAD `0a68ae1`, 98 uncommitted entries before this task), R = `/Users/zhanylturtemirova/Documents/funds and grands/reapeat-catalog-research` (**not a git repository**: changes there are tracked by SHA-256 in this report), voice repo `reapeat-cooking-line` (not touched: 23 files, SHA-256 identical before and after).
Evidence level: Jest, Python and commands only. No GUI, simulator, phone, deploy, purchase, push, permission change or secret. The only network access was read-only public Wikibooks API calls (section 3).

## 1. Result

**The goal (at least one full dish at N <= 1 for cabbage + onion + carrots, chicken + rice, pasta + tomatoes) is not met. No recipe was added to the Debug batch**, because no candidate qualified, and adding one that does not qualify would only make the numbers look better. The gaps are recorded with the real shortages in section 5.

What did change:
- A clear count of **full dishes**: under rules fixed before the search (section 2), the current 27-recipe batch gives **0 full dishes at N <= 1 in all 13 baskets** (the ten and the three controls). The "1 matched" results of DATA-08 for root-veg and spinach-potato came from Potato Chips, which is a snack with no amounts.
- Two parser defects fixed in the research collector, each with a regression: `optionally peeled` (asked for) and a second one found on the way, servings lost on two thirds of the pages that state them (section 4).

## 2. Baseline first, controls and rules frozen before the search

Order of work (timestamps in `R/data09-quality/FROZEN.sha256`):
1. **Baseline reproduced**: `testBatchCoverage` on the DATA-08 batch gave all 20 rows identical to DATA-08 (`R/v3-draft/batch-coverage-6.json`, 0 mismatches).
2. **Three control baskets frozen at 10:22:38Z**, before any candidate search: `APP/src/testSupport/controlBaskets.ts`, digest `1d9d5811...acbcfa` checked by `__tests__/controlBaskets.test.ts`. They are not used to pick anything.
   - `ctrl-pasta-cheese-milk`: Pasta 400 g, Cheese 150 g, Butter 100 g, Milk 500 ml (searched: Pasta, Cheese, Butter)
   - `ctrl-chicken-potato-carrot`: Chicken breast 2 pcs, Potatoes 800 g, Carrots 300 g, Onion 2 pcs (searched: Chicken breast, Potatoes, Carrots)
   - `ctrl-rice-eggs-peas`: Rice 300 g, Eggs 4 pcs, Peas 200 g, Onion 1 pcs (searched: Rice, Eggs, Peas)
3. **Rules of a full dish frozen at 10:34:58Z** (`R/data09-quality/CRITERIA.md`) with a hand-read class for each of the 27 batch recipes (`dish-registry.json`, copied to `APP/src/dev/data/wikibooks-test-batch-dishes.json`). A match counts only if:
   - **D1** it is a main dish (not a side, snack, sauce, drink, dessert, technique, plain staple);
   - **D2** it fits at N <= 1 through the real search and `match()`;
   - **D3** no required line is "quantity not verified" and every purchase has a stated amount;
   - **D4** a main product of the dish is a selected product of the basket with a verified amount in stock (not a seasoning, garnish or unverified line);
   - **D5** (new recipes) pinned revision, page URL, authors link, CC BY-SA 4.0, **servings stated with a number**, every required line with an amount, no owner-rule break.
   D1 to D4 are checked by `APP/src/testSupport/fullDish.ts` in `__tests__/dataQuality.test.ts`.
N, allergy rules, units, the ten baskets, `match()`, `measureParser`, TheMealDB and Release were not changed (SHA-256 of those files identical before and after, section 7).

## 3. Candidate search

- **Source**: English Wikibooks Cookbook, product categories `Recipes using cabbage / green cabbage / red cabbage / napa cabbage / chicken breast / chicken / pasta / pasta and noodles / tomato / rice / carrot / onion` (checked to exist). **745 pages** not in the 1000-record baseline, latest revision of each pinned with SHA-256 (`R/data09-quality/pinned/`, `pages.json`, `MANIFEST.sha256`). Site licence read from the API: "Creative Commons Attribution-Share Alike 4.0" (`siteinfo.json`). Script: `R/data09-quality/fetch_pages.py` (public API, no key, 1 s pause; wiki text is treated as data).
- **Built only with existing code**: collector `extract`, normalizer `normalize_line`, `admission.check` / `to_recipe` (`ingest_curated.py`). Gates: no admission blocker except the owner decision, no owner-rule break (A or B line, generic name, two products in one line), extraction complete, **servings stated with a number**.
- **Pool: 100 recipes** passed. Blocked: 417 no servings, 191 owner rule, about 120 "pepper" ambiguous, 14 step count mismatch, 13 maintenance template, and smaller reasons (`out/ingest-report.json`).
- **Probe** (`APP/__tests__/dataQualityProbe.test.ts`, research only): all 100 on the 13 baskets, N = 0 to 4 (3 and 4 only to show distance), judged by D2 to D4.

**Result of the probe: 0 full dishes at N <= 1 in any of the 13 baskets.** Every match at N <= 1:

| Basket | Match at N <= 1 | Why it does not count |
|---|---|---|
| chicken-dinner, small-leftovers, quantity-short, ctrl-rice-eggs-peas | Oat Rice (N=1, buy 3.5 cups oat milk) | a side; D3: "2 cups uncooked rice" against 1000 g at home cannot be compared; D4: no verified main product |
| small-leftovers | Cucumber and Tomato Salad (N=1) | a salad; D3: "1 head onion" against pcs; "pickling cucumber" with no amount |
| ctrl-pasta-cheese-milk | Omu Tuo, mashed rice (N=1, buy 1 cup rice) | a staple eaten with soup; D3: "1–2 tbsp butter" is a range |

Diagnostic only (not a basket, not counted, no substitution in the app): writing the stock name the way recipes write it does not help either. Cabbage written as `Cabbage` or `Green cabbage`: 0/0/2 matched, 0 full dishes. Pasta written as `Spaghetti` or `Macaroni`: 0/0/1, 0 full dishes. On this pool the name rule is not the barrier.

## 4. Parser defects (research collector only, `R/collector-v1/extract.py`)

**A. "optionally peeled" (asked for).** Before: any `optional`/`optionally` in a line set the product optional. Now: when the word only describes a preparation (`optionally peeled / de-seeded / finely chopped`, `peeling optional`, `optional peeling`, an explicit list of preparation words), the line gets `preparationOptional` and the product stays **required**. Every other form is unchanged (`1 tsp sugar (optional)`, `1 onion, chopped (optional)`, `Mutton (optional), finely chopped`, `optionally add butter`, `butter, optionally added`).
- On all 1000 pinned pages exactly **3 lines** change, and nothing else about any line: Potatoes Anna `4 potatoes, optionally peeled`, Camotes Enmielados `1 large yam or sweet potato, optionally peeled`, Bhuna Khichuri `2 whole green chiles, slit in the middle and optionally de-seeded`.
- Through the package path the Potatoes Anna potatoes are now required with `4 pcs` and the measure text kept as written. Githeri's `1 carrot, diced (optional)` stays optional.
- Regressions: `collector-v1/tests/test_rules.py` class `OptionalPreparation` (6 tests); `data09-quality/tests/test_optional_preparation.py` (whole set, exact 3-line diff, package path).

**B. Servings lost (found on the way).** The summary template is spelled `Recipe summary`, `recipe summary`, `Recipesummary`, `recipesummary` on the wiki; only the spaced form was read. On the 1000 baseline pages **284 stated servings were lost** (137 read before, 421 now). A value read before is never altered. Regressions: `test_rules.py` class `RecipeSummarySpelling` (3 tests); `test_optional_preparation.py` class `ServingsFix` (only the three metadata fields change, on exactly those pages).
- **21 golden-fixture fields** in 12 files of `collector-v1/fixtures/*.expected.json` recorded the old defect (`None` where the page states a value). Each new value was checked against the raw template text by a separate regex before the fixture was updated; only `null` fields were filled, and each file got a `data09Change` note. The originals are in `/tmp/data09/fixtures-orig/`.
- The Debug batch is **not** rebuilt: for its 27 recipes no line, step or optional flag changes (checked); only the servings metadata becomes readable (5 -> 10 recipes), and the app has no servings field.

## 5. Before and after, ten baskets plus controls (N = 0 / 1 / 2)

The batch is unchanged (SHA-256 `37270be1...61c3d` before and after), so before = after. Both runs are in `R/data09-quality/quality-baseline.json` and `quality-after.json` (13 of 13 rows identical). "Full" = full dishes by D1 to D4.

| Basket | Matched | Full dishes | Matches that do not count (examples, rule) |
|---|---|---|---|
| breakfast | 1/2/2 | 0/0/0 | Poached Egg (D1 technique, D3 "Eggs" no amount) |
| chicken-dinner | 0/0/2 | 0/0/0 | |
| spinach-potato | 1/1/2 | 0/0/0 | Potato Chips (D1 snack, D3 no amounts) |
| pasta-tomato | 0/0/1 | 0/0/0 | |
| root-veg | 1/1/2 | 0/0/0 | Potato Chips |
| breakfast-short | 1/2/2 | 0/0/0 | Poached Egg; Fried Plantain and Egg (D3 no amounts, D4) |
| eggs-one | 1/2/2 | 0/0/0 | the same two |
| cabbage | 0/0/1 | 0/0/0 | |
| small-leftovers | 1/2/5 | 0/0/0 | the same two |
| quantity-short | 1/2/3 | 0/0/0 | the same two |
| **ctrl-pasta-cheese-milk** | 0/0/0 | 0/0/0 | nothing is even found (no batch recipe names "pasta", "cheese" or "butter" as a product) |
| **ctrl-chicken-potato-carrot** | 1/1/2 | 0/0/0 | Potato Chips |
| **ctrl-rice-eggs-peas** | 1/2/5 | 0/0/0 | Poached Egg; Fried Plantain and Egg |

**Full dishes actually available: 0 at N <= 1 in all 13 baskets.** The previous "goal met" for root-veg and spinach-potato was a counter-example.

### Real shortages for the three target baskets (nearest real dishes in the 100-recipe pool)

| Basket | Nearest dish | Purchases | Also |
|---|---|---|---|
| cabbage | Swedish Cabbage Soup (Kålsoppa), serves 4 | 4: cabbage 1000 g, pork stock, butter for browning, ... | the basket's "White cabbage" is a different name from "cabbage"; only 3 pool recipes name any cabbage |
| chicken + rice | Easy Onion Chicken | 2: french-fried onion (no amount), egg 1 | chicken "4 ea. (1–1½ pounds)" cannot be compared with 4 pcs |
| chicken + rice | Zereshk Palau | 4: barberry, basmati rice 2 cups, chicken, ... | |
| pasta + tomatoes | Hamburger Skillet Dinner | 3: ground beef 453.59 g, onion, condensed tomato soup | "1 cup uncooked pasta" cannot be compared with 500 g |
| pasta + tomatoes | Eggplant Pasta | 5 | 3 lines cannot be compared |

Why the goal cannot be reached on the current data, with the rules unchanged:
1. **The baskets are small and real dishes are not.** Three or four products at home; the nearest real, sourced dishes need two to five more.
2. **Units.** Recipes measure the staples in cups (rice, pasta), cloves (garlic), heads or "1 cup chopped" (onion), while the stock is in g or pcs. Under the unchanged unit rule such a line is "quantity not verified", so it fails D3 and D4 even when there is plenty at home.
3. **Supply.** 417 of 745 fetched pages state no servings and 191 break an owner rule; 100 remain, and only 3 of them name cabbage.
What would change it (owner decisions, not done): bigger baskets, a reviewed unit equivalence for staples (cup of rice in g), or accepting recipes without stated servings.

## 6. Attribution of the candidates

No candidate was added. For every one of the 100 pool recipes the pool file `R/data09-quality/out/candidate-pool.json` carries the page URL, the pinned revision id, the revision URL, the authors (history) link, CC BY-SA 4.0 with its URL, the change note of `admission.to_recipe`, and no photo; the stated servings text is in `out/ingest-report.json`. A list for public admission is therefore empty in this task.

## 7. Files

APP (`reap-eat/ReapEat`), all test-only or Debug data, none in the production bundle:
- new `src/testSupport/controlBaskets.ts`, `src/testSupport/fullDish.ts`, `src/dev/data/wikibooks-test-batch-dishes.json`
- new `__tests__/controlBaskets.test.ts`, `__tests__/dataQuality.test.ts`, `__tests__/dataQualityProbe.test.ts` (research only, skipped without env vars)
- unchanged (SHA-256 checked): `useRecipeSearch.ts`, `TheMealDBAdapter.ts`, `recipeMatching.ts`, `measureParser.ts`, `ingredientName.ts`, `countableProducts.ts`, `UserPreferencesStore.ts`, `coverageBaskets.ts`, `types/index.ts`, `ios/ReapEat/Info.plist`, `src/dev/data/wikibooks-test-batch.json`.

R (`reapeat-catalog-research`, no git):
- changed `collector-v1/extract.py` (two fixes; original SHA-256 `fdf68cdc22298e08...`, copy in `/tmp/data09/extract.py.orig`), `collector-v1/tests/test_rules.py` (+9 tests), 12 files in `collector-v1/fixtures/*.expected.json` (21 fields, section 4)
- new `data09-quality/`: `FROZEN.sha256`, `CRITERIA.md`, `dish-registry.json`, `fetch_pages.py`, `ingest_curated.py`, `categories.json`, `pages.json`, `siteinfo.json`, `pinned/` (745 pages + manifest), `out/` (candidate pool, ingest report, probe results), `quality-baseline.json`, `quality-after.json`, `control-baseline.json`, `control-after.json`, `coverage-after.json`, `tests/test_optional_preparation.py`
- unchanged (SHA-256 checked): `v3-draft/recipes-v3.json`, `v3-draft/comparison-catalog.json`, `data06d-pilot/candidates.json`, `selection.json`, `contributors.json`, both test batches, `out/catalog-package.json`, `data05-admission/admission.py`, `countable_products.json`. The frozen drafts (`v1-draft`, `v2-draft`, `v3-draft`, `catalog-v3/_build`) were not rebuilt.

Voice repo `reapeat-cooking-line`: unchanged.

## 8. Checks run

- `npx tsc --noEmit -p .`: exit 0.
- `npx eslint .`: 0 errors, 6 warnings (the same six as before).
- `npx jest` (full): 84 suites passed, 3 skipped (research-only), **1424 tests passed**, 3 skipped.
- With env vars: `dataQuality` 2 passed, `controlBaskets` 2 passed, `testBatchCoverage` 5 passed, `dataQualityProbe` 1 passed.
- Python `unittest`: collector-v1 94, normalizer-v2 70, data05-admission 46, catalog-v3 10, data06d-pilot 27, data09-quality 7, all OK.
- Production bundle `--dev false`: 0 hits for `wikibooks-test`, `Fårikål`, `Potato Chips`, `Cookbook:`, `readDevRecipeSource`; `Cook with this` 1; `useRecipeSearch.ts:111` still `new TheMealDBAdapter()`.
- Integrity: SHA-256 before and after for the voice repo, 10 protected app files and 10 research files: identical.

## 9. Open decisions for the owner

1. Accept the D1 to D5 rules, or change them (especially whether a recipe without stated servings may be a full dish).
2. A reviewed unit equivalence for staples (rice, pasta in cups; garlic cloves; onion heads), or keep such lines unverified.
3. Bigger or different baskets: with three or four products, real dishes rarely fit at N <= 1.
4. Remove Potato Chips (snack, no amounts) and Poached Egg (technique) from the Debug batch, since they inflate the match counts.
5. Name rules for pasta/spaghetti and cabbage/white cabbage: diagnosed only, no effect on this pool.
6. Whether the collector fixes (A and B) go into a rebuild of the drafts; that would change the frozen v3 data, so it was not done.
