# Implementation Plan: Reap & Eat iOS App

## Overview

React Native (TypeScript) iOS cooking app. Updated 2026-11-22: the plan is split into small finished parts. Part A needs no camera and can be fully verified in Jest and on the simulator: manual add, save, Fridge, Cook selection with N, TheMealDB adapter, matching with expired use-by excluded, recipe detail with source, cooking confirmation and deduction. Part B is the camera and recognition work: an early OCR feasibility task first (native Swift `VNRecognizeTextRequest` module, run on a still image in the simulator), then the shared camera and recognition flow for Add and Cook, then the ghost on the captured photo. Part C holds the remaining screens and the release build.

**Stack**: React Native · TypeScript · SQLite · AsyncStorage · React Navigation · react-native-vision-camera · TheMealDB API  
**Target**: Working free-provisioning build on iPhone 17 + iPhone 18 by 27 November 2026 (the iPhone 17 has run the app since 2026-12-01, results author-reported; the iPhone 18 is untried; see Q15 and Q24 in `requirements.md`)  
**Author time**: ~1.5 h/day · ~31.5 h over 3 weeks (6–27 November 2026)

**Evidence levels.** Every leaf task ends with a line "Evidence level". Jest means automated tests with mocks. Simulator means a run on the iOS simulator (real SQLite and network on the Mac, no camera). Physical iPhone means a run on a device. **DEVICE-ONLY CHECK** marks what neither Jest nor the simulator can show. A result is never reported at a higher level than it reached.

**Task statuses.** Updated 2026-12-02 (previous sync 2026-11-30). A leaf task is marked `[x]` only when its work is done at the evidence level stated in the task, and a status note under it says which level it reached and what remains. A parent is marked `[x]` only when every required (non-`*`) child is done. Nothing is device-verified by an agent. Since 2026-12-01 the author has run the app on her iPhone 17 and reported results (manual add persists, camera permission dialog and camera scan work, a milk scan passed). Those are AUTHOR-REPORTED: no agent saw the phone and no raw on-device recognition output was captured, so every `DEVICE-ONLY CHECK` stays open until the author confirms it or a result is recorded. All property tests (the `*` tasks that need `fast-check`) stay open because `fast-check` is not installed. Some tasks have code that exists but are left unmarked on purpose (see the status notes in tasks 5.1, 7.1, 7.3, 8.2, 14.1, 16.1 and 22.1). From 2026-11-30 the camera-dependent work (tasks 9, 10, 11, 37, 40 and 41) has reached Jest and Simulator level only. The simulator has no camera, so recognition ran on the author's real still photos, and taps were driven by temporary tools that were deleted afterwards. Each status note and screenshot README says which.

---

## Tasks

### Phase 0 — Project Setup & Feasibility

