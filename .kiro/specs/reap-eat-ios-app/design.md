# Design Document — Reap & Eat iOS App

## Overview

Reap & Eat is an English-language iOS app that helps students decide what to cook from ingredients they already have. The design covers the full user journey: onboarding → ingredient inventory (via photo recognition) → recipe discovery → step-by-step cooking → inventory deduction.

All user data is stored locally; no account is required. The visual language is a vintage watercolour cottage kitchen with a friendly ghost mascot and paired Day / Night themes.

This document describes architecture, component structure, data models, screen layouts (low-fidelity), and correctness properties for the initial test build (target: 27 November 2026).

**Resolved blockers**: B1 (recognition — Vision framework selected; feasibility PENDING), B2 (recipe provider — TheMealDB public API ✅), B3 (min iOS version — iOS 18 is set; keep-or-raise is open), B4 (signing — free Xcode provisioning ✅), B5 (pantry rule — user toggle, default true ✅), B6 (allergy inclusion policy — markAndInclude ✅), B8 (stack — React Native / TypeScript ✅).

**Update 2026-11-22 (scope of this revision)**: the spec now covers one complete flow: Fridge, add a product by camera or by hand, Cook selection (manual or by scanning a package), ghost on the captured photo, real recipe, cooking confirmation. Changes: (1) the date that meant "packaging date" is renamed Expiry_Date and a separate Manufacture_Date is added (requirements 21 to 23, decision B9); (2) a shared Date_Rules_Module, a DateParser with an ambiguity result and a ProductMatcher are added; (3) recipe matching uses Selected_Ingredients and excludes Expired_Use_By_Lots (decision B10); (4) tasks are ordered into Part A (no camera) and Part B (camera and recognition). Decisions B1 to B8, the evidence-level rules and the approved day/night design (`design/approved-day-night.png`, `docs/DESIGN.md`) are unchanged. New items that nobody has checked are listed as UNKNOWN in `requirements.md`.

**Update 2026-11-30 (documentation sync).** The sections TextRecognizer, DateParser, ProductMatcher, RecognitionAdapter, S03, S04, S09, S10, ST05 and S13 now describe what is built (Jest and Simulator level; nothing is verified on a physical iPhone). The low-fidelity layouts are kept; each changed screen has an "Implementation note" that lists the differences. Open author decisions that affect this design are listed in `requirements.md` (Q3, Q12, Q16 to Q23).

**Status note (2026-11-19)**: B7 is resolved in requirements.md (Use by ≤ 2 days, Best before ≤ 3 days). B1 is selected but its on-device feasibility is PENDING (`ReapEat/docs/feasibility/vision-ocr-result.md`).

---

## Architecture

### Stack — React Native (TypeScript) ✅ Resolved

React Native with TypeScript is the chosen stack. The author's existing JavaScript background makes this the lowest-friction path to a working iOS build within the 3-week timeline.

**Key dependencies (pinned at project setup):**
- `react-native` — core framework, iOS 18 deployment target
- `react-native-vision-camera` — camera access + Vision framework / Core ML integration for on-device recognition
- `@react-native-async-storage/async-storage` — lightweight key-value persistence for preferences and small datasets
- `react-native-sqlite-storage` — SQLite for Inventory and Saved Recipes (relational, queryable)
- `@react-navigation/native` + `@react-navigation/bottom-tabs` + `@react-navigation/stack` — navigation
- `react-native-vector-icons` — tab bar and UI icons
- `axios` — TheMealDB HTTP queries

All dependencies must be pinned to exact versions at project setup. No open ranges.

**Build requirements:**
- macOS + Xcode (latest stable for iOS 18 SDK)
- Node.js + npm/yarn
- CocoaPods (for iOS native module linking)
- Free Apple ID for device signing (free provisioning, 7-day expiry)

### High-level component diagram

```
┌─────────────────────────────────────────────────────┐
│          UI Layer (React Native / TypeScript)        │
│  S01 Welcome │ S02 Fridge │ S03-S04 Photo/Review    │
│  S05 Detail  │ S06-S08 Prefs/Results/Detail          │
│  S09 Cooking │ S10 Confirm │ S11 Saved │ S12 Settings│
└───────────────────────┬─────────────────────────────┘
                        │ ViewModels / Presenters
┌───────────────────────▼─────────────────────────────┐
│                  Domain / Use Case Layer             │
│  InventoryService  │  RecipeMatchingService          │
│  AllergyChecker    │  PortionScaler                  │
│  UsageDeductor     │  SessionStateManager            │
└──────┬──────────────────────────┬────────────────────┘
       │                          │
┌──────▼──────┐          ┌────────▼────────────────────┐
│  Local      │          │  External Services           │
│  Storage    │          │  RecognitionAdapter          │
│  (SQLite    │          │  (VisionCameraAdapter)       │
│  react-     │          │  RecipeProviderAdapter       │
│  native-    │          │  (TheMealDBAdapter)          │
│  sqlite-    │          └─────────────────────────────┘
│  storage)   │
└─────────────┘
```

### Where new code lives (per `.kiro/steering/structure.md`)

| Piece | Location (proposed) | Notes |
| --- | --- | --- |
| Date_Rules_Module | `src/domain/nearDate.ts` (extended) | Pure, no React. Shared by Fridge, Cook, Scan_Result, matching |
| DateParser, ProductMatcher, name normaliser | `src/domain/dateParser.ts`, `src/domain/productMatcher.ts` | Pure, Jest without mocks |
| Ingredient name and quantity parsing, PortionScaler, RecipeMatchingService | `src/domain/` | Pure; see `recipe-rules.md` |
| TextRecognizer (JS wrapper) and `FakeTextRecognizer` | `src/integrations/recognition/` | Native Swift file under `ios/ReapEat/` |
| RecognitionAdapter | `src/integrations/recognition/` | Behind the interface above |
| RecipeProviderAdapter, TheMealDBAdapter | `src/integrations/recipes/` | Screens never call it directly |
| Selection state (Selected_Ingredients) | `src/state/useCookSelection.ts` | In memory only |
| Add, Draft, Cook tab, Cook scan screens | `src/screens/` (`AddProductScreen`, `ProductDraftScreen`, `CookScreen`, `CookScanScreen`) | `ScanFlow` and `ProductDraftForm` in `src/components/` |
| Feasibility evidence | `ReapEat/docs/feasibility/` | `vision-ocr-result.md`, `themealdb-result.md` |

### Key architectural decisions

- **Adapter pattern** for recognition and recipe services: the app depends on a protocol/interface, not a concrete provider. Swapping providers (B1, B2) requires only a new adapter implementation.
- **Local-first**: all reads and writes go through the local storage layer. External services are queried only on demand and their results are never the source of truth for inventory state.
- **No network for core inventory operations**: add, edit, delete, and deduct all work fully offline.
- **Session state** (active cooking session, current recipe) is in-memory only; it does not persist across process kills, which is acceptable per requirements.

---

## Components and Interfaces

### InventoryService

Responsible for all CRUD on the user's ingredient inventory.

```typescript
interface Ingredient {
  id: string;          // UUID
  name: string;        // non-empty
  quantity: number;    // > 0
  unit: string;        // "g" | "ml" | "pcs" | etc.
  expiryDate: Date | null;       // printed Use by / Best before date; null = unknown (renamed from packagingDate)
  manufactureDate: Date | null;  // printed production date; never determines expiry
  dateType: 'useby' | 'bestbefore' | 'unknown';  // describes expiryDate only
  isSample: boolean;
}

interface InventoryService {
  allIngredients(): Ingredient[];
  add(ingredients: Ingredient[]): void;
  update(ingredient: Ingredient): void;
  remove(id: string): void;
  deduct(amounts: Record<string, number>, cookingSessionId: string): Promise<void>; // throws InsufficientStockError if any amount > available; throws DuplicateCookingSessionError on a repeated session id
}
```

Rules enforced:
- `deduct` validates each amount does not exceed available quantity before committing any change (atomic).
- Duplicate deduction detection: each cooking confirmation carries a unique `cookingSessionId`; a second call with the same ID changes nothing and throws `DuplicateCookingSessionError`, which the UI treats as "already recorded".

### RecipeMatchingService

Computes which recipes match the current inventory given user preferences.

```typescript
interface CookPreferences {
  maxTimeMinutes: number;    // 1–480
  servings: number;          // 1–99
  thresholdN: number;        // 0–10
  allergyFilter: string[];
  pantryEnabled: boolean;    // Pantry_Rule toggle state
}

interface RecipeMatchResult {
  recipe: Recipe;
  scaledIngredients: RecipeIngredient[];
  missingCount: number;
  shortfalls: IngredientShortfall[];
}

interface RecipeMatchingService {
  match(
    recipes: Recipe[],
    inventory: Ingredient[],
    preferences: CookPreferences
  ): RecipeMatchResult[];
}
```

Pantry logic: when `pantryEnabled` is true, a predefined list of staples (oil, salt, pepper, sugar, water) is subtracted from the missing-ingredient check before computing `missingCount`.

Rules enforced:
- Portion scaling is applied before Missing_Count computation.
- Missing_Count counts distinct ingredient positions with a shortfall, not total missing units.
- Allergy filter is applied as an absolute exclusion; relaxation is never attempted.

### Date_Rules_Module (shared, pure)

Single source of truth for every date decision. Extends `src/domain/nearDate.ts` (the file keeps its name so existing imports and tests keep working). Fridge cards, the Cook tab, the Scan_Result overlay and recipe matching all call it; no screen compares dates itself.

```typescript
type ExpiryState =
  | 'none'          // dateType unknown, or expiryDate null/invalid
  | 'ok'            // date known, not near
  | 'near'          // Use by within 2 days or Best before within 3 days (B7), date not passed
  | 'passed';       // calendar day of expiryDate is before today (local)

function getExpiryState(item: DateFields, now: Date): ExpiryState;
function isNearDate(item: DateFields, now: Date): boolean;          // 'near' or 'passed' (ghost shown, R4.7)
function isExpiredUseBy(item: DateFields, now: Date): boolean;      // dateType 'useby' and 'passed'
function isPassedBestBefore(item: DateFields, now: Date): boolean;  // dateType 'bestbefore' and 'passed'
function isSelectableForCooking(item: DateFields, now: Date): boolean; // false only for isExpiredUseBy
function passedNote(item: DateFields, now: Date): string | null;    // texts below
```

Texts (the only permitted wording, R27.4): `Date has passed` (card and ghost), `Use by date has passed` (Cook list group and scan result), `Best before date has passed. Check the product yourself.` (warning). "Today" is compared as a local calendar day, so a Use by date equal to today is not passed. A manufacture date is not an input of any function in this module (R22.3). `DateFields` is `Pick<Ingredient, 'expiryDate' | 'dateType'>` on purpose: the type system keeps `manufactureDate` out.

### TextRecognizer (native module)

*Implemented 2026-11-30 (task 37.1), Jest and Simulator only. Not run on a physical iPhone.*

```typescript
interface RecognizedLine {
  text: string;
  confidence: number;                 // 0..1 from VNRecognizedText
  box?: { x: number; y: number; width: number; height: number }; // normalised, origin top-left
}

interface RecognizeOptions {
  languages?: string[];               // default ['de-DE', 'en-US']
  usesLanguageCorrection?: boolean;   // default false
}

interface TextRecognizer {
  recognizeText(imageUri: string, options?: RecognizeOptions): Promise<RecognizedLine[]>;
  // rejects with RecognitionTimeoutError after 30 s (RECOGNITION_TIMEOUT_MS)
}
```

