/**
 * Saved recipes (S11) and the Save toggle on S08. The REAL SavedRecipesService runs over a fake
 * `saved_recipes` table that records statements; recipes come from recorded TheMealDB
 * responses through the real adapter. axios and fetch are mocked to throw, so any network call
 * would fail the test. Proves wiring in Jest. It does not prove real SQLite (simulator run),
 * airplane mode, taps, VoiceOver or large text on a phone.
 */
import React from 'react';
import {
  act,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';

// Parallel Jest workers can stall a test for more than the 1000 ms default.
configure({ asyncUtilTimeout: 5000 });
import axios from 'axios';
import SavedRecipesScreen from '../SavedRecipesScreen';
import RecipeResultsScreen from '../RecipeResultsScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { Ingredient, Recipe } from '../../types';
import { createSavedRecipesService } from '../../storage/SavedRecipesService';
import { createFakeSavedRecipesDb } from '../../testSupport/fakeSavedRecipesDb';
import {
  CANNELLONI_ID,
  GRATIN_ID,
  TEST_NOW,
  createFixtureProvider,
  gratinInventory,
  testDay,
} from '../../testSupport/fixtureRecipes';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('axios', () => ({
  __esModule: true,
  default: {
    get: jest.fn(() => {
      throw new Error('network must not be used');
    }),
  },
}));
// The screens read the fridge through InventoryService; tests inject a reader instead, and
// any use of the real service would be a failure.
jest.mock('../../storage/InventoryService', () => ({
  InventoryService: {
    allIngredients: jest.fn(() => {
      throw new Error('InventoryService must not be used');
    }),
  },
}));

const fake = createFakeSavedRecipesDb();
const service = createSavedRecipesService(async () => fake.db);
const fetchMock = jest.fn(() => {
  throw new Error('network must not be used');
});
let inventory: Ingredient[];
const readInventory = jest.fn(async () => inventory);
let prefs = { pantryEnabled: true, allergyFilter: [] as string[] };
const readPreferences = jest.fn(async () => prefs);

const recipeOf = (id: string): Promise<Recipe> =>
  createFixtureProvider().adapter.getRecipeDetail(id);

beforeEach(() => {
  fake.reset();
  inventory = gratinInventory().all;
  prefs = { pantryEnabled: true, allergyFilter: [] };
  readInventory.mockClear();
  readPreferences.mockClear();
  (axios.get as jest.Mock).mockClear();
  fetchMock.mockClear();
  (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
});

function renderSaved(over: Partial<React.ComponentProps<typeof SavedRecipesScreen>> = {}) {
  return render(
    <ThemeProvider>
      <SavedRecipesScreen
        service={service}
        readInventory={readInventory}
        readPreferences={readPreferences}
        clock={() => TEST_NOW}
        {...over}
      />
    </ThemeProvider>,
  );
}

async function open(key: string) {
  fireEvent.press(await screen.findByTestId(`saved-open-${key}`));
  await screen.findByTestId('recipe-detail-screen');
}

function allText(): string {
  const out: string[] = [];
  const walk = (node: unknown) => {
    if (typeof node === 'string') {
      out.push(node);
    } else if (node && typeof node === 'object') {
      ((node as { children?: unknown[] }).children ?? []).forEach(walk);
    }
  };
  walk(screen.toJSON());
  return out.join(' ');
}

const expectNoNetwork = () => {
  expect(axios.get as jest.Mock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
};

describe('S11 states', () => {
  it('shows a loading state first', async () => {
    const slow = createSavedRecipesService(() => new Promise(() => undefined));
    renderSaved({ service: slow });
    expect(screen.getByTestId('saved-loading')).toBeTruthy();
    expect(screen.queryByTestId('saved-empty')).toBeNull();
  });

  it('shows the empty state with the normal ghost and the instruction', async () => {
    renderSaved();
    expect(await screen.findByTestId('saved-empty')).toBeTruthy();
    expect(screen.getByTestId('saved-empty-ghost')).toBeTruthy();
    expect(screen.queryByTestId('ghost-reaper')).toBeNull();
    expect(
      screen.getByText('Nothing saved yet. Open a recipe and tap Save recipe.'),
    ).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Saved' })).toBeTruthy();
  });

  it('shows a read error with Retry, and Retry recovers', async () => {
    fake.setFailReads(true);
    renderSaved();
    expect(await screen.findByTestId('saved-error')).toBeTruthy();
    expect(allText()).toContain('Nothing was changed');
    fake.setFailReads(false);
    await service.save(await recipeOf(GRATIN_ID));
    fireEvent.press(screen.getByTestId('saved-retry'));
    expect(await screen.findByTestId('saved-card-themealdb:52780')).toBeTruthy();
  });

  it('lists saved recipes newest first with title, source and no time', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    await service.save(await recipeOf(CANNELLONI_ID));
    renderSaved();
    await screen.findByTestId('saved-card-themealdb:52780');
    const cards = screen.getAllByTestId(/^saved-card-/);
    expect(cards).toHaveLength(2);
    expect(cards.map(c => c.props.testID)).toEqual([
      'saved-card-themealdb:52849',
      'saved-card-themealdb:52780',
    ]);
    expect(within(screen.getByTestId('saved-card-themealdb:52780')).getByText('Potato Gratin with Chicken')).toBeTruthy();
    expect(within(screen.getByTestId('saved-card-themealdb:52780')).getByText('Source: instagram.com')).toBeTruthy();
    expect(within(screen.getByTestId('saved-card-themealdb:52849')).getByText('Source: bbcgoodfood.com')).toBeTruthy();
    expect(allText()).not.toMatch(/\bmin(ute)?s?\b|servings?\b/i);
    expect(screen.queryByTestId('saved-empty')).toBeNull();
  });

  it('falls back to a blank box when a remote image cannot load (offline)', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    renderSaved();
    const img = await screen.findByTestId('saved-image-themealdb:52780');
    fireEvent(img, 'error');
    expect(screen.queryByTestId('saved-image-themealdb:52780')).toBeNull();
    expect(screen.getByTestId('saved-image-blank-themealdb:52780')).toBeTruthy();
  });

  it('skips a corrupt row and says so honestly', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    fake.insertRaw('themealdb:bad', '{nope', 1);
    renderSaved();
    await screen.findByTestId('saved-card-themealdb:52780');
    expect(screen.getByText('One saved recipe could not be read.')).toBeTruthy();
    expect(screen.getAllByTestId(/^saved-card-/)).toHaveLength(1);
    expect(fake.count()).toBe(2);
  });

  it('shows only the unreadable note when the only row is corrupt', async () => {
    fake.insertRaw('themealdb:bad', '{nope', 1);
    renderSaved();
    expect(await screen.findByTestId('saved-unreadable')).toBeTruthy();
    expect(screen.queryByTestId('saved-empty')).toBeNull();
  });

  it('reloads when the refresh token changes (tab focused again)', async () => {
    const view = renderSaved({ refreshToken: 0 });
    await screen.findByTestId('saved-empty');
    await service.save(await recipeOf(GRATIN_ID));
    view.rerender(
      <ThemeProvider>
        <SavedRecipesScreen
          service={service}
          readInventory={readInventory}
          readPreferences={readPreferences}
          clock={() => TEST_NOW}
          refreshToken={1}
        />
      </ThemeProvider>,
    );
    expect(await screen.findByTestId('saved-card-themealdb:52780')).toBeTruthy();
  });
});