- [-] 0. Scaffold project and verify device builds
  - Status 2026-12-02: still in progress (0.2 needs the author's confirmation, 0.4 has no captured on-device output).
  - Status 2026-11-26: set back to in progress. It was `[x]` although 0.2 is in progress and 0.4 is open; `KIRO-HANDOFF.md` already said the parent had been moved back on 2026-11-19. A parent is complete only when every required child is.
  - [x] 0.1 Initialise React Native TypeScript project and pin all dependencies
    - Run `npx react-native@latest init ReapEat --template react-native-template-typescript`
    - Pin exact versions in `package.json`: `react-native`, `react-native-vision-camera`, `@react-native-async-storage/async-storage`, `react-native-sqlite-storage`, `@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/stack`, `react-native-vector-icons`, `axios`
    - Run `pod install` in `/ios`; confirm CocoaPods links all native modules
    - Set `IPHONEOS_DEPLOYMENT_TARGET = 18.0` in Xcode project settings
    - _Requirements: R18_

  - [-] 0.2 Configure free-provisioning signing and install hello-world build on both devices
    - Status 2026-12-02: EVIDENCE EXISTS, BOX LEFT FOR THE AUTHOR. On 2026-12-01 the author's iPhone 17 (iOS 27.0.1, later 27.2.1) was paired and Developer Mode was turned on. Xcode signing worked (team 8LA8QBPBLG, bundle id `com.zhanyl.reapeat`, Xcode Managed Profile valid until 2026-12-07, free account, 7-day limit). A Debug build was installed with `devicectl`; the `codesign` keychain prompt did not block the build in the end (the Mac-password problem is no longer a blocker; the keychain was not reset). A newer build (with the `isSimulator` constant and the new name rules) was installed with `xcodebuild` and `devicectl`; later JS changes arrive through Metro on the same Wi-Fi. The app launched and ran; what the author saw is AUTHOR-REPORTED (see 0.4 and `vision-ocr-result.md` Result 5), not observed by an agent. The task asks for BOTH devices and a no-crash confirmation, and the iPhone 18 was not tried, so the checkbox stays open for the author to tick after her own confirmation. Steps that worked: `ReapEat/docs/FIRST_BUILD.md`. Re-sign due before 2026-12-07 (Q26).
    - Earlier status 2026-11-30 (superseded): still open. Signing is set up in `project.pbxproj` (`DEVELOPMENT_TEAM` and bundle id `com.zhanyl.reapeat` are present) and the iPhone 17 is paired to the Mac (`xcrun devicectl list devices` listed it as `unavailable` on 2026-11-30). No install has succeeded: the first install stopped at the login-keychain password prompt for `codesign` (the Mac password was not accepted, and the author does not want to reset the keychain). Developer Mode on the phone was disabled at the last check. Whether Xcode 26.6 (iOS 26.5 SDK) can install on iOS 27.0.1 is UNVERIFIED. The iPhone 18 is author-reported only. Steps: `ReapEat/docs/FIRST_BUILD.md`.
    - Open Xcode, add free Apple ID, select personal team for signing
    - Archive and install on iPhone 17 (author-reported iOS 27.0.1) and iPhone 18 (OS version unverified); confirm no crash
    - Document build date — re-sign required every 7 days (see task 0.3)
    - _Requirements: R18.1, R18.2, R18.3_
    - Evidence level: Physical iPhone only. **DEVICE-ONLY CHECK.** No device has been connected (see Q15 in requirements.md).
  - [x] 0.3 Create 7-day re-sign procedure document
    - Create `docs/RESIGN.md` describing the Xcode re-sign steps, how to connect the device by cable, and how to verify the build has not expired
    - _Requirements: R18.5_

  - [ ] 0.4 Feasibility check — Vision framework OCR on a real product photo
    - Status 2026-12-02: still open. `vision-ocr-result.md` holds Mac results (Results 1 to 3), a simulator result (Result 4) and Result 5 (7 photos taken by the app camera on the author's iPhone 17, recognised on the Mac). The author reports that the camera scan worked on the phone and that a milk scan passed (AUTHOR-REPORTED). The phone's own raw recognition output was never captured, so accuracy and speed on the phone are UNMEASURED and Result 2 stays PENDING. To close: capture the on-device lines (a dev log or a screenshot of the raw lines) for one or more products and record them as Result 2, or the author accepts the author-reported statement as final.
    - Earlier status 2026-11-30: still open. `vision-ocr-result.md` holds Mac results (Results 1 to 3) and a simulator result (Result 4, native module on still photos). The physical-iPhone section (Result 2) is PENDING. No device run exists.
    - Write a minimal React Native screen that triggers `react-native-vision-camera` with a `VNRecognizeTextRequest` frame processor
    - Point the camera at one real product label; capture the raw output
    - Save the raw output and a photo of the test product in `docs/feasibility/vision-ocr-result.md`
    - Update 2026-11-22: this task completes when `vision-ocr-result.md` is filled in from a physical-device run. The frame-processor idea above does not work: VisionCamera 4.7.3 has no text recognition. The text recognition itself is built in task 37 (native Swift module, runs on a still image in the simulator). Simulator results go into the record as simulator results; the device row stays PENDING until a device run exists.
    - If OCR returns no usable text on the test device, document the failure and evaluate the Google Cloud Vision fallback (1,000 req/month free) before proceeding to Phase 2 recognition work
    - _Requirements: R2.10, R17.1_
    - Evidence level: Simulator (a still image, through task 37) and Physical iPhone only (real packages, camera). **DEVICE-ONLY CHECK** for the verdict.
  - [x] 0.5 Feasibility check — TheMealDB API query with a real ingredient
    - Write a standalone script or test that calls `https://www.themealdb.com/api/json/v1/1/filter.php?i=spinach` and `lookup.php?i=<first_returned_id>`
    - Log the full JSON response; confirm fields: `strMeal`, `strMealThumb`, `strInstructions`, `strIngredient1..20`, `strMeasure1..20`, `strSource`
    - Save results in `docs/feasibility/themealdb-result.md`
    - If the API is unreachable or field coverage is insufficient, document the failure and evaluate Spoonacular fallback before proceeding to Phase 3 recipe work
    - _Requirements: R7.6, R17.2_

- [ ] 1. Checkpoint — Feasibility gates passed
  - Decision 2026-11-22: Part A (no camera) does not wait for the camera feasibility result. Recognition work in Part B (tasks 10, 11, 40, 41) waits for the OCR result recorded under task 37 and 0.4.
  - Ensure 0.2 device build succeeds, 0.4 OCR result is documented, 0.5 API result is documented.
  - Ask the user to review `docs/feasibility/` before proceeding.
  - Status 2026-12-02: open. 0.2 has install evidence awaiting the author's confirmation; 0.4 has no captured on-device output; 0.5 is done.

---

### Phase 1 — Foundation

- [x] 2. Data layer — SQLite schema and InventoryService
  - [x] 2.1 Define TypeScript interfaces for all data models
    - Implement `Ingredient`, `Recipe`, `RecipeIngredient`, `RecipeMatchResult`, `IngredientShortfall`, `NutritionInfo`, `AllergenStatus`, `CookPreferences`, `CookingSession`, `UserPreferences` as defined in `design.md`
    - Place interfaces in `src/types/index.ts`
    - _Requirements: R3, R5, R10_

  - [x] 2.2 Implement SQLite schema and migrations
    - Create `src/storage/db.ts` wrapping `react-native-sqlite-storage`
    - Tables: `ingredients` (id, name, quantity, unit, packaging_date, date_type, is_sample), `saved_recipes` (id, data_json), `cooking_sessions` (id, confirmed)
    - Run `CREATE TABLE IF NOT EXISTS` on first open; version migration function for future schema changes
    - _Requirements: R13.1, R13.2_

  - [x] 2.3 Implement InventoryService (CRUD + atomic deduction)
    - `allIngredients()`, `add()`, `update()`, `remove()`, `deduct(amounts, cookingSessionId)`
    - `deduct` validates all amounts ≤ available before any write; throws `InsufficientStockError` if any exceed available (atomic — no partial writes)
    - Duplicate deduction guard: check `cooking_sessions` table; second call with the same `cookingSessionId` changes nothing and throws `DuplicateCookingSessionError` (the UI treats it as "already recorded")
    - _Requirements: R3.3, R3.4, R10.2, R10.3, R10.4_

  - [ ]* 2.4 Write property test for P3 — Deduction is atomic
    - Using `fast-check`: generate random inventory state and deduction map where at least one amount exceeds available; assert that calling `deduct()` throws and inventory is unchanged
    - Tag: `// Feature: reap-eat-ios-app, Property 3: Deduction is atomic`
    - Run ≥ 100 iterations
    - _Requirements: R10.3_
    - Evidence level: Jest (mocked database). Needs `fast-check` (author approval, Q14). The real SQL stays unverified until task 32.2 runs on the simulator.
  - [ ]* 2.5 Write property test for P4 — Duplicate deduction is idempotent
    - Using `fast-check`: generate valid deduction amounts; apply once; record post-deduction quantities; apply again with same `cookingSessionId`; assert quantities unchanged
    - Tag: `// Feature: reap-eat-ios-app, Property 4: Duplicate deduction leaves inventory unchanged`
    - Run ≥ 100 iterations
    - _Requirements: R10.4_
    - Evidence level: Jest (mocked database). Needs `fast-check` (author approval, Q14).

- [x] 3. UserPreferences storage
  - [x] 3.1 Implement UserPreferencesStore using AsyncStorage
    - `get()` and `set(prefs: UserPreferences)` using `@react-native-async-storage/async-storage`
    - Default values: `pantryEnabled: true`, `compositionPolicy: 'markAndInclude'`, `appearance: 'system'`, `thresholdN: 1`, `defaultServings: 2`, `defaultTimeMinutes: 30`
    - _Requirements: R5.6, R6.1, R16.3_

- [x] 4. ThemeEngine
  - [x] 4.1 Implement ThemeEngine React Context with Day/Night design tokens
    - Create `src/theme/ThemeContext.tsx` with `useTheme()` hook
    - Expose all tokens from `design.md` Design Tokens section for both `light` and `dark` themes
    - `system` setting reads `Appearance.getColorScheme()` from React Native
    - Theme context update must complete within 400 ms; no hardcoded colour literals in component files
    - _Requirements: R14.1, R14.2_

  - [ ]* 4.2 Write unit tests for ThemeEngine token switching
    - Verify that switching from `light` → `dark` → `system` returns the correct token set each time
    - Verify `system` maps to `light` when `Appearance.getColorScheme()` returns `'light'` and to `dark` otherwise
    - _Requirements: R14.1_
    - Evidence level: Jest.

- [ ] 5. Navigation shell
  - [ ] 5.1 Implement bottom tab navigator and root stack navigator
    - Three tabs: Fridge (🧊), Cook (🍳), Saved (🔖) as defined in S02 layout
    - Root stack wraps the tab navigator; individual screens (S01, S03–S12) are pushed onto the root stack
    - First-launch detection: read a `hasLaunched` flag from AsyncStorage; if false, show S01 Welcome as the initial route; if true, go directly to S02 Fridge
    - _Requirements: R1.1, R1.2_
    - Status 2026-12-02: unchanged, still open. Settings (S12) also opens as an in-screen modal from the Fridge header, not as a stack screen.
    - Evidence level: Jest + Simulator. Status note 2026-11-26: still open. Bottom tabs Fridge / Cook / Saved exist in code and were seen on the simulator. The root stack and first-launch routing do not exist: Add Product, S07 and S08 are opened as full-screen modals from `FridgeScreen` and `CookScreen`, not as stack screens. `@react-navigation/stack` is installed and unused.
  - [ ]* 5.2 Write unit tests for first-launch routing
    - Mock AsyncStorage; verify S01 is shown when `hasLaunched` is absent or false
    - Verify S02 is shown when `hasLaunched` is true
    - _Requirements: R1.1, R1.2_
    - Evidence level: Jest.

- [ ] 6. Checkpoint — Foundation complete
  - All tests in Phase 1 pass. SQLite CRUD verified manually on device. Theme context switches without crash. Navigation shell renders on device.
  - Ensure all tests pass, ask the user if questions arise.

---

### Part A — No camera (Jest and simulator)

Order: A1 dates and data model, A2 Fridge and add by hand, A3 Cook selection, A4 recipe source and matching, A5 cooking and deduction.

#### A1 — Dates and data model

- [x] 32. Expiry date and manufacture date: data model and SQLite migration (Part A)
  - Status 2026-11-26: required child 32.1 is done; optional 32.2 is open.
  - [x] 32.1 Rename packagingDate to expiryDate, add manufactureDate, migrate the database to version 2
    - Status 2026-11-26: reached Jest + Simulator. Jest: mapping, normalisation and `db.migration.test.ts` (mocked database). Simulator (iPhone 17, iOS 26.5, real SQLite): a real write by `InventoryService.add` and a hand-made v1 file migrated to v2; the column layout afterwards shows `RENAME COLUMN` ran and the fallback did not (inferred from the table layout, the app does not log the branch; see `.kiro/reports/screenshots-add-2026-11-22/README.md`). Not observed: any physical iPhone.
    - Semantic rename `Ingredient.packagingDate` to `expiryDate` across types, `InventoryService` row mapping, `nearDate.ts`, `sampleFridge.ts`, `IngredientCard` and tests; add `manufactureDate: Date | null`
    - In `src/storage/db.ts` implement a real `migrate(fromVersion)` (today only `CREATE TABLE IF NOT EXISTS` runs): `DB_VERSION = 2`; rename `packaging_date` to `expiry_date` (fallback: add the column and copy, Q4) and add `manufacture_date INTEGER`, in one transaction; steps as in `design.md` "Data model change and SQLite migration"
    - `InventoryService` maps both fields; normalise on save: `dateType` unknown means `expiryDate` null; `useby` or `bestbefore` requires a valid `expiryDate` (R22.4, R22.5)
    - Dates are stored as the local calendar day at 12:00 local time (proposal, Q5)
    - _Requirements: R22.1, R22.4, R22.5, R22.6, R22.7, R21.9_
    - Evidence level: Jest (mocked database: mapping and normalisation) + Simulator (the migration SQL on a version-1 file and a real write; the SQL has never run with a write). Physical iPhone: not needed.

  - [ ]* 32.2 Write tests for mapping, normalisation and migration
    - Status 2026-11-26: open. Needs `fast-check` (not installed). Example tests for mapping and the v1 row exist in Jest, but Property 15 and Property 16 are not written.
    - Property 15 (round trip and v1-to-v2 mapping) and Property 16 (save normalisation) with `fast-check`
    - Example test: a version-1 row becomes the same lot with `expiryDate` equal to the old date and `manufactureDate` null
    - Tag: `// Feature: reap-eat-ios-app, Property 15` and `Property 16`; ≥ 100 iterations
    - _Requirements: R22.4, R22.5, R22.6, R22.7_
    - Evidence level: Jest (property tests need `fast-check`, Q14). The real SQLite check is the simulator step of 32.1.

- [x] 33. Shared date rules module (Part A)
  - Status 2026-11-26: required children 33.1 and 33.2 are done; optional 33.3 is open.
  - [x] 33.1 Extend `src/domain/nearDate.ts` into the Date_Rules_Module
    - Status 2026-11-26: reached Jest (pure, `src/domain/__tests__/nearDate.test.ts`). That is the stated level; nothing further is needed.
    - Add `getExpiryState`, `isExpiredUseBy`, `isPassedBestBefore`, `isSelectableForCooking`, `passedNote` as defined in `design.md`; keep the existing exports and thresholds (B7: Use by 2 days, Best before 3 days)
    - Texts: "Date has passed", "Use by date has passed", "Best before date has passed. Check the product yourself." No other wording about the state of the food (R27.4)
    - The functions take `Pick<Ingredient, 'expiryDate' | 'dateType'>`; `manufactureDate` is not an input (R22.3)
    - _Requirements: R4.1, R4.2, R4.6, R4.7, R22.2, R22.3, R27.1, R27.3, R27.4_
    - Evidence level: Jest (pure, no mocks). Physical iPhone: not needed.

  - [x] 33.2 Use the module everywhere a date state is decided
    - Status 2026-11-26: reached Jest + Simulator. Guard test `src/__tests__/dateRulesGuard.test.ts` exists. Fridge cards and the Cook list were seen in both themes on the simulator (harness-driven screenshots, see the screenshot READMEs). Not seen on a physical iPhone.
    - `IngredientCard`, `FridgeView` and `useFridge` call the module; remove any date comparison outside `src/domain/`
    - Add a Jest test that scans `src/` for `getTime()` date comparisons outside `src/domain/nearDate.ts` (guard against a second implementation)
    - _Requirements: R26.2, R24.2_
    - Evidence level: Jest + Simulator (Fridge cards in both themes).

  - [ ]* 33.3 Write property tests for Property 14 and Property 19
    - Status 2026-11-26: open. Needs `fast-check` (not installed).
    - Property 14: changing `manufactureDate` never changes any module output; no state when `expiryDate` is null
    - Property 19 (module part): ghost shown if and only if `isNearDate`; Fridge card and overlay fixtures agree (the overlay part is completed in task 41.2)
    - Tag: `// Feature: reap-eat-ios-app, Property 14` and `Property 19`; ≥ 100 iterations
    - _Requirements: R22.2, R22.3, R26.2, R26.3_
    - Evidence level: Jest (needs `fast-check`, Q14).

#### A2 — Fridge and add by hand

- [ ] 7. S02 — Fridge screen
  - [x] 7.1 Implement IngredientCard component with near-date ghost logic
    - Render: food illustration placeholder, name, quantity + unit, DatePill (coloured per date type), CostumedGhostView above the card when the Date_Rules_Module (task 33) reports near-date or passed
    - Near-date logic: `useby` date ≤ 2 days from today → costumed ghost; `bestbefore` date ≤ 3 days → costumed ghost; `unknown` → no ghost
    - Ghost must not cover date, quantity, or any interactive control; stays within card bounding box
    - Still image alternative when `AccessibilityInfo.isReduceMotionEnabled()` is true
    - _Requirements: R4.1, R4.2, R4.3, R4.4, R4.5, R4.6_
    - Status 2026-12-02: done at Jest (`ProductCards.test.tsx`, `FridgeView.test.tsx`, `ghostGuard.test.ts`, `dateRulesGuard.test.ts`) + Simulator (screenshots in `.kiro/reports/screenshots-fridge-2026-11-19`, `screenshots-edit-2026-12-01`, `screenshots-cards-2026-12-02`; the 2026-12-02 shots came from a temporary driver with in-memory data). Fridge cards now have one fixed size per text size: `cardHeight()` in `IngredientCard.tsx` (font scale capped at 3.2), 179 x 130 pt at the default text size measured with `onLayout` on the simulator (2 columns), one-line names with tail ellipsis, and `FoodThumb` (a letter placeholder) for foods without art (interim). Cook cards (`CookLotCard`) have a minimum height of 104. The ghost is a still image, so Reduce Motion needs no extra path. Saved cards are tappable and open S05 (task 12.1); sample cards are not. OPEN (visual, not blocking this task): an empty gap between the quantity and the date pill at larger sizes; the 2-column grid is seen only at the default text size (accessibility sizes use the existing single-column fallback from font scale 1.35). DEVICE-ONLY: the real font size, VoiceOver, the largest accessibility sizes.
    - Evidence level: Jest + Simulator. Status note 2026-11-22 (superseded): `IngredientCard`, `DatePill`, `Ghost` exist and were checked on the simulator; left unmarked pending review against this plan.
  - [ ]* 7.2 Write property test for P6 — Near-date ghost threshold
    - Using `fast-check`: generate ingredients with random `expiryDate` and `dateType`; assert costumed ghost is shown iff (`useby` and days ≤ 2) or (`bestbefore` and days ≤ 3); assert ghost is never shown for `unknown`
    - Tag: `// Feature: reap-eat-ios-app, Property 6: Near-date threshold`
    - Run ≥ 100 iterations
    - _Requirements: R4.1, R4.6_
    - Evidence level: Jest (property test; needs `fast-check`, Q14).
  - [ ] 7.3 Implement Fridge screen layout (S02)
    - Status 2026-12-02 (later, commit 70e2784): still open. The header changed after the note below. It now holds a control cluster (`src/components/FridgeHeaderControls.tsx`): Add (+), a text pill "Allergens" (accessibility label "Allergens and settings", opens S12 at the allergens section) and a sun / moon theme toggle (`ThemeIcons.tsx`, icons drawn by us with Views; the toggle sets Light or Dark explicitly). The text button "Settings" described below no longer exists. The title is centred on one line; at accessibility-medium it still fits one line (shrunk) in the simulator shots of `screenshots-header-2026-12-02`. The header art is cropped instead of stretched (`kitchenHeaderLayout.ts`, `KitchenHeader.tsx`), and `StatusBarScrim` keeps the clock legible; the status bar text colour follows the iPhone, not the app theme, in the simulator (cause not found, Q29). Cards in a mixed grid have one height (`cardExtrasFor`, `screenshots-polish-2026-12-02`). Simulator only; real taps, VoiceOver and the phone are unchecked. Still missing: a real Allergens icon and the "Add photo" option of the empty state.
    - Status 2026-12-02: still open. New since 2026-11-26: a text button "Settings" in the Fridge header opens S12 (`SettingsScreen`, task 25.1), also in sample mode. It is a text button because no settings icon art exists. At accessibility-medium the title "My little fridge" wraps to three lines next to the Settings and [+] buttons (simulator, `screenshots-settings-2026-12-02`). The empty state text and the normal ghost were fixed (Jest only on the Fridge; the Cook and S07 empty states were seen on the simulator). Still missing: the settings ICON and the "Add photo" option of the empty state.
    - Status 2026-11-26: still open. Exists: two-column grid, empty state, sample mode, the + button (accessibility label "Add product", opens the Add Product screen inside `FridgeScreen`), and "What can I cook?" which opens the Cook tab. Missing: the settings icon (S12 did not exist then) and the photo flow (the empty state says photo scanning is not available yet; the "Add photo" option is not built). Evidence so far: Jest + Simulator.
    - Two-column `IngredientCardGrid` from `InventoryService.allIngredients()`
    - "My little fridge" serif heading + [+] add button (opens S03 Add Product: manual form and camera scan)
    - "🍲 What can I cook?" CTA button (opens the Cook tab, S06, requirement 24.1)
    - Empty-state (ST01): welcoming ghost + "Add photo" + "Try sample fridge" options
    - Settings icon in header (navigates to S12)
    - _Requirements: R3.1, R3.5, R1.5_
    - Evidence level: Jest + Simulator. Status note 2026-11-22: Fridge layout, empty state and sample mode exist; the + button, settings icon and the Add flow do not.
  - [ ]* 7.4 Write unit tests for Fridge screen empty state
    - Render screen with empty inventory; assert empty-state view is shown
    - Render screen with one ingredient; assert card is rendered and empty state is absent
    - _Requirements: R3.5_
    - Evidence level: Jest.

- [x] 34. Add product by hand (Part A)
  - Status 2026-11-26: required child 34.1 is done; optional 34.2 is open.
  - [x] 34.1 Implement the shared `ProductDraftForm` and the Add Product screen (S03, manual part)
    - Status 2026-11-26: reached Jest (mocked storage) + Simulator. Simulator: a real SQLite write (UUID v4 id, expiry date, `date_type` useby), the lot showed in the Fridge with its date label and the near-date ghost, and it was still there after terminate and relaunch. The add-form taps in the screenshot run were done through a temporary harness that called the same two service calls as `AddProductScreen.save`, not by tapping the form; the harness was removed. The author then added a product by hand and confirmed the ghost appeared (author statement, no screenshot). Not observed: VoiceOver, a physical iPhone. `react-native-get-random-values` 2.1.0 was installed because uuid v4 failed under Hermes (see `tech.md`).
    - `ProductDraftForm` (name, quantity, unit, date type, Expiry_Date, Manufacture_Date) in `src/components/`; used by S03, S04 and S05
    - `AddProductScreen` opened from the Fridge [+] button and from the empty state; "Save" adds exactly one lot with a new stable id and returns to the Fridge, which shows it with its date label and ghost
    - Save is disabled until R22.4 and R22.5 hold; a Manufacture date alone saves with date type Unknown and no ghost (R22.2)
    - Cancel or back leaves the Inventory unchanged (ST07 sheet when edits are pending)
    - No camera permission is requested on this path (R1.5, R21.1)
    - "Scan with camera" is hidden until Part B provides it (no dead button)
    - _Requirements: R3.6, R21.1, R21.4, R21.5, R21.6, R21.9, R22.1, R22.2, R22.4, R22.5_
    - Evidence level: Jest (mocked storage) + Simulator (real SQLite: add, quit the app, relaunch, the same lot and dates are shown). Physical iPhone: not needed.

  - [ ]* 34.2 Write tests for the form and the save rules
    - Status 2026-11-26: the example tests exist and pass in Jest (`AddProductScreen.test.tsx`, `productDraft.test.ts`). Property 23 is not written (needs `fast-check`), so the task stays open.
    - Examples: expiry with Unknown type is rejected or normalised; Manufacture-only saves with no ghost; cancel leaves the Inventory unchanged
    - Property 23 (draft fields stay empty, exactly one lot) for the form's draft builder
    - _Requirements: R21.4, R21.5, R21.6, R22.2, R22.4, R22.5_
    - Evidence level: Jest (Property 23 needs `fast-check`, Q14).

- [ ] 12. S05 — Ingredient Detail screen
  - Status 2026-12-02: stays open because required child 12.1 lacks the "Find recipes using this" button.
  - [ ] 12.1 Implement Ingredient Detail screen (S05)
    - Form fields: `FormTextField` (name), `QuantityField` (quantity), `UnitPicker` (unit), `DatePicker` (Expiry date), `SegmentedControl(DateType)` — Use by / Best before / Unknown, and an optional `DatePicker` (Manufacture date, labelled "does not set an expiry"). Use the shared `ProductDraftForm` from task 34
    - "Find recipes using this" secondary button → opens the Cook tab (S06) with this lot already in the Selected_Ingredients (not offered for an Expired_Use_By_Lot)
    - "Remove ingredient" destructive button → confirmation sheet (ST07 pattern) before `InventoryService.remove()`
    - Saving with no date sets `dateType = 'unknown'` and `expiryDate = null`
    - ST07 unsaved-changes sheet on back navigation when edits are pending
    - _Requirements: R3.2, R3.3, R3.4, R3.6, R3.7_
    - Status 2026-12-02: OPEN on purpose, one bullet missing. Built: `src/screens/IngredientDetailScreen.tsx` (title "Edit product"), opened by tapping a REAL Fridge card (sample cards never open it), the shared `ProductDraftForm` prefilled with the saved values, Save updates the same id through `InventoryService.update` (a double tap writes once), "Remove product" asks "Remove <name> from your fridge? This cannot be undone." and then calls `remove` (NO undo; the confirmation satisfies R3.4), unsaved changes ask "Discard your changes?" with "Keep editing" / "Discard", saving with Unknown sets `expiryDate` null, a passed saved date shows "The saved date has passed." NOT built: "Find recipes using this" (it would open the Cook tab with this lot selected). I judge the task text does not allow done-with-note, because the button is a named required bullet and R3 does not make it optional; closing it needs only that button. Evidence reached: Jest (`__tests__/EditFlow.test.tsx`, `src/domain/__tests__/productDraftEdit.test.ts`) + Simulator (real SQLite; temporary driver for the taps; `.kiro/reports/screenshots-edit-2026-12-01/`; sqlite3 before and after: exactly the edited row changed and the removed row was deleted). The author's own lot is Milk 1 l, Use by 25 Nov 2026, so it shows "Date has passed" (it was not opened, to keep it untouched). DEVICE-ONLY, not checked: finger taps, keyboard covering fields, VoiceOver, the largest Dynamic Type sizes. The Cook tab after an edit is Jest only.
    - Evidence level: Jest + Simulator.
  - [x]* 12.2 Write unit tests for Ingredient Detail save/delete behaviour
    - Status 2026-12-02: done in Jest (`__tests__/EditFlow.test.tsx` sections "saving an edit", "leaving without saving", "removing", "ghost and Cook tab after an edit"; `src/domain/__tests__/productDraftEdit.test.ts`). Jest only. Marked done although optional because the tests exist and pass, as for 17.2 and 18.2.
    - Verify saving edits calls `InventoryService.update()` with correct values
    - Verify delete shows confirmation sheet before calling `InventoryService.remove()`
    - Verify saving with empty date sets `dateType: 'unknown'` and `expiryDate: null`
    - _Requirements: R3.3, R3.4, R3.6_
    - Evidence level: Jest.

- [ ] 13. Checkpoint — Inventory screens complete
  - Status 2026-12-02: left open for the author's review (12.1 is open). Part A inventory screens (Fridge, Add product by hand, Ingredient Detail) work in Jest and on the simulator with real SQLite: add, restart, edit and remove were exercised. On the phone the author reports that a manual add persists after closing and reopening (AUTHOR-REPORTED).
  - Part A inventory screens (Fridge, Add product by hand, Ingredient Detail) work in Jest and on the simulator with real SQLite: add, restart, edit and remove were exercised. Physical iPhone: only the author-reported statement above.
  - Ensure all tests pass, ask the user if questions arise.

#### A3 — Cook selection

- [x] 35. Cook tab: select products (Part A)
  - Status 2026-11-26: required children 35.1 and 35.2 are done; optional 35.3 is open.
  - [x] 35.1 Implement the Selected_Ingredients state
    - Status 2026-11-26: reached Jest (`useCookSelection.test.tsx`), the stated level.
    - `src/state/useCookSelection.ts`: in-memory set of lot ids; `toggle`, `add` (idempotent), `clear`, `remove`; drops ids of lots that are removed, edited to an expired Use by date, or deducted to zero
    - Never calls a write method of `InventoryService` (R24.3)
    - _Requirements: R24.3, R24.8, R25.7_
    - Evidence level: Jest.

  - [x] 35.2 Replace the Cook placeholder with the selection list
    - Status 2026-11-26: reached Jest + Simulator. Simulator screenshots (day and night) used a temporary harness that selected lots through the hook, so the selected state was not produced by a finger tap; taps are covered by Jest only. Not checked: empty-inventory state on the simulator, VoiceOver, the largest accessibility size, a physical iPhone. Rice and Flour show a blank picture slot (no food art exists).
    - `CookScreen` lists saved lots as compact cards (name, quantity, unit, date pill, ghost from the Date_Rules_Module); tap toggles selection; a separate group "Use by date has passed" that cannot be selected (R24.7); empty Inventory message with "Add a product" (R24.6)
    - The Fridge "What can I cook?" button opens this tab (R24.1)
    - Keep the developer-only Vision test button under `__DEV__`
    - _Requirements: R24.1, R24.2, R24.3, R24.6, R24.7_
    - Evidence level: Jest + Simulator. Physical iPhone: not needed.

  - [ ]* 35.3 Write tests for selection
    - Status 2026-11-26: the example tests exist in Jest, including a long toggle sequence. Property 21 is not written (needs `fast-check`), so the task stays open.
    - Property 21 (selection part): any sequence of toggles leaves the Inventory equal and each lot at most once
    - Example: expired lot cannot be selected; selection is empty after a simulated restart
    - _Requirements: R24.3, R24.7, R24.8_
    - Evidence level: Jest (Property 21 needs `fast-check`, Q14).

- [ ] 16. S06 — Cook Preferences screen
  - Status 2026-11-26: open. S06 as specified below does not exist as a separate screen.
  - [ ] 16.1 Implement Cook Preferences screen (S06)
    - Status 2026-12-02: unchanged (only the N part). The allergy list and the pantry switch now live in Settings (S12, task 25.1), not on this screen; the Cook tab shows no allergen chip list or pantry row.
    - Status 2026-11-26: only the Threshold_N part is done. The Cook tab has an N stepper (0 to 10, label for 0), the value is stored in AsyncStorage and was read back after a relaunch on the simulator, and "Find recipes" passes N to S07 (Jest + Simulator). Not built, and by author decision 2026-11-26 not needed in this version: the time and servings steppers. Not built: the allergen chip list with "Edit", the pantry status row. Left open.
    - Three `StepperRow`s: available time (1–480 min), servings (1–99), Threshold_N (0–10); label for `thresholdN = 0` reads "Strict — I have everything"
    - `AllergenChipList` (read-only display) + "Edit →" tapping opens S12 scrolled to allergy section
    - `PantryRuleStatusRow`: shows current toggle state from `UserPreferences`
    - If inventory is empty on arrival, show inline warning banner; CTA still navigable
    - "🍲👻 Find recipes" button navigates to S07, passing `CookPreferences`
    - _Requirements: R5.1, R5.2, R5.5, R5.6, R6.1_
    - Evidence level: Jest + Simulator.
  - [ ]* 16.2 Write unit tests for Cook Preferences screen
    - Verify `thresholdN = 0` label text; verify empty-inventory warning is shown; verify preferences are passed correctly to S07
    - _Requirements: R5.1, R5.2, R5.5_
    - Evidence level: Jest.

#### A4 — Real recipes

- [x] 36. Recipe source no-cost check (Part A)
  - Status 2026-11-26: required child 36.1 is done.
  - [x] 36.1 Run and record a wider live check of TheMealDB
    - Status 2026-11-26: reached the stated level (live requests from the Mac, recorded by hand). 31 live requests, results appended to `ReapEat/docs/feasibility/themealdb-result.md`, script `ReapEat/scripts/themealdb-check.js`. Rate limits, catalogue size, supporter-key price and release terms stay UNKNOWN in the record. Not a Jest result and not a device result. Note 2026-11-30: the two stale sentences that this record once had were already corrected in `themealdb-result.md` (checked by search).
    - Write a small Node script outside the app bundle (`ReapEat/scripts/themealdb-check.js`) that sends at least 12 live requests: several ingredient names, a name that returns `null`, a name with a space, a `lookup.php` call, and 10 quick requests in a row; log status codes, timing and any rate-limit headers
    - Fetch and quote (briefly, with the date) the provider's current page about the free key and public use; record the result in `ReapEat/docs/feasibility/themealdb-result.md`
    - Rate limits, catalogue size and release terms stay UNKNOWN in the record unless the evidence shows them (Q6, Q7); do not fill them from memory; do not register or pay for anything
    - If the free key does not work for the planned use, write the consequence (EUR 0 budget) and stop for the author's decision
    - _Requirements: R28.10, R7.6, R17.2_
    - Evidence level: live requests from the Mac, recorded by hand. Not a Jest or a device result.

- [x] 15. TheMealDBAdapter
  - Status 2026-11-26: required child 15.1 is done; optional 15.2 is open.
  - [x] 15.1 Implement TheMealDBAdapter (search + detail + client-side multi-ingredient filter)
    - `searchByIngredient(ingredient: string): Promise<RecipeSummary[]>` — calls `GET /filter.php?i={ingredient}` via `axios`
    - `getRecipeDetail(id: string): Promise<Recipe>` — calls `GET /lookup.php?i={id}`; maps `strIngredient1..20` + `strMeasure1..20` to `RecipeIngredient[]`; sets `allergenStatus: 'unknown'` for all ingredients (TheMealDB does not return allergen data)
    - Place in `src/integrations/recipes/` behind `RecipeProviderAdapter`; screens never call it
    - Search by selected products: one `searchByIngredient` call per Selected_Ingredient name, capped at `MAX_SEARCH_REQUESTS` (proposal 3); merge and rank by number of selected names matched; then `getRecipeDetail` for the top `MAX_DETAIL_REQUESTS` (proposal 10) because summaries carry no ingredient list; apply N only to full recipes (R28.1, R28.2)
    - Map missing data honestly: `servings` and `cookingTimeMinutes` are `null` when the provider gives none; free-text measures give quantity `null`; no allergen data gives `unknown` (R28.5 to R28.7)
    - When a cap cuts the candidate list, return that fact so the screen can say so (R28.8)
    - Demo/cached results set `isDemo: true`; `sourceURL` and `sourceName` populated from `strSource` and `strYoutube`
    - Offline: `axios` network error → throw `NetworkUnavailableError`; never report success on failure
    - _Requirements: R7.1, R7.2, R7.5, R7.7, R7.8_
    - Evidence level: Jest (mocked HTTP client) + Simulator (real network from the Mac). Physical iPhone: not needed.
    - **Status note 2026-11-26:** done at the stated level. Implemented in `src/integrations/recipes/` (including `searchBySelectedNames` in `searchBySelection.ts`); verified in Jest (mocked HTTP client with recorded fixtures) and by a live run from the Mac (`scripts/liveRecipeSearch.js`); the real network was also used by S07 and S08 on the simulator. `servings` and `cookingTimeMinutes` stay `null` in this version. Search cap stays 3 names and 10 detail lookups by author decision 2026-11-26. Not verified on a physical iPhone (not needed for this task).
  - [ ]* 15.2 Write integration test for TheMealDB adapter (A13)
    - Status 2026-11-26: open. A live run from the Mac exists as a script, but no integration test was written or recorded under this task.
    - Call `TheMealDBAdapter.searchByIngredient('spinach')` and `getRecipeDetail(firstResultId)` against the live API
    - Assert response contains `strMeal`, `strMealThumb`, `strInstructions`, at least one `strIngredient`
    - Record full response in `docs/feasibility/themealdb-result.md`
    - _Requirements: R7.6, R17.2_
    - Evidence level: live network request run on the Mac, recorded by hand. It is not a Jest result and not a device result.

- [ ] 14. RecipeMatchingService
  - Status 2026-11-26: stays open because required child 14.1 is deferred. 14.3 is done.
  - [ ] 14.1 Implement PortionScaler
    - `scale(ingredient: RecipeIngredient, baseServings: number, requestedServings: number): RecipeIngredient`
    - Scales `quantity` by `requestedServings / baseServings`. Rounding rule and the case "base servings unknown" (`servings: null`, not scaled, shown "servings unknown") are author decisions Q8 and Q9; the earlier "round up to 2 decimals" is wrong for countable items such as eggs. Do not start before the decision is recorded here
    - Pure function, no side effects
    - _Requirements: R5.3, R5.4, R8.2_
    - Evidence level: Jest. Blocked on author decisions Q8 and Q9 (servings unknown, rounding).
    - **Deferred by author decision 2026-11-26.** The first version has no servings, no cooking time and no portion scaling. Q8 and Q9 are answered "deferred, not needed in this version"; the author may reopen them. This task stays open and no code exists for it. Tasks 17 and 18 do not call `PortionScaler`.
  - [ ]* 14.2 Write property test for P2 — Portion scaling preserves ratio
    - Using `fast-check`: generate random `RecipeIngredient[]`, `baseServings`, `requestedServings`; apply `PortionScaler`; assert `scaledQty / baseQty ≈ requestedServings / baseServings` within floating-point tolerance for every ingredient
    - Tag: `// Feature: reap-eat-ios-app, Property 2: Portion scaling preserves ratio`
    - Run ≥ 100 iterations
    - _Requirements: R5.3, R8.2_
    - Evidence level: Jest (needs `fast-check`, Q14).
  - [x] 14.3 Implement RecipeMatchingService
    - `match(recipes, inventory, preferences): RecipeMatchResult[]`
    - Apply `PortionScaler` before computing `missingCount`
    - `missingCount` = number of distinct ingredient positions where `scaledQty > availableQty`; one position counts as 1 regardless of shortfall magnitude
    - Availability: build the available inventory with the Date_Rules_Module: exclude every Expired_Use_By_Lot (R27.1); a Use by date equal to today is not excluded (R27.3); an ingredient whose only lot is excluded counts as missing (R27.5); Passed_Best_Before_Lots and unknown-date lots stay available
    - Ranking: recipes that use more Selected_Ingredients come first, then lower `missingCount` (R28.3); `missingCount` is computed against all available lots, not only the selected ones
    - Unknown quantity or incompatible unit: the line is marked "quantity not verified" and handled as decided in Q11 (see `recipe-rules.md`); never silently available or missing (R28.7)
    - Pantry rule: when `pantryEnabled`, exclude oil, salt, pepper, sugar, water from missing-count check
    - Allergy filter: exclude any recipe whose known ingredient allergens intersect `allergyFilter`; never relax
    - Recipes with `allergenStatus: 'unknown'` are included with `allergenIncomplete: true` flag
    - Filter by `cookingTimeMinutes ≤ preferences.maxTimeMinutes`
    - Sort by `missingCount` ascending
    - _Requirements: R5.2, R5.3, R5.4, R5.6, R5.7, R6.1, R6.2_
    - Evidence level: Jest.
    - **Status note 2026-11-26:** done at the stated level (Jest, `src/domain/__tests__/recipeMatching.test.ts`; also used with live recipes by the live run from the Mac and by S07 on the simulator). Implemented in `src/domain/recipeMatching.ts`. The scaling and time-filter lines above do not apply to the first version (see 14.1): quantities are compared as written. Q11 (unknown quantity) is implemented as a proposal; the pantry staple list is an unconfirmed proposal (see `recipe-rules.md`).
  - [ ]* 14.4 Write property test for P1 — Missing_Count is non-negative and ≤ ingredient count
    - Using `fast-check`: generate random recipes and inventory states; assert `0 ≤ missingCount ≤ recipe.ingredients.length` for every result
    - Tag: `// Feature: reap-eat-ios-app, Property 1: Missing count bounds`
    - Run ≥ 100 iterations
    - _Requirements: R5.7_
    - Evidence level: Jest (needs `fast-check`, Q14).
  - [ ]* 14.5 Write property test for P5 — Allergy filter is absolute
    - Using `fast-check`: generate random allergen filters and recipe pools with known allergen data; run `match()`; assert no returned recipe contains a known allergen from the filter; assert filter unchanged when result is empty
    - Tag: `// Feature: reap-eat-ios-app, Property 5: Allergy filter absolute`
    - Run ≥ 100 iterations
    - _Requirements: R6.1, R6.2_
    - Evidence level: Jest (needs `fast-check`, Q14).

  - [ ]* 14.6 Write property test for Property 20 — Expired use-by lots are excluded and never help a recipe
    - Using `fast-check`: generate inventories with lots of random date type and dates, recipes and a fixed `now`; assert no Expired_Use_By_Lot adds to available quantity, a Use by date equal to today is kept, and adding an expired lot never lowers `missingCount`
    - Tag: `// Feature: reap-eat-ios-app, Property 20: Expired use-by exclusion`
    - Run ≥ 100 iterations
    - _Requirements: R27.1, R27.3, R27.5, R27.6_
    - Evidence level: Jest (needs `fast-check`, Q14).

- [x] 17. S07 — Recipe Results screen
  - Status 2026-11-26: 17.1 and 17.2 are done at Jest + Simulator. Nothing on a physical iPhone.
  > **Version note 2026-11-26.** The first version shows no servings, no cooking time and no scaling. Cards have no time or servings fields, and no `PortionScaler` call is made.
  - [x] 17.1 Implement Recipe Results screen (S07)
    - Status 2026-12-02 (batching, done at Jest + Simulator, still inside the done task): the first search opens `MAX_DETAIL_REQUESTS` = 10 recipes, then the screen says for example "Opened 10 of 112 recipes found for Milk." and offers "Check 10 more recipes" (a tap, never automatic; the label counts down to "Check 1 more recipe"), with a hard cap `MAX_TOTAL_DETAIL_REQUESTS` = 60 (polite use of the free source; the provider's limits are UNKNOWN) and then "Checked 60 of N recipes. The search stops here to protect the free recipe source." A failure in a LATER batch keeps the opened results and shows a banner with Retry (requirement 28.8 clarified: only a failed FIRST search shows no results). The no-match state offers both "Check more" and "Change missing allowed". The author kept the cap of 3 search names and 10 lookups for the first batch. Live from the Mac, Milk only, 112 recipes found; after 10 / 20 / 30 recipes opened the number passing at N=6 was 8 / 14 / 18, at N=4 0 / 3 / 4 and at N=2 0 / 0 / 0 (earlier measurement: after the first 55 opened, N=2 gave 3 and N=4 gave 13). Jest: `RecipeResultsPaging.test.tsx`, `useRecipeSearchPaging.test.tsx`, `useRecipeSearchPrefs.test.tsx`. Simulator (real network, temporary driver for the taps): `.kiro/reports/screenshots-more-recipes-2026-12-02/`; the busy state, the 60-recipe stop and the failed-batch banner were Jest only. DEVICE-ONLY or unchecked: real taps, VoiceOver, large text, contrast of the notice colours (Q17). Visual note: both bottom buttons use the primary style.
    - Status 2026-11-26: tapping a card opens S08 is implemented. Reached Jest (mocked adapter) + Simulator (real network from the Mac). Simulator screenshots came from a temporary harness that rendered the real screen, so opening S07 from "Find recipes", card taps and Retry were Jest-only (`CookFlow.test.tsx`, `RecipeResultsScreen.test.tsx`). The offline shot is a real DNS failure. The loading state was not captured on the simulator. The empty state uses the costumed near-date ghost image because no normal ghost or shrug asset exists. With the 10-detail cap the notice "The search was not complete" is common. Not checked: VoiceOver, Reduce Motion, large Dynamic Type beyond accessibility-medium, a physical iPhone.
    - Opened from the Cook tab button "Find recipes" with the Selected_Ingredients (names) and Threshold_N (R24.5, R28.1); the screen reads no time or servings value
    - On open, call `searchBySelectedNames(adapter, selectedNames)` from `src/integrations/recipes/searchBySelection.ts`, then `match()` from `src/domain/recipeMatching.ts` on the returned full recipes with the Inventory and the user preferences; the screen never calls TheMealDB directly
    - Cap honesty: when `capped` is true, show a visible notice "The search was not complete" and list the `skippedNames` and the number of `skippedCandidateCount` recipes that were not fetched; never present a capped search as complete (R28.8)
    - Each `RecipeCard` shows: title, image, the selected products it uses, the missing count and the missing items, a "quantity not verified" mark on lines without a usable quantity (R28.7), the banner "⚠ Allergen info incomplete" when `allergenIncomplete` is true, and the visible source name; `DemoBadge` when `isDemo`
    - No time field, no servings field, no "servings unknown" or "time unknown" text on cards
    - States: loading (`SkeletonCard` list); no match (ghost shrug pose, text suggests raising N, button to go back and change N); network error (`NetworkUnavailableError`) with a retry button; provider error (any other adapter failure) with the specific message and a retry button; no partial list is shown as a complete search
    - Tapping a card opens S08 with that recipe
    - _Requirements: R6.4, R7.1, R7.2, R7.3, R7.4, R7.5, R7.7, R24.5, R28.1, R28.3, R28.7, R28.8_
    - Evidence level: Jest (mocked adapter) + Simulator (real network from the Mac). Physical iPhone: not needed.
  - [x]* 17.2 Write unit tests for Recipe Results screen states
    - Status 2026-11-26: done in Jest (`src/screens/__tests__/RecipeResultsScreen.test.tsx`, `src/state/__tests__/useRecipeSearch.test.tsx`). Covers loading, results, cap notice, no match, network error with Retry, provider error, Demo badge. Jest only.
    - Mock adapter; verify skeleton shown during load, cards rendered on success, no-match state suggests raising N, network error state shows retry, provider error state shows its message and retry
    - Verify the "search was not complete" notice and the skipped names appear when `capped` is true and are absent otherwise
    - Verify cards show missing items, the "quantity not verified" mark, the allergen-incomplete banner and the source name, and show no time or servings text
    - Verify `DemoBadge` is present on `isDemo` recipes and absent on live results
    - _Requirements: R7.3, R7.4, R7.7, R28.7, R28.8_
    - Evidence level: Jest.

- [x] 18. S08 — Recipe Detail screen
  - Status 2026-11-26: 18.1 and 18.2 are done at Jest + Simulator. Nothing on a physical iPhone.
  > **Version note 2026-11-26.** The first version has no `ServingsStepper`, no servings or time display and no `PortionScaler` call. Recipes are shown as written by the source.
  - [x] 18.1 Implement Recipe Detail screen (S08)
    - Status 2026-11-26: reached Jest + Simulator (real network from the Mac; screenshots of a real recipe in both themes at accessibility-medium text, scrolled by a fixed offset because the simulator cannot scroll). There is no Save button because no saved-recipe service exists (allowed by this task; saving is not part of it). "Start cooking" is shown disabled with the note "Cooking steps are not available yet" until task 20.2. The "Open the original recipe" link was never opened on the simulator (Linking is mocked in Jest). Not checked: VoiceOver, Reduce Motion, the largest accessibility text size, a physical iPhone.
    - `RecipeImageHeader` and title
    - Ingredient list with each line's measure text exactly as written by the source, a state per line (available, missing, or "quantity not verified"), and `⚠ Allergen status unknown` on every ingredient whose `allergenStatus` is `unknown`; never "allergen-free" and never a zero
    - Steps as written by the source
    - Source link (`sourceName`, opens `sourceURL` in the browser) required on every displayed recipe; YouTube link shown only when the recipe has one
    - Save button: shown only if a saved-recipe storage service exists when this task starts (the `saved_recipes` table exists in `src/storage/db.ts`, but no service uses it at 2026-11-26); if no service exists, omit the button and state in the task result that saving is not part of this task
    - "Start cooking" button: S09 is a later task (20.2). Until S09 exists, show the button disabled with the note "Cooking steps are not available yet"; do not navigate and do not fake the flow. Enable it and navigate to S09 in task 20.2
    - No `ServingsStepper`, no time or servings display, no `NutritionSection` (provider gives no nutrition)
    - _Requirements: R8.1, R8.4, R6.3, R6.4, R28.4, R28.7_
    - Evidence level: Jest (mocked adapter) + Simulator (real network from the Mac). Physical iPhone: not needed.
  - [x]* 18.2 Write unit tests for Recipe Detail
    - Status 2026-11-26: done in Jest (`src/screens/__tests__/RecipeDetailScreen.test.tsx`). Jest only.
    - Verify measure text is rendered as written and each line shows its available, missing or "quantity not verified" state
    - Verify the allergen unknown row renders the warning text, never "allergen-free" or "0"
    - Verify the source link and the optional YouTube link render, and that no servings stepper and no time text exist
    - Verify "Start cooking" is disabled with the honest note while S09 does not exist
    - _Requirements: R8.1, R8.4, R28.4, R28.7_
    - Evidence level: Jest.

- [ ] 19. Checkpoint — Recipe flow complete
  - Status 2026-11-26: left open for the author's review. Search, matching, S07 and S08 work in Jest and on the simulator against the live provider; opening S08 and cooking from it do not exist yet (S09, S10).
  - Recipe search with selected products, matching (expired use-by excluded), results and detail work in Jest and on the simulator against the live provider. `themealdb-result.md` records the no-cost check of task 36. Physical iPhone: not needed for this logic.
  - Ensure all tests pass, ask the user if questions arise.

#### A5 — Cooking and deduction

- [x] 20. S09 — Cooking Steps screen
  - Status 2026-11-30: required children 20.1 and 20.2 are done at Jest + Simulator. Optional 20.3 is covered in Jest. Nothing on a physical iPhone.
  - [x] 20.1 Implement CookingSession state manager
    - Status 2026-11-30: done at Jest (`src/state/cookingSession.tsx`; `CookingFlow.test.tsx`). In memory only. The session id is a uuid; S10 uses a separate fresh uuid on every opening so one id never outlives one confirmation screen. A session after a recorded usage starts again at step 1.
    - In-memory `CookingSession` object: `{ id: UUID, recipeId, currentStepIndex, confirmedUsage }`
    - Exposed via React Context; `sessionId` is a UUID generated at session start
    - Step index persists for navigation away and back within the same app session (React context survives in-app navigation; does not persist across process kills)
    - _Requirements: R9.5_
    - Evidence level: Jest.
  - [x] 20.2 Implement Cooking Steps screen (S09)
    - Status 2026-11-30: done at Jest + Simulator. Code: `src/screens/CookingStepsScreen.tsx`, `CookingFlowScreen.tsx`; "Start cooking" on S08 is enabled and shows "Resume cooking" when a session exists. Buttons are Previous, Next and "I finished cooking" (last step only; "Finish" in the text above is the same button). Step text is 20 pt or larger. Starting, stepping and finishing write nothing. DIFFERENCES from the text above: no ghost on S09 (the only ghost art is the near-date costume), so no encouraging or celebration pose and no Reduce Motion path is needed. Simulator (real TheMealDB, real SQLite, temporary harness instead of finger taps): `.kiro/reports/screenshots-cook-flow-2026-11-26/`. Not checked: VoiceOver, the largest Dynamic Type sizes, a physical iPhone.
    - `StepProgressBar` + "Step N of T" label
    - `StepTextView` with font size ≥ 20 pt and generous line height
    - `GhostView`: encouraging pose mid-session; celebration pose on the last step
    - `NavigationArrowPair`: Back / Next; last step shows "Finish" — navigates to S10
    - No mandatory animation on step transitions; standard push or fade acceptable
    - Still image alternative for ghost pose when `AccessibilityInfo.isReduceMotionEnabled()` is true
    - _Requirements: R9.1, R9.2, R9.3, R9.4, R9.6, R11.3_
    - Evidence level: Jest + Simulator.
    - Also enable the "Start cooking" button on S08 (disabled until this task, see 18.1) and navigate it to S09.
  - [x]* 20.3 Write unit tests for cooking step navigation
    - Status 2026-11-30: done in Jest (`src/screens/__tests__/CookingFlow.test.tsx`, section "S09 cooking steps"). Jest only.
    - Verify "Finish" appears only on last step; verify navigating back from step 3 → step 2; verify step index restores on return navigation within session
    - _Requirements: R9.2, R9.4, R9.5_
    - Evidence level: Jest.

- [x] 21. S10 — Confirm Usage screen
  - Status 2026-11-30: required child 21.1 is done at Jest + Simulator (real SQLite). Optional 21.2 is covered in Jest. Nothing on a physical iPhone.
  - [x] 21.1 Implement Confirm Usage screen (S10)
    - Status 2026-11-30: done at Jest (real `InventoryService` over `fakeInventoryDb`) + Simulator (real SQLite and real TheMealDB). Code: `src/screens/ConfirmUsageScreen.tsx`, `src/domain/usageProposal.ts`, `src/domain/cookingText.ts`. A suggested amount is prefilled only when the recipe quantity is comparable with the lot's unit (converted into the lot unit); a free-text line, a pantry staple or an incomparable unit stays empty with "Enter the amount you used". No servings and no scaling (version note of 2026-11-26). Buttons: "Confirm and update fridge" and "Keep fridge unchanged". Simulator numbers (`screenshots-cook-flow-2026-11-26/README.md`): quantities changed exactly as listed; pressing Confirm twice in a row left one `cooking_sessions` row; a repeated session id raised `DuplicateCookingSessionError` with the quantities unchanged; "Keep fridge unchanged" changed nothing; lots that reach 0 stay in the table and are hidden by the Fridge and Cook lists. The taps were driven by a temporary harness (deleted). Not checked on the simulator: `InsufficientStockError` against real SQLite (Jest only), VoiceOver, the largest Dynamic Type sizes, a physical iPhone.
    - `UsageDeductionList` pre-filled with scaled recipe quantities for matched serving count
    - Each `UsageRow`: editable quantity field; validation — amber highlight if edited amount > available; confirm button disabled while any field is invalid
    - "👻 Confirm & update fridge" → calls `InventoryService.deduct(amounts, sessionId)`; duplicate guard (idempotent by `sessionId`)
    - "Keep fridge unchanged" → navigates away without any inventory change
    - On success → display ST05 celebration overlay
    - _Requirements: R10.1, R10.2, R10.3, R10.4, R10.5, R10.6_
    - Evidence level: Jest (mocked database) + Simulator (real SQLite write and a repeated confirmation).
  - [x]* 21.2 Write unit tests for Confirm Usage validation
    - Status 2026-11-30: done in Jest (`CookingFlow.test.tsx` sections "S10 validation", "S10 confirm", "S10 leaving"). Jest only.
    - Verify confirm button is disabled when any amount > available
    - Verify "Keep fridge unchanged" leaves inventory untouched
    - Verify calling confirm twice with the same `sessionId` results in single deduction
    - _Requirements: R10.2, R10.4, R10.5_
    - Evidence level: Jest.

- [ ] 22. Post-cooking celebration state (ST05)
  - Status 2026-12-02: still open, now with more built. `CookingDoneScreen` plays a one-time "costume comes off" sequence (`src/components/GhostCostumeOff.tsx`): the costumed ghost for about 0.5 s (`COSTUME_HOLD_MS` 500), a crossfade (250 ms) to the normal ghost and one small hop, then it rests; nothing loops. With Reduce Motion on, only the final still normal ghost shows. `Ghost` variant 'normal' is now really a normal ghost (`ghost-normal.png`, cut from the approved reference, interim art), `src/__tests__/ghostGuard.test.ts` keeps the costume to the near-date surfaces and this sequence, and the Fridge empty state, the S07 no-match state and the Cook empty state use the normal ghost. Evidence: Jest (`GhostCostumeOff.test.tsx`, `ghostGuard.test.ts`) + Simulator (`.kiro/reports/screenshots-ghost-2026-12-01/`, temporary driver, still frames; Reduce Motion switched with `simctl`; the hood pixel was never the costume colour in 28 night and 28 day frames). Smoothness and Reduce Motion on a phone are DEVICE-ONLY and unmeasured. The art is still interim: there is no final joyful pose, shrug or celebration asset (Q19), so 22.1 stays open.
  - Status 2026-11-30: open on purpose. A plain text card exists (`src/screens/CookingDoneScreen.tsx`: "A little kitchen magic." and "Back to my fridge", no ghost, no streaks), seen on the simulator in both themes. The task asks for a joyful ghost pose and a Reduce Motion alternative; no such asset exists (only the near-date costumed ghost image, which would be the wrong meaning here). 22.1 and 22.2 stay open.
  - [ ] 22.1 Implement ST05 post-cooking celebration overlay
    - Full-screen dismissible overlay: `GhostView(pose: joyful)` + "A little kitchen magic." copy
    - No punitive copy, no streaks, no guilt language
    - Still image alternative for ghost animation when Reduce Motion is enabled
    - Dismiss (tap anywhere or button) → navigates to S02 Fridge with updated inventory
    - _Requirements: R11.1, R11.2, R11.3, R11.4_
    - Evidence level: Jest + Simulator.
  - [ ]* 22.2 Write unit tests for celebration overlay
    - Verify overlay appears after successful confirm; verify "A little kitchen magic." copy is present; verify dismiss navigates to S02
    - _Requirements: R11.1, R11.4_
    - Evidence level: Jest.

- [ ] 24. Checkpoint — Cooking flow complete
  - Status 2026-11-30: left open for the author's review. Search, S07, S08, S09, S10 and the celebration card work in Jest and on the simulator; the real Fridge and Cook screens after "Back to my fridge" were checked in Jest only. Physical iPhone: not verified.
  - Part A is finished: manual add, Cook selection with N, real recipe with source, cooking confirmation, one deduction, celebration, back on the Fridge. Verified in Jest and on the simulator. Physical iPhone: not verified.
  - Ensure all tests pass, ask the user if questions arise.

---

### Part B — Camera and recognition

Start task 37 early; it does not wait for Part A. Tasks 38 and 39 are pure and can run in parallel with Part A. Tasks 9 to 11 and 40 to 41 need the camera and are verified on the simulator only for layout and still images; camera quality is a device-only check.

- [ ] 37. OCR feasibility: native text recognition on a still image (Part B, start early; does not depend on Part A)
  - Status 2026-11-30: 37.1 is done at Jest + Simulator. 37.2 and 37.3 stay open (see their notes). The parent stays open.
  - [x] 37.1 Write the native Swift module for `VNRecognizeTextRequest`
    - Status 2026-11-30: done at Jest (TS wrapper, `src/integrations/recognition/__tests__/TextRecognizer.test.ts`) + Simulator (iPhone 17, iOS 26.5, Xcode 26.6: the build compiled and the module returned lines). Files: `ios/ReapEat/TextRecognizerModule.swift` (class `ReapEatTextRecognizer`) and `TextRecognizerModule.m` (`RCT_EXTERN_MODULE`), both added to the Xcode project. Bridge: a classic native module through the New Architecture interop layer; no new dependency and no pod change. `.accurate`, languages `de-DE` and `en-US` by default, language correction off by default, EXIF orientation passed to Vision, runs off the main thread. JS side: `TextRecognizer.ts` (`NativeTextRecognizer` with a 30 s timeout, `FakeTextRecognizer` for tests only, `createTextRecognizer()` never returns the fake). Simulator timing 1.3 to 1.7 s per image (not a phone figure). Details and the Mac against simulator comparison: `vision-ocr-result.md` Result 4. DEVICE-ONLY, not verified: the module on a physical iPhone, speed there, camera photos.
    - Swift class under `ios/ReapEat/` that loads an image file and returns lines with text, confidence and a normalised box; accurate recognition level; English
    - Choose and record the bridge (classic Objective-C bridge with Swift, or Nitro module; `react-native-nitro-modules` is installed, not verified for this)
    - JS wrapper `TextRecognizer` and `FakeTextRecognizer` in `src/integrations/recognition/`; any new native dependency or `pod install` change stops for the author's approval
    - Does not run on live frames (out of scope)
    - _Requirements: R2.10, R17.1, R21.3_
    - Evidence level: Jest (JS wrapper with the fake) + Simulator (the build compiles and the module is callable). Physical iPhone: not needed for this step.

  - [ ] 37.2 Run the module on a still image from the developer screen
    - Status 2026-12-02: still open. Since 2026-12-01 the dev sample-photo button needs `__DEV__` AND the native constant `isSimulator` (`ios/ReapEat/TextRecognizerModule.swift`, `constantsToExport`; JS `isRunningOnSimulator()`), so a development build on the phone does not show it. 7 camera originals taken by the app on the phone were copied from the app container to `ReapEat/docs/feasibility/ocr-samples/device-2026-12-01/` with the author's consent (git-ignored, private) and run through Apple Vision on the Mac (`scripts/vision-ocr-check-device-photos.swift`, Result 5).
    - Status 2026-11-30: open. The module was run on all 11 sample photos by a temporary harness (deleted), and later through the Add by photo and Cook scan screens with a dev-only sample source. `FeasibilityVisionScreen` was not extended as this task describes. The photos are in `ReapEat/docs/feasibility/ocr-samples/` (git-ignored, private). Close it by deciding whether the dev screen is still wanted, or by recording that the results exist under 37.3.
    - Extend `FeasibilityVisionScreen` (development builds only) with "Pick an image" or a bundled test image and print the raw lines
    - Use at least three images of product labels (name, a date with a keyword, a date without a keyword, a manufacture date) and one image with several dates
    - _Requirements: R2.10, R17.1_
    - Evidence level: Simulator (static images; Q2 asks whether this works in the simulator). The result says nothing about camera photos. **DEVICE-ONLY CHECK** for camera quality, speed and real packages.

  - [ ] 37.3 Record the results honestly
    - Status 2026-12-02: still open. Result 5 was added (7 phone-camera photos recognised on the Mac: 3 printed dates, 2 exact as date text, 1 split into three lines; 1 of 2 printed quantities exact; name rules changed as a result, see 11.1 and 10.1). The device section (Result 2) is still PENDING because the phone's own recognition output was not captured. The task closes when a device run is recorded or the author accepts the existing record.
    - Status 2026-11-30: open. Recorded so far in `vision-ocr-result.md`: Mac results (Results 1 to 3: 6 messenger JPEGs gave 1 of 3 date stamps exact; 5 camera HEIC close-ups gave 3 of 3 exact; language correction off preferred because confidence is 1.0 on every line when it is on) and the simulator result (Result 4: the same date lines as the Mac on the close-ups). The device section (Result 2) is PENDING. The task stays open until a device run is recorded or the author accepts the simulator record as final for this task.
    - Fill `ReapEat/docs/feasibility/vision-ocr-result.md` with a separate section for simulator and still-image results; the device row stays PENDING until a physical iPhone run is recorded; include the raw lines so the name and date extraction rules of task 10.1 are chosen from data
    - If still-image recognition returns nothing usable, record it and stop for the author's decision on the standby provider (needs consent, requirement 13.3)
    - _Requirements: R2.10, R17.1, R17.3_
    - Evidence level: documentation of simulator results. The verdict "feasible" needs a physical iPhone run (**DEVICE-ONLY CHECK**, task 0.4).

- [x] 38. DateParser with ambiguity result (Part B, pure; can start any time after 32.1)
  - Status 2026-11-30: required child 38.1 is done in Jest. Optional 38.2 is open (needs `fast-check`).
  - [x] 38.1 Implement `DateParser` and `formatCanonical` in `src/domain/dateParser.ts`
    - Status 2026-11-30: done in Jest (`src/domain/__tests__/dateParser.test.ts`, with recorded real OCR lines in `fixtures/ocr-date-lines.json`). Rules worth knowing: stitching of exactly three numeric-only lines is always `ambiguous` with reason `unreadable`; a bare `dd.mm` or `mm.yy` without a keyword (for example `12.26`, `10.34`) is not a date; colons are never separators (`14:30`); a candidate never sits inside a longer digit run or glued to a letter. The keyword table is English only (`DATE_KEYWORDS`); German keywords (MHD, mindestens haltbar bis, verbrauchen bis) are the open author decision Q3 and are deliberately not in the table. `now` is accepted but unused. Pure function, no device needed. Real label text formats are still a DEVICE-ONLY input to Q3.
    - Interfaces as in `design.md`: `DateParseResult` is `none`, `ok` or `ambiguous`; never a chosen reading when ambiguous
    - Formats: numeric day-month-year, month-day-year and year-month-day with `/`, `.`, `-` and spaces, four- and two-digit years, English month names; English keywords for use by, best before and manufacture; other languages and formats are UNKNOWN (Q3)
    - Ambiguity reasons: more than one valid reading (03/04/26), two-digit year, several dates, month and year only (no day invented), unreadable; impossible dates give no reading
    - _Requirements: R23.1 to R23.6, R23.8, R23.9, R23.10_
    - Evidence level: Jest (pure function). Physical iPhone: not needed for the parser; real label text formats are a **DEVICE-ONLY** input to Q3.

  - [ ]* 38.2 Write tests for the parser
    - Status 2026-11-30: open. Example tests exist in 38.1; Property 17 and Property 18 need `fast-check` (not installed, Q14).
    - Examples: "03/04/26" gives two readings and reason `twoDigitYear` and `multipleReadings`; "31/02/2026" gives none; "BEST BEFORE 12 MAY 2026" gives kind `bestbefore` and status `ok`; "MFG 01/03/2026 EXP 01/09/2026" gives two dates and `multipleDates`
    - Property 17 (ambiguity never resolved silently) and Property 18 (format then parse round trip)
    - Tag: `// Feature: reap-eat-ios-app, Property 17` and `Property 18`; ≥ 100 iterations
    - _Requirements: R23.2, R23.3, R23.4, R23.8, R23.9, R23.10_
    - Evidence level: Jest (properties need `fast-check`, Q14).

- [x] 39. ProductMatcher (Part B, pure; can start any time after 32.1)
  - Status 2026-11-30: required child 39.1 is done in Jest. Optional 39.2 is open (needs `fast-check`).
  - [x] 39.1 Implement `ProductMatcher` and the name normaliser in `src/domain/productMatcher.ts`
    - Status 2026-11-30: done in Jest (`src/domain/__tests__/productMatcher.test.ts`). Signature: `match(query, inventory, now)`. Rules: exact token list, equal token set, or whole-word containment (the shorter name needs at least 3 letters). No fuzzy matching and no translation ("Vollmilch" does not match "milk"). Candidates are saved, non-sample lots with quantity above 0; an Expired_Use_By_Lot stays listed with `isExpiredUseBy` so the screen can refuse it. `dateStatus` is `notRead`, `storedUnknown`, `equal` or `differs` by calendar day. Guard test `src/__tests__/scanGuard.test.ts` checks that the module has no write path and imports no storage code. Q12 now has data and a proposal (single-token edit distance 1 for names of 6 or more letters and 2 for 10 or more, never a `single` proposal from a fuzzy hit, plus a compact-form rule for "eckerlmix") that is NOT implemented; the author has not decided.
    - Rules as in `design.md`: `none`, `single` (with `dateStatus`) or `multiple` (every same-name lot, none pre-selected); the module has no write path and imports no storage code
    - Similarity threshold is chosen from the real label text of task 37.3 (Q12); until then only exact normalised and contained names match
    - _Requirements: R25.1 to R25.5, R25.8_
    - Evidence level: Jest (pure function). Physical iPhone: not needed.

  - [ ]* 39.2 Write tests for the matcher
    - Status 2026-11-30: open. Example tests exist in 39.1; Property 22 needs `fast-check` (Q14).
    - Examples: two lots "Spinach" with different dates give `multiple`; one lot gives `single` with `differs` when the scanned date differs; no name match gives `none`
    - Property 22 (offers every same-name lot, pre-selects none)
    - Tag: `// Feature: reap-eat-ios-app, Property 22`; ≥ 100 iterations
    - _Requirements: R25.2, R25.3, R25.4, R25.5_
    - Evidence level: Jest (property needs `fast-check`, Q14).

- [x] 9. S03 — Add Photo screen
  - Status 2026-11-30: required child 9.1 is done at Jest + Simulator; optional 9.2 is done in Jest. Nothing on a physical iPhone.
  - [x] 9.1 Implement camera viewfinder and permission gate (S03)
    - Status 2026-12-02: author-reported on the phone (AUTHOR-REPORTED, not observed by an agent): the camera permission dialog appeared and worked, and the in-app camera scan worked. Not measured: photo quality as the app sees it, speed, VoiceOver, large Dynamic Type. The task stays at Jest + Simulator for the agent record.
    - Status 2026-11-30: done at Jest + Simulator. Code: `src/screens/ScanFlow.tsx`, `src/state/useScanFlow.ts`, `src/components/ScanCameraView.tsx` and `ScanCaptureView.tsx`, `src/integrations/camera/cameraAccess.ts` (the camera module loads lazily; guard test `src/__tests__/cameraGuard.test.ts`). Permission is requested only when the user taps "Scan with camera". Steps: label photo, optional date photo ("Skip"), recognition with progress (Back cancels), explicit states for denied, restricted, module unavailable, no text, timeout and failure, each with "Enter it by hand". Simulator: real native OCR on the real still photos through the dev-only source (`__DEV__`, "Developer: use a sample photo from this Mac"); screenshots in `.kiro/reports/screenshots-add-scan-2026-11-30/`. The simulator taps were driven by a temporary tool (deleted); the real Scan button and the permission dialog were not tapped there (Jest only). NOT built: the "From library" button (it needs an image-picker dependency and the author's approval). DEVICE-ONLY, not verified: real camera capture, the permission dialog, camera photo quality, speed, VoiceOver, the largest Dynamic Type sizes.
    - Show `CameraViewfinderView` using `react-native-vision-camera`
    - Name photo, then optional date photo ("Add date photo" / "Skip"); "From library" button; "Enter manually instead" text link (the manual form of task 34 works without any camera permission)
    - Shared `ScanFlow` and `ScanCaptureView` are used by S03 and S13 (task 40)
    - One package per scan; show a line that the ghost appears on the captured photo and live tracking is not included (R26.8)
    - Camera permission is requested **only** when the user taps a photo action button — never on screen appear
    - Permission denied state (ST06): icon + explanation + "Open Settings" deep-link + "Choose from library" alternative
    - Processing overlay: spinner + "Reading the label…" disables back navigation until complete or failed
    - _Requirements: R2.1, R2.9, R1.5_
    - Evidence level: Jest (mocked permission API, mocked camera) + Simulator (layout and the permission-denied state only; the simulator has no camera). **DEVICE-ONLY CHECK:** the real permission prompt, capture and photo file.
  - [x]* 9.2 Write unit tests for permission gate behaviour
    - Status 2026-11-30: done in Jest (`src/screens/__tests__/AddByPhoto.test.tsx`, sections "permission" and "permission denied path"). Jest only.
    - Mock permission API; verify permission is not requested on screen mount
    - Verify ST06 denial state is shown when permission is denied after tap
    - _Requirements: R2.9, R1.5_
    - Evidence level: Jest.

- [x] 10. Recognition adapter (VisionCameraAdapter)
  - Status 2026-11-30: required child 10.1 is done at Jest (+ Simulator through task 9.1). Optional 10.2 stays open and needs a physical iPhone.
  - [x] 10.1 Implement RecognitionAdapter over the native text-recognition module
    - Status 2026-12-02 (rules changed after the first phone photos, still done at Jest): the name prefill rule is now "prefill only when one text unit is at least 1.2 times larger than every other (`NAME_DOMINANCE_RATIO`), otherwise the name stays empty and the candidates are chips"; adjacent title lines are joined into ONE chip ("Herzen Sterne Brezeln"); the quantity accepts the prefixes NET WT, Inhalt, Füllmenge and ignores a secondary imperial amount in parentheses; boxes of slanted text are judged unreliable. Cause: on the phone the camera scan of a cookie box prefilled the name "Vollmilch" (small script on the box). Rules in the header of `src/domain/labelExtractor.ts`; tests `labelExtractor.test.ts` with the 7 phone photos as `dev-*` fixtures. KNOWN LIMITS: the cheese name no longer matches the saved "Schmelzkäse Eckerl Mix" because OCR reads "ECKERLMiX" as one word (Q12); the juice front title and quantity were missed ("Urangensai", `e11`); a neck stamp splits into three lines. The Mac figures are not the phone's output.
    - Status 2026-11-30: done at Jest on recorded real Apple Vision lines (`src/integrations/recognition/__tests__/RecognitionAdapter.test.ts`, `src/domain/__tests__/` fixtures `ocr-recognition-lines.json` and `ocr-date-lines.json`). Code: `src/integrations/recognition/RecognitionAdapter.ts`, `src/domain/labelExtractor.ts`, `src/domain/recognizedDraft.ts`. The draft type is named `RecognizedProductDraft` (in `src/types/index.ts`), not `ProductDraft`. Options default to language correction OFF (evidence in `vision-ocr-result.md`). Date contract: `expiryDate` is never set from an ambiguous result; a date found without an English keyword sits in `foundDate` (kind unknown) until the user chooses Use by, Best before or discard in the review form; a manufacture keyword goes only to `manufactureDate`. A quantity is set only when exactly one distinct quantity was read. There is no fake fallback in the app (`createRecognitionAdapter` always uses the native recogniser; the fake is for tests). Simulator: ran through the Add by photo screens (task 9.1). DEVICE-ONLY, not verified: accuracy and speed on camera photos.
    - `recognise({ labelPhotoUri, datePhotoUri? }): Promise<ProductDraft>` as defined in `design.md` (replaces `VisionCameraAdapter` and `RecognitionItem`; remove `packagingDateRaw` from `src/types/index.ts`)
    - Calls `TextRecognizer` (task 37) on each photo, passes all lines to `DateParser` (task 38), and uses a small name and quantity extractor; extractor rules are chosen from the real output recorded in task 37.3
    - Absent fields stay `null`; an ambiguous date leaves `expiryDate` null and keeps the `DateParseResult` for the form; a Manufacture date goes only to `manufactureDate`; nothing is invented
    - 30-second timeout throws `RecognitionTimeoutError`; a missing native module is an explicit error state, never a silent fake
    - `FakeTextRecognizer` for Jest and for simulator runs without the module, labelled as fake
    - _Requirements: R2.2, R2.3, R2.8, R21.3, R21.5, R22.3, R23.9_
    - Evidence level: Jest (fake recogniser) + Simulator (a still image, if the module runs there, Q2). **DEVICE-ONLY CHECK:** accuracy and speed on photos from the camera.

  - [ ]* 10.2 Write integration test for recognition adapter (A13)
    - Status 2026-12-02: still open. Phone photos exist (Result 5, recognised on the Mac); recognition on the phone was not captured.
    - Status 2026-11-30: open. Needs a physical iPhone for the real-package part. The simulator part was done as a manual run (Result 4 in `vision-ocr-result.md`), not as an automated test.
    - Use the real product photos from task 37.3; call `RecognitionAdapter.recognise()`; run on static images in the simulator and on real packages on a physical iPhone, and record the two kinds of result separately
    - Assert returned array is non-empty OR record the failure in `docs/feasibility/vision-ocr-result.md` as documented
    - _Requirements: R2.10, R17.1_
    - Evidence level: Simulator (static images, recorded as simulator results) and Physical iPhone only (real packages). **DEVICE-ONLY CHECK.**

- [x] 11. S04 — Review Recognition screen
  - Status 2026-11-30: required child 11.1 is done at Jest + Simulator. The optional property tests 11.2 to 11.4 are open (they need `fast-check`).
  - [x] 11.1 Implement Review Product Draft screen layout (S04)
    - Status 2026-11-30: done at Jest + Simulator. Code: `src/screens/ProductDraftScreen.tsx`, `src/state/useReviewDraft.ts`, `src/domain/reviewDraft.ts`, `ProductDraftForm`. Fields below confidence 0.6 show "Check this"; an ambiguous date leaves Expiry empty and shows reading chips plus "Type a date" and "None of these"; a found date without a keyword asks Use by / Best before / "This is not an expiry date (discard)" and Save stays disabled until answered; Save adds exactly one lot (a double tap writes one); Cancel or Back with edits asks first. Simulator: three real lots (cheese, jar, milk) were saved to real SQLite and were still there after an app relaunch; the date-type answers and the milk quantity were the driver's test choices (see the screenshot README). Not checked: the real Save and Cancel buttons by finger tap, VoiceOver, the largest Dynamic Type sizes. DEVICE-ONLY: a draft from a real camera photo.
    - Shows one `ProductDraft` in the shared `ProductDraftForm` (task 34): name, quantity, unit, date type, Expiry_Date, Manufacture_Date; the captured photo is shown above the form
    - Low-confidence fields (below 0.6) show a "check this" marker (`UncertainFieldHighlight`)
    - Ambiguous `DateParseResult`: Expiry_Date stays empty; readings are shown as tappable chips plus "Type a date"; several dates are listed with their labels; a two-digit year suggestion is a chip, never prefilled
    - "Save to fridge" is enabled only when R22.4 and R22.5 hold and calls `InventoryService.add()` with exactly one new lot
    - Cancel / back leaves the Inventory unchanged; if unsaved edits exist, show ST07 action sheet
    - _Requirements: R2.2, R2.3, R2.4, R2.5, R2.8, R21.3, R21.4, R21.5, R21.6, R21.8, R23.2, R23.3, R23.4, R23.7_
    - Evidence level: Jest + Simulator (draft from the fake recogniser and from a still image). **DEVICE-ONLY CHECK:** a draft from a real camera photo.

  - [ ]* 11.2 Write property test for P3 (design) — Recognition save adds exactly confirmed subset
    - Using `fast-check`: generate random recognition result lists and random confirmed subsets; save; assert inventory delta equals confirmed set exactly
    - Tag: `// Feature: reap-eat-ios-app, Property 3 (design): Confirmed subset saved`
    - Run ≥ 100 iterations
    - _Requirements: R2.4_
    - Evidence level: Jest (needs `fast-check`, Q14).
  - [ ]* 11.3 Write property test for P4 (design) — Cancelling recognition leaves inventory unchanged
    - Using `fast-check`: generate random inventory + random draft; cancel; assert inventory bytes unchanged
    - Tag: `// Feature: reap-eat-ios-app, Property 4 (design): Cancel is no-op`
    - Run ≥ 100 iterations
    - _Requirements: R2.5_
    - Evidence level: Jest (needs `fast-check`, Q14).
  - [ ]* 11.4 Write property test for P5 (design) — No fabricated dates
    - Using `fast-check`: generate recognition results with absent date fields; save all; assert every saved ingredient has `expiryDate: null` and `dateType: 'unknown'`
    - Tag: `// Feature: reap-eat-ios-app, Property 5 (design): No fabricated dates`
    - Run ≥ 100 iterations
    - _Requirements: R2.8, R3.6_
    - Evidence level: Jest (needs `fast-check`, Q14).

- [x] 40. Cook scan: scan an existing product and select it (Part B)
  - Status 2026-11-30: required children 40.1 and 40.2 are done at Jest + Simulator. Optional 40.3 is open (needs `fast-check`).
  - [x] 40.1 Implement the Cook scan screen (S13) on the shared `ScanFlow`
    - Status 2026-11-30: done at Jest + Simulator. Code: `src/screens/CookScanScreen.tsx`, `src/state/useCookScanMatch.ts`, `src/domain/cookScanQuery.ts`, `ScanMatchProposalView`, `ScanLotSummary`; opened from the Cook tab button "Scan a product". Scanning never writes: the default reader calls only `allIngredients` (guard tests `scanGuard.test.ts`, `CookScan.test.tsx`; sqlite3 before and after a simulator run were identical). A scanned date is passed to the matcher only when the parser said `ok` with one non-manufacture reading; otherwise it counts as "not read". R25.5: "No saved product matches" offers "Choose from my list" and "Add it"; the lot saved through "Add it" is NOT selected for cooking automatically (it appears in the list and the user taps it). Simulator (real native OCR on real still photos, driver-driven taps, real SQLite reads): `.kiro/reports/screenshots-cook-scan-2026-11-30/`. Not exercised there: the Cook tab button, the permission dialog, finger taps. DEVICE-ONLY, not verified: a real camera scan of a real package.
    - Capture the package and an optional date photo; run `RecognitionAdapter` and `ProductMatcher`; show the proposal; the user confirms; the lot id joins the Selected_Ingredients exactly once
    - The screen module imports only `InventoryService.allIngredients`; a lint rule or a test asserts that the scan code cannot call `add`, `update`, `remove` or `deduct` (R25.6)
    - No match: "No saved product matches" with "Choose from my list" and "Add it" (R25.5)
    - Permission denied, no text and timeout states as in S03, with the manual list as the way out
    - _Requirements: R25.1, R25.2, R25.5, R25.6, R25.7_
    - Evidence level: Jest (fake recogniser, mocked storage) + Simulator (still image through the real native module if Q2 allows). **DEVICE-ONLY CHECK:** a real camera scan of a real package.

  - [x] 40.2 Lot picker, date review and passed-date states
    - Status 2026-11-30: done at Jest + Simulator. `LotPickerSheet` (S14) lists every same-name lot, nothing pre-selected, the "date matches" lot first, button "Use this lot". `DateReviewSheet` shows both dates and the text "Your saved date is kept and nothing is changed." It has two buttons, "Use this lot anyway" and "Cancel"; there is NO "Replace date" action (author's brief: a scan never edits a lot, a stored date changes only in the product editor). The wording below is reconciled with this. Expired Use by lot: "Use by date has passed", cannot be picked; passed Best before lot: the warning text, selectable.
    - `LotPickerSheet` (S14) lists every same-name lot with its date, nothing pre-selected (R25.3, R25.4)
    - `DateReviewSheet` when the scanned date differs: shows both dates and keeps the stored date; the user chooses "Use this lot anyway" or "Cancel"; there is no Replace action and a scan never edits a lot (R25.6, R25.8 as reworded 2026-11-30)
    - Expired Use by lot: "Use by date has passed", no select button; Passed Best before lot: the warning text, select allowed (R25.9, R25.10)
    - _Requirements: R25.3, R25.4, R25.8, R25.9, R25.10, R27.2, R27.4_
    - Evidence level: Jest + Simulator (with the fake recogniser or a still image). Physical iPhone: not needed for the sheets themselves.

  - [ ]* 40.3 Write tests for scanning
    - Status 2026-11-30: open. Example tests exist (`CookScan.test.tsx`); Property 21 needs `fast-check` (Q14).
    - Property 21: any sequence of scan, confirm and select leaves the Inventory equal and each lot selected at most once
    - Example: scanning the same lot twice does not duplicate it; scanning never creates a lot
    - Tag: `// Feature: reap-eat-ios-app, Property 21`; ≥ 100 iterations
    - _Requirements: R25.6, R25.7_
    - Evidence level: Jest (property needs `fast-check`, Q14).

- [x] 41. Ghost on the captured photo result (Part B)
  - Status 2026-11-30: required child 41.1 is done at Jest + Simulator. Optional 41.2 is open (needs `fast-check`).
  - [x] 41.1 Implement `PhotoGhostOverlay` on the Scan_Result
    - Status 2026-11-30: done at Jest (`src/components/__tests__/PhotoGhostOverlay.test.tsx`) + Simulator (still photo). `src/components/PhotoGhostOverlay.tsx` shows the captured photo with the STORED name, quantity and date label. The costumed ghost shows exactly when `isNearDate` (the Date_Rules_Module function the Fridge and Cook cards use) is true; a passed date keeps the ghost and shows "Date has passed"; no usable date or a far date shows no ghost. Placement: a ghost strip above the photo, right aligned, overlapping the photo's top-right corner by 16 pt; name and date are in a text block below the photo, so the ghost cannot cover them. The ghost is a still image (no animation, so Reduce Motion needs no extra path). The scan screen carries the R26.8 note. Not seen: a real camera photo, real screen sizes beyond the iPhone 17 simulator. DEVICE-ONLY: placement on a real photo.
    - After the user confirms the matched lot, show the captured photo with the stored name and date label; show the costumed Ghost when `isNearDate` (task 33) is true, with "Date has passed" when the date has passed; never over the name or date; still image under Reduce Motion
    - No ghost when the lot has no usable Expiry_Date; one shared function with the Fridge (R26.2)
    - The scan screen states that the ghost appears on the photo and live tracking is not part of this version (R26.8)
    - _Requirements: R26.1 to R26.8_
    - Evidence level: Jest + Simulator (overlay on a still image). **DEVICE-ONLY CHECK:** placement on a real photo and on the real screen sizes.

  - [ ]* 41.2 Write the agreement test for Property 19
    - Status 2026-11-30: open. Needs `fast-check` (Q14).
    - Render `IngredientCard` and `PhotoGhostOverlay` with the same fixtures and dates; assert both show the ghost in the same cases
    - Tag: `// Feature: reap-eat-ios-app, Property 19`; ≥ 100 iterations
    - _Requirements: R26.2, R26.3, R26.4_
    - Evidence level: Jest (needs `fast-check`, Q14).

- [ ] 42. Checkpoint — Part B camera flow complete
  - Status 2026-12-02: still open. Author-reported phone results exist (camera scan, milk scan) but 37.2, 37.3, 10.2 and the on-device output are open.
  - Status 2026-11-30: open. Add by photo and Cook scan work in Jest and on the simulator with real native OCR on still photos. The camera, the permission dialog, camera photo quality and speed are not verified on a device. Tasks 37.2, 37.3 and 10.2 are still open.
  - Add and Cook scan flows work with the fake recogniser in Jest, and with a still image in the simulator if Q2 allows. The camera, recognition quality and speed on real packages are verified only when a physical iPhone run is recorded in `vision-ocr-result.md`; until then report them as "not verified on a device".
  - Ensure all tests pass, ask the user if questions arise.

---

### Part C — Remaining screens, polish and release

- [ ] 8. S01 — Welcome screen and Sample_Fridge
  - [ ] 8.1 Implement Welcome screen (S01) layout
    - Full-bleed `KitchenIllustrationView` (day/night variant from ThemeEngine), large `GhostView(pose: normal)`, app title, two `PillButton`s ("Try a sample fridge" / "Add my ingredients")
    - No permissions requested on this screen
    - _Requirements: R1.1, R1.5, R1.6_
    - Evidence level: Jest + Simulator.
  - [ ] 8.2 Implement Sample_Fridge data and sandboxed session
    - Bundle sample ingredient data in `src/data/sampleFridge.ts` (≥4 items with varied date types)
    - "Try a sample fridge" loads sample data into a separate in-memory store; every IngredientCard in sample mode shows a persistent "Sample" badge overlay
    - "Add my ingredients" navigates to S02 with the real (empty) inventory; sample data is never written to SQLite
    - _Requirements: R1.3, R1.4_
    - Evidence level: Jest + Simulator. Status note 2026-11-22: the sample fridge (`sampleFridge.ts`, `useFridge.ts`) exists; the Welcome screen does not.
  - [ ]* 8.3 Write property test for P1 (design) — Sample session cards are always labelled
    - Using `fast-check`: generate random sample ingredient lists; render each card; assert every rendered card contains "Sample" or "Demo" text
    - Tag: `// Feature: reap-eat-ios-app, Property 1 (design): Sample label always present`
    - Run ≥ 100 iterations
    - _Requirements: R1.3_
    - Evidence level: Jest (needs `fast-check`, Q14).
  - [ ]* 8.4 Write unit test — Transition to real inventory discards sample items
    - Confirm transition; assert real SQLite inventory contains zero items and no IDs from the sample set
    - _Requirements: R1.4_
    - Evidence level: Jest.

- [x] 23. S11 — Saved Recipes screen
  - Status 2026-12-02: required sub-task 23.1 is done at Jest + Simulator. The optional property test 23.2 is not written (`fast-check`, Q14). Nothing is device-verified.
  - [x] 23.1 Implement Saved Recipes screen (S11)
    - Status 2026-12-02: done at Jest + Simulator, the level this task asks for. Built: `src/storage/SavedRecipesService.ts` (touches only `saved_recipes`), `src/state/useSavedRecipes.ts`, `src/screens/SavedRecipesScreen.tsx` (opened from the Saved tab through `SavedScreen`), and the Save toggle ("Save recipe" / "✓ Saved") on S08. Jest: `src/storage/__tests__/SavedRecipesService.test.ts` (service over `fakeSavedRecipesDb`) and `src/screens/__tests__/SavedRecipes.test.tsx` (list newest first, empty state, read error with Retry, corrupt row, zero network calls on open, match recomputed on every open, allergen warning, "(requires network)" on both links, remove with confirmation, Save toggle, double tap). Simulator, real SQLite, temporary driver for the taps (`.kiro/reports/screenshots-saved-2026-12-02/`): one `saved_recipes` row after Save (id `themealdb:53049`), the recipe still listed after terminate and relaunch, the match recomputed against the real inventory ("Missing: 6" with the expired Milk lot, "Missing: 5" after a temporary fresh Milk lot, which was deleted again), Remove asks first and leaves `ingredients` untouched, the empty state shows the normal ghost. Differences from the bullets below: no cooking time (deferred 2026-11-26, so R12.2 is met without it); unsaving is a "Remove" button with a confirmation, not a swipe; the list card shows image, title and source only, with no match badge (checked in `SavedRecipesScreen.tsx` and the Jest test of the list), and the recomputed match is shown on S08 as "Missing: N ingredients". Not checked: offline behaviour on the simulator (Jest only, the Mac had a network), real taps, airplane mode, VoiceOver, the largest text sizes, Reduce Motion, the phone. AUTHOR-REPORTED: the Saved tab works on the phone; before this fix it was the only broken tab (no agent saw it).
    - Load `Saved_Recipes` from SQLite; recompute ingredient match against current inventory on every screen appear (never use stale match state)
    - `SavedRecipeCard`: image, title, source, cooking time; match badge (✓ Ready / ⚠ N missing / 🔴 Restock needed)
    - `SwipeToUnsaveAction`: calls `InventoryService`-level unsave (removes from `saved_recipes` table)
    - Empty state (S11 empty): sad-cute ghost with empty bookmark + instructional copy
    - Offline: list fully accessible; source link shows "(requires network)" tooltip
    - _Requirements: R12.1, R12.2, R12.3, R12.4, R12.5, R15.2_
    - Evidence level: Jest + Simulator.
  - [ ]* 23.2 Write property test for P12 (design) — Saved match is always current
    - Using `fast-check`: generate saved recipes and varied inventory states; open S11; assert displayed match equals fresh `RecipeMatchingService.match()` result for each recipe
    - Tag: `// Feature: reap-eat-ios-app, Property 12 (design): Saved match is current`
    - Run ≥ 100 iterations
    - _Requirements: R12.3_
    - Evidence level: Jest (needs `fast-check`, Q14).

- [ ] 25. S12 — Settings screen
  - Status 2026-12-02: partly done (first version). Parent stays open.
  - [ ] 25.1 Implement Settings screen (S12)
    - Status 2026-12-02 (later, commit 70e2784): still open. Changes after the note below: the screen is titled "Allergens and settings" and is opened from the Fridge header "Allergens" pill (not a "Settings" text button) at the allergens section. The Light / Dark / System control is gone. Appearance is a single switch "Follow my iPhone's light or dark setting" (`FOLLOW_SYSTEM_LABEL`, `testID` `follow-system-switch`): on means appearance `system`; off keeps the mode that is showing, explicitly. The sun / moon toggle in the Fridge header chooses Light or Dark by hand and turns the switch off. The stored values stay `light`, `dark`, `system`. Jest: `__tests__/Settings.test.tsx`, `__tests__/HeaderControls.test.tsx`. Simulator: dark top of the screen only (`screenshots-header-2026-12-02`, temporary driver). Light-theme Settings, real taps and the phone were not checked.
    - Status 2026-12-02: first version built, task left open for the missing parts. `src/screens/SettingsScreen.tsx`, opened by the text button "Settings" in the Fridge header (also in sample mode). Built: appearance Light / Dark / System (applies at once; the app follows the iPhone by default; there was no in-app switch before) persisted through `UserPreferencesStore`; the 14 EU allergens as toggles plus one custom allergen field, stored lower-case in `allergyFilter` (key format in `src/domain/allergens.ts`; "Cereals containing gluten" is the key `gluten`, "Tree nuts" is `tree nuts`; duplicates and over-long entries are refused, the filter is never relaxed automatically); the pantry toggle (default on) with the staples list from `PANTRY_STAPLE_NAMES` in `src/domain/ingredientName.ts` and a note that the list is a proposal; the always-visible honesty texts "Reap & Eat never says a recipe is allergy-safe. ..." and "TheMealDB, the current recipe source, provides no allergen data, so this filter cannot remove any recipe yet."; an "About your data" text; every control saves at once and a failed save keeps the value on screen with a note. In development builds the Cook tab has a button "Developer: preview the cooking-done animation" (`__DEV__` only). NOT built: the composition-policy row (R16.6), the preview token strip, the ghost beside the version, a real settings icon, the time and servings defaults (deferred with 14.1); the typed-Enter chip editor became toggles plus one custom field. Evidence reached: Jest (`__tests__/Settings.test.tsx`) + Simulator (`.kiro/reports/screenshots-settings-2026-12-02/`; temporary driver for the taps; real preference file restored afterwards). DEVICE-ONLY or unchecked: real taps, the phone's own appearance switching, VoiceOver, large text, Reduce Motion, 3:1 contrast of the allergen row borders (hard to see at night).
    - `AllergenChipEditor`: add allergen by typing name + Enter; remove via ✕ on chip; persisted to `UserPreferences` via `UserPreferencesStore`
    - `AppearanceSegmentedControl`: Light / Dark / System; theme switches immediately via `ThemeEngine` context; no Save required
    - `ThemePreviewTokenStrip`: live colour swatch strip below the control
    - Pantry staples toggle ("Assume basic pantry staples (oil, salt, pepper)") — default ON; persisted to `UserPreferences`
    - Unknown composition policy row (read-only): "Show recipes with incomplete allergen info (marked with a warning)"
    - "ABOUT YOUR DATA" section: plain-language text confirming all data is on-device, nothing transmitted to a remote server
    - _Requirements: R6.1, R14.1, R15.3, R16.1, R16.2, R16.3, R16.4, R16.5, R16.6_
    - Evidence level: Jest + Simulator.
  - [ ]* 25.2 Write unit tests for Settings screen persistence
    - Verify adding an allergen persists to `UserPreferences` and is reflected on S06 `AllergenChipList`
    - Verify pantry toggle change persists and is used by `RecipeMatchingService` on next cook
    - _Requirements: R16.2, R16.5_
    - Evidence level: Jest.

- [ ] 26. Cross-screen states and offline resilience
  - [ ] 26.1 Implement ST03 — Network error banner and retry
    - Reusable amber top banner component: "⚠ No network connection  [Retry]"
    - Shown on S07 (recipe search) and S03 (recognition) when `NetworkUnavailableError` is caught
    - Local inventory and saved recipes remain accessible; no network-dependent button navigates to a broken state
    - _Requirements: R7.4, R15.1, R15.2, R15.3_
    - Evidence level: Jest + Simulator.
  - [x] 26.2 Implement ST07 — Unsaved changes action sheet
    - iOS-standard `ActionSheetIOS` (or cross-platform equivalent): "Discard changes" / "Keep editing"
    - Triggered on back navigation from S04 and S05 when pending edits exist
    - _Requirements: R3.4_
    - Evidence level: Jest.
    - Status 2026-12-02: done in Jest as an in-screen panel, not `ActionSheetIOS` (the task allows an equivalent): S04 (`ProductDraftScreen`, task 11.1) and S05 (`IngredientDetailScreen`) ask "Discard your changes?" with "Keep editing" and "Discard" when edits are pending (`EditFlow.test.tsx`, `AddByPhoto.test.tsx`). The labels differ slightly from "Discard changes". Simulator only through the temporary drivers. DEVICE-ONLY: real swipe-back gesture.
  - [ ] 26.3 Implement persistence round-trip verification
    - Write an integration test that: writes a known inventory + saved recipes + allergy filter state → simulates process kill (clear in-memory state) → reloads from SQLite + AsyncStorage → asserts exact equality of all fields
    - _Requirements: R13.1, R13.2_
    - Evidence level: Jest (mocked storage) + Simulator (real SQLite, app restart).
  - [ ]* 26.4 Write property test for P13 (design) — Persistence round-trip
    - Using `fast-check`: generate arbitrary inventory, saved recipes, and allergy filter; persist; reload; assert deep equality
    - Tag: `// Feature: reap-eat-ios-app, Property 13 (design): Persistence round-trip`
    - Run ≥ 100 iterations
    - _Requirements: R13.1_
    - Evidence level: Jest (needs `fast-check`, Q14).

- [ ] 27. Accessibility pass
  - [ ] 27.1 Add VoiceOver accessibility labels to all interactive controls
    - Every `TouchableOpacity`, button, stepper, and icon must have a meaningful `accessibilityLabel`
    - `accessibilityRole` set appropriately (`button`, `adjustable` for steppers, `image` for non-interactive illustrations)
    - _Requirements: R14.4_
    - Evidence level: Jest + Simulator. Physical iPhone: VoiceOver reading order is **DEVICE-ONLY**.
  - [ ] 27.2 Verify Dynamic Type and WCAG 2.1 AA contrast
    - Test all screens at iOS Accessibility Extra Large text size on iPhone 17 simulator
    - Run automated contrast check for all text/control token pairs in both Day and Night themes
    - Fix any failing pairs in `src/theme/ThemeContext.tsx`; document results in `docs/accessibility-report.md`
    - _Requirements: R14.4, R14.7_
    - Evidence level: Simulator (largest text size) + Jest (contrast script). **DEVICE-ONLY CHECK** for the claim on the supported iPhones.
  - [ ] 27.3 Verify all ghost animations have still-image alternatives
    - For every `GhostView` pose used in production, confirm a static PNG fallback is rendered when `AccessibilityInfo.isReduceMotionEnabled()` returns true
    - _Requirements: R4.4, R9.6, R11.3_
    - Evidence level: Jest + Simulator.
  - [ ] 27.4 Verify kitchen illustration responsive crop on iPhone 17
    - Render S01 and S02 on iPhone 17 (390 × 844 pt); assert no interactive control is clipped or overlapped by the illustration
    - _Requirements: R14.5_
    - Evidence level: Simulator (iPhone 17 simulator). Physical iPhone: **DEVICE-ONLY CHECK** for the real screen.

- [ ] 28. Final build and free-provisioning distribution
  - [ ] 28.1 Produce final test build and install on both devices
    - Status 2026-12-02: still open. A Debug build runs on the iPhone 17 (author-reported); no Release build, no iPhone 18, and the full journey was not run on a phone by an agent. The Debug build needs Metro on the Mac; a build that runs without it was never made. Re-sign before 2026-12-07.
    - Clean build, `pod install`, archive in Xcode with free Apple ID signing
    - Install on iPhone 17 (author-reported iOS 27.0.1) and iPhone 18 (OS version unverified) via USB cable
    - Smoke-test: complete the full journey S01 → S02 → S03 → S04 → S02 → S06 → S07 → S08 → S09 → S10 → ST05 → S02 on each device without crash
    - Document build timestamp in `docs/RESIGN.md`
    - _Requirements: R18.1, R18.2, R18.3_
    - Evidence level: Physical iPhone only. **DEVICE-ONLY CHECK.** Blocked on Q15.
  - [ ] 28.2 Checkpoint — Final build verified
    - All mandatory features smoke-tested on both physical devices. Feasibility documentation complete. Re-sign schedule recorded in `docs/RESIGN.md`.
    - Ensure all tests pass, ask the user if questions arise.

- [ ] 29. Nutritional information display (OPTIONAL)
  - [ ] 29.1 Add nutritional data parsing and display in S08
    - Parse `NutritionInfo` fields from recipe provider response if available
    - Display energy, protein, fat, carbohydrates per serving in `NutritionSection` with source label
    - Absent values shown as "—"; section omitted when `nutrition === null`; never show zero for absent data
    - _Requirements: R8.5, R8.6, R20.1, R20.3_
    - Evidence level: Jest + Simulator.
  - [ ]* 29.2 Write unit tests for nutritional display
    - Verify absent nutrition hides the section; verify null fields render as "—" not "0"
    - _Requirements: R8.6, R20.3_
    - Evidence level: Jest.

- [ ] 30. YouTube / Instagram recipe import (OPTIONAL)
  - [ ] 30.1 Implement shared URL handler for YouTube and Instagram links
    - Register URL scheme / share extension to receive shared URLs from YouTube and Instagram
    - Attempt to extract recipe title, description, and ingredient hints from page metadata
    - On extraction failure: save source URL + video title / post caption as a reference item in `Saved_Recipes` with `isDemo: false` and `sourceURL` set
    - _Requirements: R19.1, R19.2_
    - Evidence level: Jest + Simulator. A real share from YouTube or Instagram is **DEVICE-ONLY**.

- [ ] 31. Full manual inventory editor (OPTIONAL)
  - [ ] 31.1 Add a bulk-edit mode to the Fridge screen (S02)
    - Multi-select ingredient cards; batch-edit or batch-delete
    - This is a convenience feature beyond the mandatory S04 draft flow and S05 individual edit
    - _Requirements: R3.7_
    - Evidence level: Jest + Simulator.

---

---

## Roadmap stages 2–5 (planned, not started)

Added 2026-12-09 as a plan. Nothing here is implemented or verified. Existing tasks are not renumbered or changed. Stage 1 has no task numbers; it is referenced as `S1`:
- S1 Stage 1 (in progress): real catalog and verifiable matching. S1-a admitted local catalog (or another permitted source) behind `RecipeProviderAdapter`. S1-b verifiable matching (line states, groups). S1-c owner decision on the release recipe source (TheMealDB supporter key, Wikibooks CC BY-SA, own authored set, or no store release).
- "Spec first" means the requirement and design text must be written and approved by the author before the task starts (the lists are in the roadmap report `.kiro/reports/roadmap-stages-2-5-plan.md`, section 4).
- Budget rule for every task below: no paid API, no server, no telephony. A dependency install needs the author's approval.

### Stage 2 — Adding products

- [ ] 43. Spec first: requirements and design for produce recognition and the add-by-name flow
  - Goal: write R29 (produce recognition) and the design section; decide the on-device route and the abstain rules before code.
  - Depends on: 9.1, 10.1, 11.1 (done), Q23 (library photo, open).
  - Spec first: this task is the spec.
  - Evidence level: document review by the author.
  - Open decisions: model route (Apple built-in image classification, or a Core ML model with a licence), model size, whether a dependency or a bundled model file is allowed.

- [ ] 44. Camera denied: manual entry stays available (audit and fix)
  - Goal: with camera permission denied or restricted, Add and Cook scan show a clear recovery and a working manual path; no dead end.
  - Depends on: 34.1, 9.2, 21.
  - Spec first: no (R21, ST06 exist).
  - Evidence level: Jest + Simulator (permission reset with `simctl privacy`); the real denial dialog is Physical iPhone.
  - Open decisions: none.

- [ ] 45. Produce recognition feasibility: route, licence, size, speed
  - Goal: try the chosen on-device route on still photos on the Mac and simulator; record model licence, bundle size and time per image. No image leaves the device.
  - Depends on: 43, owner decision on the model route.
  - Spec first: yes, 43.
  - Evidence level: Mac and Simulator for the record; speed on a phone is Physical iPhone only and stays "unmeasured" until run.
  - Open decisions: model licence; whether a pretrained model is accepted; dependency approval; confirm no cloud option (cloud needs consent and is outside the EUR 0 rule).

- [ ] 46. Produce test protocol and photo set (white cabbage first)
  - Goal: write the protocol and run it. At least: several angles (whole, cut, in a bag, on a shelf), lighting (daylight, fridge light, dim, glare), backgrounds, and look-alikes (green cabbage, savoy, Chinese cabbage, iceberg lettuce, cauliflower, kohlrabi). Record per photo: true label, first choice, confidence, top-3. Report first-choice accuracy, top-3 accuracy, and every confident-wrong case separately. Do not publish a single accuracy number without the count.
  - Depends on: 45.
  - Spec first: protocol is in 43.
  - Evidence level: Mac or Simulator for photos taken earlier; Physical iPhone for photos taken in the app and recognised on the phone (record the raw output).
  - Open decisions: minimum photos per class; accepted rate of confident-wrong results; photos stay private and git-ignored (as the OCR samples).

- [ ] 47. ProduceRecognizer interface, fake, and abstain rule
  - Goal: a `ProduceRecognizer` behind an interface (like `TextRecognizer`), a fake for Jest, thresholds taken from 46, and an abstain result when the top choice is weak or the top two are close. Never writes to the inventory.
  - Depends on: 46, 38.1 pattern, `scanGuard` (extend it).
  - Spec first: yes, 43.
  - Evidence level: Jest. Native part: Simulator.
  - Open decisions: thresholds (owner reviews the 46 numbers).

- [ ] 48. Name-first confirm flow with choices and manual fallback
  - Goal: after a produce photo show up to three named choices plus "Something else" (manual entry). An unclear frame shows the choices and manual entry, never a silent first guess. The user confirms the name; quantity and date are entered afterwards, in separate fields. Unknown date stays allowed.
  - Depends on: 47, 11.1 (S04), 44.
  - Spec first: yes, 43.
  - Evidence level: Jest + Simulator (temporary driver for taps, labelled as such).
  - Open decisions: English display names for produce; whether the name field is prefilled from the first choice (proposal: not prefilled, shown as a chip, in line with the OCR name rule).

- [ ] BARCODE-01. Barcode lookup for packaged sauces and pastes (Open Food Facts API v2), plan only
  - Added 2026-12-13 as a future task. Nothing is implemented. `requirements.md` lists "Barcode lookup and product databases" as out of scope, so this task starts with a spec change the author approves (new requirement and design section); until then no code. Full plan: `.kiro/reports/roadmap-stages-2-5-plan.md`, section 9.
  - Goal (iOS): scan the EAN-13, EAN-8, UPC-A or UPC-E code of a sauce or paste → one HTTPS lookup in Open Food Facts API v2 → an editable draft in the existing `ProductDraftForm` with name, brand, ingredients, kcal, protein, fat and carbohydrates per 100 g, and allergen information, each field only when the response has it → the user confirms the quantity and the expiry date from the package → save through the existing confirm path. Nothing is written before the user confirms.
  - Privacy: only the code is sent (no photo, no device id, no fridge data). The photo stays on the phone and follows the SEC-02A temporary-photo rules.
  - Allergens: an empty or missing allergen field is shown as "Allergen information incomplete". A filled field is shown as information from the database, never as "allergen-free" or "safe" (the existing allergy honesty text applies).
  - Fallback: for not found, offline, timeout, HTTP 429, other errors and incomplete fields the existing OCR and manual entry stay available and keep what the user already has. A lookup never blocks adding a product.
  - Before integration (blocking): read and record with dates the current API terms, the required User-Agent format, the rate limits, and the ODbL (database), DbCL (content) and image licence terms and attribution text; decide where attribution is shown (S08-like credits, sources screen of task 70). Add the new network destination to the privacy list (SEC-10, task 71).
  - Pilot: 20 packages (sauces and pastes) bought in Austria, with the label photographed and kept private and git-ignored. Measure: on-device scan success, found rate, per-field coverage (name, brand, ingredients, each nutrient, allergens), and agreement with the label per field (same, minor difference, wrong). Report counts, not only percentages. The pilot needs the author's approval for the network calls and a Physical iPhone.
  - Depends on: 9.1, 10.1, 11.1, 34.1, 38.1 (scan, draft form, manual add; done), SEC-02A (temporary photos; done), 44 (camera denied), SEC-09 (validate the response like an import), 70 and 71 (attribution, privacy).
  - Spec first: yes (requirement, design, and the decision on the scan route: Vision barcode detection on the captured still photo, or a live scanner).
  - Evidence level: plan and live-terms reading are documents; parser and fallbacks Jest with recorded synthetic responses; scan and pilot Physical iPhone only.
  - Open decisions: whether a new third-party network call is acceptable for the release build; timeout value; whether the OFF `quantity` field is shown as a hint (proposal: a hint only, the user types the package amount); German ingredient text (`ingredients_text_de`) against English recipe names (Q16).

- [ ] 49. Checkpoint — Stage 2 complete
  - Goal: the author runs Add by photo (packaging and produce), manual add, and camera-denied on the iPhone; the run is recorded in a separate file.
  - Depends on: 44, 46, 48, 0.4, 37.3.
  - Evidence level: Physical iPhone. Report "author-reported" unless the output is captured.

### Stage 3 — Seasonality and shopping

- [ ] 50. Spec first: requirements and design for seasonality, shopping list and prices
  - Goal: write R30 (seasonality), R31 (shopping list), R32 (prices) and the design sections.
  - Depends on: S1-b.
  - Evidence level: document review by the author.
  - Open decisions: see 51, 54, 56.

- [ ] 51. Seasonal reference data for Austria (versioned, with sources)
  - Goal: a versioned data file: region, product name, months, source, source URL, retrieved date, licence, version. Austria first. Unknown product or region gives no entry.
  - Depends on: 50, owner decision on the data source.
  - Spec first: yes, 50.
  - Evidence level: Jest (schema and a test that every entry has a source). Data accuracy is a document review, not a test.
  - Open decisions: which source (a public Austrian agency calendar or a similar publication) and whether its licence allows bundling; who reviews the months. UNKNOWN: no source has been checked.

- [ ] 52. Region setting (manual, no geolocation)
  - Goal: a region choice in Settings stored in `UserPreferences`, default "not set". No location permission, no network call.
  - Depends on: 25.1 (Settings first version, open), 3.1.
  - Spec first: yes, 50.
  - Evidence level: Jest + Simulator.
  - Open decisions: wording; list of regions at first release (only Austria).

- [ ] 53. Seasonal label and boost after base filtering
  - Goal: show "In season in Austria" only when the region has data for that product and month. A region without data shows no label. The boost is a ranking key applied only to recipes that already pass N, allergies and expired-use-by; a Jest test proves the set of passing recipes is identical with and without the boost.
  - Depends on: 51, 52, S1-b, 14.3 (matching, done).
  - Spec first: yes, 50.
  - Evidence level: Jest + Simulator.
  - Open decisions: how the boost orders against "more selected products used" (proposal: after missing count, before input order); how a recipe is called seasonal (all produce lines, or at least one).

- [ ] 54. Shopping list domain and storage
  - Goal: items from confirmed shortages only: need 50 g, have 20 g, list 30 g. For an alternative group the user picks one option before it enters the list. A line with an unknown measure is listed as "amount unknown" and keeps the source line text. Same product from two recipes is merged only inside one unit family. Storage: a new table in a schema v3 migration with backup and a migration test.
  - Depends on: S1-a, S1-b, 14.3, 2.2, 32.1 (migration pattern), 50.
  - Spec first: yes, 50.
  - Evidence level: Jest (fake database) + Simulator (real SQLite, v2 to v3 migration with a hand-made file).
  - Open decisions: what "confirmed" means (proposal: the user taps "Add to shopping list" on S08 and sees each line first); pantry staples (proposal: not listed unless the pantry toggle is off); whether the list survives cooking.

- [ ] 55. Shopping list screen and entry points
  - Goal: a list screen reachable from S08 and from the Cook tab, with check-off and remove, loading, empty and error states. No fourth bottom tab unless the author agrees.
  - Depends on: 54.
  - Spec first: yes, 50 (and `docs/SCREENS.md` needs a new screen id, e.g. S15, plus a low-fidelity layout for review).
  - Evidence level: Jest + Simulator; VoiceOver and large text are Physical iPhone or open.
  - Open decisions: place in navigation.

- [ ] 56. Prices v1: manual, per package or per unit
  - Goal: the user types a price per package (with package size) or per unit for a product. Show two numbers separately: cost of the needed quantity (30 g of a 500 g pack at 2.00 EUR is 0.12 EUR) and the total to pay for whole packages (1 pack, 2.00 EUR). Unknown unit family, missing price or missing package size shows "No price". Currency: EUR only at first.
  - Depends on: 54, 55, 50.
  - Spec first: yes, 50.
  - Evidence level: Jest (calculation, rounding up to whole packages) + Simulator.
  - Open decisions: currency and rounding display; whether prices are stored per product name or per lot.

- [ ] 57. Research: nearby-store prices (no build)
  - Goal: a written report for one region and one store chain: is there a data source with permission to use it in an app (not scraping), the store, price date, package size, coverage of our ingredient names, update frequency, licence. Without a source that passes, the app shows "No price".
  - Depends on: 50.
  - Spec first: no.
  - Evidence level: document (live pages read with dates, as in REL-02). No code.
  - Open decisions: region; whether an open-data feed counts; budget stays EUR 0, so any paid or key-gated API is excluded unless the owner decides.

- [ ] 58. Checkpoint — Stage 3 complete
  - Goal: seasonal label, boost, shopping list and manual prices work in Jest and on the simulator; the owner checks the list and prices on the iPhone.
  - Depends on: 53, 55, 56, 57.
  - Evidence level: Jest + Simulator; Physical iPhone recorded separately.

### Stage 4 — Calories and cooking mode

- [ ] 59. Spec first: requirements and design for calories and cooking mode
  - Goal: write R33 (calorie estimate) and R34 (cooking mode extensions), and mark R20 as the base. Define wording: "about", the data source label, raw or cooked, and the "cannot calculate" texts.
  - Depends on: S1-a, 20.1, 29.1 (optional, open).
  - Evidence level: document review by the author.

- [ ] 60. Nutrition data source decision
  - Goal: pick one source with a licence that allows bundling a subset in the app, with attribution text. Record name, version, licence, fields (kcal per 100 g, edible portion, raw or cooked state).
  - Depends on: 59.
  - Spec first: no (this is the decision for 61).
  - Evidence level: document (pages read with dates).
  - Open decisions: the source. Candidates are not checked and are named only as leads: USDA FoodData Central, Open Food Facts, an Austrian or German national food composition table. Licence, share-alike effects and size are UNKNOWN. No paid source.

- [ ] 61. Reviewed ingredient mapping table
  - Goal: a reviewed mapping from normalized ingredient names (catalog and TheMealDB) to nutrition entries, with edible mass factor (peel, core, bones), raw or cooked state, and a review status per row. Unmapped or ambiguous ingredients (for example generic "pepper", "cheese") stay unmapped, never guessed.
  - Depends on: 60, S1-a, `ingredientName.ts`.
  - Spec first: yes, 59.
  - Evidence level: Jest (schema, every row has source and reviewer status). Mapping correctness is human review, state the sample size.
  - Open decisions: who reviews; coverage target before the feature is shown at all.

- [ ] 62. Calorie calculation engine with limits
  - Goal: total kcal for a recipe from mapped lines with comparable units (g, ml with a density only when the mapping gives it). kcal per serving only when servings are known from the source and the data is sufficient. Otherwise show the limit: which lines are unmapped, which have unknown quantity, that servings are unknown. Cooked versus raw: use the state in the mapping; do not apply cooking yield factors unless the source supplies them. Never show 0 for missing data (R20.3).
  - Depends on: 61, 14.3, 59. Uses the servings field, which is null for TheMealDB and for most catalog recipes (14.1 deferred, Q8).
  - Spec first: yes, 59.
  - Evidence level: Jest (including property tests only if `fast-check` is approved, Q14).
  - Open decisions: minimum share of lines mapped to show a number (proposal: all lines of the position set that affect more than a small share, owner decides); whether to reopen servings (Q8, Q9) for the catalog.

- [ ] 63. Show the estimate on S08 with source and limits
  - Goal: a "Calories (approximate)" block on S08 with source label, "about", and the limit text. Extends 29.1 and replaces its provider-only parsing; 29.1 stays as it is.
  - Depends on: 62, 18.1.
  - Spec first: yes, 59.
  - Evidence level: Jest + Simulator. Never a health or diet claim.
  - Open decisions: exact copy.

- [ ] 64. Cooking mode review: one step, Back/Next, large text
  - Goal: check S09 against the stage 4 wording: one step at a time, Back and Next, text that scales to the largest Dynamic Type, long steps scroll, session resume, no mandatory animation. Fix only what fails.
  - Depends on: 20.1, 20.2 (done), 27.2.
  - Spec first: yes, 59 (R34 only states what exists today plus the large-text check).
  - Evidence level: Jest + Simulator at the largest accessibility size; reading comfort on the phone is Physical iPhone.
  - Open decisions: none.

- [ ] 65. Step photos with author and licence
  - Goal: an optional photo per step in the recipe type, shown only on its own step, with author, licence and source URL kept next to it and shown on a credits line. A step without a licence record shows no photo. Steps must read correctly with no photo.
  - Depends on: S1-a (catalog schema must carry per-step images), 64, 59.
  - Spec first: yes, 59 (and a design change to the recipe type and the catalog package schema).
  - Evidence level: Jest + Simulator.
  - Open decisions: which sources have step photos at all (UNKNOWN: DATA-06 reports recipe photos only, 535 with metadata, 398 with issues); whether photos are stored offline (licence dependent, as in REL-02).

- [ ] 66. Checkpoint — Stage 4 complete
  - Depends on: 63, 64, 65.
  - Evidence level: Jest + Simulator; Physical iPhone recorded separately.

### Stage 5 — Design and App Store preparation

- [ ] 67. Spec first: release readiness requirements
  - Goal: write R35 (sources and attribution screen), R36 (privacy and data), R37 (release test matrix). Add the sources screen to `docs/SCREENS.md`.
  - Depends on: S1-c.
  - Evidence level: document review by the author.

- [ ] 68. Design pass on working screens
  - Goal: keep the watercolour art and both themes; reduce decoration on dense screens (S04, S07, S08, S09, S10, shopping list). Production assets replace the interim art, with generation prompts kept. Source art is checked at 3x resolution.
  - Depends on: 22.1, 25.1, 7.3, 55, 63, 65, Q19, Q25, Q27.
  - Spec first: no (steering `design.md` and `docs/DESIGN.md` apply); new screens need low-fidelity layouts first.
  - Evidence level: Simulator screenshots; sharpness on the phone is Physical iPhone.
  - Open decisions: who produces the final art; licence of any font (Georgia stand-in).

- [ ] 69. Accessibility pass on all stage 2 to 4 screens
  - Goal: contrast, Dynamic Type at the largest sizes, VoiceOver and Reduce Motion. Fold into 27.1 to 27.4; no second parallel pass. Fix the success text colour before its first use (3.82:1 today) and measure the notice and warning colours (Q17, Q18).
  - Depends on: 27.1, 27.2, 27.3, 68.
  - Evidence level: Jest (contrast script) + Simulator; VoiceOver order and Reduce Motion smoothness are Physical iPhone only.

- [ ] 70. Release recipe source, sources screen and attribution
  - Goal: ship with the permitted source chosen in S1-c. Build the sources screen: source name, licence, link, attribution per recipe, changes made, and the statement that the app never says a recipe is allergy-safe. Remove the TheMealDB test-key path from a release build if it is not the chosen source.
  - Depends on: S1-a, S1-c, 67, Q7, Q13.
  - Spec first: yes, 67.
  - Evidence level: Jest + Simulator (offline attribution visible); legal reading is the owner's.
  - Open decisions: TheMealDB supporter key (GBP 10, outside the budget, needs the provider's written answer) versus Wikibooks CC BY-SA (share-alike on adapted text) versus own authored set versus no store release. UNKNOWN: whether a CC BY-SA adapted catalog bundled in a closed app is acceptable.

- [ ] 71. Privacy and data declarations
  - Goal: a privacy policy and a support page at public URLs, `PrivacyInfo.xcprivacy` filled to match the real behaviour, the empty `NSLocationWhenInUseUsageDescription` removed (Q21), camera text kept. Statement: data stays on the phone; no account; images are not sent anywhere (check that stays true after stage 2).
  - Depends on: 67, 52 (no geolocation), 45 (on-device only).
  - Spec first: yes, 67.
  - Evidence level: Jest (a test that no analytics or network call exists outside the recipe adapter) + document. App Store privacy answers are the owner's.
  - Open decisions: where the URLs are hosted at EUR 0; the owner's name and contact in the policy.

- [ ] 72. Release build hygiene
  - Goal: a Release build that runs without Metro (Q28); confirm the dev-only files and screens are absent (Q20, `FeasibilityVisionScreen`, Cook developer buttons); the existing `release-bundle-check-2026-12-06.md` is the starting point.
  - Depends on: 70, 28.1.
  - Evidence level: command output (bundle inspection), then Physical iPhone for the run.
  - Open decisions: signing for a store build needs the paid Apple Developer Program (the only approved payment per the recipe-source report); the owner confirms.

- [ ] 73. Release test matrix
  - Goal: a written matrix and a run record for: clean install; update from the previous build with an existing v2 and v3 database; camera allowed and denied; matching and N; shopping list; offline use (airplane mode: Fridge, Saved, shopping list, cooking); sources screen; privacy texts. Each row says Jest, Simulator or Physical iPhone, and what was not run.
  - Depends on: 26.3, 49, 58, 66, 69, 70, 71, 72.
  - Evidence level: all three, listed per row. Never promote a Simulator result to a device result.

- [ ] 74. Store materials (no publishing)
  - Goal: app icon, screenshots from real app screens (not mock-ups), support URL, privacy URL, a review note (no login, camera use, recipe sources, no medical claims), age rating answers, app description in English.
  - Depends on: 68, 70, 71, 73.
  - Evidence level: document and screenshots. Nothing is submitted, uploaded or published by an agent.
  - Open decisions: icon art; screenshot device sizes; owner approves all copy.

- [ ] 75. Physical iPhone run record (separate file)
  - Goal: the owner or an agent with the device runs the full journey (add, select, recipe, shopping list, cook, confirm) and the camera cases; raw output and photos are saved as one dated record. Author-reported statements stay marked.
  - Depends on: 72, 28.1, 0.2.
  - Evidence level: Physical iPhone only.
  - Open decisions: iPhone 18 availability (unknown).

- [ ] 76. Checkpoint — Stage 5 ready for owner's go/no-go
  - Depends on: 73, 74, 75.
  - Evidence level: review only. Publishing is not part of this plan and needs the owner's explicit approval.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP build.
- Decision 2026-11-22: Part A does not wait for the camera feasibility result (0.4). Recognition work (tasks 10, 11, 40, 41) waits for the OCR record of task 37. The recipe feasibility (0.5) is done; task 36 widens it.
- The 7-day Xcode re-sign cycle (task 0.3) is a timeline overhead — budget ~15 minutes every 7 days starting from the first device install.
- All property tests use `fast-check` with a minimum of 100 iterations each. `fast-check` is not installed; installing it needs the author's approval (Q14), so property-test tasks stay optional until then.
- Property test tag format: `// Feature: reap-eat-ios-app, Property N: <description>`. Properties 14 to 23 were added on 2026-11-22; older tasks that say "P5 (design)" and similar refer to the Correctness Properties in `design.md`.
- Requirement numbers (R1–R28) and screen IDs (S01–S14) in task descriptions refer to `requirements.md` and `design.md` respectively.
- The wording "packaging date" is retired in favour of "expiry date" (decision B9). Completed task 2.2 keeps its original text; the rename and migration are task 32.1.
- Open questions and UNKNOWN items (Q1 to Q29; the note was corrected on 2026-12-02) are listed at the end of `requirements.md`. Tasks that wait for an author decision say so: 14.1 (Q8, Q9), property tests (Q14), device checks (Q15).
- Full WCAG 2.1 AA verification (task 27.2) requires manual testing with assistive technologies alongside automated checks.
- Status sync 2026-11-26. Checks run from `ReapEat/` that day: `npx tsc --noEmit` exit 0, `npm run lint` exit 0, `npx jest --no-coverage` 382 tests in 27 suites passing. Tasks marked done: 32.1, 33.1, 33.2, 34.1, 35.1, 35.2, 36.1, 15.1, 14.3, 17.1, 17.2, 18.1, 18.2 and their required parents 32, 33, 34, 35, 36, 15, 17, 18. Everything is Jest-verified, and simulator-verified where the status note says so. Nothing is device-verified.
- Decisions 2026-11-26: no servings, no cooking time and no portion scaling in this version (14.1 deferred; Q8 and Q9 deferred); the S07 search cap stays at 3 names and 10 recipe lookups; `react-native-get-random-values` 2.1.0 was installed (exact version) because uuid v4 failed under Hermes, with the author's approval.
- Status sync 2026-11-30. Checks run from `ReapEat/` that day: `npx tsc --noEmit` exit 0, `npm run lint` exit 0, `npx jest --no-coverage` 848 tests in 42 suites passing. Newly marked done: 9.1, 9.2, 10.1, 11.1, 20.1, 20.2, 20.3, 21.1, 21.2, 37.1, 38.1, 39.1, 40.1, 40.2, 41.1 and their required parents 9, 10, 11, 20, 21, 38, 39, 40, 41. Parent 37 stays open. Nothing is device-verified; the new simulator runs used real native OCR on still photos, and their taps came from temporary tools.
- Tasks still open that the code partly covers: 5.1, 7.1, 7.3, 14.1, 16.1, 22.1 (see their status notes). Checkpoints 1, 6, 13, 19, 24 and 42 and task 28.2 are open; they were added to the Task Dependency Graph on 2026-12-02 (see the note below).
- Open author decisions that tasks wait for: Q3 (German date keywords, task 38), Q12 (fuzzy product names, task 39), German product names against the English recipe search (no translation exists), Q7 (TheMealDB release terms), Q14 (`fast-check`), Q15 (device and Xcode).
- Status sync 2026-12-02 (previous sync 2026-11-30). Checks run from `ReapEat/` that day: `npx tsc --noEmit` exit 0, `npm run lint` exit 0, `npx jest --no-coverage` 1030 tests in 55 suites passing. Newly marked done: 7.1, 12.2 (optional, tests exist), 26.2. Status notes added or changed: 0.2, 0.4, 1, 5.1, 7.3, 9.1, 10.1, 10.2, 12 (12.1 stays open: the \"Find recipes using this\" button is not built), 13, 16.1, 17.1 (batching), 22, 25.1, 28.1, 37.2, 37.3, 42. First physical-device evidence exists since 2026-12-01 and is AUTHOR-REPORTED; no agent observed the phone and no on-device recognition output was captured.
- Tasks still open that the code partly covers: 5.1, 7.3, 12.1, 14.1, 16.1, 22.1, 25.1.
- Open author decisions that tasks wait for: Q3 (German date keywords, task 38), Q12 (fuzzy product names, task 39), German product names against the English recipe search (Q16), Q7 (TheMealDB release terms), Q14 (`fast-check`), Q24 to Q28 (see `requirements.md`).
- Documentation sync 2026-12-02 (later the same day, after commit 70e2784). Checks run from `ReapEat/`: `npx tsc --noEmit` exit 0, `npm run lint` exit 0, `npx jest --no-coverage` 1123 tests in 60 suites passing (the sync above says 1030 in 55; it was taken before Saved recipes and the header polish). Newly marked done: 23.1 and its parent 23 (Jest + Simulator, see the note on 23.1). Notes added on 7.3 and 25.1 for the new Fridge header (Allergens pill, sun / moon toggle) and the "Follow my iPhone's light or dark setting" switch. Optional tasks (`*`) and the device-only tasks (0.2, 0.4, 10.2, 28.1, 37.3) stay open. The fix for the flaky SavedRecipes test used `waitFor` and `asyncUtilTimeout` 5000 in `SavedRecipes.test.tsx`, `Settings.test.tsx` and `HeaderControls.test.tsx`.
- Dependency graph fixed mechanically on 2026-12-02: the seven checkpoint tasks 1, 6, 13, 19, 24, 42 and 28.2 were added, each in a wave of its own, by inserting checkpoint waves into the old order and renumbering. The task waves keep their relative order. The old order was loose (for example 0.4 sits in wave 3 and many tasks do not strictly follow their dependencies), so the graph orders the work roughly and does not prove it. Regenerate it properly if tasks are re-planned.

## Task Dependency Graph

```json
{
  "waves": [
    {"id": 0, "tasks": ["0.2", "2.4", "2.5", "4.2", "5.1", "14.1", "32.1", "36.1", "37.1"]},
    {"id": 1, "tasks": ["5.2", "8.1", "14.2", "15.1", "32.2", "33.1", "37.2", "38.1", "39.1"]},
    {"id": 2, "tasks": ["7.2", "8.2", "10.1", "14.3", "15.2", "27.4", "33.2", "33.3", "34.1", "35.1", "37.3", "38.2", "39.2"]},
    {"id": 3, "tasks": ["0.4", "7.1", "8.3", "8.4", "9.1", "10.2", "12.1", "14.4", "14.5", "14.6", "26.2", "34.2"]},
    {"id": 4, "tasks": ["1"]},
    {"id": 5, "tasks": ["7.3", "9.2", "11.1", "12.2", "35.2"]},
    {"id": 6, "tasks": ["6"]},
    {"id": 7, "tasks": ["13"]},
    {"id": 8, "tasks": ["7.4", "11.2", "11.3", "11.4", "16.1", "31.1", "35.3", "40.1"]},
    {"id": 9, "tasks": ["16.2", "17.1", "25.1", "40.2", "41.1"]},
    {"id": 10, "tasks": ["17.2", "18.1", "25.2", "26.1", "27.1", "40.3", "41.2"]},
    {"id": 11, "tasks": ["42"]},
    {"id": 12, "tasks": ["18.2", "20.1", "23.1", "27.2", "29.1", "30.1"]},
    {"id": 13, "tasks": ["19"]},
    {"id": 14, "tasks": ["20.2", "21.1", "23.2", "26.3", "29.2"]},
    {"id": 15, "tasks": ["20.3", "21.2", "22.1", "26.4"]},
    {"id": 16, "tasks": ["24"]},
    {"id": 17, "tasks": ["22.2", "27.3", "28.1"]},
    {"id": 18, "tasks": ["28.2"]},
    {"id": 19, "tasks": ["S1"]},
    {"id": 20, "tasks": ["43", "50", "59", "67"]},
    {"id": 21, "tasks": ["44", "45", "51", "52", "54", "57", "60"]},
    {"id": 22, "tasks": ["46", "53", "55", "61", "70"]},
    {"id": 23, "tasks": ["47", "56", "62", "64", "71"]},
    {"id": 24, "tasks": ["48", "63", "65", "72", "BARCODE-01"]},
    {"id": 25, "tasks": ["49", "58", "66", "68"]},
    {"id": 26, "tasks": ["69"]},
    {"id": 27, "tasks": ["73"]},
    {"id": 28, "tasks": ["74", "75"]},
    {"id": 29, "tasks": ["76"]}
  ]
}
```
