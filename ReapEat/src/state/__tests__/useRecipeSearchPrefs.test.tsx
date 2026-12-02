/**
 * The recipe search applies the CURRENT pantry value on every computation, without a new
 * network request (R5.6). Fake adapter; the real match() runs.
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useRecipeSearch } from '../useRecipeSearch';
import { RecipeProviderAdapter } from '../../integrations/recipes';
import { Recipe } from '../../types';
import { testLot, TEST_NOW } from '../../testSupport/fixtureRecipes';

const recipe: Recipe = {
  id: 'salty',
  title: 'Salty eggs',
  imageURL: null,
  cookingTimeMinutes: null,
  servings: null,
  steps: ['Cook.'],
  ingredients: [
    {
      name: 'Eggs',
      quantity: 2,
      unit: 'pcs',
      allergenStatus: { type: 'unknown' },
    },
    {
      name: 'Salt',
      quantity: 5,
      unit: 'g',
      allergenStatus: { type: 'unknown' },
    },
  ],
  sourceURL: null,
  sourceName: 'test',
  isDemo: false,
  nutrition: null,
};

const searchByIngredient = jest.fn(async () => [
  { id: 'salty', title: 'Salty eggs', imageURL: null },
]);
const adapter: RecipeProviderAdapter = {
  searchByIngredient,
  getRecipeDetail: async () => recipe,
};
const eggs = testLot('l-eggs', 'Eggs', 6, 'pcs');

it('changing pantryEnabled changes the results and costs no new request', async () => {
  const { result, rerender } = renderHook(
    (p: { pantryEnabled: boolean }) =>
      useRecipeSearch({
        adapter,
        selectedLots: [eggs],
        inventory: [eggs],
        thresholdN: 0,
        pantryEnabled: p.pantryEnabled,
        allergyFilter: [],
        now: TEST_NOW,
      }),
    { initialProps: { pantryEnabled: true } },
  );
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.results).toHaveLength(1);
  const calls = searchByIngredient.mock.calls.length;

  await act(async () => {
    rerender({ pantryEnabled: false });
  });
  expect(result.current.results).toHaveLength(0);
  expect(result.current.status).toBe('empty');
  expect(searchByIngredient.mock.calls.length).toBe(calls);
});
