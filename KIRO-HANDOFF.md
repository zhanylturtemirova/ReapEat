# Kiro handoff — Reap & Eat (state on 2026-12-02)

This file replaces the handoff of 2026-11-30. Read it first, then follow the reading order below. Communicate with the author in Russian. Write UI text, project instructions and specifications in English.

## What this project is

Reap & Eat is an English-language iOS cooking app for students. It turns the food they already have into a meal plan, and it prioritises products whose packaging date is close. Core path: photo, confirm products, pick a recipe, cook, confirm the quantities used. Details: `docs/PRODUCT.md`.

## Where things live

| Location | Contents |
| --- | --- |
| repository root | Product docs (`README.md`, `docs/`), approved art (`design/approved-day-night.png`), Kiro configuration (`.kiro/`) |
| `.kiro/specs/reap-eat-ios-app/` | `requirements.md`, `design.md`, `tasks.md` (the Kiro spec) |
| `.kiro/steering/` | Project steering: product, tech, structure, design, recipe rules |
| `.kiro/skills/` | Four project skills: mobile, recipes, design, QA |
| `.kiro/agents/`, `.kiro/workflows/`, `.kiro/hooks/` | Custom agents, workflow recipes, automatic checks |
| `ReapEat/` | The React Native app. Run every build, test and lint command from this folder |

