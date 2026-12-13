/**
 * S07 states with the real TheMealDBAdapter replaying recorded TheMealDB responses.
 * Proves rendering and wiring in Jest. It does not prove the live service, layout on a
 * device, VoiceOver or Dynamic Type.
 */
import React from 'react';
import type { ReactTestInstance } from 'react-test-renderer';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import RecipeResultsScreen, {
  NO_MATCH_TEXT,
  RecipeResultsScreenProps,
} from '../RecipeResultsScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { Recipe } from '../../types';
import { RecipeProviderAdapter } from '../../integrations/recipes';
import {
  GRATIN_ID,
  TEST_NOW,
  WATERZOOI_ID,
  createFixtureProvider,
  gratinInventory,
  testLot,
} from '../../testSupport/fixtureRecipes';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

function setup(
  provider: ReturnType<typeof createFixtureProvider>,
  over: Partial<RecipeResultsScreenProps> = {},
) {
  const inv = gratinInventory();
  const onClose = jest.fn();
  const props: RecipeResultsScreenProps = {
    adapter: provider.adapter,
    selectedLots: inv.selected,
    inventory: inv.all,
    thresholdN: 0,
    pantryEnabled: true,
    allergyFilter: [],
    now: TEST_NOW,
    onClose,
    ...over,
  };
  render(
    <ThemeProvider>
      <RecipeResultsScreen {...props} />
    </ThemeProvider>,
  );
  return { onClose };
}

function textOf(node: ReactTestInstance | string): string {
  return typeof node === 'string' ? node : node.children.map(textOf).join('');
}

/** All visible text of the screen, for "must not say" checks. */
function allText(): string {
  const out: string[] = [];
  const walk = (node: unknown) => {
    if (typeof node === 'string') {
      out.push(node);
    } else if (node && typeof node === 'object') {
      const n = node as { children?: unknown[] };
      (n.children ?? []).forEach(walk);
    }
  };
  walk(screen.toJSON());
  return out.join(' ');
}

describe('S07 loading', () => {
  it('shows a spinner and skeleton cards while the search runs, and no results', () => {
    const never: RecipeProviderAdapter = {
      searchByIngredient: () => new Promise(() => undefined),
      getRecipeDetail: () => new Promise(() => undefined),
    };
    const inv = gratinInventory();
    render(
      <ThemeProvider>
        <RecipeResultsScreen
          adapter={never}
          selectedLots={inv.selected}
          inventory={inv.all}
          thresholdN={0}
          pantryEnabled
          allergyFilter={[]}
          now={TEST_NOW}
          onClose={jest.fn()}
        />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('results-loading')).toBeTruthy();
    expect(screen.getByText('Searching for recipes…')).toBeTruthy();
    expect(screen.queryByTestId('results-list')).toBeNull();
    expect(screen.queryByTestId('results-empty')).toBeNull();
  });
});

