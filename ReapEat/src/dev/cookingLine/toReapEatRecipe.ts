/**
 * DEBUG ONLY. Presents the Cooking Line demo recipe in ReapEat's Recipe shape so S09 can show it.
 * Titles and steps are passed through unchanged. Ingredient measures stay as plain text
 * (measureText); no quantity is parsed or invented. Not stored anywhere.
 */
import { Recipe as AppRecipe } from '../../types';
import { Recipe as DemoRecipe } from './recipe';

export function toReapEatRecipe(demo: DemoRecipe): AppRecipe {
  return {
    id: demo.id,
    title: demo.title,
    imageURL: null,
    cookingTimeMinutes: null,
    servings: null,
    steps: demo.steps,
    ingredients: demo.ingredients.map(i => ({
      name: i.name,
      quantity: null,
      unit: '',
      measureText: i.measure ?? undefined,
      allergenStatus: { type: 'unknown' },
    })),
    sourceURL: null,
    sourceName: demo.source,
    isDemo: true,
    nutrition: null,
  };
}