`design/` holds only `approved-day-night.png`. An earlier version of this file named a screenshot `design/kiro-trust-request.png` (Kiro's Workspace Trust dialog); that file is not in the repository (checked 2026-12-02), so the dialog is described in words only. Commit counts are in `git log`.

## Reading order

1. `README.md`, then this file.
2. `docs/PRODUCT.md`, `docs/SCREENS.md`, `docs/DESIGN.md`, `docs/ACCEPTANCE.md`.
3. `design/approved-day-night.png` (approved art direction for the fridge screen only).
4. `.kiro/specs/reap-eat-ios-app/requirements.md` (its last table lists the open questions Q1 to Q28), `design.md` (screen notes marked "Implementation note" show what is built), `tasks.md` (each task has a status note with its evidence level).
5. `ReapEat/docs/feasibility/` for the evidence behind the technical choices, `ReapEat/docs/FIRST_BUILD.md` for the phone install.

## Evidence levels

Five different things are easy to confuse. Always say which one you mean.

- **Implemented**: the code or document exists.
- **Auto-verified**: a command passed on the Mac (`tsc`, ESLint, Jest). Jest uses mocks or in-memory stand-ins, so it never touches the camera, the native text-recognition module, a real SQLite file or the network.
- **Simulator-verified**: it ran on the iPhone 17 simulator (iOS 26.5, Xcode 26.6). The simulator has real SQLite, real network from the Mac, and the real native text-recognition module (on still photos). It has no camera, and the tools used so far could not tap it, so every simulator screenshot since 2026-11-24 came from a temporary harness or driver that called the same hooks and views and was deleted afterwards. Say so when you report one.
- **Author-reported on the device** (new 2026-12-01): the author ran the app on her iPhone 17 and told us the result. No agent saw the phone, and no on-device screenshot or raw recognition output is recorded. Quote it as "author-reported", never as measured.
- **Device-verified**: an agent observed it, or captured its output, on a physical iPhone. **Nothing has reached this level.**

Never report a device result from a simulator or a Jest run, and never upgrade an author-reported statement.

## Current state

Checks on 2026-12-02, run from `ReapEat/` after commit 70e2784 (re-run in the documentation pass): `npx tsc --noEmit` exit 0, `npm run lint` exit 0, `npx jest --no-coverage` 1123 tests in 60 suites pass. Earlier the same day an in-file count of 1030 tests in 55 suites was written; it was taken before Saved recipes and the header polish. The count on 2026-11-30 was 848 tests in 42 suites. Three test files (`SavedRecipes`, `Settings`, `HeaderControls`) were hardened with `waitFor` and `asyncUtilTimeout` 5000 after a flaky failure in some full parallel runs (observed during the working session, then verified with repeated full runs and `--runInBand`).

| Area | Implemented | Auto-verified | Simulator / device |
| --- | --- | --- | --- |
| Phone install and what ran on it (new) | A Debug build is installed on the author's iPhone 17 (iOS 27.0.1, later 27.2.1) since 2026-12-01: Developer Mode on, free-account signing (team 8LA8QBPBLG, bundle id `com.zhanyl.reapeat`, profile valid until 2026-12-07), install with `devicectl`; a newer build with the `isSimulator` constant was installed with `xcodebuild` and `devicectl`; later JS arrives through Metro on the same Wi-Fi. Stale-bundle episode (observed during the working session on 2026-12-02, not recorded in an earlier repository document): the phone showed the old card layout and no Settings button although the Mac's Metro served the new code. The installed Debug build had `ip.txt` = 192.168.254.153 (the old Wi-Fi) baked in while the Mac was on 143.205.187.170, so the app could not reach Metro and ran its cached bundle from 2026-12-01 22:26 (found by reading the cached `ReactNativeDevBundle.js` timestamp and `ip.txt` with `devicectl`). Rebuilding and running from Xcode regenerated `ip.txt`, and the phone then showed the new UI (author-reported) | n/a | AUTHOR-REPORTED: manual add persists after closing and reopening; the permission dialog and the camera scan work; a milk scan passed like the simulator test; a cookie-box scan prefilled the name "Vollmilch" (finding behind the name-rule change). Not measured: recognition quality and speed on the phone, VoiceOver, large text, Reduce Motion, animation smoothness. iPhone 18: not tried |
| Data types and error classes (`src/types`) | yes, including `RecognizedProductDraft` | Jest | device: no |
| SQLite schema v2 and migration (`src/storage/db.ts`) | yes. `DB_VERSION = 2` | Jest with a mocked database | simulator: real writes, edit and remove (2026-12-01, sqlite3 before and after), and a hand-made v1 file migrated to v2 (`RENAME COLUMN` inferred from the table layout, the branch is not logged). Phone: author-reported persistence of a manual add |
| `InventoryService` (CRUD, atomic deduct, duplicate-session guard) | yes | Jest, also the real service over `fakeInventoryDb`. No property tests | simulator: `add`, `update`, `remove`, `deduct` through S10. `InsufficientStockError` against real SQLite is Jest only |
| `UserPreferencesStore` | yes | Jest | simulator: the Cook N value and the Settings values read back after a relaunch. Device: no |
| Theme tokens and `ThemeProvider` | yes (proposed values). Appearance values are `light`, `dark`, `system`, persisted; System (the default) follows the iPhone. Since commit 70e2784 the user chooses with a sun / moon toggle in the Fridge header, and a single Settings switch "Follow my iPhone's light or dark setting" returns to System; there is no Light / Dark / System control | Jest. Contrast test guards 15 text pairs per theme | simulator: both themes seen. Non-text contrast and the newer warning, notice and placeholder colours are not measured (Q17) |
| Date rules (`src/domain/nearDate.ts`) | yes | Jest, plus a guard test that no second date comparison exists | simulator: ghost and "Date has passed" seen. The author's real lot (Milk 1 l, Use by 25 Nov 2026) shows "Date has passed" |
| Fridge, bottom tabs, sample fridge, cards | yes. Fixed-size cards (`cardHeight()`, 179 x 130 pt at the default size, 2 columns; single column from font scale 1.35), one-line names with ellipsis, `FoodThumb` letter placeholder, Cook cards min height 104 | Jest | simulator: both themes, sample and empty states, sizes measured with `onLayout` (in-memory data, driver-driven). Commit 70e2784 (simulator only, `screenshots-polish-2026-12-02`): cards in one grid share one height including the "Date has passed" line; the header art is cropped instead of stretched (Q27 stays open until the author accepts it). Open: gap between quantity and date pill. Phone: no |
| Fridge header and status bar (new, commit 70e2784) | yes. `FridgeHeaderControls`: Add (+), an "Allergens" text pill (label "Allergens and settings", opens S12 at the allergens section), and a sun / moon toggle with our own Views-drawn icons (`ThemeIcons`). Title centred on one line. `StatusBarScrim` (veil behind the status bar), `ThemedStatusBar`, `kitchenHeaderLayout.ts` (art crop) | Jest (`HeaderControls`, `PolishHeaderStatusCards`) | simulator, `screenshots-header-2026-12-02` (toggle via a temporary driver, no real tap) and `screenshots-polish-2026-12-02`. **Open issue Q29:** the status bar text colour follows the iPhone, not the app theme, in the simulator (six attempts, cause not found); `StatusBarScrim` keeps the clock legible. Not checked on a phone. The control surface over the art was seen on one painting only; its contrast is not measured |
| Edit and remove products, S05 (tasks 12.1, 12.2) (new) | yes. Tapping a real Fridge card opens `IngredientDetailScreen`; Save updates the same id; Remove asks first, no undo; sample cards not editable. NOT built: "Find recipes using this" (12.1 stays open) | Jest | simulator with real SQLite, temporary driver (`screenshots-edit-2026-12-01`). Phone: no |
| Settings, S12 first version (new, task 25 partly) | yes. Titled "Allergens and settings", opened by the "Allergens" pill in the Fridge header (the first version had a text button "Settings"); one switch "Follow my iPhone's light or dark setting" replaces the Light / Dark / System control; 14 EU allergens + one custom (lower-case keys in `allergyFilter`); pantry toggle with the staples list; honesty texts ("never says a recipe is allergy-safe"; "TheMealDB provides no allergen data so this filter cannot remove any recipe yet"); "About your data"; dev-only "Developer: preview the cooking-done animation" in Cook. NOT built: composition row, token strip, footer ghost, real icon, time and servings defaults | Jest | simulator, temporary driver (`screenshots-settings-2026-12-02`; the later header and dark top of the screen in `screenshots-header-2026-12-02`; light Settings not shot after the change). Phone: no |
| Add product by hand (S03 manual part) | yes | Jest | simulator: real save and relaunch. Phone: author-reported persistence |
| Cook tab selection with the N stepper | yes | Jest | simulator: screenshots via a harness. Device: no |
| Recipe flow: TheMealDB adapter, matching, S07 results with batches, S08 detail | yes. First 10 recipes, "Check 10 more recipes" on tap, hard cap 60 (`MAX_TOTAL_DETAIL_REQUESTS`), truthful counts, a failed later batch keeps results with a Retry banner, caps of 3 names and 10 for the first batch kept | Jest with recorded fixtures | live run from the Mac and real network on the simulator (`screenshots-more-recipes-2026-12-02`). Live, Milk only: 112 recipes; passing at N=6 after 10 / 20 / 30 opened: 8 / 14 / 18, at N=4: 0 / 3 / 4, at N=2: 0 / 0 / 0. The 60 stop and the failed-batch banner are Jest only. The source link was never opened. Phone: no |
| Cooking and deduction: S09 steps, S10 confirm usage, celebration card | yes | Jest, real `InventoryService` over `fakeInventoryDb` | simulator with real SQLite and real TheMealDB: quantities changed exactly as listed; a double Confirm left one session row; a repeated session id raised `DuplicateCookingSessionError`. Taps by a temporary harness. Phone: no |
| Ghost sequence and normal ghost (new) | yes. `ghost-normal.png` (interim cut), `Ghost` variant `normal` is really normal, `GhostCostumeOff` on the celebration card (costume 0.5 s, crossfade 250 ms, one hop, then still; Reduce Motion shows only the final ghost), `ghostGuard` test, calm empty states use the normal ghost | Jest | simulator still frames (`screenshots-ghost-2026-12-01`). DEVICE-ONLY: Reduce Motion and smoothness (not measured) |
| Native text recognition (`ios/ReapEat/TextRecognizerModule.swift/.m`, task 37.1) | yes. Also exports the constant `isSimulator` | Jest for the TS wrapper only | Mac, simulator (1.3 to 1.7 s per image, not a phone figure). Phone: the module runs (author-reported scan); its output was not captured |
| Label extractor rules from the phone photos (new) | yes. Name is prefilled only when one text unit is at least 1.2 times larger than every other, else empty with chips; adjacent title lines join into one chip; quantity accepts NET WT / Inhalt / Füllmenge and ignores an imperial parenthesis | Jest on recorded real lines incl. 7 phone photos (`dev-*`) | Mac only (Result 5: 3 printed dates, 2 exact as date text, 1 split in 3 lines; 1 of 2 quantities exact). Known limits: "ECKERLMiX" read as one word, so the cheese no longer matches "Schmelzkäse Eckerl Mix" (Q12); the juice front title and quantity missed; a neck stamp splits into 3 lines |
| `DateParser` (`src/domain/dateParser.ts`, 38.1) | yes. English keywords only | Jest on recorded real OCR lines | not device-dependent. The chocolate stamp `30/04/2027` has a German keyword line, so it is a found date of unknown type (Q3) |
| `ProductMatcher` (`src/domain/productMatcher.ts`, 39.1) | yes. Exact, token-set and containment only; no fuzzy match, no translation | Jest | n/a. Q12 has a proposal, not implemented |
| `RecognitionAdapter`, Add by photo S03 + S04 (9.1, 9.2, 10.1, 11.1) | yes. Permission only on tapping Scan. "From library" is NOT built. The dev sample-photo button needs `__DEV__` AND `isSimulator` | Jest on recorded real lines | simulator: real native OCR on still photos. Phone: author-reported working camera scan and dialog. 10.2 open |
| Cook scan S13/S14 and date review (40.1, 40.2), ghost on the photo (41.1) | yes. Scanning never writes; a lot saved through "Add it" is not auto-selected | Jest, guard tests | simulator: real native OCR, real SQLite reads, sqlite3 before and after identical. Phone: not reported |
| Feasibility Vision screen | yes, development builds only. Remove before release | no | not run |
| Saved recipes (S11, task 23) (new, 2026-12-02) | yes. `SavedRecipesService` (only the `saved_recipes` table), `useSavedRecipes`, `SavedRecipesScreen`, the Save toggle on S08. List card: image, title, source; no cooking time (deferred), no badge; Remove asks first; the match is recomputed on every open and shown on S08 | Jest (`SavedRecipes.test.tsx`, `SavedRecipesService.test.ts`, `savedRecipe.test.ts`), including offline cases with network calls mocked | simulator with real SQLite and a real search (`screenshots-saved-2026-12-02`, temporary driver): Save wrote one row, it survived terminate and relaunch, the match changed from "Missing: 6" to "Missing: 5" after a temporary Milk lot, Remove left `ingredients` untouched. Offline behaviour: Jest only. Phone: AUTHOR-REPORTED OK after the fix (before it, Saved was the only broken tab); no agent saw it |
| Welcome (S01), root stack and first-launch routing | not started | no | no |

## Task status

Done on 2026-11-26 (earlier sync): 32.1, 33.1, 33.2, 34.1, 35.1, 35.2, 36.1, 15.1, 14.3, 17.1, 17.2, 18.1, 18.2 with parents 32, 33, 34, 35, 36, 15, 17, 18.

Done on 2026-11-30: 9.1, 9.2, 10.1, 11.1, 20.1, 20.2, 20.3, 21.1, 21.2, 37.1, 38.1, 39.1, 40.1, 40.2, 41.1, with parents 9, 10, 11, 20, 21, 38, 39, 40, 41. Parent 37 stays open.

Done on 2026-12-02 (this sync): 7.1 (cards), 12.2 (optional tests, exist and pass), 26.2 (unsaved-changes panel on S04 and S05). Parents 7, 12 and 26 stay open.

Done later on 2026-12-02: 23.1 and its parent 23 (Saved recipes, Jest + Simulator; the optional property test 23.2 is not written). Notes added on 7.3 and 25.1 (Fridge header and the follow-iPhone switch); both stay open.

Decisions about the sync (see the notes in `tasks.md`):
- **12.1 stays open** because "Find recipes using this" is a named required bullet and is not built; everything else of S05 is done at Jest + Simulator.
- **0.2: evidence written, box left for the author.** It asks for both devices and no-crash confirmation; the iPhone 18 was not tried and the phone results are author-reported.
- **25.1 stays open**: first version only (composition row, token strip, footer ghost, icon missing).
- **22.1 stays open**: the costume-off sequence exists, but the art is interim and there is no final joyful pose.

Open on purpose:
- Needs a device or the author: `0.2`, `0.4` (no captured on-device output), `10.2`, `28.1`.
- OCR record: `37.2` (decide whether the dev screen is still wanted) and `37.3` (a device run, or the author accepts the existing record).
- Code exists but the task is not complete: `5.1` (no root stack, no first-launch routing), `7.3` (an Allergens icon and the photo option of the empty state), `12.1`, `16.1` (only the N part), `22.1`, `25.1`, `14.1` (deferred).
- Checkpoints: `1`, `6`, `13`, `19`, `24`, `28.2`, `42`.
- All `*` property-test tasks (2.4, 2.5, 32.2, 33.3, 38.2, 39.2, 40.3, 41.2 and others): `fast-check` is not installed (Q14).

`validate_spec_format` on `tasks.md`, `requirements.md` and `design.md` reports no issues on 2026-12-02. The 7 `dag-missing-task` errors for the checkpoint tasks (1, 6, 13, 19, 24, 42 and 28.2) were fixed by adding each checkpoint to the dependency graph in a wave of its own and renumbering the waves. The old wave order was loose, so the graph orders the work roughly; regenerate it if the tasks are re-planned.

## Decision status

Source: `requirements.md`, section "Decisions and Resolved Questions", and the dated decisions below.

| Topic | Status |
| --- | --- |
| Stack: React Native, TypeScript | decided (B8). No written comparison with Expo exists (Q22). Expo Go cannot run this app (own Swift module, SQLite and camera libraries) |
| Recipe source: TheMealDB | selected. The provider says the free key is for development and education and that an app-store release needs a supporter key. The supporter price, the rate limit and the catalogue size were not found: **UNKNOWN** (Q6, Q7). Live: 112 recipes for Milk alone. No servings, cooking time, allergens or nutrition in the API |
| S07 caps | 3 product names and 10 recipes for the first batch stay (author decision 2026-11-26, kept). More recipes open on tap, 10 at a time, hard cap 60 total (polite use; limits UNKNOWN) |
| German product names against the English recipe search | **OPEN (Q16).** No translation exists |
| Servings, cooking time, portion scaling | **deferred 2026-11-26.** Task 14.1 stays open; Q8 and Q9 deferred |
| Recognition: Apple Vision on device | built as an own native module; language correction off. **Feasibility on the phone is not proven**: the author reports it works, no output was captured (Q24) |
| Name prefill rule | decided in code 2026-12-01 after the cookie-box finding: prefill only when one unit is at least 1.2x larger, else null with chips. The margin is thin (1.23x on one recorded photo) |
| Date keywords | English only. **German keywords (MHD etc.) are the open author decision Q3** |
| Fuzzy matching of product names | **OPEN (Q12).** Proposal: single-token edit distance 1 for 6+ letters, 2 for 10+, never a `single` proposal from a fuzzy hit, compact-form rule for "eckerlmix". Not implemented |
| `fast-check` | **OPEN (Q14).** Needs the author's approval |
| Art | interim only (Q19, Q25, Q27): the normal ghost is a cut from the reference; final normal-pose ghost, food art and a settings icon are open |
| Remove product | confirmation, no undo (satisfies R3.4) |
| Settings entry | the "Allergens" text pill in the Fridge header (label "Allergens and settings") until an icon exists. Light / Dark is the header sun / moon toggle; Settings holds only the follow-the-iPhone switch |
| Cook scan, R25.8 / R25.5 | the date review offers "Use this lot anyway" and "Cancel"; a lot saved through "Add it" is not auto-selected |
| Pantry rule | user toggle, default on. The staple list (oil, salt, sugar, water, pepper) is an unconfirmed proposal |
| Unknown quantity of a product that is present | proposal (Q11): flagged "quantity not verified", not counted as missing; not confirmed |
| Unknown allergen composition | show the recipe with a visible warning (decided). Settings says plainly that the filter cannot remove any TheMealDB recipe yet |
| Near-date ghost | Use by within 2 days, Best before within 3 days; a passed date keeps the ghost and shows "Date has passed" |
| Minimum iOS | iOS 18.0 is set. Keep or raise: **open** |
| Devices | iPhone 17 (iOS 27.0.1, later 27.2.1) runs the app, author-reported. iPhone 18: untried, OS and model UNKNOWN |
| Distribution | free provisioning (7-day profile, valid until 2026-12-07). TestFlight and App Store need a paid account and are outside the EUR 0 budget |

## Where the phone install stands (2026-12-02)

- **Installed and running** on the iPhone 17 since 2026-12-01 (see the first row of the state table). Developer Mode is on, the Xcode Managed Profile is valid until **2026-12-07**, and the app must be re-signed with the phone connected before then (`ReapEat/docs/RESIGN.md`).
- The `codesign` keychain prompt did not block the build in the end. The author did not reset the login keychain and must not have to.
- A Debug build needs Metro on the Mac and the same Wi-Fi. If the Mac changes network, the address baked into the app (`ip.txt`) is stale and the phone runs its cached bundle: this happened on 2026-12-02 (see the first row of the state table) and was fixed by rebuilding and running from Xcode (author-reported). A command-line Release build failed at code signing in a non-GUI shell (`errSecInternalComponent` on `hermesvm.framework`), so **no Release build was ever installed** (Q28).
- Author-reported results are in the state table. No agent observed the phone. 7 camera originals were copied from the app container to `ReapEat/docs/feasibility/ocr-samples/device-2026-12-01/` with the author's consent (git-ignored, private; do not publish).
- Steps that worked: `ReapEat/docs/FIRST_BUILD.md`.

## Rules that always apply

- Additional budget for external services is EUR 0. Kiro credits are separate. Do not buy, subscribe or register for paid services. Installing a dependency needs the author's approval.
- No application code in a task that only asks for specs or documents. No remote repository, publication or contest submission without explicit author approval. Git (updated 2026-12-02): the repository root IS the git repository (branch `main`, remote `origin` = `git@github.com:zhanylturtemirova/ReapEat.git`, public). `ReapEat/.git` was moved aside and is backed up outside the repository (it does not exist in the tree). `LICENSE` is MIT, created on GitHub. The history before 2026-12-02 is not in git (the work was done in a folder that was not under git); the dated notes, `tasks.meta.json` and `.kiro/reports/` are its record. The author makes the commits; agents run no git commands.
- Never replace a required integration with a simulated success. Mock data must be labelled as mock.
- Never describe a recipe, photo or date as proof of food safety or allergy safety. Never call a recipe allergy-safe.
- Keep the evidence levels honest in every report. Record unknowns as unknown. Do not edit `tasks.meta.json` or `.config.kiro` by hand.
- The sample photos in `ReapEat/docs/feasibility/ocr-samples/` are private (they show the author's hand and fridge) and git-ignored. Do not publish them.
- Quote the repository path in shell commands. It contains spaces.

## Next work, in order

1. **Author: device checks.** On the iPhone 17, with a re-sign before 2026-12-07: (a) capture the raw recognition lines for two or three products (so Result 2 can be filled in), (b) VoiceOver on Fridge, S05, S07 and Settings, (c) the largest text sizes, (d) Reduce Motion with the cooking-done animation (Cook tab developer button in a Debug build, or a real cooking run) and how smooth it is, (e) a full journey scan, pick a recipe, cook, confirm, (f) an English-packaging product, (g) the iPhone 18. Then tick 0.2 and decide 0.4, 37.3, 28.1.
2. **"Check more" tuning.** Decide whether 10 per tap and a total of 60 are right, using the live numbers (Milk: passing at N=2 stays 0 after 30 opened). Do not raise the caps without the author.
3. **Author decisions that block quality, not code:** Q3 (German date keywords), Q12 (fuzzy names; the "Eckerl Mix" case is the test), Q16 (German names against the English recipe search), Q7 (TheMealDB release terms), Q14 (`fast-check`).
4. **Art:** final normal-pose ghost, food art, settings icon, celebration pose (Q25).
5. **Release hygiene before any store build:** verify a Release bundle drops the Mac path in `src/dev/devSamplePhotos.ts` (Q20), remove `FeasibilityVisionScreen` and the Cook developer buttons, remove the empty `NSLocationWhenInUseUsageDescription` from `Info.plist` (Q21, native file), make and test a Release build that runs without Metro (Q28).
6. **Header and status bar:** the header art is now cropped (commit 70e2784); the author should accept it against the approved reference (Q27). Look at the status bar clock on the phone with the app theme different from the iPhone's: in the simulator its colour follows the iPhone and the cause was not found (Q29).
7. Remaining screens and pieces: "Find recipes using this" on S05 (closes 12.1), the Settings composition row, Welcome (S01), root stack and first-launch routing (5.1), "From library" (Q23, needs a dependency approval).
8. Accessibility pass (task 27): VoiceOver and the largest Dynamic Type on S04, S05, S07 to S10, S12 and S13; non-text contrast; the new warning, notice and placeholder colours; success text colour (Q17, Q18).
9. Ask before installing `fast-check`; then write the property tests (the `*` tasks).

Use `.kiro/workflows/feature-delivery.workflow.json` for each following feature.

## Known open issues

- **Phone evidence is author-reported only.** No on-device output was captured; recognition accuracy and speed on the phone, VoiceOver, large text, Reduce Motion and animation smoothness are unmeasured (Q24).
- **Art:** all art is interim, cut from the approved reference. The normal ghost is a cut (`ghost-normal.png`); no final celebration or shrug pose exists. Foods other than spinach, tomatoes, eggs and bread show a letter placeholder. The header art is cropped since commit 70e2784 and not yet accepted against the approved reference (Q27).
- **Cards:** an empty gap between quantity and date pill at larger sizes; the 2-column grid appears only at the default text size.
- **Recipe source:** TheMealDB release terms and rate limits are UNKNOWN. The free key is described as for development and education; an app-store release needs a supporter key, price not found. That could break the EUR 0 budget at release time (not for the test build on own devices, by our reading only). Names must be English. A Milk-only search finds 112 recipes but few pass a strict N after 30 are opened.
- **Name matching:** "ECKERLMiX" read as one word no longer matches the saved "Schmelzkäse Eckerl Mix" (Q12); the juice front title and quantity are missed; a neck stamp splits into three lines; the 1.2x name-prefill margin is thin.
- **Accessibility:** contrast of non-text parts and of the newer notice, warning and placeholder colours is unmeasured; large Dynamic Type and VoiceOver are unchecked on most screens. Success text on the day background fails 4.5:1 (about 3.82:1) and no component uses it yet. At accessibility-medium the Fridge title now shrinks to one line next to the new header cluster (simulator shots of 2026-12-02); legibility of the cluster over the art on a phone is unchecked.
- **Tests:** `fast-check` is not installed, so no property test exists. Jest uses in-memory stand-ins; the simulator runs used temporary drivers for taps.
- **Dev tooling in the bundle path:** `src/dev/devSamplePhotos.ts` holds an absolute Mac path and is required only behind `__DEV__` and `isSimulator`. That a Release bundle drops it is UNVERIFIED. `Info.plist` has an empty `NSLocationWhenInUseUsageDescription` from the template (remove before release).
- **Status bar:** the status bar text colour follows the iPhone, not the app theme, in the simulator; cause not found; not checked on a phone (Q29). `StatusBarScrim` keeps the clock legible.
- **Release build:** none was ever installed; the command-line attempt failed at code signing (Q28).
- **Re-sign:** the profile expires 2026-12-07 (Q26).
- **SQL:** the migration branch (`RENAME COLUMN`) was inferred from the table layout, not logged.
- **Spec:** `docs/ACCEPTANCE.md` A07 still says "Decide inclusion policy", although B6 is decided. Ten dev dependencies use `^` ranges although `design.md` says all dependencies are pinned. `build-log.md` is still an empty template.
- Decided 2026-11-19: a passed date keeps the ghost and shows "Date has passed"; the ghost sits above the card; leaving the sample fridge has no confirmation for now.

## What `.kiro/reports/` holds

| Item | Contents |
| --- | --- |
| `config-review.md`, `discrepancy-verification.md`, `fridge-navigation-review.md` | Earlier review reports |
| `themealdb-check-output.json`, `themealdb-check.js`, `themealdb-summarize.js`, `themealdb-result-2026-11-26.md` | The original run of the wider TheMealDB check (task 36.1) |
| `screenshots-fridge-2026-11-19` | Fridge, both themes |
| `screenshots-add-2026-11-22` | Add by hand and the v1 to v2 migration |
| `screenshots-cook-2026-11-24` | Cook tab selection |
| `screenshots-recipes-2026-11-26` | S07 results and S08 detail with real TheMealDB |
| `screenshots-cook-flow-2026-11-26` | S09 steps, S10 confirm usage, the celebration card, with the real SQLite numbers |
| `screenshots-add-scan-2026-11-30` | Add by photo: capture steps, S04 review, saved lots; real native OCR on still photos |
| `screenshots-cook-scan-2026-11-30` | Cook scan S13 and S14, date review, no-match, ghost on the photo result |
| `screenshots-edit-2026-12-01` | S05 edit and remove, real SQLite, sqlite3 before and after |
| `screenshots-ghost-2026-12-01` | Normal ghost, costume-off sequence frames, Reduce Motion, calm empty states |
| `screenshots-cards-2026-12-02` | Fixed-size Fridge cards and Cook cards, measured sizes at three text sizes |
| `screenshots-more-recipes-2026-12-02` | S07 "Check more recipes" (Milk, N=4 and 6, live TheMealDB) |
| `screenshots-settings-2026-12-02` | Settings (S12) as first built (text button, Light / Dark / System), allergens, pantry, the cooking-done preview |
| `screenshots-header-2026-12-02` | Fridge header after the redesign: Allergens pill, sun / moon toggle, centred title, day and night, two text sizes; Settings top (dark); status bar issue noted |
| `screenshots-saved-2026-12-02` | Saved recipes: Save toggle on S08, the Saved list after relaunch, recomputed match, remove confirmation, empty state; real SQLite |
| `screenshots-polish-2026-12-02` | Status bar and `StatusBarScrim` (mixed app and iPhone themes), equal card heights in a mixed grid, cropped header art |

Every screenshot folder has a README that says how the shots were taken and what was not checked. Read it before quoting a screenshot as evidence. All 15 folders are in `.kiro/reports/` (counted on 2026-12-02). The author reports that the polish changes are committed as 70e2784; whether every screenshot folder is tracked was not checked, because agents run no git commands. Folders since 2026-11-24 are simulator shots, mostly from temporary drivers, not phone shots.

## Using the Kiro configuration

- Steering: `product`, `tech`, `structure` always on; `design` loads for UI files; `recipe-rules` loads when the request matches its description.
- Skills `reap-eat-mobile`, `reap-eat-recipes`, `reap-eat-design`, `reap-eat-qa` activate by description or as slash commands.
- Agents `reap-eat-analyst`, `reap-eat-builder`, `reap-eat-reviewer` carry the steering and skills into workflow steps. Their shell permissions assume commands in the form `cd ReapEat && npx tsc --noEmit`.
- Workflows `project-review` and `feature-delivery` are saved recipes. They have not been run through the Kiro runtime. Workflows are opt-in (setting `kiroAgent.workflows.enabled`); no such key exists in the local Kiro settings today. Validate a recipe with `validate_workflow` before the first run.
- Hook `typescript-checks-after-task.json` runs `tsc` and ESLint after a spec task when TypeScript changed. The script was tested by hand (pass, skip, fail, recover). How the IDE treats a non-zero exit from this trigger has not been observed yet.
- Workspace Trust: in Restricted Mode Kiro does not load workspace workflows, agents or settings. The folder was in Restricted Mode on 2026-11-06 (the author's screenshot of the dialog is not in the repository). Trusting the folder is the author's action.
