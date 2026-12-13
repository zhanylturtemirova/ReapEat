/**
 * DATA-05a screens: a recipe from the synthetic local test catalog on S08 (detail) and S11
 * (saved), with no photo and with credits. The REAL SavedRecipesService runs over a fake table;
 * axios and fetch throw, so the saved recipe is opened without network (Jest stand-in for
 * airplane mode). Does not prove a device, real SQLite, airplane mode, VoiceOver or layout.
 */
import React from 'react';
import { configure, fireEvent, render, screen, within } from '@testing-library/react-native';
configure({ asyncUtilTimeout: 5000 });
import axios from 'axios';
import RecipeDetailScreen from '../RecipeDetailScreen';
import SavedRecipesScreen from '../SavedRecipesScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { match } from '../../domain/recipeMatching';
import { NO_PHOTO_CREDIT_TEXT } from '../../domain/recipeDetailText';
import { LocalCatalogAdapter } from '../../integrations/recipes/LocalCatalogAdapter';
import { createSavedRecipesService } from '../../storage/SavedRecipesService';
import { createFakeSavedRecipesDb } from '../../testSupport/fakeSavedRecipesDb';
import { GRATIN_ID, TEST_NOW, createFixtureProvider, testLot } from '../../testSupport/fixtureRecipes';
import {
  PASTA_ID,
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
jest.mock('../../storage/InventoryService', () => ({
  InventoryService: { allIngredients: jest.fn(() => { throw new Error('InventoryService must not be used'); }) },
}));
const fetchMock = jest.fn(() => { throw new Error('network must not be used'); });
beforeEach(() => {
  (axios.get as jest.Mock).mockClear();
  fetchMock.mockClear();
  (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
});
afterEach(() => {
  expect(axios.get as jest.Mock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

const inventory = [testLot('l-eggs', 'Eggs', 2, 'pcs'), testLot('l-bread', 'Bread', 2, 'slice')];
const local = new LocalCatalogAdapter(createTestCatalog());

it('S08 shows a local recipe without a photo, with source and credits', async () => {
  const recipe = await local.getRecipeDetail(TOAST_ID);
  const [result] = match([recipe], inventory, { thresholdN: 1, pantryEnabled: false, allergyFilter: [], selectedNames: ['Eggs'] }, TEST_NOW);
  render(<ThemeProvider><RecipeDetailScreen result={result} selectedCount={1} onBack={() => undefined} /></ThemeProvider>);
  expect(screen.getByTestId('detail-image-blank')).toBeTruthy();
  expect(screen.queryByTestId('detail-image')).toBeNull();
  expect(screen.getByTestId('detail-source').props.children).toEqual(['Source: ', TEST_SOURCE_NAME]);
  const credits = within(screen.getByTestId('detail-credits'));
  expect(credits.getByText(`Text: ${TEST_TEXT_AUTHORS}. Licence: ${TEST_TEXT_LICENSE}.`)).toBeTruthy();
  expect(credits.getByText(NO_PHOTO_CREDIT_TEXT)).toBeTruthy();
  expect(screen.getByTestId('detail-no-source-link')).toBeTruthy();
});

it('S08 keeps the old view for a TheMealDB recipe: no credits block', async () => {
  const recipe = await createFixtureProvider().adapter.getRecipeDetail(GRATIN_ID);
  const [result] = match([recipe], inventory, { thresholdN: 99, pantryEnabled: true, allergyFilter: [], selectedNames: [] }, TEST_NOW);
  render(<ThemeProvider><RecipeDetailScreen result={result} selectedCount={0} onBack={() => undefined} /></ThemeProvider>);
  expect(screen.queryByTestId('detail-credits')).toBeNull();
});

it('S11 lists and reopens saved local and TheMealDB recipes offline, credits intact', async () => {
  const fake = createFakeSavedRecipesDb();
  const mealdb = await createFixtureProvider().adapter.getRecipeDetail(GRATIN_ID);
  await createSavedRecipesService(async () => fake.db).save(mealdb);
  await createSavedRecipesService(async () => fake.db).save(await local.getRecipeDetail(TOAST_ID));
  await createSavedRecipesService(async () => fake.db).save(await local.getRecipeDetail(PASTA_ID));
  // Fresh service = app restart; network throws = offline.
  const service = createSavedRecipesService(async () => fake.db);
  render(
    <ThemeProvider>
      <SavedRecipesScreen service={service} readInventory={async () => inventory} readPreferences={async () => ({ pantryEnabled: false, allergyFilter: [] })} clock={() => TEST_NOW} />
    </ThemeProvider>,
  );
  expect(await screen.findByTestId('saved-card-themealdb:52780')).toBeTruthy();
  expect(screen.getByTestId(`saved-image-blank-${TOAST_ID}`)).toBeTruthy();
  expect(within(screen.getByTestId(`saved-card-${TOAST_ID}`)).getByText(`Source: ${TEST_SOURCE_NAME}`)).toBeTruthy();
  fireEvent.press(screen.getByTestId(`saved-open-${TOAST_ID}`));
  await screen.findByTestId('recipe-detail-screen');
  expect(screen.getByTestId('detail-image-blank')).toBeTruthy();
  const credits = within(screen.getByTestId('detail-credits'));
  expect(credits.getByText(`Text: ${TEST_TEXT_AUTHORS}. Licence: ${TEST_TEXT_LICENSE}.`)).toBeTruthy();
  expect(credits.getByText('Version: localtest 1, source version test-1.')).toBeTruthy();
  expect(credits.getByText(NO_PHOTO_CREDIT_TEXT)).toBeTruthy();
});
