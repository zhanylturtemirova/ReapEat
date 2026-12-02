---
inclusion: auto
name: recipe-rules
description: Rules for recipe matching in Reap & Eat. Use when working on ingredient and quantity parsing, serving scaling, counting missing ingredients (N), pantry staples, allergy filtering, recipe providers such as TheMealDB, or deducting inventory after cooking.
---

# Recipe rules — Reap & Eat

Source of the rules: `docs/PRODUCT.md`, `docs/ACCEPTANCE.md` (A05 to A09), `.kiro/specs/reap-eat-ios-app/requirements.md` (requirements 5, 6, 8, 10). The skill `reap-eat-recipes` holds the working procedure. If a rule here and the requirements disagree, stop and tell the author.

## Matching order

Implemented in `src/domain/recipeMatching.ts` (Jest-verified; also run with live recipes from the Mac and on the simulator). Servings, time and scaling are deferred (author decision 2026-11-26), so there is no scaling step: quantities are compared as the recipe writes them.

1. Read the recipe lines into name, quantity and unit (`src/domain/measureParser.ts`).
2. Build the available inventory: saved lots only (not sample), quantity above 0, without every Expired_Use_By_Lot. A Use by date equal to today stays. Passed Best before and unknown-date lots stay.
3. Drop recipes whose known allergens meet the user's allergy filter.
4. Compare each recipe position with the available stock and count missing positions.
5. Keep recipes with a missing count at or below N. Rank: more selected products used first, then lower missing count, then input order.
6. Mark incomplete allergen composition.

If the author reopens servings, scaling goes between steps 1 and 4 and must happen before any stock check.

## N

N is the number of distinct missing ingredient positions in the scaled recipe. A shortage of units never adds more than one.

Example (A05): the recipe needs 3 eggs, the stock has 1. The shortfall is 2 eggs and the missing count rises by exactly 1. With N=0 the recipe is excluded. With N=1 it is included if everything else fits.

Example (scaling; related to A06, which scales 1 serving to 2): a recipe for 2 servings needs 200 g spinach and 4 eggs. The user wants 4 servings, so it needs 400 g spinach and 8 eggs. With 300 g spinach and 8 eggs in stock, the only missing position is spinach (shortfall 100 g). Missing count is 1.

Range of N: 0 to 10 (`MAX_THRESHOLD_N` in `CookScreen.tsx`) is a proposal from `design.md`; no requirement states it.

Duplicate recipe lines: TheMealDB can repeat a name (Parmesan twice). Lines with the same normalised name are one position, and their quantities are added inside one unit family before the stock check. One position counts at most once.

## Unknown quantities and units

Implemented 2026-11-26 as the author's proposal Q11. The author has not confirmed it. Never treat these silently as "available" or as "missing". Each gets its own visible state.

- A product absent from the available inventory is **missing** and counted, even when the recipe line has no usable quantity. The line keeps its unknown quantity.
- A product present, with a recipe quantity that cannot be compared, is flagged **"quantity not verified"** (state `quantityNotVerified`). It is not counted as missing and not claimed as enough. This covers a line without a usable quantity ("Bunch", "pinch", "to taste", "2" with no unit) and a unit from another family than the stock (g against pcs, tbsp against ml).
- If the same position has one verified shortfall, the position is missing and counted, even when another of its lines is unverified.
- Units are compared inside one family only: g and kg (mass), ml and l (volume), counts (pcs). Every other unit word compares only with the same word. There is no conversion across families (no density, no spoon sizes).
- A shortfall of any size counts once. A product whose only lots are expired is missing and shown with "Your lot: Use by date has passed".

## Pantry staples

The user toggle decides (default on, decided in requirement B5). The first Settings screen (S12, `SettingsScreen`) has this switch and lists the staples; the value is stored in `UserPreferences.pantryEnabled`. When on, staples are left out of the missing count and shown as "Pantry staple assumed". When off, they are normal ingredients. The staple list is an **unconfirmed proposal**: oil, salt, sugar and water (matched by the last word of the name, so "olive oil" and "sea salt" count), and plain pepper, black pepper and white pepper only ("peppers" and "red pepper" are vegetables and do not count). The single source is `src/domain/ingredientName.ts`: `PANTRY_STAPLE_WORDS` (oil, salt, sugar, water) for matching and `PANTRY_STAPLE_NAMES` (those four plus pepper) for the list shown in Settings, which also says the list is a proposal. Never assume staples when the toggle is off.

## Allergies