describe('opening a saved recipe', () => {
  it('makes ZERO network calls and reads only the stored JSON, the fridge and preferences', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    renderSaved();
    await open('themealdb:52780');
    expect(screen.getByTestId('detail-title').props.children).toBe(
      'Potato Gratin with Chicken',
    );
    expect(screen.getByTestId('detail-step-0')).toBeTruthy();
    expectNoNetwork();
    expect(readInventory).toHaveBeenCalledTimes(1);
    expect(fake.otherTableStatements()).toEqual([]);
  });

  it('recomputes the match on every open (Property 12): add the lot, then expire it', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    const withoutBacon = gratinInventory().all.filter(l => l.name !== 'Bacon');
    inventory = withoutBacon;
    renderSaved();

    await open('themealdb:52780');
    expect(screen.getByTestId('detail-why').props.children).toMatch(/Missing: 1\b/);
    const baconLine = () => screen.getByLabelText(/^Bacon/i);
    expect(baconLine().props.accessibilityLabel).toMatch(/missing/i);
    fireEvent.press(screen.getByTestId('detail-back'));

    inventory = gratinInventory().all; // the lot is added
    await open('themealdb:52780');
    expect(screen.getByTestId('detail-why').props.children).toMatch(/Missing: nothing/);
    expect(baconLine().props.accessibilityLabel).not.toMatch(/missing/i);
    fireEvent.press(screen.getByTestId('detail-back'));

    inventory = gratinInventory().all.map(l =>
      l.name === 'Bacon'
        ? { ...l, expiryDate: testDay(-1), dateType: 'useby' as const }
        : l,
    ); // the lot expires
    await open('themealdb:52780');
    expect(screen.getByTestId('detail-why').props.children).toMatch(/Missing: 1\b/);
    expect(baconLine().props.accessibilityLabel).toMatch(/Use by date has passed/);
    expect(readInventory).toHaveBeenCalledTimes(3);
    expectNoNetwork();
  });

  it('keeps a recipe with many missing ingredients (N never filters it)', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    inventory = [];
    renderSaved();
    await open('themealdb:52780');
    expect(screen.getByTestId('detail-title')).toBeTruthy();
    expect(screen.getByTestId('detail-why').props.children).toMatch(/Missing: \d+/);
  });

  it('shows the allergen warning only when the filter meets a known allergen', async () => {
    const r = await recipeOf(GRATIN_ID);
    const known: Recipe = {
      ...r,
      ingredients: r.ingredients.map((i, n) =>
        n === 0 ? { ...i, allergenStatus: { type: 'known', allergens: ['milk'] } } : i,
      ),
    };
    await service.save(known);

    prefs = { pantryEnabled: true, allergyFilter: ['peanuts'] };
    const view = renderSaved();
    await open('themealdb:52780');
    expect(screen.queryByTestId('detail-allergen-warning')).toBeNull();
    view.unmount();

    prefs = { pantryEnabled: true, allergyFilter: ['Milk'] };
    renderSaved();
    await open('themealdb:52780');
    expect(screen.getByTestId('detail-allergen-warning')).toBeTruthy();
    expect(
      screen.getByText('This recipe lists an allergen you excluded: milk.'),
    ).toBeTruthy();
    // The recipe is still there and never called safe.
    expect(screen.getByTestId('detail-title')).toBeTruthy();
    expect(allText()).not.toMatch(/allergy-safe|\bsafe\b/i);
  });

  it('shows no warning for a recipe with unknown composition, even with a filter', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    prefs = { pantryEnabled: true, allergyFilter: ['milk', 'gluten'] };
    renderSaved();
    await open('themealdb:52780');
    expect(screen.queryByTestId('detail-allergen-warning')).toBeNull();
    expect(screen.getByTestId('detail-allergen-note')).toBeTruthy();
  });

  it('marks both links "(requires network)" and keeps them', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    renderSaved();
    await open('themealdb:52780');
    expect(screen.getByTestId('detail-source-link')).toBeTruthy();
    expect(screen.getByTestId('detail-source-network').props.children).toBe(
      '(requires network)',
    );
    const yt = screen.queryByTestId('detail-youtube-link');
    if (yt) {
      expect(screen.getByTestId('detail-youtube-network')).toBeTruthy();
    }
    expect(screen.getByTestId('detail-source-link').props.accessibilityLabel).toMatch(
      /requires network/,
    );
  });

  it('says so when the fridge cannot be read, and opens nothing', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    readInventory.mockRejectedValueOnce(new Error('db'));
    renderSaved();
    fireEvent.press(await screen.findByTestId('saved-open-themealdb:52780'));
    expect(await screen.findByTestId('saved-open-error')).toBeTruthy();
    expect(screen.queryByTestId('recipe-detail-screen')).toBeNull();
    expect(fake.count()).toBe(1);
  });

  it('starts cooking through the S09 flow with the recomputed result and changes nothing yet', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    renderSaved();
    await open('themealdb:52780');
    fireEvent.press(screen.getByTestId('detail-start-cooking'));
    expect(await screen.findByTestId('cooking-steps-screen')).toBeTruthy();
    expect(screen.getByTestId('step-text')).toBeTruthy();
    expect(fake.writes()).toHaveLength(1); // only the earlier save
    expectNoNetwork();
  });
});