describe('S07 results', () => {
  it('shows the header with the chosen products and N', async () => {
    const provider = createFixtureProvider();
    setup(provider, { thresholdN: 0 });
    expect(screen.getByText('Recipes for you')).toBeTruthy();
    expect(screen.getByTestId('results-summary')).toBeTruthy();
    expect(screen.getByText(/Spinach, Chicken breast/)).toBeTruthy();
    expect(screen.getByTestId('results-n').props.children).toBeTruthy();
    expect(allText()).toContain('Strict: I have everything');
    await screen.findByTestId('results-list');
  });

  it('N=0 shows only the recipe with nothing missing; a card shows its facts', async () => {
    const provider = createFixtureProvider();
    setup(provider, { thresholdN: 0 });
    await screen.findByTestId('results-list');
    expect(screen.getByText('Potato Gratin with Chicken')).toBeTruthy();
    expect(screen.queryByText('Belgian Waterzooi Chicken')).toBeNull();

    const card = screen.getByTestId(`recipe-${GRATIN_ID}`);
    expect(within(card).getByText('Source: instagram.com')).toBeTruthy();
    expect(within(card).getByText('⚠ Allergen info incomplete')).toBeTruthy();
    expect(
      textOf(within(card).getByTestId(`recipe-${GRATIN_ID}-group-usesSelected`)),
    ).toMatch(/^Uses selected: .*Chicken breast/i);
    // Nothing missing: the Missing group is hidden; the count stays in the accessibility label.
    expect(within(card).queryByTestId(`recipe-${GRATIN_ID}-group-missing`)).toBeNull();
    expect(card.props.accessibilityLabel).toMatch(/Missing: nothing/);
    // Parmesan, Spinach and Peas are "Topping": no usable quantity.
    const unverified = within(card).getByTestId(
      `recipe-${GRATIN_ID}-unverified`,
    );
    const text = textOf(unverified);
    expect(text).toContain('Parmesan (Topping)');
    expect(text).toContain('Peas (Topping)');
  });

  it('shows the real remote image URL and falls back to a blank box on error', async () => {
    const provider = createFixtureProvider();
    setup(provider, { thresholdN: 0 });
    await screen.findByTestId('results-list');
    const img = screen.getByTestId(`recipe-${GRATIN_ID}-image`);
    expect(img.props.source.uri).toMatch(
      /^https:\/\/www\.themealdb\.com\/images\/media\/meals\//,
    );
    fireEvent(img, 'error');
    expect(screen.queryByTestId(`recipe-${GRATIN_ID}-image`)).toBeNull();
    expect(screen.getByTestId(`recipe-${GRATIN_ID}-image-blank`)).toBeTruthy();
  });

  it('a larger N adds a recipe with its missing items listed', async () => {
    const provider = createFixtureProvider();
    setup(provider, { thresholdN: 10 });
    await screen.findByTestId('results-list');
    const card = screen.getByTestId(`recipe-${WATERZOOI_ID}`);
    const missing = textOf(
      within(card).getByTestId(`recipe-${WATERZOOI_ID}-group-missing`),
    );
    expect(missing).toMatch(/^Missing: /);
    expect(missing).toContain('Chicken Legs');
    expect(card.props.accessibilityLabel).toMatch(/Missing: \d+ ingredients/);
    expect(within(card).getByText('Source: junedarville.com')).toBeTruthy();
  });

  it('cards are accessible buttons and no "details come next" line remains', async () => {
    const provider = createFixtureProvider();
    setup(provider);
    await screen.findByTestId('results-list');
    expect(allText()).not.toMatch(/details come next|cannot be opened yet/i);
    const card = screen.getByTestId(`recipe-${GRATIN_ID}`);
    expect(card.props.accessibilityRole).toBe('button');
    expect(card.props.accessibilityHint).toBe('Opens the recipe details');
  });

  it('shows no time, no servings, and never says safe, spoiled, fresh or expired', async () => {
    const provider = createFixtureProvider();
    setup(provider, { thresholdN: 10 });
    await screen.findByTestId('results-list');
    const text = allText();
    expect(text).not.toMatch(/servings?\b/i);
    expect(text).not.toMatch(/\bmin(ute)?s?\b/i);
    expect(text).not.toMatch(/time unknown/i);
    expect(text).not.toMatch(/\b(safe|unsafe|spoiled|fresh|expired)\b/i);
    expect(text).not.toMatch(/allergy-safe|allergen-free/i);
  });

  it('shows a Demo badge only for a demo recipe', async () => {
    const provider = createFixtureProvider();
    const real = provider.adapter;
    const demo: RecipeProviderAdapter = {
      searchByIngredient: real.searchByIngredient.bind(real),
      async getRecipeDetail(id: string): Promise<Recipe> {
        const r = await real.getRecipeDetail(id);
        return { ...r, isDemo: true, imageURL: null };
      },
    };
    setup(provider, { adapter: demo });
    await screen.findByTestId('results-list');
    expect(screen.getByTestId(`recipe-${GRATIN_ID}-demo`)).toBeTruthy();
    expect(screen.getByText('Demo recipe')).toBeTruthy();
    expect(screen.getByTestId(`recipe-${GRATIN_ID}-image-blank`)).toBeTruthy();
  });

  it('shows no Demo badge on a live result', async () => {
    const provider = createFixtureProvider();
    setup(provider);
    await screen.findByTestId('results-list');
    expect(screen.queryByText('Demo recipe')).toBeNull();
  });

  it('shows a pantry note when staples were left out of the count', async () => {
    const provider = createFixtureProvider();
    setup(provider, { pantryEnabled: true });
    await screen.findByTestId('results-list');
    expect(
      screen.getByText(/Not counted \(pantry staples\): Olive Oil/),
    ).toBeTruthy();
  });
});

