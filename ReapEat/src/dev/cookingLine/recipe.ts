/* eslint-disable */
// DEBUG ONLY. Copied from the reapeat-cooking-line repository (recipe.ts), written 2026-12-10.
// Do not edit here: change the original and copy again. src/dev/__tests__/cookingLineSync.test.ts
// compares everything below the marker line with the original when the sibling repo is present.
// ---- BEGIN COPY ----
export interface RecipeIngredient {
  name: string;
  /** Plain text measure exactly as written, e.g. "2 tablespoons". null = the recipe gives no amount. */
  measure: string | null;
}

export interface Recipe {
  id: string;
  title: string;
  ingredients: RecipeIngredient[];
  /** Ordered cooking instructions. */
  steps: string[];
  source: string;
}
