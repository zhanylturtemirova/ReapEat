# DATA-05: Debug-only local recipe source, checked in the iOS Simulator

Date 2026-12-06. Branch `catalog-audit`, uncommitted. No commit, push, publication, purchase, dependency or signing change (`git diff -- ReapEat/ios` is empty). Wikibooks candidates stay drafts in `reapeat-catalog-research/`; none is in the app.

## What was already there (checked first)
DATA-05a (2026-12-05) left `LocalCatalogAdapter`, optional `Recipe.attribution`, the credits block on S08 and a synthetic Jest-only catalog. The adapter was not reachable from the app. Pre-existing uncommitted release-cleanup changes were left as they were.

## What was added
| File | Purpose |
| --- | --- |
| `ReapEat/src/dev/localPilotCatalog.ts` | 5 original recipes written for the project (Pilot Cheese Omelette, Pilot Egg Fried Rice, Pilot Tomato Rice, Pilot Banana Oat Porridge, Pilot Potato Soup). `imageURL: null`, no photo credits, no URLs, source "ReapEat Debug pilot catalog", text licence "Original test text for the Debug pilot, not for release" |
| `ReapEat/src/dev/devRecipeSource.ts` | Chooses `themealdb` (default) or `local`; stores the choice under its own AsyncStorage key `@reapeat/dev_recipe_source` |
| `ReapEat/src/dev/DevRecipeSourceBox.tsx` | Switch "Developer: local pilot recipes" with a line naming the active source |
| `ReapEat/src/screens/CookScreen.tsx` (changed) | Loads the box and the adapter only through `require` inside `__DEV__` conditionals; passes the adapter to S07 (`undefined` = TheMealDB as before) |
| `ReapEat/src/__tests__/releaseBundleGuard.test.ts` (changed) | The three new dev modules are now guarded; expected loaders updated |
| `ReapEat/__tests__/DevLocalPilot.test.tsx` (new, 6 tests) | Catalog, default source, own storage key, N=0, N=1, open without photo, save, restart, reopen with source; axios and fetch throw |

## Automated checks (Mac)
| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 |
| `npx jest --no-coverage` | 64 suites, 1160 tests passed (before this task 63 / 1154) |
| Production JS bundle (`react-native bundle --dev false`) | 0 hits for "Pilot Cheese Omelette", "devpilot", "ReapEat Debug pilot catalog", "dev_recipe_source", "Developer: local pilot recipes", "ReapEat test catalog", "wikibooks". `LocalCatalogAdapter` code (no data) is present. The Debug bundle has the pilot strings |
| Release build for the simulator (`xcodebuild -configuration Release -sdk iphonesimulator`, BUILD SUCCEEDED) | `main.jsbundle` (Hermes bytecode, 2.3 MB): 0 hits for the same pilot strings; "themealdb.com" 1 hit. Not installed or run |

## Simulator run (iPhone 17, iOS 26.5, Xcode 26.6)
Build: `xcodebuild -configuration Debug -sdk iphonesimulator`, BUILD SUCCEEDED. App: `/tmp/reapeat-dd/Build/Products/Debug-iphonesimulator/ReapEat.app` (bundle id `com.zhanyl.reapeat`), installed over the existing app with Metro already running for this project (served bundle checked to contain the new code).

User data: before install the app's data had schema 2, 0 ingredients, 0 saved recipes and no AsyncStorage file. A copy of the container is at `/tmp/reapeat-sim-backup-20261206-150527/` (8.8 MB). The install kept the data (the container directory was renamed by the system, its contents carried over). For the test two lots were inserted with sqlite3 while the app was stopped: `data05-test-eggs` (Eggs, 3 pcs) and `data05-test-cheese` (Cheese, 50 g). Everything else was done from the UI.

UI driving: there is no UI test tool on this Mac (no idb, Maestro, XCUITest target). Taps and scrolls were sent as macOS mouse events to the Simulator window (small Swift CGEvent tools in `/tmp/reapeat-ui/`), with a screenshot after each step. Evidence: `.kiro/reports/data-05-pilot-evidence-2026-12-06/`.

