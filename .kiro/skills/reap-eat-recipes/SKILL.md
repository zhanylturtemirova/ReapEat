---
name: reap-eat-recipes
description: Implement or review recipe matching for Reap & Eat. Covers normalising ingredient names, quantities and units, scaling servings, counting missing ingredients (N), pantry staples, allergy filtering with incomplete composition, recipe provider adapters (TheMealDB), and deducting inventory after cooking. Use when touching matching, scaling, filtering, provider adapters or deduction code, or when writing tests for these rules.
---

# Reap & Eat recipe matching

The rules live in one place: [recipe-rules steering](../../steering/recipe-rules.md). Read it before you write code. Do not restate or change a rule here. If a rule is undecided there, ask the author instead of choosing.

## Procedure

1. Parse provider data into the app model (`src/types`). TheMealDB mapping and real measure samples: [references/themealdb-mapping.md](references/themealdb-mapping.md).
2. Scale to the chosen servings first. If base servings are unknown, do not guess (open decision in the steering).
3. Compare scaled lines with the inventory by normalised name and compatible unit.
4. Count missing positions. A shortfall counts once per ingredient.
5. Apply N, the pantry toggle and the allergy filter in the order the steering gives.
6. Return, for each recipe: scaled lines, missing count, exact shortfalls, unknown-quantity lines, an incomplete-allergen flag, and the source link.
7. Keep the domain code pure (no React, no native modules, no network). Providers sit behind an adapter interface.
8. Inventory changes happen only after the user confirms (S10). Use `InventoryService.deduct(amounts, cookingSessionId)` and handle `DuplicateCookingSessionError` as "already recorded".

## Worked checks

Full table with expected numbers: [references/worked-examples.md](references/worked-examples.md). The core cases:

- Need 3 eggs, have 1: shortfall 2, missing count +1. N=0 excludes the recipe. N=1 may include it.
- 2 servings need 200 g spinach and 4 eggs. For 4 servings: 400 g and 8 eggs. Stock 300 g and 8: missing count 1.
- Use 50 g of 100 g: 50 g remain. Confirm the same cooking twice: subtract once. Cancel: 100 g remain.
- A line such as "Bunch" or "pinch" has an unknown quantity. It is never silently available and never silently missing.

## Done when

- Each case in the worked examples is a test, and the tests pass (report exit code and counts).
- Properties hold (use `fast-check` once the author approves installing it; P-numbers follow `tasks.md`): missing count is between 0 and the number of recipe lines (P1); scaling keeps the ratio (P2); the allergy filter never returns a known matching allergen (P5); a failed deduction changes nothing (P3); a repeated confirmation changes nothing (P4).
- No result is described as allergy-safe or food-safe. Incomplete composition is visible in the output.
- Open decisions that the code had to touch are listed in the report, not silently settled.