describe('S07 cap honesty (R28.8)', () => {
  it('names the skipped product and says only 3 are searched when 4 were chosen', async () => {
    const provider = createFixtureProvider();
    const lots = [
      testLot('a', 'Spinach', 1, 'pcs'),
      testLot('b', 'Chicken breast', 1, 'pcs'),
      testLot('c', 'Garlic', 1, 'pcs'),
      testLot('d', 'Rice', 1, 'pcs'),
    ];
    setup(provider, { selectedLots: lots, inventory: lots, thresholdN: 10 });
    await screen.findByTestId('results-capped');
    const notice = screen.getByTestId('results-capped');
    expect(
      within(notice).getByText(/^The search was not complete: /),
    ).toBeTruthy();
    expect(
      within(notice).getByText(/only 3 of 4 chosen products were searched/),
    ).toBeTruthy();
    expect(within(notice).getByText(/not searched: Rice/)).toBeTruthy();
    expect(screen.getByTestId('results-name-limit')).toBeTruthy();
    expect(screen.getByText(/at most 3 names per search/)).toBeTruthy();
  });

  it('shows no incomplete notice and no name-limit line when nothing was cut', async () => {
    const provider = createFixtureProvider();
    setup(provider);
    await screen.findByTestId('results-list');
    expect(screen.queryByTestId('results-capped')).toBeNull();
    expect(screen.queryByTestId('results-name-limit')).toBeNull();
    expect(allText()).not.toMatch(/search was not complete/);
  });
});

describe('S07 no match', () => {
  it('suggests raising N and the button closes the screen', async () => {
    const provider = createFixtureProvider();
    const only = testLot('l-spinach', 'Spinach', 300, 'g');
    const { onClose } = setup(provider, {
      selectedLots: [only],
      inventory: [only],
      thresholdN: 0,
    });
    await screen.findByTestId('results-empty');
    expect(screen.getByText(NO_MATCH_TEXT)).toBeTruthy();
    expect(
      screen.getByText(
        'Opened 2 of 2 recipes, each needs more than 0 missing ingredients (or is excluded by your allergy filter).',
      ),
    ).toBeTruthy();
    // Old wording "N recipes were found" is gone (updated expectation, 2026-12-02).
    expect(allText()).not.toMatch(/were found/);
    // All 2 recipes are open, so there is nothing more to check.
    expect(screen.queryByTestId('results-more')).toBeNull();
    expect(screen.queryByTestId('results-list')).toBeNull();
    // calm state: the normal ghost, never the near-date costume
    expect(screen.getByTestId('results-empty-ghost').props.source).toBe(
      require('../../assets/reference').ghostNormal,
    );
    fireEvent.press(screen.getByTestId('results-change-n'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('the back button also closes the screen', async () => {
    const provider = createFixtureProvider();
    const { onClose } = setup(provider);
    await screen.findByTestId('results-list');
    fireEvent.press(screen.getByTestId('results-back'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('S07 errors and retry', () => {
  it('network error: offline text, no results, Retry runs the search again', async () => {
    const provider = createFixtureProvider();
    provider.failWith = 'network';
    setup(provider);
    await screen.findByTestId('results-network-error');
    expect(screen.getByText('⚠ No network connection')).toBeTruthy();
    expect(
      screen.getByText(/Your fridge and saved data are unchanged/),
    ).toBeTruthy();
    expect(screen.queryByTestId('results-list')).toBeNull();
    expect(screen.queryByTestId('results-empty')).toBeNull();

    provider.failWith = null;
    fireEvent.press(screen.getByTestId('results-retry'));
    await screen.findByTestId('results-list');
    expect(screen.queryByTestId('results-network-error')).toBeNull();
    expect(screen.getByText('Potato Gratin with Chicken')).toBeTruthy();
  });

  it('provider error: shows the specific message and Retry, never partial results', async () => {
    const provider = createFixtureProvider();
    provider.failWith = 'provider';
    setup(provider);
    await screen.findByTestId('results-provider-error');
    expect(
      screen.getByTestId('results-provider-message').props.children,
    ).toMatch(/HTTP 429/);
    expect(screen.getByText(/The search is not complete/)).toBeTruthy();
    expect(screen.queryByTestId('results-list')).toBeNull();
    expect(screen.queryByTestId('results-capped')).toBeNull();

    provider.failWith = 'network';
    fireEvent.press(screen.getByTestId('results-retry'));
    await waitFor(() =>
      expect(screen.queryByTestId('results-network-error')).toBeTruthy(),
    );
    expect(screen.queryByTestId('results-provider-error')).toBeNull();
  });
});
