/**
 * SEC-02B: recipe source and video links open only over https, for all three origins of a recipe:
 *  - TheMealDB (the real adapter mapping over a recorded lookup),
 *  - the local catalog (the real LocalCatalogAdapter over the synthetic test catalog),
 *  - saved recipes, including rows written by OLDER app versions (http links, no youtubeURL key), read back through
 *    the REAL SavedRecipesService and SavedRecipesScreen with the network unused.
 * The source name, the authors and the licence stay visible when a link is hidden. Proves rendering and the calls
 * to Linking in Jest; it does not prove the system browser on a phone.
 */
import React from 'react';
import { Linking } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import RecipeDetailScreen from '../RecipeDetailScreen';
import SavedRecipesScreen from '../SavedRecipesScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { Recipe, RecipeMatchResult } from '../../types';
import { match } from '../../domain/recipeMatching';
import { INSECURE_SOURCE_LINK_TEXT, NO_SOURCE_LINK_TEXT } from '../../domain/recipeDetailText';
import { parseStoredRecipe, serializeRecipe } from '../../domain/savedRecipe';
import { mapMealToRecipe } from '../../integrations/recipes/TheMealDBAdapter';
import { LocalCatalogAdapter } from '../../integrations/recipes/LocalCatalogAdapter';
import { createSavedRecipesService } from '../../storage/SavedRecipesService';
import { createFakeSavedRecipesDb } from '../../testSupport/fakeSavedRecipesDb';
import { TEST_NOW } from '../../testSupport/fixtureRecipes';
import cannelloni from '../../integrations/recipes/__tests__/fixtures/lookup-52849.json';
import {
  TEST_SOURCE_NAME,
  TEST_TEXT_AUTHORS,
  TEST_TEXT_LICENSE,
  TOAST_ID,
  createTestCatalog,
} from '../../testSupport/localTestCatalog';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('axios', () => ({
  __esModule: true,
  default: { get: jest.fn(() => { throw new Error('network must not be used'); }) },
}));

type Meal = Record<string, unknown>;
const MEAL = (cannelloni as { meals: Meal[] }).meals[0];

let openURL: jest.SpyInstance;
let canOpenURL: jest.SpyInstance;
beforeEach(() => {
  // Linking is already a mock in the React Native Jest setup, so spyOn returns that same mock: clear its calls.
  openURL = jest.spyOn(Linking, 'openURL');
  openURL.mockReset();
  openURL.mockResolvedValue(undefined as unknown as void);
  canOpenURL = jest.spyOn(Linking, 'canOpenURL');
  canOpenURL.mockReset();
  canOpenURL.mockResolvedValue(true);
});
afterEach(() => {
  jest.restoreAllMocks();
});

const resultOf = (recipe: Recipe): RecipeMatchResult =>
  match([recipe], [], { thresholdN: 99, pantryEnabled: true, allergyFilter: [] }, TEST_NOW)[0];

function renderDetail(recipe: Recipe, linksNeedNetwork = false) {
  render(
    <ThemeProvider>
      <RecipeDetailScreen result={resultOf(recipe)} selectedCount={1} onBack={jest.fn()} linksNeedNetwork={linksNeedNetwork} />
    </ThemeProvider>,
  );
}
const textOf = (id: string): string => {
  const walk = (n: unknown): string =>
    typeof n === 'string' ? n : n && typeof n === 'object' ? ((n as { children?: unknown[] }).children ?? []).map(walk).join('') : '';
  return walk(screen.getByTestId(id));
};

