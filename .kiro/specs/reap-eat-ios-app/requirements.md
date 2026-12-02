# Requirements Document

## Introduction

Reap & Eat is an English-language iOS cooking app designed for students with limited time and food budgets. The app helps users decide what to cook from ingredients they already have, prioritising items whose expiry date is approaching. Users photograph their fridge or products to populate an ingredient inventory, discover real online recipes that match what they have, and confirm usage to update stock. A friendly ghost mascot and a vintage watercolour kitchen aesthetic (day/night themes) define the visual identity. All user data — inventory, saved recipes, preferences — is stored locally on the device. No account registration is required.

Application code exists only in part (see KIRO-HANDOFF.md for the current state). This requirements document covers the full scope for the initial working test build (target: 27 November 2026) and identifies open technical questions that must be answered before implementation begins.

---

## Glossary

- **App**: The Reap & Eat iOS application.
- **Inventory**: The user's local collection of ingredients, each with a name, quantity, unit and optional Expiry_Date, Manufacture_Date and date type.
- **Ingredient**: A single item in the Inventory with a name, a quantity, a unit, an optional Expiry_Date, an optional Manufacture_Date and a date type (Use by / Best before / Unknown). The date type describes the Expiry_Date only.
- **Recognition_Draft**: The unconfirmed list of ingredients produced by the photo recognition service before the user reviews and saves it.
- **Recipe**: A cooking instruction set retrieved from an online source or stored locally as a demo, with a title, ingredient list with quantities, steps, serving count and a source attribution.
- **Missing_Count**: The number of distinct ingredient positions in a Recipe that the Inventory cannot satisfy at the required quantity after portion scaling, where a quantity shortfall for any ingredient counts as exactly one position regardless of how many units are missing.
- **Threshold_N**: The user-configured maximum Missing_Count a Recipe may have to appear in Recipe results.
- **Allergy_Filter**: The user's list of specific allergens that must not appear in a Recipe's known ingredient composition.
- **Pantry_Rule**: The user-configured toggle in Settings (S12) that determines whether cooking oil, salt, pepper and common seasonings are assumed to always be available. **Resolved: user-configured toggle.** When enabled, pantry staples are excluded from Missing_Count. When disabled, they must be in the Inventory. Default: enabled.
- **Near_Date_Threshold**: The number of days before an expiry date at which the costumed ghost mascot appears above an Ingredient card. **Resolved: 2 days for "Use by" dates; 3 days for "Best before" dates.** Ingredients with no date (Unknown) never trigger the costumed ghost.
- **Ghost**: The ivory/blue-white friendly ghost mascot with an apron pocket, rosy cheeks and tiny eyes. It appears in a normal welcoming state and in a near-date costumed state (hooded cape, miniature scythe, playful dress-up look — never implying food safety assessment).
- **Day_Theme**: The light visual theme: buttercream background, honey wood, pumpkin accent colour, daylight window in the kitchen illustration.
- **Night_Theme**: The dark visual theme: same room geometry and navigation as Day_Theme; crescent moon and stars outside the window; amber lamp; cocoa/plum content surfaces; cream text; apricot date tags.
- **Sample_Fridge**: A set of clearly labelled demo ingredients bundled with the App for the Welcome screen. It is kept separate from the user's Inventory at all times.
- **Saved_Recipes**: The user's local collection of Recipes explicitly saved within the App.
- **Stack**: The chosen development technology. **Resolved: React Native** (author background is JavaScript/TypeScript; iOS-native modules available via react-native-vision-camera and react-native-vision; requires Xcode for iOS builds).
- **Vision_Framework**: Apple's on-device computer vision framework. In the React Native stack, accessed via the `react-native-vision-camera` plugin with a compatible ML Kit or Core ML model.
- **RecipeProvider**: TheMealDB public API (free tier, no API key required, key `"1"` embedded in URL). Provides ingredient-based search, full cooking steps, and images. ~300+ recipes. Primary provider for MVP.
- **FreeProvisioning**: Xcode's mechanism for installing apps on personal devices using a free Apple ID without an Apple Developer Program membership. Builds expire after 7 days and must be re-signed via Xcode. Used for the 27 November test build target.
- **Source_Attribution**: The original URL and website name linked alongside every Recipe retrieved from an online provider.
- **Expiry_Date**: The printed Use by or Best before date of an Ingredient. This replaces the earlier term "packaging date" wherever that term meant the printed Use by or Best before date. It is stored together with a date type (Use by / Best before / Unknown). An Expiry_Date never certifies that food is safe.
- **Manufacture_Date**: The production date printed on a package. It is stored in its own field, is shown separately from the Expiry_Date, and never determines or replaces the Expiry_Date.
- **Ingredient_Lot**: One stored Ingredient record with its own stable id. Two packages of the same product with different Expiry_Dates are two Ingredient_Lots.
- **Product_Draft**: The editable, unsaved result of scanning one package: name, quantity, unit, date type, Expiry_Date and optional Manufacture_Date. It is produced by recognition and changes the Inventory only after the user confirms it.
- **Selected_Ingredients**: The set of Ingredient_Lots the user has chosen on the Cook tab as the products to cook with. Selecting a lot never changes the Inventory.
- **Scan_Result**: The captured photo of a package together with the recognised text and, after the user confirms, the matched Ingredient_Lot.
- **Date_Parser**: The component that reads date text recognised from a photo and returns either date candidates or an ambiguity result. It never silently picks one reading of an ambiguous date.
- **Date_Ambiguity**: A Date_Parser result stating that the recognised date text has more than one valid reading, a two-digit year, several dates, or cannot be read.
- **Product_Matcher**: The component that compares a Product_Draft or Scan_Result with the Inventory and returns no match, one candidate or several candidates.
- **Expired_Use_By_Lot**: An Ingredient_Lot whose date type is Use by and whose Expiry_Date is earlier than the current local calendar day.
- **Passed_Best_Before_Lot**: An Ingredient_Lot whose date type is Best before and whose Expiry_Date is earlier than the current local calendar day.
- **Date_Rules_Module**: The single pure module (`src/domain/nearDate.ts`, extended) that decides near-date, passed-date and matching-exclusion states. The Fridge screen, the Cook tab and the Scan_Result all call it.
- **Evidence_Level**: The highest verification a check has reached: Jest (automated, mocks), Simulator (iOS simulator run), or Physical iPhone. A result is never reported at a higher level than it reached.

---

## Decisions and Resolved Questions

The following questions were open at the start of requirements. All have been answered by the author and verified with current technical sources (6 November 2026). These decisions are now binding for the design and task phases.

### B1 — Photo recognition service — SELECTED, FEASIBILITY PENDING

> **Status correction (2026-11-19):** earlier marked "RESOLVED". Basis for the change: `ReapEat/docs/feasibility/vision-ocr-result.md` is still PENDING; no OCR code exists (`FeasibilityVisionScreen.tsx` only captures a photo and shows its path); no device run has been recorded. The approach is selected, not proven. Requirement 17 (A13) still gates the recognition flow.

**Decision: Apple Vision framework (on-device), camera through `react-native-vision-camera`; text recognition needs a native module that is not written yet.**

Rationale: Zero cost, works offline, privacy-preserving, intended to run on the author's iPhone 17 (iOS 27.0.1, author-reported) and iPhone 18 (OS version unverified). Vision framework's `VNRecognizeTextRequest` handles OCR for product label text; `VNClassifyImageRequest` handles food object classification. No API key, no usage limits, no network dependency.

**Required before implementation:** Exercise `VNRecognizeTextRequest` with at least one real product photo on a physical device and record the result (A13). Do not declare feasible without this evidence.

Alternative on standby: Google Cloud Vision free tier (1,000 req/month) — activate only if on-device coverage proves insufficient for MVP.

### B2 — Online recipe provider ✅ RESOLVED

**Decision: TheMealDB public API, free tier (API key `"1"`, no registration required).**

TheMealDB provides ingredient-based search (`/filter.php?i=ingredient`), full cooking steps, recipe images, and source attribution. Feasibility was confirmed by two live requests (`ReapEat/docs/feasibility/themealdb-result.md`).

