# S07 "Check more recipes": simulator screenshots, 2026-12-02

Evidence level: **iPhone 17 simulator (iOS 26.5), Debug build with Metro, real network from the Mac to TheMealDB. Not a phone. Not device-verified.**

## How the shots were taken
- A TEMPORARY driver replaced `App.tsx` for one run. It rendered the real `RecipeResultsScreen` with an in-memory Milk-only inventory (500 ml, no date), N=4, and the real `TheMealDBAdapter`. It captured the `onPress` of buttons by testID (the handler a finger would trigger) and scrolled the `ScrollView`; a Python script sent the commands, switched `simctl ui appearance` and took the screenshots. Taps were NOT real touches.
- The driver never imported the storage layer. `sqlite3` listing of `ingredients` before and after is identical (the author's Milk lot untouched). The app data container was copied before; only network cache files differ.
- `App.tsx` was restored from a backup; grep for "harness" and "driver" (ignoring useNativeDriver) in src, App.tsx, index.js, __tests__ finds nothing.
- Simulator left at appearance dark, content size accessibility-medium.

## Files (night = dark, day = light; the day shots were opened and are light)
| File | Shows |
| --- | --- |
| night-1 / day-1 first-result-no-match | N=4, 10 of 112 opened: summary line, "No recipe fits yet." with the counts, "Check 10 more recipes" and (cut off at the screen bottom, scrollable) "Change missing allowed" |
| night-2 / day-2 after-batch-n4-first-match | After one "Check 10 more": 20 of 112 opened, the first recipe that fits N=4 |
| night-3 / day-3 after-check-10-more | Same state a few seconds later |
| night-4 / day-4 n6-list-top | N raised to 6 (a re-match, no request): list with the summary line above |
| night-5 / day-5 n6-list-bottom-button | Bottom of the list with the next "Check" button |

## Not captured / not checked
- The busy state (spinner replacing the button) was not captured: the batch finished within about a second. Jest covers it.
- The stop message at 60 recipes and the failed-batch banner were not run on the simulator (they would need 6 batches, about 60 requests, or a forced failure). Jest only.
- Real taps, phone network behaviour, VoiceOver, the largest text sizes, Reduce Motion, contrast of the notice colours: DEVICE-ONLY or unchecked. Only accessibility-medium was seen.
- Visual note: both bottom buttons use the primary style; at this size "Change missing allowed" sits below the first fold.
