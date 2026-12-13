/**
 * TheMealDB adapter (free test key "1"). Evidence: docs/feasibility/themealdb-result.md.
 * Provider gaps are kept honest: servings and cooking time are always null, every ingredient
 * has allergenStatus 'unknown', free-text measures give quantity null.
 * Release terms and rate limits of the free key are UNKNOWN.
 */
import axios from 'axios';
import { safeHttpsURL } from '../../domain/externalLink';
import {
  NetworkUnavailableError,
  Recipe,
  RecipeIngredient,
  RecipeProviderError,
  RecipeSummary,
} from '../../types';
import { parseMeasure } from '../../domain/measureParser';
import { RecipeProviderAdapter } from './RecipeProviderAdapter';

export const THEMEALDB_BASE_URL = 'https://www.themealdb.com/api/json/v1/1';
export const THEMEALDB_SOURCE_NAME = 'TheMealDB';
export const REQUEST_TIMEOUT_MS = 15000;

/** The small part of axios the adapter needs. Tests pass a fake. */
export interface HttpClient {
  get(
    url: string,
    config?: { params?: Record<string, string>; timeout?: number },
  ): Promise<{ status: number; data: unknown }>;
}

type RawMeal = Record<string, string | null | undefined>;

function mealPageURL(id: string): string {
  return `https://www.themealdb.com/meal/${encodeURIComponent(id)}`;
}

function text(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Instruction text to steps: one step per non-empty line; bare "STEP 2" labels are dropped. */
export function splitInstructions(instructions: string): string[] {
  return instructions
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l !== '' && !/^step\s*\d+\.?$/i.test(l));
}

function hostName(url: string): string | null {
  const m = /^https?:\/\/([^/?#]+)/i.exec(url);
  return m ? m[1].replace(/^www\./i, '').toLowerCase() : null;
}

export function mapMealToRecipe(meal: RawMeal): Recipe {
  const id = text(meal.idMeal);
  const ingredients: RecipeIngredient[] = [];
  for (let i = 1; i <= 20; i++) {
    const name = text(meal[`strIngredient${i}`]);
    if (name === '') {
      continue;
    }
    const measureText = text(meal[`strMeasure${i}`]);
    const parsed = parseMeasure(measureText, name);
    ingredients.push({
      name,
      quantity: parsed ? parsed.quantity : null,
      unit: parsed ? parsed.unit : '',
      measureText,
      allergenStatus: { type: 'unknown' },
    });
  }

  const source = text(meal.strSource);
  const sourceHost = /^https?:\/\//i.test(source) ? hostName(source) : null;
  const youtube = text(meal.strYoutube);

  return {
    id,
    title: text(meal.strMeal),
    imageURL: text(meal.strMealThumb) || null,
    cookingTimeMinutes: null,
    servings: null,
    steps: splitInstructions(text(meal.strInstructions)),
    ingredients,
    // Fallback is the TheMealDB page of the meal, named as TheMealDB (not the original author).
    sourceURL: sourceHost ? source : mealPageURL(id),
    sourceName: sourceHost ?? THEMEALDB_SOURCE_NAME,
    // SEC-02B: a video link is kept only when it is a safe https link. The source link is kept as given (it is
    // provenance, saved offline with the source name); the recipe screen offers it only when it is safe https.
    youtubeURL: safeHttpsURL(youtube),
    isDemo: false,
    nutrition: null,
  };
}

export class TheMealDBAdapter implements RecipeProviderAdapter {
  constructor(private readonly http: HttpClient = axios) {}

  private async getMeals(
    path: string,
    param: string,
    operation: 'recipeSearch' | 'recipeDetail',
  ): Promise<RawMeal[]> {
    let response: { status: number; data: unknown };
    try {
      response = await this.http.get(`${THEMEALDB_BASE_URL}/${path}`, {
        params: { i: param },
        timeout: REQUEST_TIMEOUT_MS,
      });
    } catch (e) {
      const status = (e as { response?: { status?: number } })?.response
        ?.status;
      if (typeof status === 'number') {
        throw new RecipeProviderError(operation, status, `HTTP ${status}`);
      }
      throw new NetworkUnavailableError(operation);
    }
    if (response.status < 200 || response.status >= 300) {
      throw new RecipeProviderError(
        operation,
        response.status,
        `HTTP ${response.status}`,
      );
    }
    const data = response.data as { meals?: unknown } | null;
    if (data === null || typeof data !== 'object' || !('meals' in data)) {
      throw new RecipeProviderError(operation, response.status, 'bad body');
    }
    // `meals: null` is the provider's way to say "nothing found".
    if (data.meals === null) {
      return [];
    }
    if (!Array.isArray(data.meals)) {
      throw new RecipeProviderError(operation, response.status, 'bad body');
    }
    return data.meals as RawMeal[];
  }

  async searchByIngredient(ingredient: string): Promise<RecipeSummary[]> {
    // TheMealDB writes multi-word ingredients with underscores: chicken_breast.
    const param = ingredient.trim().toLowerCase().replace(/\s+/g, '_');
    if (param === '') {
      return [];
    }
    const meals = await this.getMeals('filter.php', param, 'recipeSearch');
    return meals
      .filter(m => text(m.idMeal) !== '')
      .map(m => ({
        id: text(m.idMeal),
        title: text(m.strMeal),
        imageURL: text(m.strMealThumb) || null,
      }));
  }

  async getRecipeDetail(id: string): Promise<Recipe> {
    const meals = await this.getMeals('lookup.php', id, 'recipeDetail');
    if (meals.length === 0) {
      throw new RecipeProviderError('recipeDetail', 404, `no meal ${id}`);
    }
    return mapMealToRecipe(meals[0]);
  }
}
