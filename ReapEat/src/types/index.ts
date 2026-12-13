import type { DateParseResult } from '../domain/dateParser';

// ─── Primitives ──────────────────────────────────────────────────────────────

export type DateType = 'useby' | 'bestbefore' | 'unknown';
export type AppearanceSetting = 'light' | 'dark' | 'system';
export type CompositionPolicy = 'markAndInclude';

// ─── Ingredient ───────────────────────────────────────────────────────────────

export interface Ingredient {
  id: string; // UUID
  name: string; // non-empty
  quantity: number; // ≥ 0 after any deduction; > 0 when first added
  unit: string; // e.g. "g", "ml", "pcs"
  expiryDate: Date | null; // null = unknown; the only date any rule reads
  manufactureDate: Date | null; // stored and shown only; never an input of a date rule
  dateType: DateType;
  isSample: boolean; // true only during a Sample_Fridge session
}

// ─── Allergen status ─────────────────────────────────────────────────────────

export type AllergenStatus =
  | { type: 'known'; allergens: string[] } // list of allergens present
  | { type: 'free' } // confirmed allergen-free
  | { type: 'unknown' }; // composition not available → mark-and-include

// ─── Recipe ───────────────────────────────────────────────────────────────────

export interface RecipeIngredient {
  name: string;
  /** null = the provider gave no usable number (free text such as "Bunch"): "quantity not verified". */
  quantity: number | null;
  unit: string;
  /** The provider's original measure text, kept for display. */
  measureText?: string;
  allergenStatus: AllergenStatus;
  /**
   * True only when the source says the ingredient is optional ("optional" in the line or its
   * heading). Absent or false = required, the behaviour before this field existed (TheMealDB,
   * older saved rows). "To taste" alone is not optional. An optional position never counts toward N.
   */
  optional?: boolean;
  /**
   * Other amounts the SOURCE states for the same line, e.g. "1 cup (240 ml) milk" -> [{240, 'ml'}].
   * Used only when the main unit cannot be compared with the stock. Never computed from a density
   * or a spoon size. Absent = none (TheMealDB, older rows).
   */
  equivalents?: Array<{ quantity: number; unit: string }>;
}

/** One search hit. Summaries carry no ingredient list, so they cannot be matched. */
export interface RecipeSummary {
  id: string;
  title: string;
  imageURL: string | null;
}

export interface NutritionInfo {
  energyKcal: number | null; // null = absent; never display as 0
  proteinG: number | null;
  fatG: number | null;
  carbsG: number | null;
  sourceLabel: string;
}

/**
 * Source and licence credits of a recipe from a local catalog (DATA-05a). Optional on Recipe:
 * TheMealDB recipes and rows saved before this field existed have none. Kept as part of the
 * saved JSON, so it is readable offline. It records what the source says; it is not legal advice.
 */
export interface RecipeAttribution {
  /** Catalog id and version, e.g. "localtest" / "1". */
  catalogId: string;
  catalogVersion: string;
  /** Pinned source version (for example a page revision id), or null when the source has none. */
  sourceVersion: string | null;
  /** Text authors as the source credits them. */
  textAuthors: string;
  textLicense: string;
  textLicenseURL: string | null;
  /** What was changed from the source text, or null when nothing was changed. */
  changes: string | null;
  /** Photo credits; null when the recipe has no photo. */
  photo: {
    author: string;
    license: string;
    licenseURL: string | null;
    sourceURL: string | null;
  } | null;
}

export interface Recipe {
  id: string; // UUID or TheMealDB idMeal
  title: string;
  imageURL: string | null;
  cookingTimeMinutes: number | null; // null = unknown (TheMealDB gives none); never 0 for unknown
  servings: number | null; // null = unknown (TheMealDB gives none); not scaled, not invented
  steps: string[]; // ordered cooking instructions
  ingredients: RecipeIngredient[];
  sourceURL: string | null; // strSource from TheMealDB
  sourceName: string; // human-readable provider name, e.g. "bbcgoodfood.com"
  youtubeURL?: string | null; // strYoutube when the provider has one
  isDemo: boolean; // true → must display "Demo" or "Cached" badge
  nutrition: NutritionInfo | null; // null = not available
  /** Local-catalog credits (DATA-05a). Absent for TheMealDB and older saved rows. */
  attribution?: RecipeAttribution;
}

// ─── Recipe matching ─────────────────────────────────────────────────────────