**Unverified or known limits (status correction 2026-11-19):** earlier text said "no usage caps", "~300+ recipes" and "terms permit free use". None of this was verified. Rate limits and catalogue size are unknown (secondary sources say about 300 and over 600). TheMealDB's own documentation describes the free test key as suited to development and educational use and a paid supporter key as the route for production, so a public store release may not be EUR 0; check the current terms before publication. The API returns no servings, cooking time, allergens or nutrition, and ingredient measures are free text such as "3 tbsp" or "Bunch".

Limitation: search is by a single main ingredient; multi-ingredient matching is done client-side by filtering returned results against the full Inventory. This is acceptable for MVP.

**Required before implementation:** Exercise `/filter.php?i=spinach` and `/lookup.php?i=<id>` with a real query and record the response (A13). Do not declare feasible without this evidence.

Spoonacular (150 req/day free, credit card required) remains available as a secondary option if TheMealDB coverage proves insufficient.

### B3 — Minimum iOS version and device compatibility — PARTLY OPEN

**Current setting: iOS 18.0** (`platform :ios, '18.0'` in the Podfile and `IPHONEOS_DEPLOYMENT_TARGET = 18.0` in the Xcode project).

Findings and status (2026-11-19):
- The iOS 18 target was chosen because the iPhone XR stops at iOS 18.7.x. On 2026-11-10 the author replaced the iPhone XR with an iPhone 17 (author-reported iOS 27.0.1). No iOS 18-only device remains, so iOS 18 is now a compatibility margin, not a requirement. Keep it or raise it: **OPEN, author decision**.
- iPhone 18: author-reported device. Its iOS version is **not verified**. The Apple iOS 27 compatibility page retrieved on 2026-11-06 lists iPhone 18 Pro and Pro Max but not a standard iPhone 18, so the exact model needs confirmation.
- Installed Xcode 26.6 contains only the iOS 26.5 SDK. Whether it can install a build on a device running iOS 27.0.1 is **UNVERIFIED** and is a likely blocker. An Xcode update may be required.

### B4 — App Store / TestFlight signing cost ✅ RESOLVED

**Decision: Use Xcode Free Provisioning for the 27 November test build. App Store and TestFlight are a post-MVP milestone.**

Author confirmed: no existing Apple Developer Program account ($99/year). Free provisioning via a free Apple ID in Xcode allows direct device installation on personal devices. Limitation: build expires every 7 days and must be re-signed via Xcode cable connection.

Consequence: the 27 November target is achievable via direct Xcode install on both author devices. TestFlight/App Store require a separate $99 purchase before that milestone can proceed.

### B5 — Pantry staples rule ✅ RESOLVED

**Decision: User-configured toggle in Settings (S12). Default: enabled (staples assumed available).**

When the toggle is ON: cooking oil, salt, pepper and common seasonings are excluded from Missing_Count and never appear as missing ingredients. When OFF: they must be explicitly present in the Inventory like any other ingredient. The current state of the toggle is visible on S12 and on S06 (Cook Preferences).

### B6 — Allergy filter inclusion policy for unknown composition ✅ RESOLVED

**Decision: Mark and include — recipes with incomplete allergen data are shown with a persistent warning banner; the user decides.**

When a recipe ingredient has unknown allergen composition:
- The recipe is included in results.
- A persistent banner appears on the recipe card: "⚠ Allergen info incomplete".
- On the Recipe Detail screen (S08), the specific ingredient is marked "⚠ Allergen status unknown".
- The app never describes any result as guaranteed allergy-safe.
- The user can opt out of seeing these recipes via a Settings toggle (future enhancement, not required for MVP).

### B7 — Near-date ghost trigger threshold ✅ RESOLVED

**Decision: Costumed ghost appears when expiry date is within 2 days for "Use by" or within 3 days for "Best before".**

- "Use by" date ≤ 2 days away → costumed ghost above card.
- "Best before" date ≤ 3 days away → costumed ghost above card.
- Unknown date type → no costumed ghost (never invent urgency).
- Unparseable date → treated as Unknown, no costumed ghost.

### B8 — iOS development stack ✅ RESOLVED

**Decision: React Native (TypeScript).**

Author background: JavaScript. React Native allows leveraging existing JS/TS knowledge while building a native iOS app. Key libraries: `react-native-vision-camera` (camera + ML Kit integration), `@react-native-async-storage/async-storage` or SQLite (`react-native-sqlite-storage`) for local persistence, React Navigation for routing. Requires Xcode for iOS builds and device signing.

Trade-off acknowledged: Vision framework access is through a bridge (react-native-vision-camera plugin) rather than native Swift, adding a thin integration layer. This is acceptable for MVP given the author's JS background. If on-device ML coverage proves insufficient, the adapter pattern in the architecture allows swapping to a Swift native module without changing the rest of the app.

> **Update (2026-11-22):** the "thin bridge" assumption above does not hold for text recognition. `react-native-vision-camera` 4.7.3 provides camera capture, not text recognition, so a native Swift module around `VNRecognizeTextRequest` has to be written (see requirement 17 and Part B of `tasks.md`). The decision itself (Apple Vision, on device) is unchanged.

> **Note (2026-11-30):** no written comparison of React Native against Expo existed when B8 was made, and none exists now (open question Q22). Expo Go cannot run this app because it needs custom native code (a Swift text-recognition module, SQLite, the camera). The decision stays React Native; nothing more is claimed here.

### Decisions added on 2026-11-22 (B9 to B11)

These extend the decisions above. They were written in the spec update of 2026-11-22 from the author's confirmed flow (`docs/CONFIRMED-FLOW-2026-11-22.md`). They do not change B1 to B8. The author can reverse any of them.

**B9 — Expiry date versus manufacture date.** The Ingredient stores an Expiry_Date (with a date type) and, separately, an optional Manufacture_Date. A Manufacture_Date alone never produces an Expiry_Date, and the App never derives an expiry from shelf-life or storage information. The wording "packaging date" is retired; it meant the Expiry_Date.

**B10 — Passed dates and recipe matching.** An Expired_Use_By_Lot is excluded from recipe matching, cannot be selected for cooking, and is shown separately with the text "Use by date has passed". A Passed_Best_Before_Lot stays selectable and shows a warning "Best before date has passed. Check the product yourself." A lot with an unknown date stays selectable. The App never states or implies that any of these foods is safe or unsafe. The ghost rule of requirement 4.7 (ghost stays, text "Date has passed") is unchanged.

**B11 — Camera scope of the first release.** One packaged product per scan, with readable label text. The costumed Ghost appears on the captured photo (Scan_Result) after the user confirms the matched product. Live video tracking, several products in one frame, and unpackaged produce are out of scope (see "Out of Scope" at the end of this document).

---

## Requirements

### Requirement 1: First Launch and Sample Fridge (MANDATORY)

**User Story:** As a first-time user, I want to see a clearly labelled example fridge when I open the App for the first time, so that I can explore the interface without needing to add my own ingredients immediately.

#### Acceptance Criteria

1. WHEN the App is launched for the first time on a device, THE App SHALL display the Welcome screen (S01) with a labelled sample fridge option and an option to add real ingredients.
2. IF the App has been launched before on the same device, THEN THE App SHALL skip the Welcome screen and navigate directly to the Fridge screen (S02).
3. WHEN the user selects the sample fridge option on S01, THE App SHALL populate the Fridge screen (S02) with the Sample_Fridge data, and all Ingredient cards SHALL display a persistent visible label reading "Sample" or "Demo" for the duration of the sample session.
4. WHEN the user initiates the transition from the Sample_Fridge to their real Inventory, THE App SHALL display a confirmation action and, upon confirmation, display an empty real Inventory without copying any Sample_Fridge items.
5. THE App SHALL request camera or photo library permissions only at the moment the user explicitly initiates a photo action; THE App SHALL not request these permissions on launch, on the Welcome screen, or before any photo action is triggered.
6. IF the user denies camera or photo library permission before a photo action, THEN THE App SHALL continue to display the Welcome screen or Fridge screen without degrading non-photo functionality.

*Decision 2026-11-19 (criterion 4): for now the app returns from the sample fridge to the real one without a confirmation, because nothing is copied or saved. Revisit when the Welcome screen (S01) is built.*

---