describe('Save toggle on S08 (from the saved list)', () => {
  it('Saved state is not colour alone: text, selected state and label', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    renderSaved();
    await open('themealdb:52780');
    const btn = screen.getByTestId('detail-save');
    expect(within(btn).getByText('✓ Saved')).toBeTruthy();
    expect(btn.props.accessibilityState.selected).toBe(true);
    expect(btn.props.accessibilityLabel).toMatch(/^Saved\./);
  });

  it('unsaving on the detail removes the row, then Save recipe saves it again', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    renderSaved();
    await open('themealdb:52780');
    await act(async () => {
      fireEvent.press(screen.getByTestId('detail-save'));
    });
    await waitFor(() => expect(fake.count()).toBe(0));
    await waitFor(() => {
      expect(within(screen.getByTestId('detail-save')).getByText('Save recipe')).toBeTruthy();
      expect(screen.getByTestId('detail-save').props.accessibilityState.selected).toBe(false);
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId('detail-save'));
    });
    await waitFor(() => expect(fake.count()).toBe(1));
  });
});

describe('Remove from the list (R12.4)', () => {
  it('asks first, then writes exactly one DELETE and updates the list', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    await service.save(await recipeOf(CANNELLONI_ID));
    renderSaved();
    await screen.findByTestId('saved-card-themealdb:52780');
    fake.statements.length = 0;

    fireEvent.press(screen.getByTestId('saved-remove-themealdb:52780'));
    expect(screen.getByTestId('saved-confirm')).toBeTruthy();
    expect(fake.writes()).toHaveLength(0); // nothing yet

    fireEvent.press(screen.getByTestId('saved-confirm-keep'));
    await waitFor(() => expect(screen.queryByTestId('saved-confirm')).toBeNull());
    expect(fake.writes()).toHaveLength(0);

    fireEvent.press(screen.getByTestId('saved-remove-themealdb:52780'));
    fireEvent.press(screen.getByTestId('saved-confirm-remove'));
    await waitFor(() =>
      expect(screen.queryByTestId('saved-card-themealdb:52780')).toBeNull(),
    );
    expect(fake.writes()).toHaveLength(1);
    expect(fake.writes()[0].sql).toMatch(/^DELETE FROM saved_recipes/);
    expect(screen.getByTestId('saved-card-themealdb:52849')).toBeTruthy();
    expect(fake.otherTableStatements()).toEqual([]);
  });

  it('shows the empty state after the last recipe is removed', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    renderSaved();
    fireEvent.press(await screen.findByTestId('saved-remove-themealdb:52780'));
    fireEvent.press(screen.getByTestId('saved-confirm-remove'));
    expect(await screen.findByTestId('saved-empty')).toBeTruthy();
  });

  it('a failed removal keeps the recipe and says nothing was changed', async () => {
    await service.save(await recipeOf(GRATIN_ID));
    renderSaved();
    fireEvent.press(await screen.findByTestId('saved-remove-themealdb:52780'));
    fake.setFailWrites(true);
    fireEvent.press(screen.getByTestId('saved-confirm-remove'));
    expect(await screen.findByTestId('saved-action-error')).toBeTruthy();
    expect(allText()).toContain('The recipe was not removed. Nothing was changed.');
    expect(screen.getByTestId('saved-card-themealdb:52780')).toBeTruthy();
  });
});

