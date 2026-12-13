# Release check: Debug pilot and catalog drafts are not in the release package

Date 2026-12-06. Run from the command line only; Kiro, Simulator and Xcode windows were not opened. No commit, publication or signing change (`git diff -- ReapEat/ios` is empty). Output folder: `/tmp/reapeat-release-check-20261206/` (temporary).

## Commands
1. `npx react-native bundle --platform ios --dev false --minify false --entry-file index.js --bundle-output /tmp/reapeat-release-check-20261206/main.prod.jsbundle --assets-dest .../assets` → exit 0, 3.7 MB.
2. Positive control: the same with `--dev true` → `main.dev.jsbundle`.
3. `cd ReapEat/ios && xcodebuild -workspace ReapEat.xcworkspace -scheme ReapEat -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/reapeat-release-check-20261206/dd build` → exit 0, `** BUILD SUCCEEDED **`. Log: `.../xcodebuild-release.log`.
4. `grep -c -F` for each term below in the JS bundles and in `main.jsbundle` of the app, plus `grep -rlF` over the whole `.app`.

Artifact: `/tmp/reapeat-release-check-20261206/dd/Build/Products/Release-iphonesimulator/ReapEat.app` (67 MB, bundle id `com.zhanyl.reapeat`, version 1.0, ad-hoc signature for the simulator, no team). `main.jsbundle` is Hermes bytecode, 2.3 MB.

**The app was built, not installed and not run.**

## Results
Terms searched (23): the five pilot titles, `devpilot`, `ReapEat Debug pilot catalog`, the pilot licence text, `dev_recipe_source`, `Developer: local pilot recipes`, `Recipe source: local pilot catalog`, `localtest`, `ReapEat test catalog`, `Test Egg Toast`, `wikibooks`, `Wikibooks`, `en.wikibooks.org`, and the six Wikibooks candidate titles (Grilled Aubergine, Champorado, Aglio e Olio, Peanut Butter Cookies, Omelette of Breadcrumbs, Shanghai Noodles).

| Artifact | Hits |
| --- | --- |
| Production JS bundle | 0 for all 23 terms |
| Release `.app` `main.jsbundle` | 0 for all 23 terms |
| Release `.app`, every file (recursive) | 0 files for all 23 terms; no file named like recipes, catalog, wikibooks or `.jsonl` |
| Debug JS bundle (control) | "Pilot Cheese Omelette" 1, "devpilot" 1, "Developer: local pilot recipes" 1, so the search method finds the terms when they are present |
| Release controls | "Uses selected" and "Also uses from your fridge" present (new group code is in), "themealdb.com" present (normal source in) |

The `LocalCatalogAdapter` code is in the release bundle (6 hits in the JS bundle) but no catalog data is: nothing in the app creates it outside `__DEV__`.

## Normal source and saved recipes (automated)
`npx jest --no-coverage` on TheMealDBAdapter, searchBySelection, RecipeResultsScreen, RecipeResultsPaging, SavedRecipes, SavedRecipesService, CookFlow and releaseBundleGuard: 8 suites, 113 tests passed. Full suite: 66 suites, 1177 tests passed. These use recorded TheMealDB responses and a fake saved-recipes table; they do not prove the live service, real SQLite or a device.

## Catalog drafts
No catalog record is in the app source or the build. The research catalog is unchanged (`recipes-1000-draft.json` sha256 starts `47b4d9d017f5cbb9`, as in the baseline).

## Not done
- The Release app was not installed or launched (simulator or device).
- `grep` on Hermes bytecode finds string literals; it cannot prove the absence of code that builds strings at run time. The `releaseBundleGuard` test covers the require pattern.