### Requirement 2: Photo Recognition Draft Flow (MANDATORY)

**User Story:** As a user, I want to photograph my fridge or product labels and receive an editable draft ingredient list, so that I can quickly populate my inventory without typing everything manually.

#### Acceptance Criteria

1. WHEN the user initiates a photo action from the Fridge screen (S02), THE App SHALL present the Add Photo screen (S03) with camera capture and photo library options.
2. WHEN the user submits a photo for recognition, THE App SHALL display a recognition-in-progress state and then present the Recognition_Draft on the Review Recognition screen (S04) before any Inventory change occurs.
3. WHEN the recognition service returns results, THE App SHALL present each recognised item with an editable name, quantity, unit, date type, Expiry_Date field and Manufacture_Date field (see requirements 21 to 23 for the camera flow).
4. WHEN the user saves the Recognition_Draft on S04, THE App SHALL add only the confirmed items to the Inventory.
5. WHEN the user cancels or navigates away from S04 without saving, THE App SHALL leave the Inventory unchanged.
6. IF the recognition service returns no detectable products, THEN THE App SHALL display an explicit failure message on S03 and offer the manual entry alternative.
7. IF the recognition service fails due to a network or processing error, THEN THE App SHALL display a descriptive error message and offer a retry option without altering the Inventory.
8. WHEN a photo contains no visible expiry date, THE App SHALL not fabricate or infer a date; THE App SHALL leave the date field empty and allow the user to save the item with an unknown date.
9. IF the user denies camera permission, THEN THE App SHALL display a clear explanation and a recovery path to Settings, and offer the photo library alternative if available.
10. THE App SHALL exercise the chosen recognition approach with at least one real product photo under documented no-cost limits and record the result before declaring the integration feasible (A13).

---

### Requirement 3: Inventory Management (MANDATORY)

**User Story:** As a user, I want to view, edit and remove my ingredients so that my fridge reflects what I actually have.

#### Acceptance Criteria

1. THE App SHALL display the user's Inventory on the Fridge screen (S02) as a list of Ingredient cards showing name, quantity, unit and Expiry_Date with date type.
2. WHEN the user taps an Ingredient card, THE App SHALL navigate to the Ingredient Detail screen (S05) showing the full name, quantity, unit, Expiry_Date, date type and Manufacture_Date.
3. WHEN the user saves changes on S05, THE App SHALL update the Inventory with the new values.
4. WHEN the user removes an Ingredient on S05, THE App SHALL offer a recoverable deletion (undo within the same session or a confirmation sheet) before permanently removing the item.
5. IF the Inventory is empty, THEN THE App SHALL display an empty-state prompt on S02 with options to add a photo or try the Sample_Fridge.
6. WHEN the user saves an Ingredient with no expiry date, THE App SHALL store the date type as Unknown and display it as such, without substituting an invented date.
7. WHERE the full manual inventory editor is available, THE App SHALL allow editing of name, quantity, unit, Expiry_Date, date type and Manufacture_Date for any Ingredient already in the Inventory.

*Note: The full manual inventory editor (editing existing items beyond the recognition review flow) is desired but not release-blocking. Minimal correction during recognition review (S04) and the Ingredient Detail screen (S05) are mandatory.*
> **Implementation note 2026-12-02 (criteria 2, 3, 4).** S05 is built (`IngredientDetailScreen`). Tapping a REAL Fridge card opens it; sample cards are not editable. Save updates the same id (a double tap writes once). Remove asks for confirmation ("This cannot be undone") and has NO undo; that is the confirmation-sheet alternative that criterion 4 allows. Unsaved edits ask before leaving. Verified in Jest and on the simulator with real SQLite (temporary driver for the taps). Not built: the "Find recipes using this" button (task 12.1 stays open). Not checked on a phone.

---

### Requirement 4: Near-Date Ghost Mascot (MANDATORY)

**User Story:** As a user, I want to see a visual cue on ingredients that are close to their expiry date, so that I can prioritise using them.

#### Acceptance Criteria

1. WHEN an Ingredient's expiry date is within 2 days (for "Use by") or within 3 days (for "Best before"), THE App SHALL display the costumed Ghost directly above the Ingredient card on S02 (author decision 2026-11-19, matching design/approved-day-night.png), without covering the card's text or controls.
2. WHEN an Ingredient has no expiry date (date type is Unknown), THE App SHALL not display the costumed Ghost for that Ingredient.
3. THE App SHALL display the costumed Ghost in a position that does not obscure the expiry date, quantity, or any interactive control on the Ingredient card.
4. THE App SHALL provide a still image (non-animated) alternative for the Ghost that satisfies reduced-motion display preferences.
5. THE App SHALL never present the costumed Ghost as an indicator of food safety or proven spoilage.
6. THE App SHALL distinguish between "Use by" and "Best before" date types in Ghost display logic, applying a 2-day threshold for "Use by" dates and a 3-day threshold for "Best before" dates.
7. WHEN an Ingredient's expiry date has already passed, THE App SHALL keep the costumed Ghost and SHALL show the visible text "Date has passed" on the card; THE App SHALL NOT state or imply that the food is spoiled or unsafe (author decision 2026-11-19).

---

### Requirement 5: Cook Preferences and Recipe Matching (MANDATORY)

**User Story:** As a user, I want to specify my available time, desired servings and maximum missing ingredient count so that I only see recipes I can realistically make.

#### Acceptance Criteria

1. WHEN the user opens the Cook Preferences screen (S06), THE App SHALL present fields for available cooking time, desired serving count and Threshold_N.
2. THE App SHALL support Threshold_N = 0 as a valid strict-mode value that excludes any Recipe with a Missing_Count greater than zero.
3. WHEN the user confirms preferences on S06, THE App SHALL scale each candidate Recipe to the requested serving count before computing the Missing_Count.
4. WHEN portion scaling is applied, THE App SHALL recompute ingredient quantities and the Missing_Count before displaying results on the Recipe Results screen (S07).
5. IF the Inventory is empty when the user reaches S06, THEN THE App SHALL display a message indicating no recipes can be matched and offer to add ingredients.
6. THE App SHALL apply the Pantry_Rule user toggle: WHEN the toggle is enabled, cooking oil, salt, pepper and common seasonings SHALL be excluded from Missing_Count calculations; WHEN the toggle is disabled, these items SHALL be treated as regular Inventory ingredients. The toggle state SHALL be visible on S12 and on S06.
7. WHEN a Recipe requires 3 units of an Ingredient and the Inventory contains 1 unit, THE App SHALL count that as exactly one missing position and display a shortfall of 2 units.

> **Version note 2026-11-26.** The first version shows no serving count, no cooking time and no scaling. The criteria of this requirement about servings, time and scaling (1 for the time and serving fields, 3 and 4) are deferred, not deleted. Criteria 2, 5, 6 and 7 apply unchanged. See Q8 and Q9.

---

### Requirement 6: Allergy Filtering (MANDATORY)

**User Story:** As a user, I want to configure specific allergens so that recipes containing those allergens are never silently shown to me.

#### Acceptance Criteria

1. WHEN the user configures allergens on the Settings screen (S12), THE App SHALL store the Allergy_Filter locally and apply it to all subsequent recipe queries.
2. THE App SHALL never automatically relax or disable the Allergy_Filter to obtain more results.
3. THE App SHALL never describe a Recipe result as guaranteed allergy-safe regardless of the Allergy_Filter state.
4. WHEN a Recipe contains an ingredient whose allergen composition is incomplete or unknown, THE App SHALL include that Recipe in results and SHALL display a persistent banner on the recipe card stating "⚠ Allergen info incomplete"; on the Recipe Detail screen, THE App SHALL mark the specific ingredient with "⚠ Allergen status unknown".
5. WHEN no recipes match due to allergy constraints, THE App SHALL inform the user and offer to adjust preferences; THE App SHALL not silently relax the Allergy_Filter.

---

### Requirement 7: Real Online Recipe Discovery (MANDATORY)

**User Story:** As a user, I want to discover real recipes from online sources based on my ingredients, so that I get credible, varied cooking ideas rather than a fixed local list.

#### Acceptance Criteria