Implementation: `ios/ReapEat/TextRecognizerModule.swift` (class `ReapEatTextRecognizer`) and `TextRecognizerModule.m` (`RCT_EXTERN_MODULE`, `RCT_EXTERN_METHOD`). It is a classic native module served by the interop layer of the New Architecture; no new dependency, no pod change, no codegen. A Nitro module was not used (`react-native-nitro-modules` 0.37.2 is installed but was not verified for app-own modules and needs generated code). The module runs `VNRecognizeTextRequest` at the accurate level on a still image file, decodes it with `CGImageSource`, passes the EXIF orientation to `VNImageRequestHandler`, runs on a private serial queue (not the main thread) and converts Vision's bottom-left box origin to top-left. It accepts `file://` URIs (percent-encoded) and absolute paths, JPEG and HEIC. Reject codes: `E_BAD_URI`, `E_FILE_NOT_FOUND`, `E_IMAGE_UNREADABLE`, `E_VISION_FAILED`. It does not run on live frames.

Language correction defaults to OFF. Evidence (`vision-ocr-result.md`): with correction on, every line reported confidence 1.0, including wrong reads, so the 0.6 "check this" threshold could never fire; date digits were identical on or off; accents lost on capitals were lost in both settings; off was faster on 13 of 15 camera runs.

JS side, `src/integrations/recognition/TextRecognizer.ts`: `NativeTextRecognizer` (30 s timeout; a missing native module throws `TextRecognizerUnavailableError`; native rejections become `TextRecognitionError` with the native code), `FakeTextRecognizer` (tests only, labelled fake) and `createTextRecognizer()`, which never returns the fake. Nothing in the app falls back to the fake. Simulator timing 1.3 to 1.7 s per image; that is not a phone figure.

### DateParser (pure, with ambiguity result)

```typescript
type DateKind = 'useby' | 'bestbefore' | 'manufacture' | 'unknown';
type AmbiguityReason =
  | 'multipleReadings'   // e.g. 03/04/26: 3 Apr 2026 or 4 Mar 2026
  | 'twoDigitYear'
  | 'multipleDates'      // several dates found on the label
  | 'noDay'              // month and year only, e.g. 05/2026 (no day is invented)
  | 'unreadable';

interface DateReading { date: Date; order: 'DMY' | 'MDY' | 'YMD' }

interface ParsedDateText {
  rawText: string;           // preserved exactly as recognised
  kind: DateKind;            // from an English keyword, else 'unknown'
  readings: DateReading[];   // every valid calendar reading; may be empty
  twoDigitYear: boolean;
}

type DateParseResult =
  | { status: 'none' }                                           // no date text found
  | { status: 'ok'; date: ParsedDateText }                       // exactly one reading, four-digit year
  | { status: 'ambiguous'; reasons: AmbiguityReason[]; dates: ParsedDateText[] };

interface DateParser {
  parse(lines: string[], now: Date): DateParseResult;
}
function formatCanonical(date: Date): string;   // "03 Apr 2026" (English month names)
```

*Implemented 2026-11-30 (task 38.1) in `src/domain/dateParser.ts`, Jest only, including tests on recorded real OCR lines. `parse(lines, now)` accepts `now` and does not use it: past dates are not dropped, the Date_Rules_Module decides what a passed date means. Dates are returned at local 12:00.*

Rules: keywords recognised in English only (`DATE_KEYWORDS`: use by, expiry, exp, best before end, best before, bbe, bb, mfg, mfd, manufactured, produced, prod); other languages are open (Q3), and the German keywords MHD, "mindestens haltbar bis", "verbrauchen bis" and "hergestellt" are deliberately not in the table. A date with no keyword has kind `unknown` and the user picks the type. Impossible dates (31/02/2026) yield no reading. The result never contains a "chosen" reading: choosing is a user action on the draft form. Round trip: `parse([formatCanonical(d)])` returns status `ok` with reading `d` for every valid date from 2000 to 2099 (example tests exist; the property test needs `fast-check`).

Further rules found with real label text (each has a test):
- `ok` needs exactly one reading and a four-digit year. A two-digit year gives `twoDigitYear`, two readings give `multipleReadings`, several dates give `multipleDates`, month and year only gives `noDay` (the readings stay empty).
- Stitching: exactly three consecutive lines that each hold only a short number (for example `27`, `.03`, `2027`) are joined into one candidate. A run of two, four or more lines is ignored. A stitched date is always `ambiguous` with reason `unreadable`, never `ok`.
- A bare `dd.mm` or `mm.yy` without a keyword (`12.26`, `10.34`) is not read as a date: it looks like a time or a batch fragment. With a keyword directly before it (`EXP 12.26`) it is read, as month and two-digit year (ambiguous). Month and year with a four-digit year and a `.`, `/` or `-` separator, or with a month name, is read without a keyword.
- Colons are never separators (`14:30`, `10:34` are times). A candidate never sits inside a longer digit run or touches a letter (`L260316`, `203056`, barcodes and `85/A/03624` give nothing; `EXP12.05.2026` glued together is not found, which is conservative).
- A keyword attaches to the first date after it on the same line, else the first date on the next line, else the closest earlier date on its own line with no keyword yet. Two different kinds on one date give `unknown`.
- Identical dates found twice are one candidate; a manufacture and an expiry date on the same day both stay.

### ProductMatcher (pure)

*Implemented 2026-11-30 (task 39.1) in `src/domain/productMatcher.ts`, Jest only. Guard test `src/__tests__/scanGuard.test.ts`.*

```typescript
type DateStatus = 'equal' | 'differs' | 'notRead' | 'storedUnknown';

interface ProductMatchCandidate {
  lot: Ingredient;
  dateStatus: DateStatus;
  isExpiredUseBy: boolean;       // show "Use by date has passed", do not select (R25.9)
}

type ProductMatchResult =
  | { status: 'none' }
  | { status: 'single'; candidate: Ingredient; dateStatus: DateStatus; isExpiredUseBy: boolean }
  | { status: 'multiple'; candidates: ProductMatchCandidate[] };   // never pre-selected

interface ProductMatcher {
  match(
    query: { name: string; expiryDate: Date | null },   // null = the scan produced no usable date
    inventory: Ingredient[],
    now: Date,                                          // for isExpiredUseBy; no date comparison is written here
  ): ProductMatchResult;
}
```

Rules as built (Q12 is open, so this is the minimum): (1) names are reduced to tokens (`productNameTokens` in `ingredientName.ts`: lower case, accents folded, size tokens and punctuation dropped, singular words); two names are the same product when the token lists are equal, the token sets are equal, or every token of the shorter name is a token of the longer one (whole-word containment; the shorter name needs at least 3 letters). Substring containment is not used because "ei" would match "reis". (2) No fuzzy match, no translation, no compound-word splitting: "Vollmilch" does not match "milk", and a misread such as "Kärtnermilch" does not match "Kärntnermilch". (3) Candidates are saved, non-sample lots with quantity above 0. An Expired_Use_By_Lot stays in the list, flagged. (4) `none`, `single` (a proposal that waits for a tap) or `multiple` in stored-date order with no pre-selection; a lot whose stored date is the scanned calendar day (`isSameCalendarDay` in `nearDate.ts`) comes first with `dateStatus: 'equal'` ("date matches"), lots without a usable date last. (5) `dateStatus` is `notRead` when the scan has no date (checked first), `storedUnknown` when the lot has none, else `equal` or `differs`; `differs` opens the review of R25.8, and the stored date is kept. (6) The matcher only reads the inventory. It has no write path and imports no storage code, which is how R25.6 is guaranteed.

Not built, author undecided (Q12): single-token edit distance 1 for names of 6 or more letters and 2 for 10 or more, never a `single` proposal from a fuzzy hit, and a compact-form rule so that "eckerlmix" matches "Eckerl Mix".

`src/domain/cookScanQuery.ts` turns a recognised draft into the query: the name is the suggested name or a chip the user tapped (never corrected or translated), and the scanned date is used only when the DateParser said `ok` with exactly one non-manufacture reading; an ambiguous or missing date is passed as `null` ("not read").

### RecognitionAdapter (draft builder)

*Implemented 2026-11-30 (task 10.1): `src/integrations/recognition/RecognitionAdapter.ts`, `src/domain/labelExtractor.ts`, `src/domain/recognizedDraft.ts`. Jest on recorded real Apple Vision lines; the simulator ran it on real still photos. The type was renamed from `ProductDraft` to `RecognizedProductDraft` (`src/types/index.ts`).*

```typescript
interface RecognizedProductDraft {
  photoUri: string;                  // label photo; shown on the review and the Scan_Result
  name: string | null;               // a suggestion only
  nameConfidence: number;            // advisory; below 0.6 gets the "Check this" marker; 0 when name is null
  nameCandidates: NameCandidate[];   // up to 4 lines, for chips
  quantity: number | null;           // set only when exactly one distinct quantity was read
  unit: string | null;
  quantityConfidence: number | null;
  quantityCandidates: QuantityCandidate[];
  dateType: DateType;                // 'unknown' unless an English keyword was read on an unambiguous date
  expiryDate: Date | null;           // never set from an ambiguous result
  manufactureDate: Date | null;      // only from an unambiguous 'manufacture' keyword reading
  foundDate: FoundDate | null;       // { date, rawText, kind }
  dateParse: DateParseResult;        // kept so the form can show candidates
  rawLines: string[];                // label photo lines, then date photo lines
}

interface RecognitionAdapter {
  recognise(input: { labelPhotoUri: string; datePhotoUri?: string }): Promise<RecognizedProductDraft>;
}
```

Options: the adapter calls the recogniser with `usesLanguageCorrection: false` for both photos (`RECOGNITION_OPTIONS`); the evidence is under TextRecognizer above.

Date contract (`recognizedDraft.ts`): the date photo is parsed first; only when it yields nothing is the label photo parsed. The two photos are never joined into one text. `ambiguous`: `expiryDate`, `manufactureDate` and `foundDate` stay null and `dateParse` carries every reading. `ok` with a manufacture keyword: `manufactureDate` only. `ok` with an English Use by or Best before keyword: `expiryDate`, `dateType` and `foundDate`. `ok` with no keyword: `foundDate` with kind `unknown`, while `dateType` stays `unknown` and `expiryDate` stays null; the review form (S04) asks "We found 27.03.2027. Is this Use by or Best before?" with Use by, Best before and "This is not an expiry date (discard)", and Save stays disabled until one is chosen (R22.4 and R22.5 allow an expiry date only together with a type). `none`: everything null.

Name and quantity (`labelExtractor.ts`): the name comes only from the label photo, ranked by documented heuristics (noise words, brand words and nutrition words are down-weighted); the draft carries a suggestion plus up to 4 candidates. A photo with no text gives a draft with empty `rawLines` and null fields, not an error (the screen shows the no-text message of R21.7). Errors: `RecognitionTimeoutError` after 30 s for the whole call, `TextRecognizerUnavailableError` when the native module is missing (an explicit state, never a silent fake), `TextRecognitionError` from the recogniser. `createRecognitionAdapter()` always builds the native one. The earlier `RecognitionItem` / `VisionCameraAdapter` description and `packagingDateRaw` are retired. Standby provider (Google Cloud Vision) sends images off the device and needs explicit consent (requirement 13.3); it was not needed or evaluated.

