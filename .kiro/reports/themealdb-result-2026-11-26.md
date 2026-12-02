## Wider live check, 2026-11-26 (task 36.1)

This section is written to `.kiro/reports/` because the analyst role may write only there or to `.kiro/workflow-output/`. It is meant to be appended to `ReapEat/docs/feasibility/themealdb-result.md` (existing content kept) and the script moved to `ReapEat/scripts/themealdb-check.js` by the author or the builder agent. Neither move has been done.

Level: **auto-verified on the Mac only** (Node script, exit 0). Not device-verified. The app has no TheMealDB adapter yet, so this says nothing about the app.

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
- The script is not in `ReapEat/scripts/` and `ReapEat/docs/feasibility/themealdb-result.md` is unchanged, because of the write restriction above.
