# Saved recipes (S08 Save toggle, S11): simulator screenshots, 2026-12-02

Evidence level: **iPhone 17 simulator (iOS 26.5), Debug build with Metro, REAL SQLite, real network to TheMealDB for the search. Not a phone. Not device-verified.**

## How the shots were taken
- A TEMPORARY driver replaced `App.tsx` (backup restored afterwards). It wrapped the real screens and recorded the `onPress` handler of every element with a testID; a local script on the Mac told it which handler to call. **Taps were not real touches.** Two modes:
  1. `search`: the real `RecipeResultsScreen` with an in-memory Milk lot (1 l, no date), N=10, the real TheMealDB adapter (real search for Milk). Handlers called: the recipe card `recipe-53049` ("Apam balik"), then the real Save toggle `detail-save`.
  2. `app`: after the app was terminated and relaunched, the real `RootNavigator` (real tab bar and `SavedScreen`). Handlers called: `tab-Saved`, the list's Remove and the confirmation.
- `sqlite3` after Save: exactly one `saved_recipes` row, `id = themealdb:53049`, 1784 bytes of JSON, 9 ingredients, 4 steps, source `nyonyacooking.com`, first ingredient measure `200ml`, allergen type `unknown`. `ingredients` unchanged (the author's Milk lot only).
- Property 12 on the real inventory: the author's Milk lot (Use by 25 Nov 2026) is expired, so the recipe showed "Missing: 6 ingredients". A temporary Milk lot (1 l, no date) was inserted with `sqlite3`; reopening the same saved recipe showed "Missing: 5 ingredients". The temporary lot was deleted again.
- After Remove + confirm: `saved_recipes` has 0 rows, `ingredients` still only the author's Milk lot.
- Between the first two runs a layout defect was found (the "Remove" button of the confirmation wrapped as "Remov / e" in a row). It was fixed (buttons stacked, full width) and the confirmation shots were retaken after the fix. The empty-state heading was also changed (it repeated the body text). Shots `night-4` / `day-4` / `night-5` / `day-5` / `night-6` / `night-3` / `day-3` were taken before the empty-state heading change, which only affects the empty state.
- Night = dark, day = light. The day shots were opened and are light.
- Simulator left at appearance dark, content size accessibility-medium.

## Files
| File | Shows |
| --- | --- |
| night-2-detail-unsaved | S08 from real search results: "Save recipe" (outlined) |
| night-3 / day-3 detail-saved | After the real Save: filled "✓ Saved" (text and fill, not colour alone) |
| night-4 / day-4 saved-list | Saved tab after terminate and relaunch: the recipe is still there (title, source, image) |
| night-5 / day-5 recomputed-expired-milk | Opened from Saved: match recomputed, "Missing: 6 ingredients" (Milk lot expired) |
| night-6 recomputed-fresh-milk-added | Same recipe after a Milk lot was added: "Missing: 5 ingredients" |
| night-7 / day-7 remove-confirmation | Remove asks first; fridge is not changed |
| night-8 / day-6 empty-after-remove | Empty state with the normal ghost after the row was removed |

## Not captured / not checked
- Real taps, airplane mode, VoiceOver, the largest text sizes, Reduce Motion: DEVICE-ONLY or unchecked (only accessibility-medium seen).
- The detail's lower part (ingredient lines, source links with "(requires network)") was not scrolled into a shot; Jest covers the text.
- The allergen warning line, the corrupt-row note, the failed-save message, and the Start cooking flow from Saved were not run on the simulator (Jest only).
- The simulator Mac had a network; offline behaviour was proven only in Jest (axios and fetch mocked to throw).
- The tab bar stays visible below the detail overlay on the Saved tab (the detail is an overlay inside the tab). Same as S07 on the Cook tab.
