# Worked examples

Source: `docs/ACCEPTANCE.md` (A05, A06, A09) and the [recipe-rules steering](../../../steering/recipe-rules.md).

| # | Setup | Expected |
| --- | --- | --- |
| 1 | Recipe needs 3 eggs, stock 1 egg | Shortfall 2 eggs. Missing count +1 |
| 2 | Same recipe, all other lines available, N=0 | Excluded |
| 3 | Same recipe, N=1 | Included |
| 4 | Recipe for 2 servings: 200 g spinach, 4 eggs. Ask for 4 servings. Stock: 300 g spinach, 8 eggs | Scaled 400 g and 8. Spinach shortfall 100 g. Eggs fine. Missing count 1 |
| 5 | Same, but stock 400 g and 8 eggs | Missing count 0, included at N=0 |
| 6 | Recipe needs 2 tbsp oil, pantry toggle on | Oil not counted |
| 7 | Same, pantry toggle off, no oil in stock | Oil is a missing position |
| 8 | Line "Bunch of basil" | Unknown quantity, shown as such, not silently available or missing |
| 9 | Recipe needs 200 g flour, stock 2 pcs flour | Incompatible units, shown explicitly |
| 10 | Allergy "milk" selected, a line "Milk". Applies only if name-based allergen detection is adopted (undecided) | Recipe excluded, filter not relaxed even if the result is empty |
| 11 | Ingredient with unknown allergen composition | Recipe shown with "Allergen info incomplete". Never labelled safe |
| 12 | Stock 100 g spinach, user confirms 50 g used | 50 g remain |
| 13 | Same confirmation sent twice with the same session id | Subtracted once. Second call is reported as already recorded |
| 14 | User cancels on S10 | 100 g remain |
| 15 | User enters 150 g used from 100 g | Rejected, nothing changes (atomic) |
| 16 | N=11 or N=-1. Range 0 to 10 is a proposal, not in the requirements | Rejected if the author confirms the range |

Rounding of fractional scaled quantities (for example 4.5 eggs) is undecided. Do not add an expected value for it until the author decides.