| Step | Observed | Evidence |
| --- | --- | --- |
| Launch | Fridge shows Eggs 3 pcs, Cheese 50 g | `01-launch.png` |
| Debug switch on | "Recipe source: local pilot catalog (5 original recipes, no network). Debug build only." | `05-switch-on.png` |
| N=0, Eggs selected, Find recipes | "Checked all 2 recipes." "No recipe fits yet." | `08-results-n0.png` |
| N=1 | One result: Pilot Cheese Omelette, Uses your: Eggs, Missing: 1 ingredient: Butter (needs 10 g), Allergen info incomplete, "Source: ReapEat Debug pilot catalog", blank image box | `13-results-n1.png` |
| Open card | Blank photo box, title, "Missing: 1 ingredient", Save recipe | `15-detail.png` |
| Save | Button shows "✓ Saved"; `saved_recipes` has row `devpilot:cheese-omelette` | `20-after-save.png`, sqlite3 |
| Restart | The simulator device shut down on its own during scrolling at about 15:20 (see problems). It was booted again and the app launched fresh | `01`→`25` |
| After restart: Saved tab | "Pilot Cheese Omelette", "Source: ReapEat Debug pilot catalog", blank thumbnail | `25-saved-list.png` |
| Reopen saved recipe | Blank photo box, "Checked against your fridge as it is right now. Missing: 1 ingredient.", "✓ Saved" | `26-saved-detail.png` |
| Source and credits | "Source: ReapEat Debug pilot catalog", "Text: ReapEat project (original test recipes). Licence: Original test text for the Debug pilot, not for release.", "Version: devpilot 1.", "Changes: none recorded.", "No photo for this recipe.", "The source gave no link for this recipe." | `27-saved-source.png` |
| Switch kept after restart | Still on "local pilot catalog" | `28-cook-bottom.png` |

### No network in local mode
Method: a loop ran `lsof -nP -i -a -p <app pid>` every 0.5 s and logged every internet socket except loopback (Metro on `[::1]:8081` is loopback).
- Session 1 (switch on, N=0 search, N=1 search, open, save; until the device shut down): **0 lines**.
- Session 2 (restart, Saved, reopen, source and credits; until the switch was turned off): **0 lines**.
- Positive control in session 2: switch off (TheMealDB), Eggs, N=1, Find recipes. The log at once showed 21 samples of `<LAN IP> → 104.21.57.122:443 (ESTABLISHED)`; `104.21.57.122` is an address of `www.themealdb.com` (`dig`). S07 showed "Opened 10 of 101 recipes found for Eggs" (`31-mealdb-results.png`). So the monitor sees the app's requests, and none happened in local mode.
Limit: a request shorter than the 0.5 s sampling window could be missed. The Jest tests (axios and fetch throw) cover this case for the code path.

## State left on the simulator
- Fridge: the two test lots `data05-test-eggs`, `data05-test-cheese`.
- Saved: `devpilot:cheese-omelette`.
- Preferences: N=1 (was the default before), pantry on; `@reapeat/dev_recipe_source` = `themealdb` (switch off, normal source).
- Device view: Simulator window changed to "no device bezels".
These are test data, not user data. To return to the state before the test, stop the app and copy the backup back, or delete these rows; I did not do either without asking.

## Problems seen (not fixed, not explained)
1. The simulator device shut down once by itself during a scroll (CoreSimulator log: "Invalid connection", then "device is not booted"). The saved row survived; it doubled as the restart. Cause unknown.
2. Once N changed from 0 to 9 without a visible tap on +, and once the Photos app opened (status bar "◀ ReapEat"); nothing in Photos was tapped. Both happened while the window-geometry lookup was failing and is most likely an automation fault (mouse events at wrong positions), not an app bug, but this is not proven. N was set back to 1 through the UI.
3. Once a tap on Save did not save and the results modal was closed; a second attempt saved. Not reproduced.

## Blockers for a real local catalog
1. No record is admitted: the five DATA-04 Wikibooks candidates wait for the owner's text and photo decisions (`reapeat-catalog-research/data04-admission/manual-review-sheet.md`).
2. Licence decision for shipping CC BY-SA 4.0 text and CC photos in the App Store build (attribution, share-alike) is open.
3. How a real catalog is offered in Release (only local, mixed with TheMealDB, user choice) is undecided; today the switch is Debug-only and Release still uses TheMealDB only.
4. No photo cache: a catalog with photos would show blank boxes offline.
5. Not checked: a physical iPhone, airplane mode on a device, VoiceOver, Dynamic Type of the credits block, a Release build run (only its bundle was inspected).
