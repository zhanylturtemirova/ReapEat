# Cook flow screenshots, 2026-11-26 (S09 steps, S10 confirm usage, celebration)

Level: **simulator** (iPhone 17, iOS 26.5, real SQLite file, real TheMealDB network). Not a physical iPhone.

## How the shots were taken

No finger taps. A temporary harness (since deleted, `Harness` appears nowhere in the code) rendered `RecipeResultsScreen` and "pressed" enabled controls by calling their `onPress` / `onChangeText`. The screens, `InventoryService` and SQLite were the real ones. Recipes came from the live TheMealDB.
Appearance was switched with `xcrun simctl ui booted appearance`. Day shots were opened and are day. Content size is in each file name. Afterwards the simulator was set back to dark and accessibility-medium.

## Files

| File | Shows |
| --- | --- |
| `night-s09-step2-accessibility-medium.png` | S09 "Step 2 of 3", Tuna Nicoise, Next and Previous |
| `day-s09-step3-accessibility-medium.png` | S09 last step with "I finished cooking" |
| `night-s10-prefilled-accessibility-medium.png`, `day-s10-prefilled-accessibility-medium.png` | S10, Potatoes 450 g and Spinach 100 g prefilled (recipe grams, same unit as the lots) |
| `day-s10-empty-amount-extra-small.png`, `night-s10-empty-amount-extra-small.png` | S10 for Potato Gratin with Chicken: Parmesan "Topping" has no quantity, so the field is empty (placeholder 0) with "Quantity not verified. Enter the amount you used". Potatoes show the "recipe needs more than your fridge holds" note. Taken at extra-small so the Parmesan card fits on one screen |
| `day-celebration-accessibility-medium.png`, `night-celebration-accessibility-medium.png` | "A little kitchen magic." and "Back to my fridge", text only, no ghost |

The older shots in this folder from the interrupted run were moved out (they came from an unknown database state).

## Real SQLite numbers (before, after)

Start state: restored from the pre-harness backup (only the author's Milk 1 l, `cooking_sessions` empty), then seeded Spinach 300 g, Chicken breast 4, Potatoes 1000 g, Onions 5, Parmesan 100 g.

1. Steps start, Next, finish, open S10: **no change** (checked with sqlite3 after "Start cooking" and "Next").
2. Tuna Nicoise, S10 shown Potatoes 450 g, Spinach 100 g, Confirm pressed **twice in a row**: Potatoes 1000 to 550, Spinach 300 to 200, nothing else; one row in `cooking_sessions`.
3. Repeated confirm with the same session id (direct `InventoryService.deduct` call): `DuplicateCookingSessionError`, quantities unchanged, still one session row.
4. Opened S10 for several other recipes (and the Potato Gratin twice) and left with "Keep fridge unchanged": no change, no row.
5. Potato Gratin with Chicken, Parmesan typed 20, Confirm: Potatoes 550 to 0, Chicken breast 4 to 0, Onions 5 to 2, Parmesan 100 to 80, Spinach and Milk unchanged; two session rows. Rows at 0 stay in the table.

Not checked on the simulator: the real Fridge and Cook screens after "Back to my fridge" (Jest checks them), InsufficientStockError against real SQLite (Jest only), VoiceOver, the largest Dynamic Type sizes.

## End state

App terminated; `reapeat.db`, `-wal`, `-shm` restored from `/tmp/reapeat-container-backup-cookflow-094828`. sqlite3 shows only `Milk|1.0|l`, `cooking_sessions` has 0 rows, `integrity_check` ok.