describe('Save toggle on S08 from the search results', () => {
  function renderResults() {
    const provider = createFixtureProvider();
    const inv = gratinInventory();
    return render(
      <ThemeProvider>
        <RecipeResultsScreen
          adapter={provider.adapter}
          selectedLots={inv.selected}
          inventory={inv.all}
          thresholdN={0}
          pantryEnabled
          allergyFilter={[]}
          now={TEST_NOW}
          onClose={jest.fn()}
          savedRecipes={service}
        />
      </ThemeProvider>,
    );
  }

  async function openGratin() {
    fireEvent.press(await screen.findByTestId(`recipe-${GRATIN_ID}`));
    await screen.findByTestId('detail-save');
  }

  it('persists, and shows the saved state after a remount', async () => {
    const first = renderResults();
    await openGratin();
    expect(within(screen.getByTestId('detail-save')).getByText('Save recipe')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId('detail-save'));
    });
    await waitFor(() =>
      expect(within(screen.getByTestId('detail-save')).getByText('✓ Saved')).toBeTruthy(),
    );
    expect(fake.keys()).toEqual(['themealdb:52780']);
    expect(JSON.parse(fake.json('themealdb:52780') as string).title).toBe(
      'Potato Gratin with Chicken',
    );
    first.unmount();

    renderResults();
    await openGratin();
    await waitFor(() =>
      expect(within(screen.getByTestId('detail-save')).getByText('✓ Saved')).toBeTruthy(),
    );
  });

  it('ignores a double tap: one INSERT, one row', async () => {
    renderResults();
    await openGratin();
    await act(async () => {
      fireEvent.press(screen.getByTestId('detail-save'));
      fireEvent.press(screen.getByTestId('detail-save'));
    });
    await waitFor(() => expect(fake.count()).toBe(1));
    expect(fake.writes().filter(w => /INSERT/.test(w.sql))).toHaveLength(1);
    expect(fake.writes().filter(w => /DELETE/.test(w.sql))).toHaveLength(0);
  });

  it('a storage error keeps the state and shows the message', async () => {
    renderResults();
    await openGratin();
    fake.setFailWrites(true);
    await act(async () => {
      fireEvent.press(screen.getByTestId('detail-save'));
    });
    expect(await screen.findByTestId('detail-save-error')).toBeTruthy();
    expect(screen.getByText('The recipe was not saved. Nothing was changed.')).toBeTruthy();
    expect(within(screen.getByTestId('detail-save')).getByText('Save recipe')).toBeTruthy();
    expect(fake.count()).toBe(0);
  });

  it('saving writes only saved_recipes: no inventory, selection or search change', async () => {
    renderResults();
    await openGratin();
    const searchCalls = (axios.get as jest.Mock).mock.calls.length;
    await act(async () => {
      fireEvent.press(screen.getByTestId('detail-save'));
    });
    await waitFor(() => expect(fake.count()).toBe(1));
    expect(fake.otherTableStatements()).toEqual([]);
    expect((axios.get as jest.Mock).mock.calls.length).toBe(searchCalls);
    expect(screen.getByTestId('detail-why').props.children).toMatch(/^Uses 2 of your 2/);
  });
});