- Known allergens that match the user's selection exclude the recipe. The filter is never relaxed automatically to get results. On an empty result the app says the allergy filter is the reason and offers to adjust preferences (requirement 6.5). Editing the allergy list stays an explicit action in Settings, never an automatic fallback.
- Incomplete or unknown composition is marked on the recipe card ("Allergen info incomplete") and on the ingredient. Current rule (requirement 6.4): such recipes are shown, not hidden. An earlier draft excluded them; the current text wins.
- TheMealDB gives no allergen data, so every ingredient from it is "unknown". With the rule above, every TheMealDB recipe carries the warning. How known allergens are derived from ingredient names is not decided. Do not invent a keyword map without asking.
- Allergy filter keys (Settings, `src/domain/allergens.ts`, since 2026-12-02): `UserPreferences.allergyFilter` holds plain lower-case strings; the matcher compares them with `normalizeIngredientName` on both sides, so "Peanuts" and "peanut" are one allergen. The 14 EU allergens use these keys: `gluten` (label "Cereals containing gluten"), `crustaceans`, `eggs`, `fish`, `peanuts`, `soy`, `milk`, `tree nuts`, `celery`, `mustard`, `sesame`, `sulphites`, `lupin`, `molluscs`. A custom allergen is trimmed and lower-cased (at most 40 characters, no duplicates). Nothing but the user's own action removes an entry. Settings always shows two texts: "Reap & Eat never says a recipe is allergy-safe..." and "TheMealDB ... provides no allergen data, so this filter cannot remove any recipe yet." Both are true today: no TheMealDB recipe carries known allergens.
- Never call a result "allergy-safe". Only the one negated sentence in Settings may contain the words.

## Search batches (S07, since 2026-12-02)

Constants in `src/integrations/recipes/RecipeProviderAdapter.ts`: `MAX_SEARCH_REQUESTS` = 3 product names per search, `MAX_DETAIL_REQUESTS` = 10 recipes opened per batch, `MAX_TOTAL_DETAIL_REQUESTS` = 60 in total (polite use of the free source; the provider's real limits are UNKNOWN, Q6). The first search ranks every found recipe once and opens the first 10; "Check 10 more recipes" opens the next 10 on tap only. Counts are truthful: "Opened 10 of 112 recipes found for Milk." A change of N re-matches the opened recipes with no request. A failed first search shows no results; a failed later batch keeps the opened recipes with a banner and Retry (R28.8). Live measurement from the Mac, Milk only: 112 recipes found; after 10 / 20 / 30 opened, the number passing at N=6 was 8 / 14 / 18, at N=4 0 / 3 / 4, at N=2 0 / 0 / 0. Do not raise the caps without the author.

## Servings and time from the provider

TheMealDB has no servings and no cooking time. **Deferred by the author on 2026-11-26: this version has no servings, no cooking time and no portion scaling.** Task 14.1 stays open, and Q8 and Q9 are answered "deferred, not needed in this version". Recipe cards and S08 show no time or servings text and no stepper. `Recipe.servings` and `cookingTimeMinutes` are `null` when the provider gives none, never 0. Quantities are compared as written.

If the author reopens this, rounding after scaling must be decided first. Task 14.1 says round up to 2 decimals, which is wrong for countable items such as eggs. With base servings unknown there is no scaling and the card says "servings unknown".

## Matching a scanned product to a saved lot

Not recipe matching: this is `src/domain/productMatcher.ts` for the Cook scan (requirement 25). Names match when the normalised token lists are equal, the token sets are equal, or every word of the shorter name (at least 3 letters) is a word of the longer one. There is no fuzzy match and no translation, so a German "Vollmilch" does not match "milk", and the same applies to the English recipe search (TheMealDB needs English names; open question Q16). Q12 (fuzzy matching) is undecided. A scan never changes the inventory.

## Changing the inventory

- Only after the cooking is finished and the user confirms the amounts (S10). Built and observed on the simulator on 2026-11-26 with real SQLite; not on a device.
- S10 proposes amounts only where the recipe quantity is comparable with the lot's unit (converted into the lot unit). A free-text line, a pantry staple or an incomparable unit stays empty and the user types the amount. No servings and no scaling. Lots at 0 stay in the database and are hidden by the lists.
- Partial use leaves the rest: 50 g used from 100 g leaves 50 g (A09).
- Confirming the same cooking twice subtracts once (observed on the simulator: pressing Confirm twice left one session row). Cancelling leaves 100 g.
- `InventoryService.deduct` throws `DuplicateCookingSessionError` on a repeat. The screen treats that as "already recorded", not as a failure. S10 uses a fresh session id each time it opens.
- A date or a photo is never proof that food is safe.
