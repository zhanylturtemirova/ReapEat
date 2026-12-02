# TheMealDB API — Feasibility Test Result

**Task:** 0.5  
**Date tested:** 6 November 2026  
**Tester:** Kiro (automated live fetch)  
**Status:** ✅ FEASIBLE — proceed with `TheMealDBAdapter`

---

## Test 1 — Ingredient filter query

**Endpoint:**
```
GET https://www.themealdb.com/api/json/v1/1/filter.php?i=spinach
```

**Result:** 10 meals returned.

| # | strMeal | idMeal | strMealThumb present? |
|---|---------|--------|----------------------|
| 1 | Spinach & Ricotta Cannelloni | 52849 | ✅ |
| 2 | Vegan Lasagna | 52775 | ✅ |
| 3 | Salmon Avocado Salad | 52960 | ✅ |
| 4 | Curried Spinach from Botswana | 53473 | ✅ |
| 5–10 | (6 additional meals) | — | ✅ |

**Fields confirmed in filter response:** `strMeal`, `strMealThumb`, `idMeal`  
**Authentication required:** None (free, no API key)

---

## Test 2 — Meal detail lookup

**Endpoint:**
```
GET https://www.themealdb.com/api/json/v1/1/lookup.php?i=52849
```

**Meal:** Spinach & Ricotta Cannelloni

### Core fields

| Field | Value |
|-------|-------|
| `strMeal` | "Spinach & Ricotta Cannelloni" |
| `strMealThumb` | `https://www.themealdb.com/images/media/meals/wspuvp1511303478.jpg` |
| `strSource` | `https://www.bbcgoodfood.com/recipes/531632/spinach-and-ricotta-cannelloni` |
| `strYoutube` | `https://www.youtube.com/watch?v=rYGaEJjyLQA` |
| `strInstructions` | Full multi-paragraph text present (starts: "First make the tomato sauce…") |

### Ingredient + measure pairs (slots 1–15 populated)

| Slot | strIngredient | strMeasure |
|------|---------------|------------|
| 1 | Olive Oil | 3 tbsp |
| 2 | Garlic | 8 cloves chopped |
| 3 | Caster Sugar | 3 tbsp |
| 4 | Red Wine Vinegar | 2 tblsp |
| 5 | Chopped Tomatoes | 3 400g Cans |
| 6 | Basil Leaves | Bunch |
| 7 | Mascarpone | 2 tubs |
| 8 | Milk | 3 tbsp |
| 9 | Parmesan | 85g |
| 10 | Mozzarella | 2 sliced |
| 11 | Spinach | 1kg |
| 12 | Parmesan | 100g |
| 13 | Ricotta | 3 tubs |
| 14 | Nutmeg | pinch |
| 15 | Cannellini Beans | 400g |
| 16–20 | `""` (empty string) | `""` (empty string) |

> TheMealDB provides up to 20 ingredient/measure slots. Unused slots contain empty strings — this is expected and normal. The adapter must iterate slots 1–20 and skip any where `strIngredient{n}` is an empty string or `null`.

---

## Feasibility verdict

| Check | Result |
|-------|--------|
| API reachable, no key required | ✅ |
| `filter.php?i={ingredient}` returns `strMeal`, `strMealThumb`, `idMeal` | ✅ |
| `lookup.php?i={id}` returns full cooking instructions | ✅ |
| `strIngredient1–20` / `strMeasure1–20` pairs present | ✅ |
| Source URL (`strSource`) present | ✅ |
| Image URL (`strMealThumb`) present | ✅ |
| Allergen data present | ⚠️ Not available |
| Cooking time present | ⚠️ Not available |
| Multi-ingredient filtering (server-side) | ⚠️ Not supported |

### Known gaps and adapter policy

- **No allergen data** — The API does not return any allergen information. All `AllergenStatus` fields must be set to `'unknown'` at the adapter level. The mark-and-include composition policy applies: unknown-allergen recipes are included in results but visually flagged to the user (see Requirements R5.5, R5.6).

- **No cooking time** — `cookingTimeMinutes` is not present in the API response. The adapter must set it to unknown (`null`), never `0`: a 0 would pass every time filter and show an invented duration (see `.kiro/steering/recipe-rules.md`). The `Recipe` type currently uses 0 for unknown; changing it waits for the author's decision. Task 10.x may estimate duration from `strInstructions` text length as a heuristic, but that is out of scope for MVP.

- **Single-ingredient filter only** — `filter.php` accepts exactly one ingredient parameter. Multi-ingredient matching (e.g. "find meals that use spinach AND ricotta") must be implemented client-side: fetch results for each ingredient separately, then intersect the `idMeal` sets. The `RecipeService` is responsible for this logic, not the adapter.

---

## Decision

**TheMealDB is FEASIBLE for MVP.** All fields required by the MVP recipe card (title, image, ingredient list with measures, step-by-step instructions, source attribution) are present and correctly structured. Known gaps are handled by adapter-level policy (allergens → `'unknown'`, cooking time → `0`).

**Next step:** Proceed to `TheMealDBAdapter` implementation (Phase 3 recipe tasks).

---

_Results recorded by automated feasibility check. API queried at no cost — no key, no account required._

---

## Caveats added 2026-11-19

This record proves two live requests only. It saved no raw responses and says nothing about rate limits, catalogue size or the terms for a published app. TheMealDB's own documentation describes the free test key as suited to development and educational use, so a store release may need a paid supporter key. See `requirements.md`, section B2. "Feasible for MVP" above means the data shape is usable, not that the EUR 0 budget holds for release.


---

## Wider live check, 2026-11-26 (task 36.1)