1. WHEN the user initiates a recipe search, THE App SHALL query TheMealDB's public API using the Selected_Ingredients as input (or all non-excluded Inventory ingredients when none are selected), performing client-side multi-ingredient filtering on the returned results; requirement 28 defines the selection rules.
2. WHEN results are returned, THE App SHALL display each Recipe with a title, image, cooking time, serving count, Missing_Count, exact ingredient shortfalls and a Source_Attribution linking to the original online source.
3. IF the recipe provider returns no results matching the current preferences and Inventory, THEN THE App SHALL display an explicit no-results state and offer the user options to adjust time, serving count or Threshold_N.
4. IF the network is unavailable when a recipe search is attempted, THEN THE App SHALL display a network error state, preserve local Inventory and Saved_Recipes unchanged, and offer a retry option.
5. THE App SHALL never report a recipe search as successful when the online query did not complete.
6. THE App SHALL exercise the chosen recipe provider with a real ingredient query under documented no-cost limits and record the result before declaring the integration feasible (A13).
7. WHEN displaying demo or locally cached Recipes that were not retrieved from an online search in the current session, THE App SHALL label them visibly as demo or cached content.
8. THE App SHALL follow the chosen provider's terms of service and attribution requirements for every displayed Recipe.

> **Version note 2026-11-26.** Criterion 2 is deferred in its parts about cooking time and serving count: the first version shows title, image, Missing_Count, missing items and the Source_Attribution, and no time or serving count. Criterion 3 is deferred in its offer to adjust time or serving count: the first version suggests raising Threshold_N only. The deferred parts are not deleted.

---

### Requirement 8: Recipe Detail and Scaling (MANDATORY)

> **Version note 2026-11-26.** The first version shows no serving count, no cooking time and no scaling. Criteria 1 (time and serving count) and 2 (serving change and recomputation) are deferred, not deleted. Recipes are shown as written by the source.

**User Story:** As a user, I want to see full recipe details and adjust serving counts so that I can decide whether to cook a recipe with what I have.

#### Acceptance Criteria

1. WHEN the user opens the Recipe Detail screen (S08), THE App SHALL display the recipe image, title, cooking time, serving count, a summary of why the recipe was suggested, available ingredient quantities, missing ingredient quantities with shortfalls, and the Source_Attribution.
2. WHEN the user changes the serving count on S08, THE App SHALL recompute all ingredient quantities and the Missing_Count and display the updated values before the user takes any further action.
3. WHEN the user saves a Recipe on S08, THE App SHALL add it to the user's local Saved_Recipes collection.
4. IF allergen information for a Recipe ingredient is absent, THEN THE App SHALL mark that ingredient's allergen status as unknown; THE App SHALL not display zero or imply the ingredient is allergen-free.
5. WHERE nutritional information is available from the recipe provider with verifiable sourcing, THE App SHALL display energy, protein, fat and carbohydrate estimates per serving with a source label.
6. WHERE nutritional information is unavailable or unverified, THE App SHALL not display nutritional estimates and SHALL not substitute zero values for absent data.

---

### Requirement 9: Cooking Steps (MANDATORY)

**User Story:** As a user, I want to follow step-by-step cooking instructions on a clear full-screen view so that I can cook without constantly referring back to the recipe overview.

#### Acceptance Criteria

1. WHEN the user starts cooking from S08, THE App SHALL present the Cooking screen (S09) with the first step displayed in large, readable text.
2. THE App SHALL display the current step number and total step count on S09.
3. WHEN the user navigates between steps, THE App SHALL display the correct step content without requiring a network request.
4. WHEN the user reaches the final step and confirms completion, THE App SHALL navigate to the Confirm Usage screen (S10).
5. WHILE a cooking session is active within the same app session, THE App SHALL allow the user to resume the session at the step they left if they navigate away and return.
6. THE App SHALL not mandate animations during step transitions; step navigation must function without motion.

---

### Requirement 10: Inventory Deduction After Cooking (MANDATORY)

**User Story:** As a user, I want to confirm exactly how much of each ingredient I used after cooking so that my inventory stays accurate.

#### Acceptance Criteria

1. WHEN the user arrives at the Confirm Usage screen (S10), THE App SHALL display an editable list of the amounts to be deducted from the Inventory, pre-filled with the recipe quantities used for the matched serving count.
2. WHEN the user edits a deduction amount on S10, THE App SHALL validate that the adjusted amount does not exceed the Inventory quantity for that Ingredient.
3. WHEN the user confirms deduction on S10, THE App SHALL deduct each listed amount from the corresponding Inventory quantity exactly once.
4. IF the user submits the same cooking confirmation event a second time, THEN THE App SHALL detect the duplicate and not subtract the amounts a second time.
5. WHEN the user selects "keep unchanged" on S10, THE App SHALL leave all Inventory quantities unmodified.
6. WHEN 50 g is deducted from an Ingredient with 100 g in stock, THE App SHALL set the Inventory quantity for that Ingredient to 50 g.

---

### Requirement 11: Post-Cooking Celebration and Ghost State (MANDATORY)

**User Story:** As a user, I want a positive, shame-free acknowledgement after I finish cooking so that using the app feels rewarding rather than stressful.

#### Acceptance Criteria

1. WHEN the user confirms usage on S10, THE App SHALL display a celebration state featuring the Ghost in a joyful pose with encouraging copy such as "A little kitchen magic."
2. THE App SHALL not use punitive messaging, streak penalties or guilt-based language in the celebration or any post-cooking state.
3. THE App SHALL provide a still image alternative for the celebration Ghost animation that satisfies reduced-motion display preferences.
4. WHEN the celebration is dismissed, THE App SHALL return the user to the updated Fridge screen (S02).

---

### Requirement 12: Saved Recipes (MANDATORY)

**User Story:** As a user, I want to access my saved recipes even when I am offline so that I can refer to them without a network connection.

#### Acceptance Criteria

1. THE App SHALL store Saved_Recipes in the local device storage so they are accessible without a network connection.
2. WHEN the user opens the Saved Recipes screen (S11), THE App SHALL display all locally stored Saved_Recipes with title, source and cooking time.
3. WHEN the user opens a saved Recipe on S11, THE App SHALL recompute the ingredient match against the current Inventory and display the updated matching state.
4. WHEN the user unsaves a Recipe on S11, THE App SHALL remove it from the Saved_Recipes collection.
5. IF the Saved_Recipes collection is empty, THEN THE App SHALL display an empty-state message on S11.
> **Implementation note 2026-12-02.** Built and verified at Jest and on the simulator with real SQLite (`SavedRecipesService`, `SavedRecipesScreen`, `.kiro/reports/screenshots-saved-2026-12-02/`). Criterion 2 is met without cooking time (no time in this version, author decision 2026-11-26). Criterion 4 is a "Remove" button with a confirmation. Criterion 1 offline behaviour is proven in Jest only (the simulator Mac had a network). Not checked: the phone, VoiceOver, the largest text sizes.

---

### Requirement 13: Local Data Persistence (MANDATORY)

**User Story:** As a user, I want my inventory, saved recipes and allergy settings to survive app restarts without requiring an account, so that my data is always available on my device.

#### Acceptance Criteria

1. WHEN the App is restarted after a normal session, THE App SHALL restore the Inventory, Saved_Recipes and Allergy_Filter from local storage exactly as they were when the App was last closed.
2. THE App SHALL not require account registration or network access to read or write local data.
3. THE App SHALL store all user data exclusively on the local device; THE App SHALL not transmit Inventory or personal preference data to a remote server without explicit user consent and a documented data-use explanation available in Settings (S12).

---

### Requirement 14: Day / Night Visual Themes (MANDATORY)

**User Story:** As a user, I want Light and Dark themes (with a System auto option) that apply consistently across the whole app so that the interface is comfortable in any lighting condition.

#### Acceptance Criteria