### RecipeProviderAdapter

```typescript
interface RecipeProviderAdapter {
  searchByIngredient(ingredient: string): Promise<RecipeSummary[]>;
  getRecipeDetail(id: string): Promise<Recipe>;
}
```

Concrete implementation: `TheMealDBAdapter` — calls `https://www.themealdb.com/api/json/v1/1/filter.php?i={ingredient}` then fetches full detail via `lookup.php?i={id}`. Lives in `src/integrations/recipes/` (proposed, per `.kiro/steering/structure.md`); screens never call it directly.

Search by selected products (R28): `searchByIngredient` is called once per selected ingredient name, up to `MAX_SEARCH_REQUESTS` (proposal: 3; the limit is a constant because the provider's rate limits are UNKNOWN, Q6). The summaries are merged and ranked by how many selected names they matched. Then `getRecipeDetail` is called for the top `MAX_DETAIL_REQUESTS` candidates (proposal: 10) because summaries carry no ingredient list; only full recipes are matched against the whole available Inventory (non-excluded lots) to compute Missing_Count and apply Threshold_N. If a cap cuts the candidate list, the results screen says so. Search is by name only, so a selected product named "Whole Milk" may return nothing; the no-results state says which names were searched. Demo/cached results carry `isDemo: true`.

Provider gaps that the design handles explicitly (nothing is invented): no servings (`servings` is `null`, shown "servings unknown", not scaled), no cooking time (`cookingTimeMinutes` is `null`, shown "time unknown", not filtered), free-text measures (quantity `null`, line marked "quantity not verified"), no allergens (every ingredient `unknown`). The current `Recipe` type uses `0` for an unknown time and `number` for servings; task 14.1 changes both to `number | null` after the author decides Q8 and Q9.

No-cost check (task 36): the free key `1` worked in two live requests. Rate limits, catalogue size and the terms for a published app are UNKNOWN. The check records the result of at least a dozen live requests (including several ingredients and a name that returns `null`) and the text of the provider's current terms page, and does not fill any unknown from memory. If the free key is not allowed for release, the decision is the author's (paid key breaks the EUR 0 budget; Spoonacular is not evaluated).

### PersistenceStore

SQLite via `react-native-sqlite-storage`. Three tables: `ingredients`, `saved_recipes`, `user_preferences`. All writes synchronous from the caller's perspective (SQLite transactions). No remote sync.

### ThemeEngine

React Context providing design token values (colours, font sizes) based on the active `AppearanceSetting`. Components consume via `useTheme()` hook. No hardcoded colour literals in component code. Theme switches within 400 ms via context update.

---

## Data Models

```typescript
type DateType = 'useby' | 'bestbefore' | 'unknown';
type AppearanceSetting = 'light' | 'dark' | 'system';
type PantryRule = 'enabled' | 'disabled';
type CompositionPolicy = 'markAndInclude';  // resolved: always mark and include
```

### Ingredient

```typescript
interface Ingredient {
  id: string;                          // UUID; stable id of this Ingredient_Lot
  name: string;                        // non-empty
  quantity: number;                    // ≥ 0 after any deduction
  unit: string;                        // e.g. "g", "ml", "pcs"
  expiryDate: Date | null;             // printed Use by / Best before date; null = unknown
  manufactureDate: Date | null;        // printed production date; separate; never an expiry
  dateType: DateType;                  // describes expiryDate only
  isSample: boolean;                   // true only during a Sample_Fridge session
}
```

Constraints: `quantity` must be ≥ 0 after any deduction (enforced by InventoryService). `expiryDate === null` and `dateType === 'unknown'` are equivalent; the save path normalises to both (R22.4). `dateType` of `useby` or `bestbefore` requires a valid `expiryDate` (R22.5). `manufactureDate` may be set with any `dateType` and is read by no date rule. Two lots of the same product are two rows with different ids (R25.3).

### Data model change and SQLite migration (task 32)

Today (`src/storage/db.ts`, `DB_VERSION = 1`): table `ingredients(id, name, quantity, unit, packaging_date INTEGER, date_type TEXT, is_sample, created_at, updated_at)`, dates stored as Unix seconds. The code only runs `CREATE TABLE IF NOT EXISTS` and records the version; it has no migration step yet, and the SQL has run once on the simulator (migration and an empty read) and never with a write.

Migration to `DB_VERSION = 2` (one transaction, run when `schema_version` is below 2):

1. `ALTER TABLE ingredients RENAME COLUMN packaging_date TO expiry_date;` (requires SQLite 3.25 or newer; whether the engine bundled in `react-native-sqlite-storage` 6.0.1 supports it is UNKNOWN, Q4.)
2. `ALTER TABLE ingredients ADD COLUMN manufacture_date INTEGER;` (nullable, no default.)
3. `INSERT OR REPLACE INTO schema_version (version) VALUES (2);`

Fallback if step 1 fails on the engine: `ALTER TABLE ingredients ADD COLUMN expiry_date INTEGER; UPDATE ingredients SET expiry_date = packaging_date;` and the old column stays in the table, unused and never read. Existing rows keep id, name, quantity, unit, `date_type` and the date value; the old date is read as `expiry_date` and `manufacture_date` is NULL (R22.6). Because earlier builds stored nothing the user could not see, no data is dropped.

Code changes that follow from the rename: `Ingredient.packagingDate` becomes `expiryDate` everywhere (types, `InventoryService` row mapping, `nearDate.ts`, `sampleFridge.ts`, `IngredientCard`, tests) using a semantic rename, plus the new `manufactureDate`. Dates are stored as Unix seconds of the local calendar day at 12:00 local time and compared by calendar day (proposal, Q5; the existing code uses `Math.floor(getTime()/1000)` and local-day comparison). The date-only convention is verified in Jest with a time-zone-shifted `now` and on the simulator.

### Recipe

```typescript
interface Recipe {
  id: string;
  title: string;
  imageURL: string | null;
  cookingTimeMinutes: number;
  servings: number;
  steps: string[];
  ingredients: RecipeIngredient[];
  sourceURL: string | null;
  sourceName: string;
  isDemo: boolean;                     // must be visibly labelled if true
  nutrition: NutritionInfo | null;     // null = not available; never substitute zero
}

interface RecipeIngredient {
  name: string;
  quantity: number;
  unit: string;
  allergenStatus: AllergenStatus;
}

type AllergenStatus =
  | { type: 'known'; allergens: string[] }  // list of allergens present
  | { type: 'free' }                        // confirmed allergen-free
  | { type: 'unknown' };                    // composition not available

interface NutritionInfo {
  energyKcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbsG: number | null;
  sourceLabel: string;
  // null fields are absent, never displayed as zero
}
```

### RecipeMatchResult

```typescript
interface RecipeMatchResult {
  recipe: Recipe;
  scaledIngredients: RecipeIngredient[];  // after portion scaling
  missingCount: number;                   // distinct positions with shortfall
  shortfalls: IngredientShortfall[];
}

interface IngredientShortfall {
  ingredientName: string;
  needed: number;
  available: number;
  unit: string;
  // deficit = needed - available (computed)
}
```

### UserPreferences

```typescript
interface UserPreferences {
  allergyFilter: string[];              // allergen names
  thresholdN: number;                   // max missing count, 0 = strict
  defaultServings: number;
  defaultTimeMinutes: number;
  appearance: AppearanceSetting;
  pantryEnabled: boolean;               // resolved: user toggle, default true
  compositionPolicy: 'markAndInclude';  // resolved: fixed value
}
```

### CookingSession (in-memory only)

```typescript
interface CookingSession {
  id: string;               // UUID; used for deduplication of confirm events
  recipeId: string;
  currentStepIndex: number;
  confirmedUsage: boolean;  // true once S10 confirm is tapped
}
```

---

## Screen Layouts

All layouts are low-fidelity structure guides. The approved reference image (`design/approved-day-night.png`) is the only final visual artefact for S02. All other screens await author review.

---

### S01 — Welcome

Ghost: large normal ghost, centred above illustration, welcoming pose.

```
DAY                                   NIGHT
┌──────────────────────────────────┐  ┌──────────────────────────────────┐
│  [Full-bleed watercolour kitchen │  │  [Same room; moon+stars visible  │
│   illustration — wide crop       │  │   through window; amber lamp on] │
│   showing full room]             │  │                                  │
│                                  │  │                                  │
│         👻 (large, friendly)     │  │         👻 (large, friendly)     │
│                                  │  │                                  │
│      Reap & Eat                  │  │      Reap & Eat                  │
│   Your little kitchen helper     │  │   Your little kitchen helper     │
│                                  │  │                                  │
│  ┌──────────────────────────┐    │  │  ┌──────────────────────────┐   │
│  │  Try a sample fridge 🧪  │    │  │  │  Try a sample fridge 🧪  │   │
│  └──────────────────────────┘    │  │  └──────────────────────────┘   │
│  ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┐    │  │  ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┐   │
│  │  Add my ingredients      │    │  │  │  Add my ingredients      │   │
│  └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┘    │  │  └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┘   │
│                                  │  │                                  │
│  (no bottom nav)                 │  │  (no bottom nav)                 │
└──────────────────────────────────┘  └──────────────────────────────────┘
```

Key components: `KitchenIllustrationView`, `GhostView(size: .large, pose: .normal)`, serif `AppTitleView`, two `PillButton`s (primary filled / secondary outlined).

Interaction notes:
- "Try a sample fridge" → loads `Sample_Fridge` into a sandboxed session, navigates to S02 with all cards labelled.
- "Add my ingredients" → navigates to S02 with empty real inventory.
- No permissions requested here.

---

### S02 — Fridge (approved reference)

> **Implementation note 2026-12-02.** The sketch is the low-fi layout; the built screen differs in these ways. (1) Cards have ONE fixed size per text size (`cardHeight()` in `src/components/IngredientCard.tsx`, font scale capped at 3.2): 179 x 130 pt at the default text size in two columns, measured with `onLayout` on the simulator with in-memory data (`.kiro/reports/screenshots-cards-2026-12-02/`). From font scale 1.35 (accessibility-medium) the existing single-column fallback applies (370 x 257 at accessibility-medium, 370 x 343 at accessibility-extra-large); the 2-column grid is seen only at the default size. Names are one line with tail ellipsis (an accessibility label on the card was checked in Jest only). Foods without art show `FoodThumb`, a letter placeholder (interim). Cook cards (`CookLotCard`) have a minimum height of 104 only. OPEN: an empty gap between the quantity and the date pill, because the fixed height is a safe upper bound. (2) Saved cards open S05 on tap; sample cards do not. (3) The header has a control cluster over the art (`FridgeHeaderControls`): Add [+], an "Allergens" text pill (label "Allergens and settings") and a sun / moon toggle; the title is centred on one line and shrinks at accessibility-medium (updated after commit 70e2784; earlier a text button "Settings" made the title wrap to three lines). (4) The header art is cropped to its own aspect ratio, anchored bottom and 70% across (`kitchenHeaderLayout.ts`, `KitchenHeader.tsx`), so the baked top band is clipped; a `StatusBarScrim` veil keeps the clock legible, because the status bar text colour follows the iPhone and not the app theme in the simulator (cause not found, Q29). Q27 stays open until the author accepts the art. Cards in one grid share one height including the optional "Date has passed" line (`cardExtrasFor`). Evidence: Jest + simulator; nothing on a phone by an agent.

Ghost: normal welcoming ghost sitting atop the fridge in the illustration. Near-date costumed ghost appears **above** the affected ingredient card (not replacing the main ghost).

```
DAY                                   NIGHT
┌──────────────────────────────────┐  ┌──────────────────────────────────┐
│  [Kitchen illustration ~40%      │  │  [Same room; moon+stars; lamp;   │
│   Ghost on fridge top]           │  │   cooler window light]           │
│                                  │  │                                  │
│  My little fridge         [+]    │  │  My little fridge         [+]   │
│ ─────────────────────────────── │  │ ─────────────────────────────── │
│  ┌────────────┐  ┌────────────┐  │  │  ┌────────────┐  ┌────────────┐ │
│  │ 👻 (cape)  │  │            │  │  │  │ 👻 (cape)  │  │            │ │
│  │ [food img] │  │ [food img] │  │  │  │ [food img] │  │ [food img] │ │
│  │ Spinach    │  │ Eggs       │  │  │  │ Spinach    │  │ Eggs       │ │
│  │ 200 g      │  │ 6 pcs      │  │  │  │ 200 g      │  │ 6 pcs      │ │
│  │[🟠 Use by  │  │[◻ Best bef.│  │  │  │[🟠 Use by  │  │[◻ Best bef.│ │
│  │  Nov 10]   │  │  Dec 02]   │  │  │  │  Nov 10]   │  │  Dec 02]   │ │
│  └────────────┘  └────────────┘  │  │  └────────────┘  └────────────┘ │
│  ┌────────────┐  ┌────────────┐  │  │  ┌────────────┐  ┌────────────┐ │
│  │ [food img] │  │ [food img] │  │  │  │ [food img] │  │ [food img] │ │
│  │ Tomatoes   │  │ Milk       │  │  │  │ Tomatoes   │  │ Milk       │ │
│  │ 3 pcs      │  │ 500 ml     │  │  │  │ 3 pcs      │  │ 500 ml     │ │
│  │[◻ Date not │  │[◻ Best bef.│  │  │  │[◻ Date not │  │[◻ Best bef.│ │
│  │    set]    │  │  Dec 15]   │  │  │  │    set]    │  │  Dec 15]   │ │
│  └────────────┘  └────────────┘  │  │  └────────────┘  └────────────┘ │
│                                  │  │                                  │
│  ┌──────────────────────────────┐│  │  ┌──────────────────────────────┐│
│  │   🍲 What can I cook?        ││  │  │   🍲 What can I cook?        ││
│  └──────────────────────────────┘│  │  └──────────────────────────────┘│
│ ┌────────┬────────┬─────────────┐│  │ ┌────────┬────────┬─────────────┐│
│ │🧊Fridge│ 🍳Cook │ 🔖Saved     ││  │ │🧊Fridge│ 🍳Cook │ 🔖Saved     ││
│ └────────┴────────┴─────────────┘│  │ └────────┴────────┴─────────────┘│
└──────────────────────────────────┘  └──────────────────────────────────┘
```

Key components: `KitchenIllustrationView`, `GhostView(pose: .normal)`, two-column `IngredientCardGrid`, `DatePill` (near-date: apricot/salmon; normal: muted; no-date: "Date not set"), `CostumedGhostView` above near-date cards, `PillButton("🍲 What can I cook?")`, `BottomNavBar`.

Sample session: every card carries a persistent "Sample" badge overlay.

---

### S03 — Add Product (manual form and camera scan)

> **Update 2026-11-22.** S03 is the entry for adding one product. It offers a manual form (works without camera permission, Part A) and a "Scan with camera" action (Part B). The form is the shared `ProductDraftForm` component, also used by S04 and S05: name, quantity, unit, date type, Expiry_Date, Manufacture_Date. Camera flow: capture the package name photo, then an optional second photo of the date text ("Add date photo" or "Skip"), then recognition, then S04 with the draft. One package per scan. A line on the camera screen says the ghost appears on the captured photo and that live tracking is not part of this version (R26.8). The layout below is the camera part of the original S03.

> **Implementation note 2026-11-30.** Built as `ScanFlow` (`src/screens/ScanFlow.tsx`) over the `useScanFlow` state machine, with `ScanCameraView` and `ScanCaptureView`. Permission is requested only after the user taps "Scan with camera". Differences from the layout: the "From library" button is NOT built (it needs an image-picker dependency; open question Q23), and "Choose from library" in the permission-denied state is therefore also absent: the way out is "Enter it by hand". Every blocked or error state (denied, restricted, module unavailable, no text, timeout, failure) offers "Enter it by hand". In `__DEV__` only, a source labelled "Developer: use a sample photo from this Mac" feeds the same capture steps with the author's still photos; it is not part of a release build by design (that a Release bundle drops it is unverified, Q20).

Ghost: small ghost peeking from top corner, curious pose.

```
┌──────────────────────────────────┐
│ ←  Add ingredients               │
│                          👻 (sm) │
│  ┌────────────────────────────┐  │
│  │                            │  │
│  │    [Camera viewfinder]     │  │
│  │                            │  │
│  │   ┌ ─ ─┐        ┌─ ─ ┐   │  │
│  │   │    │        │    │   │  │
│  │                            │  │
│  │   └ ─ ─┘        └─ ─ ┘   │  │
│  │                            │  │
│  └────────────────────────────┘  │
│   Point at your fridge or        │
│   products                       │
│                                  │
│  ┌────────────┐ ┌──────────────┐ │
│  │📷 Take photo│ │🖼 From library│ │
│  └────────────┘ └──────────────┘ │
│         Enter manually instead   │
└──────────────────────────────────┘

PROCESSING STATE (overlay on viewfinder):
│  ┌────────────────────────────┐  │
│  │                            │  │
│  │       ◌ (spinner)          │  │
│  │   Recognising items...     │  │
│  └────────────────────────────┘  │

PERMISSION DENIED STATE (replaces viewfinder):
│  ┌────────────────────────────┐  │
│  │                            │  │
│  │   🚫                       │  │
│  │   Camera access needed     │  │
│  │   Open Settings to allow   │  │
│  │   [Open Settings]          │  │
│  │                            │  │
│  │   Or: choose from library  │  │
│  └────────────────────────────┘  │
```

Key components: `CameraViewfinderView`, `ProcessingOverlayView`, `PermissionDeniedView`, `IconButton` × 2, `TextLinkButton("Enter manually instead")`.

Interaction notes:
- Permission is requested **only** when user taps a photo action button, not on screen appear.
- Processing state must not allow navigation away (disable back until complete or failed).
- On recognition failure: dismiss spinner, show inline error with retry option.

---

### S04 — Review Product Draft

> **Implementation note 2026-11-30.** Built as `ProductDraftScreen` with `useReviewDraft` and `src/domain/reviewDraft.ts` over the shared `ProductDraftForm`; the date behaviour is the contract under RecognitionAdapter. The multi-item mock below was not built.

> **Update 2026-11-22.** S04 shows one `Product_Draft` in the shared `ProductDraftForm` (not a list of fridge items). Fields from recognition are prefilled only when recognised; empty fields stay empty; fields with confidence below 0.6 carry a "check this" marker. When the `DateParseResult` is `ambiguous`, the Expiry_Date field stays empty and the form shows the readings as tappable chips ("3 Apr 2026", "4 Mar 2026") plus "Type a date", and shows each date with its label (Use by, Best before, Manufacture) when there are several; a two-digit year suggestion is also a chip, never prefilled. A date recognised as Manufacture goes to the Manufacture_Date field only. The user picks the date type when the keyword is missing. "Save to fridge" is enabled only when the form obeys R22.4 and R22.5, and adds exactly one Ingredient_Lot. The multi-item layout below is the original list design and applies only to a future multi-product scan (out of scope).

Ghost: small ghost at top right, holding a tiny clipboard.

```
┌──────────────────────────────────┐
│ ←  Review ingredients   [3]  👻  │
│ ─────────────────────────────── │
│ ┌──────────────────────────────┐ │
│ │ 🥬 [Spinach___] [200] [g] [📅]│✕│
│ │     ~~~~~~~~~~~~ (uncertain) │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ 🥚 [Eggs______] [6__] [pcs][📅]│✕│
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ 🥛 [Milk______] [500] [ml][📅]│✕│
│ │     ~~~~~~~~~~~~ (uncertain) │ │
│ └──────────────────────────────┘ │
│ ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐ │
│ │  +  Add missed item          │ │
│ └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘ │
│                                  │
│  ┌──────────────────────────────┐│
│  │       Save to fridge         ││
│  └──────────────────────────────┘│
└──────────────────────────────────┘
```

Key components: `RecognitionDraftList`, `RecognitionItemRow` (inline-editable name, qty, unit, date), `UncertainFieldHighlight` (soft amber underline), `AddMissedItemRow` (dashed border), `PillButton("Save to fridge")`.

Interaction notes:
- Uncertain fields (low-confidence recognition) shown with amber underline; user must confirm or correct before save.
- Date field left empty if no date detected — never pre-filled with a fabricated date.
- Tapping ✕ removes the item from the draft; inventory is unchanged until save.
- Cancel / back leaves inventory unchanged.

---

### S05 — Ingredient Detail

> **Implementation note 2026-12-02.** Built as `src/screens/IngredientDetailScreen.tsx`, opened as a full-screen modal by tapping a real Fridge card. Title "Edit product" with a text "Back" control; no food illustration and no ghost beside the title. The form is the shared `ProductDraftForm` prefilled with the saved values. Save updates the SAME id (`InventoryService.update`), a double tap writes once, and Save is off until the values differ and are valid. The destructive button reads "Remove product"; it opens a confirmation ("Remove <name> from your fridge? This cannot be undone.") with Cancel and Remove, and there is NO undo (the confirmation is the alternative R3.4 allows). Back with edits asks "Discard your changes?" ("Keep editing" / "Discard"). A passed saved date shows "The saved date has passed." The quantity must stay above 0 (use Remove to have none). NOT built: "Find recipes using this" (the sketch's secondary button; task 12.1 stays open). Evidence: Jest (`__tests__/EditFlow.test.tsx`) and simulator with real SQLite (`.kiro/reports/screenshots-edit-2026-12-01/`, temporary driver for the taps; sqlite3 showed exactly the edited row changed and the removed row deleted). Not checked: finger taps, keyboard, VoiceOver, largest sizes, a phone.

Ghost: tiny idle ghost beside the ingredient name in the header.

```
┌──────────────────────────────────┐
│ ←  Spinach 👻                    │
│                                  │
│         [Food illustration]      │
│                                  │
│  Name                            │
│  ┌──────────────────────────┐    │
│  │ Spinach                  │    │
│  └──────────────────────────┘    │
│  Quantity              Unit      │
│  ┌─────────────┐  ┌──────────┐   │
│  │ 200         │  │ g      ▾ │   │
│  └─────────────┘  └──────────┘   │
│  Expiry date                     │
│  ┌──────────────────────────┐    │
│  │ 10 Nov 2026              │    │
│  └──────────────────────────┘    │
│  Date type                       │
│  ┌──────┬─────────────┬───────┐  │
│  │Use by│ Best before │Unknown│  │
│  └──────┴─────────────┴───────┘  │
│                                  │
│  [ Find recipes using this ]     │
│                                  │
│  ─────────────────────────────   │
│         Remove ingredient        │  ← destructive, red/muted
└──────────────────────────────────┘
```

Key components: `FoodIllustrationView`, `FormTextField`, `QuantityField`, `UnitPicker`, `DatePicker`, `SegmentedControl(DateType)`, `SecondaryButton("Find recipes using this")`, `DestructiveButton("Remove ingredient")`.

Interaction notes:
- Remove shows a confirmation sheet (recoverable) before deleting.
- Saving with no date sets `dateType = .unknown` and `expiryDate = nil`. The form also shows an optional Manufacture date field (separate; labelled "Manufacture date (does not set an expiry)").
- "Find recipes using this" → navigates to S06 pre-filtered to this ingredient.

---

### S06 — Cook Preferences

Ghost: ghost peeking from behind the cook pot icon on the CTA button.

```
┌──────────────────────────────────┐
│ ←  What can I cook?              │
│ ─────────────────────────────── │
│  Available time                  │
│  ┌─────┬──────────────────┬─────┐│
│  │  −  │   30 minutes     │  +  ││
│  └─────┴──────────────────┴─────┘│
│  Servings                        │
│  ┌─────┬──────────────────┬─────┐│
│  │  −  │        2         │  +  ││
│  └─────┴──────────────────┴─────┘│
│  Missing ingredients allowed     │
│  ┌─────┬──────────────────┬─────┐│
│  │  −  │ 0 — Strict mode  │  +  ││
│  └─────┴──────────────────┴─────┘│
│  Allergies                       │
│  ┌──────────────────────────────┐│
│  │ [Gluten] [Dairy]  Edit →     ││
│  └──────────────────────────────┘│
│  Pantry staples                  │
│  ┌──────────────────────────────┐│
│  │ Assume pantry staples: ON    ││
│  └──────────────────────────────┘│
│                                  │
│  ┌──────────────────────────────┐│
│  │ 🍲👻 Find recipes            ││
│  └──────────────────────────────┘│
└──────────────────────────────────┘
```

Key components: `StepperRow` × 3, `AllergenChipList`, `PantryRuleStatusRow` (shows the current pantry toggle state; default ON), `PillButton("Find recipes")`.

Interaction notes:
- Threshold_N = 0 label shows "Strict — I have everything".
- Tapping "Edit →" on allergies opens S12 Settings scrolled to allergy section.
- If inventory is empty on arrival, show inline warning; CTA remains but results will be empty.
- Pantry row must never silently assume staples available — show explicit policy or "(to be configured)" text.

---

### S06 update — Cook tab: select products

> **Version note 2026-11-26.** Author decision: the first version has no servings, no cooking time and no portion scaling. S06 shows the Threshold_N stepper only; the time and servings steppers are deferred, not deleted (Q8, Q9). The "Find recipes" button passes the Selected_Ingredients and N to S07.

> **Update 2026-11-22.** The Cook tab root shows, above the preference rows, the saved lots as a selectable list: name, quantity, date pill and the costumed ghost from the Date_Rules_Module (same card component as the Fridge, compact). Tap toggles a lot into the Selected_Ingredients (in memory only). Expired_Use_By_Lots appear in a separate group "Use by date has passed", not selectable. A camera button opens the Cook scan (S13). The N stepper shows 0 as "Strict: I have everything". The "Find recipes" button is enabled with at least one selected lot. Fridge's "What can I cook?" opens this tab. Selecting never changes the Inventory.

### S07 — Recipe Results

> **Implementation note 2026-12-02 (batching).** The sketch shows one list; the built screen opens recipes in batches. The first search runs the name searches (cap 3 names, `MAX_SEARCH_REQUESTS`) and opens the first 10 recipes (`MAX_DETAIL_REQUESTS`). A summary line (a polite live region) states the truth, for example "Opened 10 of 112 recipes found for Milk.", never "found" for the opened count. A button "Check 10 more recipes" (label counts down to "Check 1 more recipe") opens the next batch on tap only; while it loads the button is replaced by a spinner and "Checking more recipes…". The total is capped at 60 (`MAX_TOTAL_DETAIL_REQUESTS`, in `RecipeProviderAdapter.ts`; the provider's limits are UNKNOWN) and the screen then says "Checked 60 of N recipes. The search stops here to protect the free recipe source." with no button; when all are open it says it checked all. Raising or lowering N re-matches the opened recipes with no request. A failed first search shows the error state and no results (R28.8). A failed LATER batch keeps the opened recipes and shows a banner with Retry. The no-match state says "No recipe fits yet." with the counts and offers both "Check more" and "Change missing allowed". The ghost in the no-match state is now the normal ghost. Evidence: Jest (`RecipeResultsPaging.test.tsx`, `useRecipeSearchPaging.test.tsx`) and simulator with the real network (`screenshots-more-recipes-2026-12-02`); the busy state, the stop at 60 and the failed-batch banner are Jest only. Both bottom buttons use the primary style, and "Change missing allowed" sits below the first fold at accessibility-medium.

> **Version note 2026-11-26.** Same decision. Cards show no time and no servings (the sketch below still shows them and is the deferred layout). S07 calls `searchBySelectedNames` then `match()`, and shows `capped` and `skippedNames` as "the search was not complete". Cards show title, image, used selected products, missing count and items, "quantity not verified" marks, the allergen-incomplete banner and the source name. No-match state suggests raising N.

Ghost: no ghost on recipe cards; ghost appears only in empty/no-match state (shrug pose).

```
┌──────────────────────────────────┐
│ ←  Recipes for you          🔧  │
│ ─────────────────────────────── │
│ ┌──────────────────────────────┐ │
│ │[img]  Vegetable Omelette     │ │
│ │       ⏱ 15 min  👥 2         │ │
│ │  ██████████░░░░░░  2 missing │ │
│ │  allrecipes.com              │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │[img]  Tomato Pasta           │ │
│ │       ⏱ 25 min  👥 2         │ │
│ │  ████████████████  ✓ Ready   │ │
│ │  bbc.co.uk/food              │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │[img]  [Demo] Spinach Toast   │ │
│ │       ⏱ 10 min  👥 1         │ │
│ │  ███████████░░░░░  1 missing │ │
│ │  Demo recipe                 │ │
│ └──────────────────────────────┘ │
└──────────────────────────────────┘

LOADING STATE:
│ ┌──────────────────────────────┐ │
│ │ ░░░░ ░░░░░░░░░░░░░░░░░░░░░  │ │   shimmer skeleton
│ └──────────────────────────────┘ │

NO-MATCH STATE:
│         👻 (shrug pose)          │
│   No matches — try adjusting     │
│   your preferences               │
│  [ Adjust time ]  [ Change N ]   │
```

Key components: `RecipeCard` (image, title, time, servings, `IngredientMatchBar`, source name), `DemoBadge` (visible on non-live results), `SkeletonCard`, `EmptyResultsView(ghost: .shrug)`.

Interaction notes:
- Demo / cached results carry a visible "Demo" or "Cached" badge — never presented as live search.
- Match bar: green (available) / amber (partial) / red (missing) segments proportional to ingredient counts.
- Filter icon opens a sheet to adjust preferences without full back navigation.

---

### S08 — Recipe Detail

> **Version note 2026-11-26.** Same decision. This version has no `ServingsStepper`, no time or servings row and no `PortionScaler` call; the sketch below shows the deferred layout. Ingredients show the measure text as written, a missing or available state per line and "Allergen status unknown". "Start cooking" is shown disabled with an honest note until S09 exists. The save button appears only if a saved-recipe storage service exists.

Ghost: tiny excited ghost beside the "Start cooking" button.

```
┌──────────────────────────────────┐
│ ← (floating)                🔖  │
│ ┌──────────────────────────────┐ │
│ │  [Full-width recipe image]   │ │
│ │  Vegetable Omelette     ████ │ │
│ └──────────────────────────────┘ │
│ ~~ [cookbook divider line] ~~~~  │
│  🔖  (deferred: ⏱ time, 👥 stepper) │
│                                  │
│ ▸ Why this recipe?               │
│   Uses 5 of your 6 ingredients   │
│                                  │
│  Ingredients         You have    │
│  ─────────────────────────────   │
│  ✓ Spinach   200g    200g  ✓    │
│  ✓ Eggs      4 pcs   6 pcs ✓    │
│  ⚠ Cheese    100g    0g   −100g  │
│  ? Pepper    ?       ?    ⚠ unk. │
│                                  │
│  Source: allrecipes.com →        │
│                                  │
│ ▸ Nutrition (per serving)        │
│   Energy 320 kcal · Protein 18g  │
│   Fat 22g · Carbs 8g             │
│   Source: Edamam                 │
│                                  │
│ ─────── (sticky bottom) ─────── │
│ ┌──────────────────────────────┐ │
│ │  👻 Start cooking            │ │
│ └──────────────────────────────┘ │
└──────────────────────────────────┘
```

Key components: `RecipeImageHeader`, floating `BackButton`, `WhySuggestedSection` (collapsible), `IngredientMatchTable` (shows shortfalls, unknown allergen warnings), `SourceAttributionLink`, `NutritionSection` (collapsed by default; absent values shown as "—" not "0"), `StickyBottomBar` with `PillButton`.

Interaction notes:
- Deferred (2026-11-26): serving count change triggering `PortionScaler` → `RecipeMatchingService` recompute. Not in this version.
- Unknown allergen status: "⚠ Allergen status unknown" inline on that ingredient row.
- Nutrition section absent entirely if no data; never shows zeros for absent nutrients.
- Save button (🔖) toggles saved state; saves to local `Saved_Recipes`.

---

### S09 — Cooking Steps

> **Implementation note 2026-11-30.** Built (`CookingStepsScreen`, `CookingFlowScreen`, `src/state/cookingSession.tsx`). Buttons: Previous, Next and "I finished cooking" on the last step. No ghost is drawn (the only ghost art is the near-date costume), so there is no pose change and no Reduce Motion path. Starting and stepping write nothing; the step is kept in memory when the user leaves and returns in the same app session.

Ghost: small encouraging ghost top-right; changes to celebration pose on the final step.

```
┌──────────────────────────────────┐
│  ████████████░░░░░░  Step 3 of 5 │
│                          👻(enc) │
│                                  │
│                                  │
│   3                              │
│                                  │
│   Beat the eggs with a pinch     │
│   of salt. Add a splash of       │
│   milk and mix well.             │
│                                  │
│   (Large readable text ≥ 20pt,   │
│    generous line height)         │
│                                  │
│                                  │
│                                  │
│  ┌──────┐              ┌───────┐ │
│  │  ←   │              │  →   │ │
│  └──────┘              └───────┘ │
│  (Back)                (Next)    │
│          [last step: "Finish"]   │
└──────────────────────────────────┘
```

Key components: `StepProgressBar`, `StepNumberLabel`, `StepTextView(fontSize: ≥20pt)`, `GhostView(pose: .encouraging / .celebration)`, `NavigationArrowPair`.

Interaction notes:
- No illustration header — full screen for step text readability.
- No mandatory animation on step transitions; standard push/fade acceptable.
- "Finish" on last step → navigates to S10.
- Session state (current step index) preserved within the same app session; allows resuming if user navigates away.

---

### S10 — Confirm Usage

> **Implementation note 2026-11-30.** Built (`ConfirmUsageScreen`, `src/domain/usageProposal.ts`). Buttons: "Confirm and update fridge" and "Keep fridge unchanged". Amounts are prefilled only when the recipe quantity is comparable with the lot's unit (converted into the lot unit); otherwise the field is empty with "Enter the amount you used". No servings and no scaling. One lot is proposed per product, earliest usable date first, and the user can change the lot. Confirm calls `InventoryService.deduct` once with a fresh session id created each time S10 opens; a repeated id raises `DuplicateCookingSessionError`, which the screen shows as "Already recorded". Lots that reach 0 stay in the database and are hidden by the Fridge and Cook lists.

Ghost: gentle anticipatory ghost beside the confirm button.

```
┌──────────────────────────────────┐
│  Used ingredients?               │
│ ─────────────────────────────── │
│ ┌──────────────────────────────┐ │
│ │ Spinach   Used [200] of 200g │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Eggs      Used [4_] of 6 pcs │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ Milk      Used [0__] of 500ml│ │
│ └──────────────────────────────┘ │
│                                  │
│  ┌──────────────────────────────┐│
│  │ 👻 Confirm & update fridge  ││
│  └──────────────────────────────┘│
│  ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐ │
│  │   Keep fridge unchanged     │ │
│  └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘ │
└──────────────────────────────────┘

VALIDATION ERROR (qty > available):
│ ┌──────────────────────────────┐ │
│ │ Spinach   Used [300]⚠ of 200g│ │  ← amber highlight
│ └──────────────────────────────┘ │
```

Key components: `UsageDeductionList`, `UsageRow` (editable qty field, validation highlight), `PillButton("Confirm & update fridge")`, `OutlinedButton("Keep fridge unchanged")`.

Interaction notes:
- Pre-filled with recipe quantities used for the matched serving count.
- Validation prevents saving if any edited amount exceeds available stock (field highlighted amber).
- Confirm button disabled while any validation error is present.
- Duplicate submission guard: `cookingSessionID` checked before applying deduction; a duplicate changes nothing; the UI treats `DuplicateCookingSessionError` as "already recorded".
- "Keep fridge unchanged" dismisses without any inventory change.

---

### S11 — Saved Recipes
> **Implementation note 2026-12-02.** Built (`src/screens/SavedRecipesScreen.tsx`, `src/storage/SavedRecipesService.ts`, `src/state/useSavedRecipes.ts`). The list card shows image, title and source only; no cooking time (deferred 2026-11-26) and no match badge. Opening a recipe recomputes the match against the current inventory and shows S08 with "Missing: N ingredients". Unsaving is a "Remove" button with a confirmation, not a swipe. The empty state uses the normal ghost. Evidence: Jest and simulator with real SQLite (`.kiro/reports/screenshots-saved-2026-12-02/`, temporary driver for taps); offline behaviour Jest only; nothing seen on a phone by an agent.

Ghost: sad-cute ghost (with empty bookmark) in the empty state only; no ghost on populated list.

```
┌──────────────────────────────────┐
│  Saved recipes                   │
│ ─────────────────────────────── │
│ ┌──────────────────────────────┐ │
│ │[img]  Tomato Pasta           │ │
│ │       ⏱ 25 min               │ │
│ │       ✓ Ready to cook        │ │← green badge
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │[img]  Vegetable Omelette     │ │
│ │       ⏱ 15 min               │ │
│ │       ⚠ 1 missing            │ │← amber badge
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │[img]  Vegetable Soup         │ │
│ │       ⏱ 40 min               │ │
│ │       🔴 Restock needed      │ │← muted badge
│ └──────────────────────────────┘ │
│                                  │
│ ← swipe left on card to unsave   │
└──────────────────────────────────┘

EMPTY STATE:
│         👻 (sad-cute, bookmark)  │
│   Nothing saved yet —            │
│   find a recipe and tap 🔖       │
```

Key components: `SavedRecipeCard` (match badge recomputed against current inventory on open), `SwipeToUnsaveAction`, `EmptyStateView(ghost: .sadBookmark)`.

Interaction notes:
- Match badge is computed fresh on every list appear; it reflects current inventory, not the state when the recipe was saved.
- Offline: list is fully available; source link shows "(requires network)" tooltip.

---

### S12 — Settings

> **Implementation note 2026-12-02 (first version).** Built as `src/screens/SettingsScreen.tsx`, an in-screen modal titled "Allergens and settings", opened by the "Allergens" text pill in the Fridge header at the allergens section (updated after commit 70e2784; the first version used a text button "Settings"; there is still no icon art). It differs from the sketch: allergens are 14 EU toggles ("Cereals containing gluten" is stored as `gluten`, "Tree nuts" as `tree nuts`) plus one custom allergen field, all stored as lower-case keys in `allergyFilter` (`src/domain/allergens.ts`); two honesty texts are always visible ("Reap & Eat never says a recipe is allergy-safe..." and "TheMealDB ... provides no allergen data, so this filter cannot remove any recipe yet"); appearance is one switch, "Follow my iPhone's light or dark setting" (on = `system`, the default; off keeps the mode showing), and the Light / Dark choice moved to the sun / moon toggle in the Fridge header (`FridgeHeaderControls`, `ThemeIcons`), which applies at once and turns the switch off; the pantry switch is default on and lists the staples from `PANTRY_STAPLE_NAMES` (`src/domain/ingredientName.ts`) with a note that the list is a proposal; an "About your data" text; every control saves at once and a failed save keeps the value on screen with a note. NOT built: the preview token strip, the composition-policy row (R16.6), the ghost beside the version, a real settings icon, the cooking defaults (time and servings deferred). In development builds the Cook tab also has "Developer: preview the cooking-done animation". Evidence: Jest (`__tests__/Settings.test.tsx`) and simulator (`screenshots-settings-2026-12-02`, temporary driver). Not checked: real taps, VoiceOver, largest sizes, Reduce Motion, 3:1 contrast of unselected allergen row borders at night.

Ghost: tiny signature ghost beside the app version at the bottom.

```
┌──────────────────────────────────┐
│  Settings                        │
│ ─────────────────────────────── │
│  ALLERGIES                       │
│  [Gluten ✕] [Dairy ✕] [+ Add]   │
│  ┌──────────────────────────────┐│
│  │  Type allergen name…         ││
│  └──────────────────────────────┘│
│                                  │
│  APPEARANCE                      │
│  ┌──────┬────────┬──────────┐    │
│  │ Light│  Dark  │  System  │    │
│  └──────┴────────┴──────────┘    │
│  [preview token strip]           │
│                                  │
│  COOKING DEFAULTS                │
│  Pantry staples  [ ON  toggle ]  │
│  Unknown composition [mark+incl.]│
│                                  │
│  ABOUT YOUR DATA                 │
│  All your ingredients, recipes   │
│  and preferences stay on this    │
│  device. Nothing is sent to any  │
│  server.                         │
│                                  │
│  ─────────────────────────────   │
│                          👻 v0.1  │
└──────────────────────────────────┘
```

Key components (as designed; the built first version uses toggles and the "Follow my iPhone's light or dark setting" switch instead of `AllergenChipEditor` and `AppearanceSegmentedControl`, see the note above): `AllergenChipEditor`, `AppearanceSegmentedControl` (applies theme immediately), `ThemePreviewTokenStrip`, `PantryRuleToggle` (default ON), `CompositionPolicyRow` (read-only: mark and include), `DataUseExplanationText`.

Interaction notes:
- Theme change applies immediately without requiring Save.
- The pantry toggle (default on) is editable. The composition policy row is read-only: recipes with incomplete allergen information are shown with a warning.

---

### S13 — Cook Scan (scan an existing product)

Ghost: costumed ghost on the captured photo only when the confirmed lot is near-date or passed (Date_Rules_Module). No other ghost is drawn on S13 (the small curious ghost of S03 has no asset).

> **Implementation note 2026-11-30 (tasks 40.1, 40.2, 41.1; Jest and Simulator).** `CookScanScreen` runs `ScanFlow` (variant `cook`), then `useCookScanMatch` and `ProductMatcher`. Buttons as built: proposal "Yes, this one" and "Not this"; picker "Use this lot" and "Choose from my list"; no match "Choose from my list" and "Add it"; after confirming, the Scan_Result and "Done". The date-differs review is `DateReviewSheet`: both dates, the text "Your saved date is kept and nothing is changed.", and the buttons "Use this lot anyway" and "Cancel". There is no "Replace date" (requirement 25.8 as reworded 2026-11-30). "Add it" opens the existing Add review (S04) with the recognised draft; the saved lot is not selected for cooking automatically. A tapped name chip re-runs the match. No change to the Inventory happens anywhere in this screen (checked by guard tests and by sqlite3 before and after a simulator run).

```
CAPTURE                               RESULT (after the user confirms the lot)
┌──────────────────────────────────┐  ┌──────────────────────────────────┐
│ ←  Scan a product                │  │ ←  Your product                  │
│  [Camera viewfinder]             │  │  ┌────────────────────────────┐  │
│  Step 1 of 2: the package name   │  │  │ [captured photo]           │  │
│  [📷 Take photo]                 │  │  │      👻 (cape)             │  │
│  Step 2 (optional): the date     │  │  └─────────────────────────────┘  │
│  [📷 Date photo]  [Skip]         │  │  Spinach · 200 g                 │
│  The ghost appears on the photo. │  │  Use by 10 Nov   Date has passed │
│  Live tracking is not included.  │  │  [ Done ]                        │
└──────────────────────────────────┘  └──────────────────────────────────┘

MATCH PROPOSAL                        SEVERAL LOTS (S14, bottom sheet)
│ We found: Spinach · 200 g        │  │ Which one is this?               │
│ Use by 10 Nov                    │  │ ○ Spinach 200 g · Use by 10 Nov  │
│ [Yes, this one] [Not this]       │  │ ○ Spinach 150 g · Use by 14 Nov  │
│                                  │  │ [Use this lot] (none pre-selected)│
NO MATCH                              DATE DIFFERS (review)
│ No saved product matches.        │  │ Scanned: 3 Apr 2026              │
│ [Choose from my list] [Add it]   │  │ Saved:   10 Nov 2026             │
                                      │ [Use this lot anyway] [Cancel]   │
```

Key components: `ScanCaptureView`, `ScanMatchProposalView`, `LotPickerSheet` (S14), `DateReviewSheet`, `PhotoGhostOverlay` (a ghost strip above the captured photo, right aligned, overlapping only the photo's top-right corner by 16 pt; the stored name, quantity and date sit in a text block below the photo, so the ghost never covers them; the ghost is a still image, so Reduce Motion needs no separate path), `PillButton`. Flow: capture, optional date photo, `RecognitionAdapter.recognise`, `ProductMatcher.match` against `InventoryService.allIngredients()`, user confirms, the lot id is added to the Selected_Ingredients, the Scan_Result shows the ghost if `isNearDate` is true. Nothing in this flow calls `InventoryService.add`, `update`, `remove` or `deduct`; the screen module imports only the read method. An expired Use by lot shows "Use by date has passed" and no select button (R25.9); a passed Best before lot shows the B10 warning and keeps the select button (R25.10). Permission denied, no text read, and timeout show the same states as S03 with the manual list as the way out.

Shared camera code: S03 and S13 use one `ScanFlow` state machine (capture label, optional date photo, recognising, result) and one `ScanCaptureView`. Only the result step differs: S03 opens S04 (draft), S13 opens the match proposal.

---

## Cross-Screen States

### ST01 — Empty Fridge

Kitchen illustration stays. Content area replaces card grid with:

```
│         👻 (normal, welcoming)   │
│   Your fridge is empty           │
│  ┌────────────────┐              │
│  │  + Add photo   │              │
│  └────────────────┘              │
│  ┌ ─ ─ ─ ─ ─ ─ ─ ┐              │
│  │ Try sample fridge│            │
│  └ ─ ─ ─ ─ ─ ─ ─ ┘              │
```

### ST02 — Recognition In Progress / Failed / Cancelled

- In progress: spinner overlay on viewfinder + ghost with magnifying glass (still image for reduced-motion).
- Failed: spinner dismissed, inline error card with "Try again" and "Enter manually" options.
- Cancelled: returns to S02, inventory unchanged.

### ST03 — No Network

Non-full-screen inline banner at top of affected screen (amber/warning background):

```
│ ⚠ No network connection  [Retry] │
```

Local inventory and saved recipes remain fully accessible. Recipe search and recognition are unavailable; their buttons show the banner but do not navigate to broken states.

### ST04 — No Recipe Match

Ghost with shrug pose. Options to adjust time, N, or allergy settings. Never silently relaxes allergy filter.

### ST05 — Post-Cooking Celebration

> **Implementation note 2026-12-02 (replaces the note of 2026-11-30).** `CookingDoneScreen` shows "A little kitchen magic." and "Back to my fridge" from the first frame, with a one-time "costume comes off" ghost (`src/components/GhostCostumeOff.tsx`): the costumed ghost for about 0.5 s (`COSTUME_HOLD_MS` 500), a crossfade (250 ms) to the normal ghost with one small hop (`HOP_HEIGHT` 14, `HOP_SCALE` 1.08), then it rests. Nothing loops, a safety timer ends the sequence by 1700 ms, and the ghost is hidden from VoiceOver. With Reduce Motion on, only the final still normal ghost shows. The normal ghost is `ghost-normal.png`, an interim cut from the approved reference; there is still no final joyful pose (Q19, Q25). `src/__tests__/ghostGuard.test.ts` keeps the costume to the near-date surfaces and this sequence. The overlay is a full screen, not a tap-anywhere overlay: it is dismissed by the button. Evidence: Jest and simulator still frames (`screenshots-ghost-2026-12-01`); smoothness and Reduce Motion on a phone are DEVICE-ONLY and unmeasured.

Full-screen overlay (dismissible by tap):

```
│                                  │
│         👻 (joyful, hood off)    │
│                                  │
│   A little kitchen magic.        │
│                                  │
│      [ Back to my fridge ]       │
│                                  │
```

Tap anywhere or button dismisses → S02 with updated inventory. Still image provided for reduced-motion. No punitive copy, no streaks.

### ST06 — Camera Permission Denied

Replaces camera viewfinder area on S03. Shows icon, explanation, "Open Settings" deep-link, and "Choose from library" alternative.

### ST07 — Unsaved Changes

iOS-standard action sheet:
- "Discard changes"
- "Keep editing"

Triggered on back navigation from S04 or S05 when the user has unsaved edits.

---

## Design Tokens (Proposed — not final until contrast verified)

### Day Theme

| Token | Value | Usage |
|---|---|---|
| `bg.primary` | `#F5EDD6` | App background |
| `surface.card` | `#FDFAF3` | Ingredient cards |
| `action.primary` | `#C8562A` | CTA buttons, active tab |
| `text.primary` | `#2E1A0E` | Body, headings |
| `text.secondary` | `#7A5C42` | Labels, secondary copy |
| `datepill.near.bg` | `#F4A76A` | Near-date pill background |
| `datepill.near.text` | `#2E1A0E` | Near-date pill text |
| `datepill.normal.bg` | `#E8DCC8` | Normal date pill background |
| `datepill.normal.text` | `#7A5C42` | Normal date pill text |
| `tab.inactive` | `#A08060` | Inactive tab icons |
| `separator` | `#D9CCBA` | Divider lines |

### Night Theme

| Token | Value | Usage |
|---|---|---|
| `bg.primary` | `#2A1F14` | App background |
| `surface.card` | `#3D2B20` | Ingredient cards |
| `action.primary` | `#E8945A` | CTA buttons, active tab |
| `text.primary` | `#F0E6D3` | Body, headings |
| `text.secondary` | `#B8967A` | Labels, secondary copy |
| `datepill.near.bg` | `#E8945A` | Near-date pill background |
| `datepill.near.text` | `#2A1F14` | Near-date pill text |
| `datepill.normal.bg` | `#4A3628` | Normal date pill background |
| `datepill.normal.text` | `#B8967A` | Normal date pill text |
| `tab.inactive` | `#6A4E38` | Inactive tab icons |
| `separator` | `#4A3628` | Divider lines |

### Typography (Proposed)

| Role | Typeface | Size | Weight |
|---|---|---|---|
| Display heading ("My little fridge") | Georgia / Lora (serif) | 22 pt | Regular |
| Section heading | Georgia / Lora | 18 pt | Regular |
| Body / labels | SF Pro (system) | 16 pt min | Regular |
| Cooking steps | SF Pro | 20 pt min | Regular |
| Captions / secondary | SF Pro | 14 pt | Regular |

Font licence note: Lora is open-source (SIL OFL). Georgia is bundled with iOS. Confirm availability for the chosen stack. SF Pro is the iOS system font and requires no licence for native iOS apps.

All text must remain readable at iOS Dynamic Type "Accessibility Extra Large" on supported devices.

---

## Ghost Poses Summary

| Screen / Context | Ghost state |
|---|---|
| S01 Welcome | Large, normal, apron pocket, welcoming |
| S02 Fridge (normal) | Normal, sits atop fridge in illustration |
| S02 Near-date card | Costumed: hooded cape, tiny scythe, above card |
| S03 Add Product (camera part) | Small, curious peek from corner |
| S13 Cook scan result (near or passed date) | Costumed, on the captured photo, beside name and date; still image under Reduce Motion |
| S03 Recognition in progress | Holding magnifying glass (still for reduced-motion) |
| S04 Review Recognition | Small, holding clipboard |
| S05 Ingredient Detail | Tiny, idle, beside ingredient name |
| S06 Cook Preferences | Peeking from behind cook pot icon on CTA |
| S07 No-match state | Shrug pose |
| S08 Recipe Detail | Tiny, excited, beside "Start cooking" |
| S09 Cooking steps (mid) | Small, encouraging |
| S09 Cooking steps (last) | Celebration pose |
| S10 Confirm Usage | Gentle anticipatory pose beside confirm button |
| S11 Saved — empty state | Sad-cute, holding empty bookmark |
| S12 Settings footer | Tiny signature ghost beside version |
| ST05 Post-cooking | Joyful, hood removed |

Ghost rules:
- Costumed ghost **never** covers a date, quantity, or interactive control.
- Every animated ghost pose **must** have a still image alternative that satisfies iOS Reduce Motion.
- Ghost **never** implies food safety assessment.
- Post-cooking ghost uses only positive, shame-free copy ("A little kitchen magic.").

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Sample session cards are always labelled

*For any* ingredient in the Sample_Fridge session, rendering that ingredient card should produce a card containing a visible "Sample" or "Demo" label.

**Validates: Requirements 1.3**

---

### Property 2: Transition to real inventory discards all sample items

*For any* Sample_Fridge state (any number of sample ingredients), confirming the transition to the real inventory results in a real inventory that contains zero items and shares no items with the sample set.

**Validates: Requirements 1.4**

---

### Property 3: Recognition save adds exactly the confirmed subset

*For any* recognition result containing N items and any subset of those items that the user confirms (removing the rest), saving the draft adds exactly those confirmed items to the inventory — no more, no fewer.

**Validates: Requirements 2.4**

---

### Property 4: Cancelling recognition leaves inventory unchanged

*For any* inventory state and any recognition draft, cancelling or navigating away from S04 without saving leaves the inventory byte-for-byte identical to its state before the recognition was initiated.

**Validates: Requirements 2.5**

---

### Property 5: No fabricated dates in recognised items

*For any* recognition result in which a date field was not detected, the saved ingredient must have `expiryDate = null` and `dateType = 'unknown'`; no non-nil date value may be stored.

**Validates: Requirements 2.8, 3.6**

---

### Property 6: Edit-and-save round-trip

*For any* ingredient in the inventory and any valid set of field edits (name, quantity, unit, date, date type), saving the edits on S05 results in the inventory reflecting exactly those edited values for that ingredient's ID.

**Validates: Requirements 3.3**

---

### Property 7: Missing count counts positions, not units

*For any* recipe and any inventory state, the Missing_Count equals the number of distinct ingredient positions where the (scaled) required quantity exceeds the available quantity — regardless of how large the per-ingredient shortfall is. A shortfall of 1 unit and a shortfall of 100 units on the same ingredient both contribute exactly 1 to the Missing_Count.

**Validates: Requirements 5.7**

---

### Property 8: Portion scaling precedes matching

*For any* recipe with a base serving count S_base and any requested serving count S_req, the Missing_Count and all displayed shortfall quantities must be computed using ingredient quantities scaled by `S_req / S_base`, never using the original unscaled quantities.

**Validates: Requirements 5.3, 8.2**

---

### Property 9: Allergy filter exclusion is absolute

*For any* Allergy_Filter containing one or more allergens and any set of candidate recipes, no recipe returned in the results may contain an ingredient with a known allergen from the filter. The filter is never relaxed to obtain more results, even when the result set would otherwise be empty.

**Validates: Requirements 6.1, 6.2**

---

### Property 10: Absent allergen information is never reported as safe

*For any* recipe ingredient whose `allergenStatus` is `.unknown`, the rendered detail must display an explicit unknown/incomplete warning. The field must never render as "allergen-free", "safe", or a zero allergen count.

**Validates: Requirements 6.3, 8.4**

---

### Property 11: Deduction is exact and applied exactly once

*For any* inventory state and any set of deduction amounts where each amount ≤ the available quantity, confirming usage results in each ingredient's quantity being reduced by exactly its deduction amount. For any `cookingSessionID`, applying the same deduction a second time leaves the inventory unchanged relative to its post-first-deduction state.

**Validates: Requirements 10.3, 10.4, 10.6**

---

### Property 12: Saved recipe match is always current

*For any* saved recipe and any current inventory state, opening that recipe on S11 must recompute and display the ingredient match against the current inventory — never a match result from a prior inventory state.

**Validates: Requirements 12.3**

---

### Property 13: Persistence round-trip

*For any* combination of inventory, saved recipes, and allergy filter state, persisting that state and then reloading it (simulating an app restart) must produce an equivalent state — same ingredient IDs, names, quantities, units, dates, date types; same saved recipe IDs and content; same allergen list.

**Validates: Requirements 13.1**

---

### Property 14: Manufacture date never affects expiry decisions

*For any* Ingredient and any two values of `manufactureDate` (including null), every function of the Date_Rules_Module returns the same result; and *for any* Ingredient with `expiryDate = null`, no near-date, passed or exclusion state is reported.

**Validates: Requirements 22.2, 22.3**

---

### Property 15: Ingredient storage round-trip and migration preserve data

*For any* valid Ingredient (including `manufactureDate` and `expiryDate`), saving it and loading it returns an equivalent Ingredient. *For any* version-1 row, the version-2 mapping returns the same id, name, quantity, unit and date type, with the old date as `expiryDate` and `manufactureDate = null`.

**Validates: Requirements 21.9, 22.6, 22.7**

---

### Property 16: Save normalisation of date type and expiry date

*For any* combination of `dateType` and `expiryDate`, the save validation either rejects it (`useby` or `bestbefore` without a valid date) or stores `dateType = 'unknown'` together with `expiryDate = null` when the type is unknown.

**Validates: Requirements 22.4, 22.5**

---

### Property 17: Ambiguous dates are never resolved silently

*For any* date text with more than one valid calendar reading, with a two-digit year, with several dates, or with month and year only, the DateParser returns status `ambiguous`, lists every valid reading, and the resulting Product_Draft has `expiryDate = null` until a user action sets it.

**Validates: Requirements 23.2, 23.3, 23.4, 23.9, 23.10**

---

### Property 18: Date format and parse round-trip

*For any* valid calendar date from the year 2000 to 2099, parsing `formatCanonical(date)` returns status `ok` with exactly that date.

**Validates: Requirements 23.1, 23.8**

---

### Property 19: Near-date state agrees across Fridge, Cook and Scan_Result

*For any* Ingredient and any current date, the near-date and passed state shown on the Fridge card, on the Cook tab card and on the Scan_Result overlay equals the output of the single Date_Rules_Module function; the overlay shows the ghost if and only if `isNearDate` is true.

**Validates: Requirements 24.2, 26.1, 26.2, 26.3, 26.4**

---

### Property 20: Expired use-by lots are excluded and never help a recipe

*For any* Inventory, recipe and current date, no Expired_Use_By_Lot contributes to the available quantity; a Use by date equal to today is not excluded; and adding an Expired_Use_By_Lot to the Inventory never decreases any recipe's Missing_Count.

**Validates: Requirements 27.1, 27.3, 27.5, 27.6**

---

### Property 21: Scanning and selecting never change stock

*For any* Inventory, scan input and sequence of selection actions (scan, confirm, select, deselect, scan again), the Inventory is equal before and after, and each lot appears in the Selected_Ingredients at most once.

**Validates: Requirements 24.3, 25.6, 25.7, 28.9**

---

### Property 22: Matcher offers every same-name lot and pre-selects none

*For any* Inventory and any query name that matches two or more lots, the ProductMatcher returns status `multiple` containing every matching lot; for exactly one name match it returns `single`; for none it returns `none`. The result never carries a selected lot.

**Validates: Requirements 25.2, 25.3, 25.4, 25.5**

---

### Property 23: Unrecognised draft fields stay empty

*For any* recognition output with missing fields, the Product_Draft has `null` (or empty) for each missing field, and saving a confirmed draft adds exactly one Ingredient_Lot with only the confirmed values.

**Validates: Requirements 21.4, 21.5, 21.6**

---

## Error Handling

### Recognition errors

| Condition | Behaviour |
|---|---|
| No products detected | Explicit failure message on S03 + "Enter manually" alternative |
| Network / processing error | Descriptive error + retry; inventory unchanged |
| Permission denied | Explanation + Settings deep-link + library alternative |
| Photo too dark / blurry | Error message with tip; offer retry or manual entry |

Invariant: the inventory is **never mutated** by a recognition attempt that did not complete the full save flow on S04.

### Recipe search errors

| Condition | Behaviour |
|---|---|
| Network unavailable | Inline banner (ST03); local data preserved; retry offered |
| Provider returns no results | ST04 empty state with adjustment options; never relaxes allergy filter |
| Provider rate limit exceeded | Descriptive error; never reports success |
| Demo / cached result | Visible "Demo" or "Cached" label; never presented as live search |

### Inventory deduction errors

| Condition | Behaviour |
|---|---|
| Edited amount > available | Field highlighted amber; confirm button disabled |
| Duplicate submission | Inventory unchanged; `DuplicateCookingSessionError` is shown as "already recorded" (idempotent by session id) |
| "Keep unchanged" selected | No deduction applied |

### Camera, date and scan errors (added 2026-11-22)

| Condition | Behaviour |
| --- | --- |
| Native module missing or fails (for example simulator without it) | Explicit "text recognition is not available" state with the manual form; a fake recogniser is used only when labelled as fake |
| No text read | Message, retake or manual form; Inventory unchanged |
| Date text ambiguous, two-digit year, several dates, month and year only | Expiry_Date stays empty; readings offered as choices; manual entry always possible |
| Date type unknown for a read date | User picks the type; until then the date is not saved as an expiry |
| Manufacture date only | Saved as Manufacture_Date; Expiry_Date empty; no ghost, no deadline text |
| Scan matches no saved lot | "No saved product matches" with manual list and Add product |
| Scan matches several lots | Lot picker, nothing pre-selected |
| Scanned date differs from stored date | Review sheet; stored date kept unless the user chooses Replace |
| Expired Use by lot scanned or listed | "Use by date has passed"; not selectable; excluded from matching |
| Provider cap reached or request fails during search by selected products | Specific message; partial results are never presented as complete |
| Recipe without servings, time or quantity | "servings unknown", "time unknown", "quantity not verified"; never invented |
| Migration to version 2 fails | App shows a data error and does not open the Inventory; the old file is left untouched (the migration runs in one transaction) |

Invariant: a scan on the Cook tab never calls a write method of `InventoryService`. A scan on Add changes the Inventory only through the confirmed save of a draft.

### Offline resilience

- All local reads (inventory, saved recipes, preferences) work fully offline.
- All network-dependent features (recipe search, recognition via cloud) show ST03 banner and offer retry.
- The app **never** reports a network operation as successful when it did not complete.
- Offline source links on S11 show "(requires network)" without hiding the link.

---

## Testing Strategy

### Approach

The feature involves significant business logic in pure functions (portion scaling, missing count, allergy filtering, deduction arithmetic, persistence serialization), making it well-suited for property-based testing. UI rendering and infrastructure integration tests use example-based and snapshot approaches respectively.

**Property-based testing library**: [fast-check](https://github.com/dubzzz/fast-check) (the stack is React Native; the Swift and Flutter options of the first draft do not apply). `fast-check` is NOT installed; installing it needs the author's approval (Q14). Property-test tasks are marked optional until then. The native Swift module is not property-tested.

Each property test must run a minimum of 100 iterations.

Tag format: `// Feature: reap-eat-ios-app, Property N: <property_text>`

### Unit / example tests

- First-launch routing (returns Welcome screen, skips on subsequent launch).
- Photo action permission gate (permission requested only on action, not on launch).
- Cooking step navigation (back/next, last step shows Finish).
- Cooking session resume (mid-session navigation away and back restores step index).
- Theme switching applies immediately to all screens.
- Empty inventory state on S06 shows warning without crashing.

### Property tests (one test per property, ≥100 iterations each)

| Property | Test description |
|---|---|
| P1 — Sample label | Generate random sample ingredient sets; verify every rendered card string contains "Sample" or "Demo" |
| P2 — Transition clears inventory | Generate random sample sets; run transition; verify real inventory is empty |
| P3 — Confirmed subset saved | Generate random recognition results and random confirmed subsets; verify inventory delta equals confirmed set |
| P4 — Cancel is no-op | Generate random inventory + random draft; cancel; verify inventory unchanged |
| P5 — No fabricated dates | Generate recognitions with absent date fields; verify all saved ingredients have nil date and `.unknown` type |
| P6 — Edit round-trip | Generate random ingredients and random valid edits; save; verify inventory reflects edits exactly |
| P7 — Missing count by position | Generate recipes and inventory states with various quantity shortfalls; verify Missing_Count equals distinct shortfall positions |
| P8 — Scale before match | Generate recipes with various serving counts; verify shortfall quantities use scaled values |
| P9 — Allergy filter absolute | Generate random allergen sets and recipe pools; verify no result contains a known allergen; verify filter unchanged when result is empty |
| P10 — Unknown allergen never safe | Generate ingredients with unknown allergen status; verify rendered string never contains "safe" / "allergen-free" / "0" allergens |
| P11 — Deduction exact and idempotent | Generate inventory states and valid deduction amounts; verify post-deduction quantities; submit same session ID twice; verify no double-deduction |
| P12 — Saved match is current | Generate saved recipes and varying inventory states; verify match result equals fresh computation |
| P13 — Persistence round-trip | Generate arbitrary inventory + saved recipes + allergy filter; persist + reload; verify equality |

| P14 to P23 (added 2026-11-22) | One test each, ≥100 iterations, in `src/domain/__tests__/` (dates, parser, matcher, matching exclusion) and `src/storage/__tests__/` (mapping); P19 renders the card and the overlay component with the same fixtures |

### Evidence levels per check (added 2026-11-22)

| Check | Jest | Simulator | Physical iPhone |
| --- | --- | --- | --- |
| Date rules, parser, matcher, matching, scaling, deduction logic | yes | not needed | not needed |
| Manual add, save, Fridge, Cook selection, recipe screens, cooking confirmation | yes (mocked storage and adapter) | yes (real SQLite, real network on the Mac) | not needed for logic; overall smoke test on device |
| SQLite migration SQL and a real write | no (mocked) | yes | not needed |
| Native text recognition on a still image | no | yes, if the module runs in the simulator (Q2); result recorded as simulator result | no |
| Camera capture, permission prompt, speed, glare, real packages | no | no (no camera) | **device only** |
| Name and date reading quality on real packages | no | no | **device only** |
| Largest text size and contrast on real devices | no | partly | **device only** for the final claim |

A report never lists a simulator or Jest result as a device result. Camera, recognition quality and speed stay "not verified" until a physical iPhone run is recorded.

### Integration tests (example-based, 1–3 examples each)

- Recognition adapter: at least one real product photo tested with the chosen provider under documented no-cost limits (A13, Requirement 17).
- Recipe provider: at least one real ingredient query tested with the chosen provider under documented no-cost limits (A13, Requirement 17).
- Local persistence: verify data survives simulated process kill and relaunch.
- Theme: verify Day/Night token application on S02, S06, S08 in both themes on simulated device.

### Accessibility and device tests

- Verify WCAG 2.1 AA contrast for all text and controls in both themes (manual review + automated scan).
- Verify readability at iOS Accessibility Extra Large text size on iPhone 17 and iPhone 18.
- Verify all ghost animations have a still image alternative that activates with Reduce Motion.
- Verify kitchen illustration crops responsively on iPhone 17 screen dimensions without clipping controls.

### Production artwork note

All screen layouts above are low-fidelity structure guides for author review. Separate production assets are required before implementation: day/night background illustration layers, ingredient food illustrations, ghost normal / costumed / celebration / sad poses. Exact colour token values and font choices require contrast verification before finalisation. No third-party copyrighted artwork may be used.
