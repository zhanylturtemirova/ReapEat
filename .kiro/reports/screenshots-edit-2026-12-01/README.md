# S05 Ingredient Detail (edit and remove): simulator screenshots (2026-12-01)

## Evidence level (read this first)
- **Simulator only** (iPhone 17 simulator, iOS 26.5, Xcode 26.6, Debug build with Metro). **Not a phone.**
- **Real SQLite** (the simulator's `reapeat.db`), real `InventoryService.add`, `.update` and `.remove`.
- **A temporary driver made the taps** (the simulator cannot be tapped from the tools used). It wrapped the real app (`App.tsx` -> `RootNavigator`) and called the `onPress` and `onChangeText` handlers of the real Fridge card, the real S05 form fields and buttons, found by `testID`; it also scrolled the real scroll views. It seeded the two extra lots through `InventoryService.createNew` and `.add`. Finger taps, the on-screen keyboard, VoiceOver and the largest Dynamic Type sizes were **not** exercised. The driver was deleted afterwards.
- Text size: accessibility-medium (the Fridge shows one column at this size). Night = dark appearance, day = light appearance. The day shots were opened and are really light.

## What was done (each theme, on a fresh copy of the author's database)
1. Seeded "Tomatoes" 400 g, Best before 20 Dec 2026 and "Yogurt" 2 pcs, Use by 10 Dec 2026. The author's own "Milk" 1 l, Use by 25 Nov 2026 (stored date; it shows "Date has passed") stayed untouched.
2. Opened Tomatoes on S05, changed the name to "Cherry tomatoes", quantity to 250, the Best before date to tomorrow (2 Dec 2026), saved.
3. Opened Yogurt, tapped "Remove product", confirmed "Remove".

## Files
| No. | Shows |
| --- | --- |
| 01 | Fridge before (scrolled to the cards): Milk with ghost and "Date has passed", Yogurt, Tomatoes without a ghost |
| 02 | S05 prefilled with the saved Tomatoes values |
| 03 | S05 top after the edits (name and quantity) |
| 04 | S05 scrolled to the edited date (2 / 12 / 2026) |
| 05 | Fridge after save: "Cherry tomatoes, 250 g, Best before 2 Dec" now has the costumed ghost |
| 06 | Remove confirmation for Yogurt with Cancel and Remove |
| 07 | Fridge after remove: Yogurt is gone |

## Database check (sqlite3)
`sqlite-before-after.txt` has the table before and after each run. In both runs exactly two rows changed: the tomato row kept its id and `created_at` and got the new name, quantity and expiry date (`updated_at` changed); the yogurt row was deleted. The Milk row and `cooking_sessions` (0 rows) were unchanged. No new row was inserted by the edit.

## Not checked
Physical iPhone; real taps; keyboard covering fields; VoiceOver; the largest accessibility text sizes; the Cook tab after an edit (Jest only); the passed-date note on S05 (Jest only; the author's Milk was not opened, to keep it untouched).

## Cleanup
The driver file was deleted, `App.tsx` was restored byte-identical to its backup (same SHA-1), the database was restored from the backup taken before the run (`.dump` before and after identical; only the author's `Milk|1.0|l|useby` row remains, 0 cooking sessions). Appearance is dark and text size accessibility-medium.