1. WHEN the user selects Light, Dark or System appearance in Settings (S12), THE App SHALL apply the corresponding theme to all screens immediately.
2. THE App SHALL render the Day_Theme and Night_Theme using the same navigation structure, room geometry and screen layout; only colours, illustrations and surface tones shall differ between themes.
3. WHILE the Night_Theme is active, THE App SHALL apply dark cocoa/plum content surfaces, cream text and apricot date tags to ingredient cards and recipe content areas.
4. THE App SHALL ensure that ingredient dates, quantities, labels and interactive controls are readable at the system's largest accessibility text size in both themes on the supported physical devices.
5. THE App SHALL ensure that the kitchen illustration crops responsively on smaller screens without cropping any interactive control.
6. THE App SHALL reduce decorative illustration density on screens where content is dense, to preserve readability.
7. THE App SHALL comply with WCAG 2.1 AA contrast ratios for all text and interactive controls in both themes.

*Note: Full WCAG compliance requires manual testing with assistive technologies and expert accessibility review.*
> **Implementation note 2026-12-02 (criterion 1, updated after commit 70e2784).** Criterion 1 is met in a different shape than written. The choice is no longer a Light / Dark / System control inside Settings. The Fridge header has a sun / moon toggle (icons drawn by us) that sets Light or Dark by hand and applies at once. Settings ("Allergens and settings") holds one switch, "Follow my iPhone's light or dark setting": on means System (the default, follows the iPhone), off keeps the mode that is showing. Tapping the header toggle turns the switch off. The three stored values are still `light`, `dark` and `system`. Evidence: Jest and simulator (`screenshots-header-2026-12-02`, toggle via a temporary driver, no real tap). Not checked: the phone, VoiceOver, the legibility of the toggle over the art on a phone. Contrast of the newer warning, notice and placeholder colours and 3:1 non-text contrast are not measured (Q17).

---

### Requirement 15: Offline Resilience and Failure States (MANDATORY)

**User Story:** As a user, I want the app to behave predictably when there is no network connection, so that I never lose local data and I always know what failed.

#### Acceptance Criteria

1. WHEN a network request fails for any reason, THE App SHALL display a descriptive error message identifying what failed and offer a retry option.
2. WHILE the device is offline, THE App SHALL keep the local Inventory and Saved_Recipes accessible and unmodified.
3. THE App SHALL never display a success state for a recognition or recipe search operation that did not complete successfully.
4. IF a recipe source link is unavailable offline, THEN THE App SHALL indicate that the link requires a network connection without hiding the link entirely.

---

### Requirement 16: Settings and Allergy Configuration (MANDATORY)

**User Story:** As a user, I want a dedicated Settings screen where I can manage my allergies, choose my theme and understand how my data is used.

#### Acceptance Criteria

1. THE App SHALL provide a Settings screen (S12) accessible from a header control on the Fridge screen.
2. THE App SHALL allow the user to add, view and remove specific allergens from the Allergy_Filter on S12.
3. THE App SHALL display appearance options — Light, Dark, System — on S12 and apply the selection immediately.
4. THE App SHALL display a plain-language explanation of local data storage on S12, confirming that no data is sent to a remote server.
5. THE App SHALL display a Pantry_Rule toggle on S12 labelled "Assume basic pantry staples (oil, salt, pepper)" with default state ON.
6. THE App SHALL display the unknown-composition inclusion policy on S12 as: "Show recipes with incomplete allergen info (marked with a warning)".
> **Implementation note 2026-12-02 (updated after commit 70e2784).** The first Settings version (`SettingsScreen`, titled "Allergens and settings", opened by the "Allergens" pill in the Fridge header at the allergens section; the earlier text button "Settings" was replaced) covers criteria 1 to 5 and 7 in part. Criterion 3 is met by the switch "Follow my iPhone's light or dark setting" plus the sun / moon toggle in the Fridge header instead of a three-way control. Built: allergens as 14 EU toggles plus one custom field (lower-case keys in `allergyFilter`), the appearance switch, the pantry toggle (default on, staples listed from `PANTRY_STAPLE_NAMES`), an "About your data" text, and two always-visible honesty texts ("never says a recipe is allergy-safe"; "TheMealDB ... provides no allergen data, so this filter cannot remove any recipe yet"). NOT built: criterion 6 (the composition-policy row), the ghost beside the version, a real settings icon, the time and servings defaults (deferred). Verified in Jest and on the simulator only.

---

### Requirement 17: Feasibility Verification Before Implementation (MANDATORY)

**User Story:** As the project owner, I want confirmed real-world evidence that photo recognition and online recipe discovery work under a EUR 0 constraint before any dependent feature is built, so that the implementation does not depend on unverified assumptions.

#### Acceptance Criteria

1. BEFORE implementing the photo recognition flow, THE App SHALL have been tested with at least one real product photo using the chosen recognition approach, and the result SHALL be documented (A13).
2. BEFORE implementing the online recipe discovery flow, THE App SHALL have been tested with at least one real ingredient query to the chosen recipe provider, and the result SHALL be documented (A13).
3. IF either feasibility test fails under the EUR 0 constraint, THEN THE development plan SHALL be revised with an explicit alternative before proceeding; silent substitution with mock data SHALL not be accepted as a solution.

---

### Requirement 18: Working Test Build on Real Devices (MANDATORY)

**User Story:** As the project owner, I want a working test build installed on real supported devices by the target date so that the app can be evaluated as a functioning product, not a set of screenshots.

#### Acceptance Criteria

1. THE App SHALL produce a test build that installs and runs on the author's physical devices by 27 November 2026.
2. THE App SHALL run without crashing on iPhone 17 and iPhone 18 under the verified minimum iOS version.
3. THE App SHALL be distributed for testing via direct Xcode installation (free provisioning); TestFlight and App Store publication are separate milestones requiring an Apple Developer Program membership ($99/year).
4. IF the EUR 0 constraint prevents App Store or TestFlight distribution, THEN the development plan SHALL document an alternative distribution path (e.g., direct install via Xcode) and surface this to the author.
5. THE App SHALL be re-signed via Xcode every 7 days during the free provisioning test period; the development plan SHALL include this overhead in the timeline.

---

### Requirement 19: YouTube / Instagram Recipe Import (OPTIONAL — not release-blocking)

**User Story:** As a user, I want to import recipe ideas from YouTube or Instagram links so that I can save and follow recipes I discover on social media.

#### Acceptance Criteria

1. WHERE YouTube/Instagram recipe import is enabled, THE App SHALL accept a shared URL from YouTube or Instagram and attempt to extract recipe information.
2. WHERE YouTube/Instagram recipe import is enabled and extraction fails, THE App SHALL fall back to saving the source link with the video title or post caption as a reference, rather than failing silently.

---

### Requirement 20: Nutritional Information (OPTIONAL — not release-blocking)

**User Story:** As a user, I want to see nutritional estimates for recipes so that I can make informed decisions about what I cook.

#### Acceptance Criteria

1. WHERE nutritional data is available from a verified source, THE App SHALL display energy, protein, fat and carbohydrate estimates per serving alongside a source label.
2. WHERE vitamin or mineral information is available with a documented source, THE App SHALL display it alongside that source.
3. THE App SHALL clearly distinguish between a zero value and an absent value for any nutritional field; absent values SHALL not be displayed as zero.

---

## Requirements Added on 2026-11-22 (Requirements 21 to 28)

These requirements specify one complete flow: Fridge, add by camera, Cook selection, ghost on the captured photo, recipe, cooking confirmation. They extend requirements 2, 3, 4, 5, 7 and 10 and do not renumber them. Camera and recognition requirements (21 to 23, 25, 26) depend on the feasibility record of requirement 17, which is still PENDING. Requirements 24, 27 and 28 and the manual paths of 21 and 22 need no camera.

Each requirement ends with the Evidence_Level it can reach. Checks marked "Physical iPhone only" cannot be shown by Jest or the simulator.

### Requirement 21: Add a Product by Camera With an Editable Draft

**User Story:** As a user, I want to photograph a package, and optionally its date text separately, and get an editable draft, so that I can save a product without typing everything.

#### Acceptance Criteria

