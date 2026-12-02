# Reap & Eat

Reap & Eat is an iOS app for students that turns the food they already have into a cooking plan. It puts products whose date is close first, so they get used before they go off.

The core path: add products by hand or by photo, choose what to cook with, get real recipes from [TheMealDB](https://www.themealdb.com) with the source shown on every recipe, set how many ingredients may be missing (0 or more), cook, and confirm what you used. Data stays on the phone and there is no account.

This is a work in progress built for a Kiro contest. It runs on an iOS simulator and, according to the author, on one iPhone 17. It is not on the App Store and no release is promised. Read "Status and evidence" before relying on any claim below.

<p>
<img src="design/approved-day-night.png" alt="Approved visual reference, day and night" width="480"><br>
<em>Approved visual reference (an AI-generated concept), not a screenshot.</em>
</p>

<p>
<img src=".kiro/reports/screenshots-header-2026-12-02/header-light-default.png" alt="Fridge screen, day theme" width="260">
<img src=".kiro/reports/screenshots-header-2026-12-02/header-dark-default.png" alt="Fridge screen, night theme" width="260"><br>
<em>iOS simulator (iPhone 17, iOS 26.5), Debug build, one Milk lot in the real SQLite database. Not a phone. Source: <code>.kiro/reports/screenshots-header-2026-12-02/</code>.</em>
</p>

## Built with

- **[Kiro](https://kiro.dev) desktop app (the Kiro IDE)**, used for the whole project. Kiro features used: specs (requirements, design, tasks), steering files, agent skills, three custom agents with sub-agent delegation, two workflow recipes (authored, not yet run through the Kiro runtime) and one hook. How each was used, where the files are and what could not be verified: [KIRO-USAGE.md](KIRO-USAGE.md).
- React Native 0.88 and TypeScript, SQLite and AsyncStorage on the phone, Apple Vision for text recognition, [TheMealDB](https://www.themealdb.com) for recipes.

## Status and evidence

Checks run from `ReapEat/` on 2026-12-02 for this README (re-run after the latest changes): `npx tsc --noEmit` exit 0, `npm run lint` exit 0, `npx jest --no-coverage` 1123 tests in 60 suites pass.

Verification levels used in this repository:

| Level | Meaning |
| --- | --- |
| Implemented | The code exists |
| Jest | Automated tests on the Mac. They use mocks and in-memory stand-ins, so they never touch the camera, the native text-recognition module, a real SQLite file or the network |
| Simulator | Ran on the iPhone 17 simulator. Real SQLite, real network, real native text recognition on still photos. The simulator has no camera. Most simulator screenshots came from temporary drivers that called the same handlers instead of real touches; each screenshot folder's README says so |
| Author-reported | The author ran it on her iPhone 17 and told us. No agent saw the phone |
| Device-verified | An agent observed or captured it on a physical iPhone. **Nothing has reached this level** |

| Area | Highest level reached |
| --- | --- |
| Fridge, cards, date rules, ghost, add / edit / remove by hand | Jest and simulator. A manual add persisting after relaunch: author-reported on the phone |
| Add by photo (camera, text recognition, review) | Jest and simulator (real recognition on still photos). Camera permission and camera scan: author-reported on the phone |
| Cook tab, scan to pick a saved lot | Jest and simulator. Not reported from the phone |
| Recipe search, results, detail | Jest (recorded responses) and simulator with the real TheMealDB. Not run on the phone |
| Saved recipes | Jest and simulator (real SQLite). Offline behaviour: Jest only |
| Cooking and usage confirmation | Jest and simulator with real SQLite. Not run on the phone |
| Light and dark themes, Allergens and settings | Jest and simulator |

Not measured anywhere on a phone: recognition quality and speed (the phone's own recognition output was never captured), VoiceOver, the largest text sizes, Reduce Motion and animation smoothness. An agent could not observe the phone, so every phone statement here is the author's word. A second phone (iPhone 18) was never tried.

Installing on a physical iPhone with a free Apple ID gives a profile that expires after 7 days, and the app must be re-signed (`ReapEat/docs/RESIGN.md`). A Debug build loads its JavaScript from Metro on the Mac, so the phone and the Mac must be on the same network. A Release build that runs without Metro was never made or tested.

## Features implemented

- **Fridge:** cards of equal size with a date pill (Use by or Best before). A near-date ghost appears by shared date rules: Use by within 2 days, Best before within 3 days. A passed date keeps the ghost and shows "Date has passed".
- **Add, edit, remove by hand.** Removing asks first and has no undo. Leaving an edit with unsaved changes asks first.
- **Add by photo:** the camera or a still photo is read on the device with Apple Vision, then an editable review screen opens. The app does not invent values. The manufacture date is stored separately from the expiry date. An ambiguous or keyword-less date needs the user's answer before saving.
- **Cook tab:** select products, or scan a package to pick the matching saved lot. Scanning never creates duplicates and never changes stock.
- **Recipe search** through TheMealDB, in batches of 10 with a total of 60, with counts that say how many were opened. A limit N for missing ingredients, including 0.
- **Recipe detail** with the source link and the recipe's own measures and steps.
- **Saved recipes**, stored in SQLite. The match against your products is recomputed each time you open one.
- **Cooking steps** and **usage confirmation:** quantities are deducted in one transaction, and confirming the same session twice is refused.
- **Light and dark themes,** switched with a sun / moon button in the Fridge header. One switch in "Allergens and settings" returns to following the iPhone's light or dark setting.
- **Allergens and settings:** the 14 EU allergens plus one custom entry, and a pantry-staples rule.
- **Ghost "costume off" animation** after cooking, with a still fallback when Reduce Motion is on (the fallback is tested in Jest only).

## Known limits and open decisions

- The recipe source gives no servings, cooking time or allergens. The app does not scale portions or filter by time. The allergen filter cannot remove any recipe yet, and recipes show "Allergen info incomplete".
- Product names must be English to find recipes ("milk", not "Vollmilch"). There is no translation.
- Product-name matching is exact or contained. There is no fuzzy matching, so for example a label read as "ECKERLMiX" does not match a saved "Schmelzkäse Eckerl Mix".
- Date keywords are English only. German ones such as MHD are not recognised.
- Recognition on real labels is partial. On photos taken by the app on the phone and recognised on the Mac, 2 of 3 printed dates were exact as date text and 1 of 2 printed quantities was exact. Always check the review screen.
- TheMealDB describes its free test key as for development and education, and says a public app-store release needs a paid supporter key. The price and the rate limit were not found (UNKNOWN). Whether a test build on the author's own phones counts as a public release is our reading, not the provider's statement.
- All artwork is interim (see below).
- "Find recipes using this" on the product screen is not built. There is no welcome screen and no first-launch routing. Picking a photo from the library is not built.
- Property-based tests are not written. `fast-check` is not installed.
- **A date on a package, or a recognised photo, never proves that food is safe. The app never calls a recipe allergy-safe.**

The full list of open questions is in `KIRO-HANDOFF.md` and `.kiro/specs/reap-eat-ios-app/requirements.md`.

## Artwork and credits

- The illustrations in `ReapEat/src/assets/reference/` are interim placeholders cut from the approved reference image `design/approved-day-night.png`. That image is an AI-generated concept. The author confirmed that publishing them is fine. They are to be replaced by original art.
- Recipes, recipe images and instructions come from [TheMealDB](https://www.themealdb.com). Each recipe shows its source.
- Text recognition uses Apple's Vision framework, on the device.

## Privacy

- Products, saved recipes, cooking sessions and settings stay on the phone (SQLite and local preferences). There is no account.
- Recipe search sends the **names** of the selected products to TheMealDB.
- Photos are processed on the device by Apple Vision and are not uploaded.

## Try the test build

A phone build cannot be shared for free: TestFlight and any installable `.ipa` need the paid Apple Developer Program, and a free Apple ID only installs on devices registered to its owner. So the test build is an **iOS Simulator build** (a universal x86_64 + arm64 `.app`, Release configuration, JavaScript embedded, no Metro needed).

1. The build is on the [latest release](https://github.com/zhanylturtemirova/ReapEat/releases/latest) (`ReapEat-simulator.zip`, with `INSTALL.txt`). SHA-256 of the zip built on 2026-12-02: `d72edd4572a0e91023cf9d76a9b02ada1f421d040ae8a8788ccc4281e0737eff`.
2. On a Mac with Xcode (built with Xcode 26.6, tested only on an iOS 26.5 simulator; the bundle's minimum is iOS 18.0), run in Terminal. The commands create a fresh simulator of their own, so they do not touch any simulator you already use:

```
curl -L -o ReapEat-simulator.zip https://github.com/zhanylturtemirova/ReapEat/releases/latest/download/ReapEat-simulator.zip
unzip -q ReapEat-simulator.zip              # creates ReapEat.app in the current folder
open -a Simulator
RUNTIME=$(xcrun simctl list runtimes available | grep -Eo 'com.apple.CoreSimulator.SimRuntime.iOS-[0-9-]+' | tail -1)
UDID=$(xcrun simctl create "ReapEat-test" "iPhone 17 Pro" "$RUNTIME")
xcrun simctl boot "$UDID"
xcrun simctl install "$UDID" ReapEat.app
xcrun simctl launch "$UDID" com.zhanyl.reapeat
```

   If `iPhone 17 Pro` is not available in your Xcode, run `xcrun simctl list devicetypes`, pick an iPhone and use its name instead. The Simulator window shows the new device (menu Window). To remove it afterwards: `xcrun simctl delete "$UDID"`.

3. A six-step test (about 5 minutes; recipe search needs internet and English product names):
   1. Fridge tab: tap **+**, add "Milk", 500 ml, Best before a date 5 days ahead. Add "Spinach", 200 g, Use by tomorrow.
   2. Spinach shows the small ghost in a hooded cape above its card (its date is near). Milk does not.
   3. Cook tab: select both, tap **Find recipes**. If the list is empty, allow more missing ingredients, then tap "Check 10 more recipes".
   4. Open a recipe, tap **Save recipe**, then **Start cooking**, go through the steps and confirm what you used.
   5. Fridge: the quantities dropped. Saved tab: the recipe is listed and opens without internet.
   6. Tap the moon / sun icon at the top right to switch between light and dark.

What the simulator cannot show: the camera. Photo scanning (Add by photo, Cook scan) was exercised in the simulator only on still photos through a development-only button that is not in this Release build, and on one physical iPhone according to the author; there is no screen recording of it in this repository. The build was launched on a clean simulator and reached the Fridge without errors; the six steps above were not re-run on this exact Release build by an agent.

## How to run

Prerequisites: macOS, Xcode (26.6 was used), Node 24, CocoaPods, and a free Apple ID for a physical device. Expo Go cannot run this app because it has its own Swift module.

From `ReapEat/` (quote the path if it contains spaces):

```
npm install
cd ios && pod install && cd ..
npx react-native start < /dev/null
```

The input is detached because a Metro started as a plain background job was frozen by the OS in our runs, and the app then showed "No script URL provided".

Then open `ios/ReapEat.xcworkspace` (never the `.xcodeproj`) in Xcode and run on an iPhone 17 simulator.

For a physical iPhone, sign with your own team and choose a bundle id of your own, because the one in the project belongs to the author's account. Steps that worked: `ReapEat/docs/FIRST_BUILD.md`. Re-signing: `ReapEat/docs/RESIGN.md`.

Checks:

```
npx tsc --noEmit
npm run lint
npx jest --no-coverage
```

The simulator has no camera. In a Debug build on the simulator, a development-only button offers sample photos from the author's Mac. The list points to private files that are not in this repository, so it will not work on another machine without your own photos.

## How this project was built with Kiro

- The spec is in `.kiro/specs/reap-eat-ios-app/`: requirements, design and tasks. Each task carries a status note and an evidence level.
- `.kiro/steering/` holds five steering files (product, tech, structure, design, recipe rules). `.kiro/skills/` holds four skills (mobile, recipes, design, QA). `.kiro/agents/` holds three custom agents (analyst, builder, reviewer). `.kiro/workflows/` holds two workflows (project review, feature delivery); they have not been run through the Kiro runtime. `.kiro/hooks/` holds one hook that runs the type check and lint after a spec task.
- Work is reported by evidence level: implemented, auto-verified, simulator, author-reported on the device. A result is never reported at a higher level than it actually reached.

Development was done by agents driven from Kiro under the author's direction. A fuller account is in [KIRO-USAGE.md](KIRO-USAGE.md). The author tested on her own phone.

The best entry point for the current state is [KIRO-HANDOFF.md](KIRO-HANDOFF.md). Screenshots and review reports are in [.kiro/reports/](.kiro/reports/). Read a folder's README before quoting its screenshots as evidence.

## Repository layout

```
ReapEat/         React Native 0.88 and TypeScript app (iOS is the target)
  src/           screens, components, domain logic, storage, integrations, tests
  ios/           native project, including the own Swift text-recognition module
  docs/          build steps and feasibility records
docs/            product decisions, screens, design, acceptance examples
design/          approved visual reference
.kiro/           spec, steering, skills, agents, workflows, hook, reports
KIRO-HANDOFF.md  current state, decisions, next steps
KIRO-USAGE.md    how Kiro was used and what could not be verified
```

Documentation index:

- [docs/PRODUCT.md](docs/PRODUCT.md)
- [docs/SCREENS.md](docs/SCREENS.md)
- [docs/DESIGN.md](docs/DESIGN.md)
- [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)
- [requirements](.kiro/specs/reap-eat-ios-app/requirements.md), [design](.kiro/specs/reap-eat-ios-app/design.md), [tasks](.kiro/specs/reap-eat-ios-app/tasks.md)
- [KIRO-USAGE.md](KIRO-USAGE.md) (how Kiro was used, with what is unverified)
- [KIRO-HANDOFF.md](KIRO-HANDOFF.md)
- [ReapEat/docs/feasibility/](ReapEat/docs/feasibility/) (TheMealDB and text-recognition results)

## Licence

MIT. See [LICENSE](LICENSE).
