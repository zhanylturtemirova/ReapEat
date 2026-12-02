# S07 Recipe Results: simulator screenshots, 2026-11-26

Evidence level: **simulator only** (iPhone 17 simulator, iOS 26.5, Debug build, real network from the Mac to TheMealDB). Nothing here ran on a physical iPhone.

## How they were taken

The simulator has no tapping, so a temporary harness (`src/HarnessTmp.tsx` plus a one-line change in `App.tsx`) rendered the real `RecipeResultsScreen` with the author's real saved lot. The harness did not go through the Cook tab buttons: opening S07 from "Find recipes" is covered by Jest (`__tests__/CookFlow.test.tsx`) only. The harness read the fridge and never wrote to it. It was removed afterwards: `App.tsx` is byte-identical to its backup (same SHA-256), `HarnessTmp` is deleted, and a grep for `HarnessTmp` and `themealdb.invalid` finds nothing under `ReapEat/`, `.kiro/` or `docs/`.

The app container was copied to `/tmp/reapeat-container-backup-2026-11-26` first. After the run the `ingredients` table is identical to the backup: one row, Milk 1 l, Use by 1795604400, unchanged.

## Important facts about this data

- The only real lot is **Milk, 1 l, whose Use by date has passed** (the simulator date is 26 Nov 2026). On the Cook tab it would sit in the "Use by date has passed" group and could not be selected. The harness passed it as "chosen" anyway, so these shots show how S07 treats an expired lot: it is not available stock, so "Milk" is listed as missing with "Your lot: Use by date has passed", and "Uses your: none of the chosen products matched by name".
- Every card says "Allergen info incomplete" because TheMealDB gives no allergen data.
- "102 recipes that were found were not opened and checked" is the real cap (10 recipe lookups per search). It is shown as "The search was not complete".
- The empty state uses the existing costumed ghost image. There is no shrug-pose asset yet.

## Files

| File | State | Theme | Text size |
| --- | --- | --- | --- |
| `night-results-accessibility-medium.png` | results, N=10, real network | night | accessibility-medium (the author's setting) |
| `day-results-accessibility-medium.png` | results | day | accessibility-medium |
| `night-results-large.png`, `day-results-large.png` | results | night, day | large (default) |
| `night-empty.png`, `day-empty.png` | no match, N=0 (10 recipes found, none with 0 missing) | night, day | large |
| `night-offline.png`, `day-offline.png` | network error with Retry | night, day | large |

The day files `day-results-large`, `day-empty` and `day-offline` were opened and checked: peach background, dark text. `day-results-accessibility-medium` was taken the same way but not opened. The night files: cocoa background, cream text.

## The network error is a real failure, not a Jest mock

The harness sent the real axios request to `www.themealdb.invalid`, so DNS failed on the simulator and the adapter raised `NetworkUnavailableError`. The retry button was not tapped (no tapping). Retry is covered by Jest only.

## Not captured

- Loading state: the search finishes in a few seconds, so no loading shot was taken. Jest covers it.
- Capped by product names (more than 3 chosen) and the allergen-incomplete banner on a card with a used selected product: Jest only, because the only real lot is expired.
- VoiceOver, Reduce Motion: not checked.

## Restored

Appearance `dark`, content size `accessibility-medium`. The simulator was shut down at the start; Metro was not running at the start and was started for this run and stopped again.

---

# S08 Recipe Detail: simulator screenshots, 2026-11-26

Evidence level: **simulator only** (iPhone 17 simulator, iOS 26.5, Debug build, Metro on 8081, real network from the Mac to TheMealDB). Nothing here ran on a physical iPhone.

## How they were taken

The simulator has no tapping or scrolling. A temporary harness (`src/HarnessTmp.tsx` plus a two-line change in `App.tsx`) ran the **real** `TheMealDBAdapter` and `searchBySelectedNames` for "Spinach" and "Chicken breast", ran the real `match()` against the real SQLite fridge (N=4, pantry on), and rendered `RecipeDetailScreen` directly with the first matched recipe. Two differences from the real app:

- The harness did not open S08 from a card tap. The tap path (S07 card to S08 and back) is covered by Jest only.
- Because scrolling is impossible, the screen sits in a tall clipped view that is shifted up by a fixed offset. The three shots per theme are therefore three offsets of one laid-out screen (top; ingredients, offset 740 pt; steps, source and button, offset 2300 pt), not real scrolling. The status bar overlaps content in the shifted shots for that reason.

Seeding: the harness wrote 4 extra lots through `InventoryService.add` on first run (so this was also the first real SQLite write seen from the app): Spinach 300 g Use by +6 days, Chicken breast 4 pcs Use by +5 days, Potatoes 500 g Best before +20 days, Onions 3 pcs no date. Before the run the app container was copied to `/tmp/reapeat-container-backup-s08`. Afterwards `reapeat.db`, `-wal` and `-shm` were copied back from that backup: the `ingredients` table again holds only the author's Milk 1 l, Use by 1795604400. A recursive diff of the container against the backup differs only in network cache files (`Cache.db*`, `httpstorages.sqlite-shm`, `fsCachedData`). The harness file was deleted, `App.tsx` has the same SHA-256 as before (158a7e12...ab9c), and `HarnessTmp` appears under `ReapEat/src`, `App.tsx` and `index.js` nowhere. It appears in this README, in the S07 section above and here, as a description.

## Shown recipe

"Curried Spinach from Botswana", source kosherworldkitchen.com (real recipe returned live). It uses 1 of the 2 selected products (Spinach), 2 ingredients missing (Tomato, Curry Powder). It shows "Quantity not verified" for "1 bunch" Spinach, Missing, "✓ Available" (Onion), "Pantry staple assumed" (Oil, Salt, Water), "⚠ Allergen status unknown" on every line, four numbered steps, the source name and link, and the disabled "Start cooking" with its note.

## Files

| File | Part | Theme |
| --- | --- | --- |
| `night-detail-top.png`, `day-detail-top.png` | image, title, why-suggested line, persistent allergen note | night, day |
| `night-detail-ingredients.png`, `day-detail-ingredients.png` | ingredient lines | night, day |
| `night-detail-steps-source-button.png`, `day-detail-steps-source-button.png` | last steps, source name and link, disabled Start cooking | night, day |

All at content size accessibility-medium (the author's setting), so the largest-text layout is what these show; no smaller size was captured. The three day files were opened and checked: peach background, dark brown text. The night files: cocoa background, cream text (the night top, ingredient and steps shots were opened while taking them; the night steps file was retaken after a code change, see below, and not reopened).

## Not captured or not checked

- The link press: the harness could not tap, so "Open the original recipe" was never opened in Safari on the simulator. Jest checks the `Linking` calls and the failure text with `Linking` mocked.
- A "short" line with a shortfall and an expired-lot line: the seeded stock produced neither. Jest only.
- VoiceOver order and labels, Reduce Motion (no motion added), Dynamic Type at the largest accessibility sizes.
- The first night steps shot showed the costumed ghost under the disabled button. It was removed from S08 afterwards (the costume means "near date" and has no place there); the saved night steps file was taken after the removal.

## Restored

Appearance `dark`, content size `accessibility-medium` (read back with `simctl ui`). The simulator was shut down at the start and was shut down again. Metro was started for this run and stopped.