1. WHEN the user starts "Add product" on the Fridge screen, THE App SHALL offer both a manual form and a camera scan, and the manual form SHALL work without camera permission.
2. WHEN the user captures a photo of the package name, THE App SHALL accept an optional second photo of the date text before creating the Product_Draft.
3. WHEN recognition completes, THE App SHALL present a Product_Draft with editable name, quantity, unit, date type, Expiry_Date and Manufacture_Date, and SHALL make no Inventory change before the user confirms.
4. WHEN the user confirms the Product_Draft, THE App SHALL save exactly one new Ingredient_Lot with a new stable id containing the confirmed values.
5. IF a field is not recognised, THEN THE App SHALL leave that field empty and SHALL NOT insert a guessed, default or estimated value other than the documented defaults of the manual form (unit empty, date type Unknown).
6. WHEN the user cancels or leaves the draft without confirming, THE App SHALL leave the Inventory unchanged.
7. IF recognition returns no text, THEN THE App SHALL show an explicit message and offer the manual form with the captured photo still visible.
8. THE App SHALL show recognised text fields whose recognition confidence is below 0.6 with a visible "check this" marker.
9. WHEN the app is restarted after the user saved a Product_Draft, THE App SHALL show the saved Ingredient_Lot with the same name, quantity, unit, date type, Expiry_Date and Manufacture_Date.

*Evidence reachable: Jest for draft rules and save and cancel; Simulator for the manual form and persistence across restart; recognition on a still image in the Simulator; camera capture, speed and real packages: Physical iPhone only.*

---

### Requirement 22: Expiry Date and Manufacture Date Are Separate

**User Story:** As a user, I want the production date kept apart from the expiry date, so that the App never treats a production date as a deadline.

#### Acceptance Criteria

1. THE App SHALL store the Manufacture_Date in a field separate from the Expiry_Date.
2. WHEN an Ingredient has a Manufacture_Date and no Expiry_Date, THE App SHALL store its date type as Unknown and SHALL NOT show the costumed Ghost, a date pill with a deadline, or a "Date has passed" note for that Ingredient.
3. THE App SHALL NOT calculate an Expiry_Date from a Manufacture_Date, shelf-life or storage information.
4. WHEN the user saves an Ingredient with a date type of Unknown, THE App SHALL store the Expiry_Date as empty.
5. WHEN the user saves an Ingredient with a date type of Use by or Best before, THE App SHALL require a valid Expiry_Date before enabling the save action.
6. WHEN the App upgrades a database created before this change, THE App SHALL keep every existing Ingredient with the same id, name, quantity, unit, date type and date, with the old stored date now read as the Expiry_Date and the Manufacture_Date empty.
7. FOR ALL Ingredients, saving to local storage and then loading SHALL produce an equivalent Ingredient including the Manufacture_Date (round-trip property).

*Evidence reachable: Jest for rules and mapped rows; Simulator for the real SQLite migration (the SQL has never run against real SQLite); Physical iPhone not needed.*

---

### Requirement 23: Date Parsing and Ambiguity Handling

**User Story:** As a user, I want unclear date text to be flagged instead of guessed, so that a wrong date never reaches my fridge unnoticed.

#### Acceptance Criteria

1. WHEN recognised text contains exactly one date with an unambiguous day, month and four-digit year, THE Date_Parser SHALL return one candidate with the original text preserved.
2. WHEN recognised text contains a date with more than one valid reading, such as "03/04/26" (3 April 2026 or 4 March 2026), THE Date_Parser SHALL return a Date_Ambiguity result listing every valid reading, and THE App SHALL leave the Expiry_Date field empty until the user chooses a reading or types a date.
3. WHEN recognised text contains a two-digit year, THE Date_Parser SHALL return a Date_Ambiguity result with reason "two-digit year", and THE App SHALL show the 20YY reading as a suggestion that the user must confirm.
4. WHEN recognised text contains more than one date, THE Date_Parser SHALL return all dates with their labels and a Date_Ambiguity result, and THE App SHALL leave the Expiry_Date empty until the user picks one.
5. WHEN a date is preceded by a recognised English keyword for use by, best before or manufacture, THE Date_Parser SHALL set the date kind accordingly; WHEN no keyword is present, THE Date_Parser SHALL set the kind to Unknown and THE App SHALL ask the user for the date type.
6. IF a calendar date is impossible (for example 31/02/2026), THEN THE Date_Parser SHALL return no candidate for that reading.
7. WHERE the user chooses a date manually, THE App SHALL accept it in the same Draft screen without requiring a new photo.
8. FOR ALL valid calendar dates, formatting the date in the Date_Parser's canonical text format and parsing the result SHALL return the same date (round-trip property).
9. THE Date_Parser SHALL never return a result that the App stores without a user confirmation.
10. WHEN recognised text contains only a month and a year, THE Date_Parser SHALL return a Date_Ambiguity result with reason "no day" and THE App SHALL NOT assume a day.

*Evidence reachable: Jest (pure function, property-based tests once `fast-check` is approved). Locale coverage beyond English keywords and day-month-year orders is UNKNOWN (see open questions).*

---

### Requirement 24: Fridge to Cook Handoff and Selection With N

**User Story:** As a user, I want to pick products on the Cook tab and set how many ingredients may be missing, so that I see recipes that fit what I have.

#### Acceptance Criteria

1. WHEN the user taps "What can I cook?" on the Fridge screen, THE App SHALL open the Cook tab with the list of saved Ingredient_Lots.
2. THE App SHALL show on the Cook tab each saved Ingredient_Lot with name, quantity, unit and date label, and with the costumed Ghost determined by the Date_Rules_Module.
3. WHEN the user taps an Ingredient_Lot on the Cook tab, THE App SHALL toggle its membership in the Selected_Ingredients without changing the Inventory.
4. THE App SHALL let the user set Threshold_N from 0 to 10 on the Cook tab, with 0 labelled "Strict: I have everything".
5. WHEN the user starts the search, THE App SHALL pass the Selected_Ingredients, Threshold_N, servings and time to the recipe search.
6. IF the Inventory is empty, THEN THE App SHALL show a message that no recipes can be matched and offer to add a product.
7. IF an Ingredient_Lot is an Expired_Use_By_Lot, THEN THE App SHALL list it in a separate "Use by date has passed" group that cannot be selected.
8. WHEN the user restarts the App, THE App SHALL NOT keep the Selected_Ingredients (selection is in memory only).

*Evidence reachable: Jest and Simulator. No camera needed.*

---

### Requirement 25: Scan an Existing Product on the Cook Tab Without Changing Stock

**User Story:** As a user, I want to scan a package I already own and have the App find my saved record, so that I can select it for cooking without typing.

#### Acceptance Criteria

1. WHEN the user opens the scan on the Cook tab and captures the package, and optionally its date, THE App SHALL run recognition and the Product_Matcher against the Inventory.
2. WHEN the Product_Matcher finds one candidate Ingredient_Lot, THE App SHALL show it as a proposal and wait for the user to confirm before adding it to the Selected_Ingredients.
3. WHEN the Product_Matcher finds several candidates with the same name and different Expiry_Dates, THE App SHALL show all of them and require the user to pick the exact Ingredient_Lot.
4. WHEN recognised name and date text match more than one candidate equally, THE App SHALL NOT pre-select any candidate.
5. IF the Product_Matcher finds no candidate, THEN THE App SHALL show a "no saved product matches" result and offer manual selection from the list and the separate Add product flow, and THE App SHALL NOT add a product saved through that Add product flow to the Selected_Ingredients automatically (the user taps it in the list). *Clarified 2026-11-30; implemented this way.*
6. THE App SHALL NOT create an Ingredient_Lot, change a quantity, or deduct stock as a result of a scan on the Cook tab.
7. WHEN the user confirms a matched Ingredient_Lot, THE App SHALL add that lot to the Selected_Ingredients exactly once, and scanning the same lot again SHALL leave the selection unchanged.
8. IF the recognised date differs from the stored Expiry_Date of the matched lot, THEN THE App SHALL open a review that shows both dates, SHALL keep the stored Expiry_Date unchanged, and SHALL offer the two choices "Use this lot anyway" and "Cancel". *Reworded 2026-11-30 to follow the author's brief; the earlier text offered to replace the stored date. A scan never edits a lot (criterion 6); a stored date changes only when the user edits the product.*
9. IF the matched lot is an Expired_Use_By_Lot, THEN THE App SHALL show "Use by date has passed" and SHALL NOT add the lot to the Selected_Ingredients.
10. IF the matched lot is a Passed_Best_Before_Lot, THEN THE App SHALL show the warning of decision B10 and allow the user to select it.

