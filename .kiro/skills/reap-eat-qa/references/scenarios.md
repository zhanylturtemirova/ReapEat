# Scenarios

"Strongest evidence" is what is needed for a Pass. Acceptance IDs come from `docs/ACCEPTANCE.md`.

| ID | Scenario | Expected | Strongest evidence |
| --- | --- | --- | --- |
| A01 | First launch, choose the sample fridge | Cards labelled "Sample". Switching to real stock copies nothing | Simulator or device |
| A02 | Recognition draft, correct one item, cancel | Stock unchanged until Save | Jest for logic, device for the full flow |
| A03 | Photo without a visible date | No date invented. Unknown date can be saved | Device |
| A04 | Add stock, save a recipe, set an allergy, restart | All three still there | Simulator or device (real SQLite) |
| A05 | Need 3 eggs, have 1 | Shortfall 2, missing +1. N=0 excludes, N=1 may include | Jest |
| A06 | Change 1 serving to 2 | Quantities and missing count recomputed before showing | Jest |
| A07 | Allergy selected, no results | Filter not relaxed. Incomplete composition marked, never "safe" | Jest, then simulator |
| A08 | Live recipe search | Real source links. Demo content labelled. Staples follow the documented rule | Simulator or device with network |
| A09 | Use 50 g of 100 g, confirm twice, cancel | 50 g left. Subtracted once. Cancel leaves 100 g | Jest, then real SQLite |
| A10 | Network off during search or recognition | Local data intact. Retry offered. No false success | Simulator or device |
| A11 | Light and Dark, large text | Same layout. Dark changes surfaces. Text readable | Device |
| A12 | Near-date ghost | Does not cover a date or control. Still version with Reduce Motion | Device |
| A13 | One real recognition and one real search under no-cost limits | Both recorded | Device (recognition), any (search) |
| A14 | Working build on physical devices by the target date | Installed and used on the author's iPhones | Device |

Extra checks: camera permission denied (ST06), empty fridge (ST01), no matching recipe (ST04), invalid numbers in S04 and S10, unsaved changes prompt (ST07), repeated tap on "Confirm", app killed mid-cooking.
