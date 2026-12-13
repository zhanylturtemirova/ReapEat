/**
 * DEBUG ONLY. Chooses the recipe source of the Cook search in a development build:
 * 'themealdb' (default, the normal app behaviour), 'local' (the five original pilot recipes in
 * localPilotCatalog.ts, no network) or 'batch' (DATA-07: the Wikibooks test-build batch in
 * localTestBatch.ts, no network). In 'local' and 'batch' the search never falls back to TheMealDB. The choice is stored under its own AsyncStorage key, so the
 * user's preferences, fridge and saved recipes are not touched. Loaded only by a `require` inside
 * an `__DEV__` conditional; a production bundle never contains it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LocalCatalogAdapter } from '../integrations/recipes/LocalCatalogAdapter';
import { RecipeProviderAdapter } from '../integrations/recipes/RecipeProviderAdapter';
import { createPilotCatalog } from './localPilotCatalog';
import { createTestBatchCatalog } from './localTestBatch';

export type DevRecipeSource = 'themealdb' | 'local' | 'batch';
export const DEV_RECIPE_SOURCE_KEY = '@reapeat/dev_recipe_source';

export async function readDevRecipeSource(): Promise<DevRecipeSource> {
  try {
    const stored = await AsyncStorage.getItem(DEV_RECIPE_SOURCE_KEY);
    return stored === 'local' || stored === 'batch' ? stored : 'themealdb';
  } catch {
    return 'themealdb';
  }
}

export async function writeDevRecipeSource(source: DevRecipeSource): Promise<void> {
  await AsyncStorage.setItem(DEV_RECIPE_SOURCE_KEY, source);
}

let local: LocalCatalogAdapter | null = null;
let batchAdapter: LocalCatalogAdapter | null = null;

/** The adapter for a source; undefined means "use the app default" (TheMealDB). */
export function adapterFor(source: DevRecipeSource): RecipeProviderAdapter | undefined {
  if (source === 'batch') {
    if (batchAdapter === null) {
      batchAdapter = new LocalCatalogAdapter(createTestBatchCatalog(), {
        scope: 'testBuild',
      });
    }
    return batchAdapter;
  }
  if (source !== 'local') {
    return undefined;
  }
  if (local === null) {
    local = new LocalCatalogAdapter(createPilotCatalog());
  }
  return local;
}