*Evidence reachable: Jest for Product_Matcher and the no-stock-change rule (with a mocked database); Simulator on still images; camera and real packages: Physical iPhone only. Status 2026-11-30: Jest and Simulator (real native OCR on real still photos, real SQLite reads, sqlite3 before and after identical) are done; the camera and real packages are not verified.*

---

### Requirement 26: Ghost on the Captured Photo Result

**User Story:** As a user, I want the ghost on the photo of a product whose date is near, so that I see the same cue as on the Fridge screen.

#### Acceptance Criteria

1. WHEN the user confirms the matched Ingredient_Lot on a Scan_Result and the Date_Rules_Module reports the lot as near-date or passed, THE App SHALL show the costumed Ghost on the captured photo together with the stored product name and date label.
2. THE App SHALL call the same Date_Rules_Module function for the Fridge card, the Cook tab and the Scan_Result.
3. FOR ALL Ingredient_Lots and any current date, the near-date state shown on the Fridge screen SHALL equal the near-date state shown on the Scan_Result (agreement property).
4. WHILE the matched lot has no usable Expiry_Date, THE App SHALL NOT show the costumed Ghost on the Scan_Result.
5. WHEN the lot's Expiry_Date has passed, THE App SHALL show the text "Date has passed" next to the ghost and SHALL NOT state or imply that the food is spoiled or unsafe.
6. THE App SHALL NOT cover the date label, product name or any control with the Ghost.
7. THE App SHALL show a still Ghost image when Reduce Motion is enabled.
8. THE App SHALL state on the scan screen that the ghost appears on the captured photo and that live video tracking is not part of this version.

*Evidence reachable: Jest for the shared function and agreement property; Simulator for the overlay on a still image; layout on a real photo and device: Physical iPhone only.*

---

### Requirement 27: Expired Use-By Exclusion and Date Warnings

**User Story:** As a user, I want recipes to ignore products whose use-by date has passed, so that the App does not plan meals around them, without the App claiming anything about safety.

#### Acceptance Criteria

1. WHEN the App computes the available ingredients for recipe matching, THE App SHALL exclude every Expired_Use_By_Lot.
2. WHEN a Passed_Best_Before_Lot or a lot with unknown date is selected, THE App SHALL include it in the available ingredients and SHALL show the warning of decision B10 only for a Passed_Best_Before_Lot.
3. THE App SHALL evaluate "passed" by comparing the Expiry_Date with the current local calendar day, so that a Use by date equal to today is NOT passed.
4. THE App SHALL NOT use the words "safe", "unsafe", "spoiled", "fresh" or "expired" as a statement about the food in any text; the permitted phrases are "Date has passed", "Use by date has passed" and the B10 warning.
5. WHEN the only available lot for a recipe ingredient is an Expired_Use_By_Lot, THE App SHALL count that ingredient as missing.
6. FOR ALL Inventories and recipes, adding an Expired_Use_By_Lot to the Inventory SHALL NOT decrease the Missing_Count of any recipe (metamorphic property).

*Evidence reachable: Jest. Simulator for the visible texts.*

---

### Requirement 28: Real Recipe From Selected Products

**User Story:** As a user, I want recipes built around the products I selected, with missing items and a visible source, so that I can decide what to cook.

#### Acceptance Criteria

1. WHEN the user starts the search with Selected_Ingredients, THE App SHALL query the recipe provider through the RecipeProviderAdapter for each selected ingredient name, up to a documented maximum number of requests per search.
2. WHEN search summaries are returned, THE App SHALL fetch the full recipe (ingredients, measures, steps, source) for each candidate before applying Threshold_N, up to a documented maximum number of candidates.
3. THE App SHALL compute the Missing_Count against all available Inventory lots (not only the selected ones) after excluding Expired_Use_By_Lots, and SHALL rank recipes that use more Selected_Ingredients first, then by lower Missing_Count.
4. WHEN a recipe is shown, THE App SHALL list its ingredients with available, missing and unknown-quantity states, the steps, and the Source_Attribution.
5. IF a recipe has no usable servings value, THEN THE App SHALL show "servings unknown", SHALL NOT scale it, and SHALL NOT invent a base serving count.
6. IF a recipe has no cooking time, THEN THE App SHALL show "time unknown" and SHALL NOT invent a time.

> **Version note 2026-11-26.** Criteria 5 and 6 are deferred, not deleted: the first version shows no serving count and no cooking time at all, so neither "servings unknown" nor "time unknown" is displayed, and no value is invented.
7. IF a recipe measure is free text without a usable quantity, THEN THE App SHALL mark the line "quantity not verified", and SHALL NOT silently treat it as available or missing.
8. IF the provider request fails or the rate or request cap is reached, THEN THE App SHALL show the specific failure and SHALL NOT show partial results as a complete search.
> **Clarification 2026-12-02.** Only a failed FIRST search shows no results and the specific failure. The results screen opens recipes in batches (10 first, then 10 more on request, at most 60 in total, `MAX_TOTAL_DETAIL_REQUESTS`) and states how many were opened of how many were found. If a LATER batch fails, THE App keeps the recipes already opened, shows a banner with the failure and a Retry button, and never calls the list a complete search. When the total cap is reached, THE App says the search stops there to protect the free recipe source. The provider's real request limits are UNKNOWN (Q6).
9. THE App SHALL deduct stock only on the Confirm Usage screen after a separate cooking confirmation, and SHALL NOT deduct on selection, scan, recipe view or "Start cooking".
10. THE App SHALL record, before release, the result of a check whether TheMealDB's free access works for the planned use, with rate limits and release terms recorded as UNKNOWN until checked.

*Evidence reachable: Jest with a mocked adapter; two or more live requests recorded in `themealdb-result.md` (only two so far); Simulator for the flow. No device needed.*

---

## Out of Scope for This Iteration

- Live video tracking of a product with the ghost following it (the ghost is shown on the captured photo only; see B11).
- Several products in one photo, and fridge-shelf photos with many items (one package per scan).
- Recognition of unpackaged produce (needs a separate validated approach; the App does not claim it works).
- Deriving an Expiry_Date from a Manufacture_Date, shelf-life or storage conditions.
- Barcode lookup and product databases.
- Date languages other than English keywords (see open questions).

---

## New Open Questions and UNKNOWN Items (2026-11-22)

UNKNOWN means nobody has checked. Nothing below may be filled in from memory. Table updated 2026-12-02 (previous 2026-11-30): Q1, Q3, Q12, Q14, Q15, Q17 to Q21 changed; Q24 to Q28 added. Later the same day: Q25 and Q27 changed (header art cropped) and Q29 added (status bar text colour).