export interface IngredientShortfall {
  ingredientName: string;
  needed: number;
  available: number;
  unit: string;
  /**
   * Only when two or more recipe lines of this product were added up: each line's amount in
   * `unit`, in recipe order. Absent for a single line.
   */
  parts?: number[];
  // deficit = needed - available; computed at display time
}

/**
 * missing: the product is not in the available inventory (absent, or only expired Use by lots).
 * short: the product is present but the compared quantity is not enough.
 * quantityNotVerified: the product is present but the recipe quantity cannot be compared
 *   (free text, or a unit from another family). Not counted as missing, not claimed as enough.
 * pantry: a staple left out of the count because the pantry toggle is on.
 */
export type MatchLineState =
  | 'ok'
  | 'missing'
  | 'short'
  | 'quantityNotVerified'
  | 'pantry';

export interface MatchedLine {
  ingredient: RecipeIngredient;
  state: MatchLineState;
  /** True when the product exists only as Expired_Use_By_Lots (R27.5). */
  onlyExpiredLots: boolean;
  /** True when every line of this position is marked optional by the source: not counted toward N. */
  optional: boolean;
  /**
   * Why a 'quantityNotVerified' line could not be compared: the recipe gives no usable amount,
   * or its unit (and every stated equivalent) is of another kind than the stock. Unset otherwise.
   */
  unverifiedReason?: 'noQuantity' | 'unitNotComparable';
  /** For 'unitNotComparable': the base units the stock of this product is counted in. */
  stockUnits?: string[];
  /**
   * With state 'short': true when this line alone needs more than the stock. False when the line
   * would fit by itself and is short only together with other lines of the same product.
   */
  shortAlone?: boolean;
  /** True when the amount compared was a stated equivalent, not the main measure. */
  usedEquivalent?: boolean;
  /** With usedEquivalent: the stated equivalent that was compared, e.g. {240, 'ml'}. */
  comparedWith?: { quantity: number; unit: string };
  /**
   * True when this line's product is one of the names the user selected for the search. Set by
   * match() from `selectedNames`; false for every line when none was given (saved recipes).
   */
  selected: boolean;
}

export interface RecipeMatchResult {
  recipe: Recipe;
  lines: MatchedLine[];
  missingCount: number; // 0 ≤ missingCount ≤ recipe.ingredients.length
  shortfalls: IngredientShortfall[];
  /** Selected product names (as given) that this recipe uses and that are available. */
  usedSelectedNames: string[];
  /** True if any ingredient has allergenStatus 'unknown' (R6.4). */
  allergenIncomplete: boolean;
}

// ─── Cook preferences ────────────────────────────────────────────────────────

export interface CookPreferences {
  maxTimeMinutes: number; // 1–480; 0 = no limit
  servings: number; // 1–99
  thresholdN: number; // 0–10; 0 = strict mode (no missing ingredients allowed)
  allergyFilter: string[]; // allergen names; never auto-relaxed
  pantryEnabled: boolean; // true = oil/salt/pepper/sugar/water excluded from missing check
}

// ─── Cooking session (in-memory only, not persisted) ─────────────────────────

export interface CookingSession {
  id: string; // UUID; used for deduplication of deduct() calls
  recipeId: string;
  currentStepIndex: number; // 0-based
  confirmedUsage: boolean; // true once S10 "Confirm & update fridge" is tapped
}

// ─── User preferences (persisted via AsyncStorage) ───────────────────────────

export interface UserPreferences {
  allergyFilter: string[];
  thresholdN: number; // default: 1
  defaultServings: number; // default: 2
  defaultTimeMinutes: number; // default: 30
  appearance: AppearanceSetting; // default: 'system'
  pantryEnabled: boolean; // default: true (resolved B5)
  compositionPolicy: CompositionPolicy; // fixed: 'markAndInclude' (resolved B6)
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  allergyFilter: [],
  thresholdN: 1,
  defaultServings: 2,
  defaultTimeMinutes: 30,
  appearance: 'system',
  pantryEnabled: true,
  compositionPolicy: 'markAndInclude',
};

// ─── Recognition ─────────────────────────────────────────────────────────────

/** A line the extractor offers as the product name. Advisory: the user edits the name. */
export interface NameCandidate {
  text: string;
  /** Recognition confidence of the line. With language correction off it takes the values 0.3, 0.5 or 1.0. */
  confidence: number;
}

/** A net weight or volume read from a line such as "250 g" or "e 500 ml". */
export interface QuantityCandidate {
  quantity: number;
  unit: string; // as printed, lower case: g, kg, ml, cl, dl, l
  rawText: string;
  confidence: number;
}