describe('TheMealDB', () => {
  it('https source and video: both links are offered and open exactly that URL', async () => {
    const r = mapMealToRecipe(MEAL as never);
    renderDetail(r);
    await act(async () => { fireEvent.press(screen.getByTestId('detail-source-link')); });
    expect(canOpenURL).toHaveBeenCalledWith('https://www.bbcgoodfood.com/recipes/531632/spinach-and-ricotta-cannelloni');
    expect(openURL).toHaveBeenCalledWith('https://www.bbcgoodfood.com/recipes/531632/spinach-and-ricotta-cannelloni');
    await act(async () => { fireEvent.press(screen.getByTestId('detail-youtube-link')); });
    expect(openURL).toHaveBeenLastCalledWith(r.youtubeURL);
    expect(r.youtubeURL).toMatch(/^https:\/\//);
  });

  it('http source: the name of the original site stays, the link is hidden, nothing is opened', async () => {
    const r = mapMealToRecipe({ ...MEAL, strSource: 'http://www.bbcgoodfood.com/recipes/531632/spinach-and-ricotta-cannelloni' } as never);
    expect(r.sourceName).toBe('bbcgoodfood.com'); // provenance kept
    renderDetail(r);
    expect(screen.queryByTestId('detail-source-link')).toBeNull();
    expect(textOf('detail-no-source-link')).toBe(INSECURE_SOURCE_LINK_TEXT);
    expect(textOf('detail-source')).toBe('Source: bbcgoodfood.com');
    expect(openURL).not.toHaveBeenCalled();
    expect(canOpenURL).not.toHaveBeenCalled();
  });

  it('http video: dropped by the mapping, no video link on the screen', () => {
    const r = mapMealToRecipe({ ...MEAL, strYoutube: 'http://www.youtube.com/watch?v=abc' } as never);
    expect(r.youtubeURL).toBeNull();
    renderDetail(r);
    expect(screen.queryByTestId('detail-youtube-link')).toBeNull();
  });

  it.each([
    ['empty', ''],
    ['blank', '   '],
    ['not a URL', 'watch this'],
    // eslint-disable-next-line no-script-url -- a hostile input the check must refuse
    ['javascript', 'javascript:alert(1)'],
    ['https without host', 'https://'],
  ])('video link %s: no video link', (_why, strYoutube) => {
    const r = mapMealToRecipe({ ...MEAL, strYoutube } as never);
    expect(r.youtubeURL).toBeNull();
  });

  it('empty or invalid source: the TheMealDB https page, named as TheMealDB (unchanged)', () => {
    for (const strSource of ['', '   ', 'not a url', null]) {
      const r = mapMealToRecipe({ ...MEAL, strSource } as never);
      expect(r.sourceURL).toBe('https://www.themealdb.com/meal/52849');
    }
  });
});

describe('local catalog', () => {
  async function toast(over: Partial<Recipe>) {
    const catalog = createTestCatalog();
    catalog.entries = catalog.entries.map(e => (e.recipe.id === TOAST_ID ? { ...e, recipe: { ...e.recipe, ...over } } : e));
    return new LocalCatalogAdapter(catalog).getRecipeDetail(TOAST_ID);
  }

  it('an https source in a catalog entry is offered; the credits are shown', async () => {
    renderDetail(await toast({ sourceURL: 'https://en.wikibooks.org/wiki/Cookbook:Toast' }));
    expect(screen.getByTestId('detail-source-link')).toBeTruthy();
    expect(textOf('detail-source')).toBe(`Source: ${TEST_SOURCE_NAME}`);
    expect(textOf('detail-credit-0')).toContain(TEST_TEXT_AUTHORS);
    expect(textOf('detail-credit-0')).toContain(TEST_TEXT_LICENSE);
  });

  it('an http source or video in a catalog entry is hidden, the source name, authors and licence stay', async () => {
    renderDetail(await toast({ sourceURL: 'http://en.wikibooks.org/wiki/Cookbook:Toast', youtubeURL: 'http://www.youtube.com/watch?v=x' }));
    expect(screen.queryByTestId('detail-source-link')).toBeNull();
    expect(screen.queryByTestId('detail-youtube-link')).toBeNull();
    expect(textOf('detail-no-source-link')).toBe(INSECURE_SOURCE_LINK_TEXT);
    expect(textOf('detail-source')).toBe(`Source: ${TEST_SOURCE_NAME}`);
    expect(textOf('detail-credit-0')).toContain(TEST_TEXT_AUTHORS);
    expect(textOf('detail-credit-0')).toContain(TEST_TEXT_LICENSE);
  });

  it('no source link at all says so with the old text', async () => {
    renderDetail(await toast({ sourceURL: null }));
    expect(textOf('detail-no-source-link')).toBe(NO_SOURCE_LINK_TEXT);
  });
});

describe('saved recipes, including rows from older app versions', () => {
  const SAVED_AT = Math.floor(TEST_NOW.getTime() / 1000) - 3600;

  /** A row as an older version wrote it: http links, and in one case no youtubeURL key at all. */
  function oldRow(over: Record<string, unknown>) {
    const r = mapMealToRecipe(MEAL as never);
    const json = JSON.parse(serializeRecipe(r)) as Record<string, unknown>;
    return JSON.stringify({ ...json, ...over });
  }

  async function openSaved(rowJson: string) {
    const fake = createFakeSavedRecipesDb();
    fake.insertRaw('themealdb:52849', rowJson, SAVED_AT);
    const service = createSavedRecipesService(async () => fake.db);
    render(
      <ThemeProvider>
        <SavedRecipesScreen
          service={service}
          readInventory={async () => []}
          readPreferences={async () => ({ pantryEnabled: true, allergyFilter: [] })}
          clock={() => TEST_NOW}
        />
      </ThemeProvider>,
    );
    const open = await screen.findByTestId(/^saved-open-/);
    await act(async () => { fireEvent.press(open); });
    await screen.findByTestId('recipe-detail-screen');
    return fake;
  }

  it('an old row with http source and http video still opens offline; both links are hidden; the name stays', async () => {
    const json = oldRow({
      sourceURL: 'http://www.bbcgoodfood.com/recipes/531632/spinach-and-ricotta-cannelloni',
      sourceName: 'bbcgoodfood.com',
      youtubeURL: 'http://www.youtube.com/watch?v=abc',
    });
    expect(() => parseStoredRecipe(json)).not.toThrow(); // the saved copy stays readable
    const fake = await openSaved(json);
    expect(screen.queryByTestId('detail-source-link')).toBeNull();
    expect(screen.queryByTestId('detail-youtube-link')).toBeNull();
    expect(textOf('detail-no-source-link')).toBe(INSECURE_SOURCE_LINK_TEXT);
    expect(textOf('detail-source')).toBe('Source: bbcgoodfood.com');
    expect(openURL).not.toHaveBeenCalled();
    expect(fake.writes()).toEqual([]); // opening rewrites nothing
    expect(fake.json('themealdb:52849')).toBe(json); // the stored copy is not changed
  });

  it('an old row without a youtubeURL key and an https source: the source opens, no video link', async () => {
    const json = oldRow({ youtubeURL: undefined });
    expect(JSON.parse(json)).not.toHaveProperty('youtubeURL');
    await openSaved(json);
    expect(screen.queryByTestId('detail-youtube-link')).toBeNull();
    await act(async () => { fireEvent.press(screen.getByTestId('detail-source-link')); });
    await waitFor(() => expect(openURL).toHaveBeenCalledWith('https://www.bbcgoodfood.com/recipes/531632/spinach-and-ricotta-cannelloni'));
    expect(screen.getByTestId('detail-source-network')).toBeTruthy(); // the offline note is kept
  });

  it.each([
    ['empty', ''],
    ['invalid', 'not a url'],
    ['https without host', 'https://'],
  ])('a saved row with an %s source shows the name and no link', async (_why, sourceURL) => {
    await openSaved(oldRow({ sourceURL, youtubeURL: '' }));
    expect(screen.queryByTestId('detail-source-link')).toBeNull();
    expect(screen.queryByTestId('detail-youtube-link')).toBeNull();
    expect(textOf('detail-source')).toBe('Source: bbcgoodfood.com');
  });

  it('a saved https link with blanks around it opens the trimmed URL', async () => {
    await openSaved(oldRow({ sourceURL: '  https://www.bbcgoodfood.com/r/1  ' }));
    await act(async () => { fireEvent.press(screen.getByTestId('detail-source-link')); });
    await waitFor(() => expect(openURL).toHaveBeenCalledWith('https://www.bbcgoodfood.com/r/1'));
    expect(canOpenURL).toHaveBeenCalledWith('https://www.bbcgoodfood.com/r/1');
  });
});