| ID | Item | Status | Needed before |
| --- | --- | --- | --- |
| Q1 | Whether `VNRecognizeTextRequest` reads names and dates on real packages (accuracy, speed, glare, curved packaging) | PARTLY ANSWERED 2026-12-02. Mac and simulator, 3 German or Austrian products (messenger JPEGs: 1 of 3 stamps exact; camera close-ups: 3 of 3). Result 5: 7 photos taken by the app camera on the author's iPhone 17 and recognised ON THE MAC: 3 printed dates, 2 exact as date text, 1 split into three lines; 1 of 2 printed quantities exact. The author reports (AUTHOR-REPORTED) that the camera scan works on the phone and a milk scan passed. The phone's own raw output was not captured, so accuracy and speed on the phone are unmeasured (Q24) | Task 0.4 verdict |
| Q2 | Whether a still image can be fed to the native module in the iOS simulator, and whether simulator results say anything about the iPhone | ANSWERED in part 2026-11-30: the module runs on still photos in the simulator and read the Mac paths directly. Simulator text matched the Mac on the close-ups, differed on some lines (a messenger milk photo read differently), and took 1.3 to 1.7 s per image against 0.09 to 0.3 s on the Mac. Simulator timing says nothing about an iPhone | Task 37 sign-off |
| Q3 | Date formats and languages to support: day-month versus month-day, "EXP", "BBE", "MHD", month names, other languages | OPEN, author decision. Implemented: English keywords only (`DATE_KEYWORDS`) and numeric day-month-year, month-day-year, year-month-day, with ambiguity flagged; no day is invented. Not implemented: German keywords (MHD, "mindestens haltbar bis", "verbrauchen bis", "hergestellt"). New evidence 2026-12-01: the chocolate box stamp is `30/04/2027` next to a German keyword line, so it becomes a found date of unknown type that the user must classify | Task 38 follow-up |
| Q4 | Whether the SQLite engine bundled in `react-native-sqlite-storage` 6.0.1 supports `ALTER TABLE ... RENAME COLUMN` | UNKNOWN; fallback in `design.md` (add a new column and copy) | Task 32 |
| Q5 | How date-only values are stored with respect to time zones (stored as Unix seconds today) | UNKNOWN; proposal: store the local calendar day at 12:00 local time and compare calendar days | Task 32 |
| Q6 | TheMealDB request rate limits and catalogue size | UNKNOWN | Task 36 |
| Q7 | Whether the TheMealDB free key may be used in a published app, and its attribution terms | UNKNOWN; its own page describes the free key as for development and education; a paid key may break the EUR 0 budget | Release decision (not the 27 November test build) |
| Q8 | How recipes without servings or without cooking time are handled | Deferred by author decision 2026-11-26: not needed in this version (no servings, no time, no scaling); the author may reopen it. Earlier proposal in requirement 28.5 and 28.6: "show as unknown, do not scale or filter" | Task 14 |
| Q9 | Rounding after scaling (task 14.1 says round up to 2 decimals, which is wrong for countable items such as eggs) | Deferred by author decision 2026-11-26: not needed in this version; the author may reopen it | Task 14 |
| Q10 | Whether free-text measures ("3 400g Cans", "Bunch") can be parsed well enough to deduct stock | UNKNOWN; deduction on S10 is editable and falls back to manual amounts | Task 21 |
| Q11 | Whether to keep the quantity-not-verified proposal from `recipe-rules.md` ("present by name with unknown quantity counts as available, with a note") | Author decision needed | Task 14 |
| Q12 | Name matching between a recognised label ("Whole Milk 1L") and a stored name ("Milk"): normalisation and similarity threshold | OPEN, author undecided. Implemented minimum: exact, equal token set or whole-word containment; no fuzzy match, no translation. New evidence 2026-12-01: after the name rule change, the cheese scan no longer matches the saved "Schmelzkäse Eckerl Mix" because OCR reads "ECKERLMiX" as one word. Proposal, NOT implemented: single-token edit distance 1 for names of 6 or more letters and 2 for 10 or more; a fuzzy hit never becomes a `single` proposal; a compact-form rule so that "eckerlmix" matches "Eckerl Mix" | Task 39 follow-up |
| Q13 | Whether a no-cost alternative provider is needed if TheMealDB fails the Q7 check (Spoonacular needs a credit card and is not evaluated) | UNKNOWN | After Q7 |
| Q14 | Whether `fast-check` may be installed (needed for property-based tests; tests 2.4 and 2.5 are also waiting) | STILL OPEN 2026-12-02: not installed, no property test exists, author approval needed (dependency install) | Task 2.4 and every later property-based test |
| Q15 | Whether Xcode 26.6 can install on iOS 27.0.1 or later, and whether a device is connected | PARTLY ANSWERED 2026-12-01 (taken from the sync brief of 2026-12-02; no agent log of the install was re-read): the iPhone 17 (iOS 27.0.1, then 27.2.1) was paired, Developer Mode was on, signing worked (team 8LA8QBPBLG, bundle id `com.zhanyl.reapeat`, free account) and a Debug build was installed with `devicectl`. The keychain prompt did not block in the end and the keychain was not reset. How Xcode 26.6 (iOS 26.5 SDK) managed with iOS 27.x is not recorded beyond "it installed". The iPhone 18 is untried and its model and OS are UNKNOWN | Every "Physical iPhone only" check |
| Q16 | German product names against the English recipe search: TheMealDB needs "milk", not "Vollmilch", and "tomato sauce", not "Tomatensauce" | OPEN, no translation exists. Options not decided: a name map, the user typing the English name, or another provider. The Cook scan matcher compares names as stored and does not translate either | Before a German-language fridge is searched |
| Q17 | Contrast of non-text parts (icons, borders, 3:1) and of the warning, notice and placeholder colours added since 2026-11-26 (S07 notices and banner, Settings allergen rows, S05 date note) | UNKNOWN, not measured. In the night theme the border of an unselected allergen row is hard to see (simulator, by eye). Success text on the day background fails 4.5:1 (about 3.82:1, no component uses it yet) | Task 27.2 |
| Q18 | Large Dynamic Type (beyond accessibility-medium) and VoiceOver on S04, S05, S07, S08, S09, S10, S12 and S13 | UNCHECKED. Fridge and Cook cards were measured at the default, accessibility-medium and accessibility-extra-large on the simulator (in-memory data) | Task 27 |
| Q19 | Art gaps: the normal ghost is an interim cut from the reference (`ghost-normal.png`); there is no shrug and no final celebration pose; Rice, Flour, Milk and other foods have no picture (a letter placeholder `FoodThumb` shows instead) | OPEN, final assets needed (see Q25) | Tasks 22.1, 27.3 |
| Q20 | The development sample-photo list holds an absolute Mac path (`src/dev/devSamplePhotos.ts`). Its button needs `__DEV__` AND the native constant `isSimulator` (since 2026-12-01) | Whether a Release bundle drops the file is UNVERIFIED | Before any release build |
| Q21 | `ios/ReapEat/Info.plist` has an EMPTY `NSLocationWhenInUseUsageDescription` left from the template. The app uses no location | Still present, to be removed before any store release (native file, not edited in documentation work) | Before any store release |
| Q22 | React Native or Expo | No written comparison existed when B8 was made. Expo's own documentation says Expo Go can use only the libraries in the Expo SDK or libraries without custom native code. This app has a custom Swift module, `react-native-sqlite-storage` and `react-native-vision-camera`, so Expo Go cannot run it. Whether an Expo development build or prebuild would suit the project was not evaluated | Author, if the stack is reopened |
| Q23 | A "From library" photo source (task 9.1 mentions it) | Not built; it needs an image-picker dependency, which needs the author's approval | Author decision |
| Q24 | The phone's own recognition output (raw lines, accuracy, speed, photo quality) | NOT CAPTURED. The author reports that the scan works (AUTHOR-REPORTED, 2026-12-01). 7 camera originals were copied from the app container with her consent and recognised on the Mac. A capture of the on-device lines is needed to call any recognition result device-verified | Task 0.4, 37.3 |
| Q25 | Final art: normal-pose ghost, food pictures, a settings icon, a celebration pose | OPEN. All art is interim, cut from the approved reference. The Fridge header art is now cropped, not stretched (Q27) | Before any release |
| Q26 | Free-account re-sign every 7 days | The profile (Xcode Managed Profile) is valid until 2026-12-07. After that the installed app stops opening until it is re-signed with the phone connected (`ReapEat/docs/RESIGN.md`) | Every 7 days |
| Q27 | Visual difference from the approved reference: the header art was stretched in the strip under the status bar | CHANGED 2026-12-02 (commit 70e2784): the art is cropped to its own aspect ratio, anchored bottom and 70% across, so the baked top band falls outside the box (`kitchenHeaderLayout.ts`, `KitchenHeader.tsx`). Simulator shots in `.kiro/reports/screenshots-polish-2026-12-02/` show no smeared band. Not compared with the approved reference side by side by the author; not seen on a phone. Leave open until the author accepts it | Before the design is called finished |
| Q28 | Whether a build can run on the phone without Metro (Release build) and whether Debug over Wi-Fi is reliable | A Debug build loads JS from Metro on the Mac over the same Wi-Fi (author-reported). A Release build was never made | Before the phone is used away from the Mac |
| Q29 | The status bar text colour does not follow the app theme in the simulator | OPEN, cause not found. In `.kiro/reports/screenshots-polish-2026-12-02/` the clock stayed dark text in mixed light / dark cases; `StatusBar barStyle`, `StatusBar.setHidden` and `UIViewControllerBasedStatusBarAppearance` YES and NO (clean rebuilds) changed nothing in six attempts. `StatusBarScrim` keeps the clock legible regardless. Not checked on a phone; it may behave differently there | Before the design is called finished |