/**
 * A date found by the DateParser as ONE unambiguous reading (status 'ok'), kept with its raw text.
 * Contract with the review form (R22.4, R22.5): `expiryDate` and `dateType` are filled only when
 * the printed text carried an English keyword (Use by / Best before). When `kind` is 'unknown'
 * the draft keeps `dateType` 'unknown' and `expiryDate` null, so the form must make the user
 * choose the type (which then makes this date the Expiry_Date) or discard the date explicitly.
 * It is never dropped silently and never typed silently. A 'manufacture' reading is not here:
 * it goes to `manufactureDate` only.
 */
export interface FoundDate {
  date: Date;
  rawText: string;
  kind: DateType;
}

/** Draft built from recognition. Nothing here reaches the Inventory before the user confirms. */
export interface RecognizedProductDraft {
  photoUri: string; // label photo
  /** A suggestion only; null when no line looks like a name. */
  name: string | null;
  /** Advisory line confidence; 0 when `name` is null. Below 0.6 gets the "check this" marker. */
  nameConfidence: number;
  /** Up to 4 single lines ranked by documented heuristics, plus one joined title block first, for chips on the form. */
  nameCandidates: NameCandidate[];
  /** Set only when exactly one distinct quantity was read. Two candidates leave it null. */
  quantity: number | null;
  unit: string | null;
  /** Advisory confidence of the quantity line; null when `quantity` is null. */
  quantityConfidence: number | null;
  quantityCandidates: QuantityCandidate[];
  dateType: DateType; // 'unknown' unless an English keyword was read on an unambiguous date
  expiryDate: Date | null; // never set from an ambiguous result
  manufactureDate: Date | null; // set only from an unambiguous 'manufacture' keyword reading
  foundDate: FoundDate | null; // see FoundDate
  dateParse: DateParseResult; // kept so the form can show candidates
  rawLines: string[]; // label photo lines, then date photo lines
}

// ─── Error types ─────────────────────────────────────────────────────────────

export class InsufficientStockError extends Error {
  constructor(
    public readonly ingredientId: string,
    public readonly requested: number,
    public readonly available: number,
  ) {
    super(
      `Cannot deduct ${requested} from ingredient ${ingredientId}: only ${available} available`,
    );
    this.name = 'InsufficientStockError';
  }
}

export class RecognitionTimeoutError extends Error {
  constructor() {
    super('Recognition service did not respond within 30 seconds');
    this.name = 'RecognitionTimeoutError';
  }
}

/** The native text-recognition module is not linked in this build. Never answered with fake lines. */
export class TextRecognizerUnavailableError extends Error {
  constructor() {
    super('The native text recognizer is not available in this build');
    this.name = 'TextRecognizerUnavailableError';
  }
}

/** The native module rejected the request. `code` is the native code, for example E_FILE_NOT_FOUND. */
export class TextRecognitionError extends Error {
  constructor(
    public readonly code: string,
    detail: string,
  ) {
    super(`Text recognition failed (${code}): ${detail}`);
    this.name = 'TextRecognitionError';
  }
}

export class NetworkUnavailableError extends Error {
  constructor(
    public readonly operation: 'recognition' | 'recipeSearch' | 'recipeDetail',
  ) {
    super(`Network unavailable during operation: ${operation}`);
    this.name = 'NetworkUnavailableError';
  }
}

/** The provider answered, but not with a usable result (HTTP error, rate limit, bad body, unknown id). */
export class RecipeProviderError extends Error {
  constructor(
    public readonly operation: 'recipeSearch' | 'recipeDetail',
    public readonly status: number | null,
    detail: string,
  ) {
    super(`Recipe provider error during ${operation}: ${detail}`);
    this.name = 'RecipeProviderError';
  }
}

export class DuplicateCookingSessionError extends Error {
  constructor(public readonly sessionId: string) {
    super(`Cooking session ${sessionId} has already been confirmed`);
    this.name = 'DuplicateCookingSessionError';
  }
}

/** Thrown when an Ingredient is saved with a date type that needs a date but has none (R22.5). */
export class InvalidIngredientDateError extends Error {
  constructor(
    public readonly ingredientId: string,
    public readonly dateType: DateType,
  ) {
    super(
      `Ingredient ${ingredientId} has date type "${dateType}" but no valid expiry date`,
    );
    this.name = 'InvalidIngredientDateError';
  }
}