Script: `ReapEat/scripts/themealdb-check.js`. Raw output and a summary helper are kept in `.kiro/reports/` (`themealdb-check-output.json`, `themealdb-summarize.js`).

Level: **auto-verified on the Mac only** (Node script, exit 0). Not device-verified. The adapter now exists in `ReapEat/src/integrations/recipes/`, but this Node-script run does not exercise it, so it says nothing about the app.

### What was run

- Script: `.kiro/reports/themealdb-check.js` (Node built-in `fetch`, no dependencies). Raw output: `.kiro/reports/themealdb-check-output.json`. Helper that prints the summary and reads the provider pages: `.kiro/reports/themealdb-summarize.js`.
- Run time: 2026-11-26 about 18:57 UTC, free key `1`. Node v24.x (exact version not recorded in this run).
- Requests: 9 `filter.php`, 2 `lookup.php`, then 10 parallel and 10 sequential `filter.php` calls. Total 31 live requests.

### Results

| Request | Status | Time | Meals returned |
| --- | --- | --- | --- |
| filter spinach | 200 | 413 ms (first call) | 10 |
| filter tomato | 200 | 77 ms | 43 |
| filter egg | 200 | 72 ms | 111 |
| filter milk | 200 | 150 ms | 112 |
| filter chicken_breast | 200 | 80 ms | 17 |
| filter chicken%20breast (space) | 200 | 91 ms | 17 (same count as the underscore form; ids not compared) |
| filter olive_oil | 200 | 82 ms | 179 |
| filter rice | 200 | 81 ms | 30 |
| filter zzzznotfood | 200 | 74 ms | `meals` is null (HTTP 200, not an error status) |
| lookup 52849 | 200 | 226 ms | 1 |
| lookup 52772 | 200 | 70 ms | 1 |
| 10 parallel filter spinach | all 200 | 67 to 202 ms, 204 ms wall time | |
| 10 sequential filter tomato | all 200 | 57 to 176 ms | |

- Rate limiting: no throttling seen in 31 requests. No response header with a name containing rate, limit, retry, quota, throttle or remaining. Header names seen: access-control-allow-origin, alt-svc, cf-cache-status, cf-ray, connection, content-encoding, content-type, date, nel, report-to, server, strict-transport-security, transfer-encoding, x-powered-by. A burst of 20 proves nothing about the real limit.
- Ingredient names that reach a recipe: 7 of 8 real ingredient names (spinach, tomato, egg, milk, chicken_breast, olive_oil, rice; "chicken breast" with a space is a variant of the same name) and 0 for the made-up name. 407 distinct meal ids appeared across all filter responses, so the catalogue holds at least 407 meals. The real size is UNKNOWN. This is a sample of common names only. Rarer names, brand names and plural or capitalised forms were not tested.
- Lookup keys (identical for both ids, 53 keys): idMeal, strMeal, strMealAlternate, strCategory, strArea, strCountry, strInstructions, strMealThumb, strTags, strYoutube, strIngredient1 to strIngredient20, strMeasure1 to strMeasure20, strSource, strImageSource, strCreativeCommonsConfirmed, dateModified.
- Servings field: none. Cooking time field: none. Allergen field: none. Nutrition: none. (`strTags` and `strCategory` exist but were not inspected for allergen words.)
- `strMeasure` is free text. Examples from the two meals: "3 tbsp", "8 cloves chopped", "2 tblsp " (typo, trailing space), "3 400g Cans", "Bunch", "2 sliced", "pinch", "3/4 cup", "1 (12 oz.)", "2". A bare number such as "2" has no unit. Only two meals were checked.

### Provider pages (read 2026-11-26)

- https://www.themealdb.com/api.php (HTTP 200). In my words: the page says test key "1" is for development or educational use, and says that releasing publicly on an app store requires becoming a supporter. It says supporters get a production key, multi-ingredient filtering, adding own meals and listing the whole database instead of a 100-item limit. Upgrading is done by PayPal and an emailed key. The page states no price and no rate limit in the lines I read. Short phrases: "test API key", "supporter if releasing publicly on an appstore", "Premium API Only".
- https://www.themealdb.com/terms_of_use.php (HTTP 200). In my words: free API use is allowed for apps and services within a rate limit, with the source credited. Premium upgrades have a 14-day refund. The rate limit number is not given in the lines I extracted. Not read in full.
- https://www.themealdb.com/pricing.php returned HTTP 404. No separate pricing page found by that address. Other addresses were not tried.
- My extraction used keyword filtering, so lines I did not match may exist. The price and the rate limit may be on a page I did not open.

### Unknowns

- Rate limit: UNKNOWN (the terms mention one, no number found; 31 requests were not throttled).
- Catalogue size: UNKNOWN (at least 407 meals).
- Price of a supporter key: UNKNOWN (not seen on the pages read).
- Whether a non-store build (own iPhones, 7-day free signing) counts as "releasing publicly": the page wording is about app stores. A test build on the author's own phones is not an app store release, but this is my reading, not the provider's statement.
- Whether the premium key keeps the same `filter.php` and `lookup.php` shapes: UNKNOWN, not tested.

### Consequence for the EUR 0 budget

If the free key is not allowed in a published app, the page's own wording says a paid supporter key is needed for an app-store release. That would put a cost on the release path and break the EUR 0 rule for that milestone. The 27 November 2026 test build on own devices is not affected by my reading above. Alternatives (Spoonacular, own data, another provider) are not evaluated here. No decision is made. The author decides.

### Not done

- Nothing was registered or paid for.
- The script is at `ReapEat/scripts/themealdb-check.js`. At the time of the original run the write restriction above kept it out of `ReapEat/scripts/` and this file unchanged; both were done later.
