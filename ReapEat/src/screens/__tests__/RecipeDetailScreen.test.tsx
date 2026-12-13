/**
 * S08 Recipe Detail with a real match() result built from a recorded TheMealDB lookup that
 * went through the real TheMealDBAdapter. Proves rendering and wiring in Jest. It does not
 * prove the live service, the system browser, layout on a device, VoiceOver or Dynamic Type.
 */
import React from 'react';
import { Linking } from 'react-native';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import RecipeDetailScreen from '../RecipeDetailScreen';
import RecipeResultsScreen from '../RecipeResultsScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { Ingredient, Recipe, RecipeMatchResult } from '../../types';
import { match } from '../../domain/recipeMatching';
import {
  ALLERGEN_PERSISTENT_NOTE,
  ALLERGEN_UNKNOWN_TEXT,
  LINK_FAILED_TEXT,
} from '../../domain/recipeDetailText';
import {
  GRATIN_ID,
  TEST_NOW,
  createFixtureProvider,
  gratinInventory,
  testDay,
  testLot,
} from '../../testSupport/fixtureRecipes';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

async function gratinRecipe(): Promise<Recipe> {
  return createFixtureProvider().adapter.getRecipeDetail(GRATIN_ID);
}

async function gratinResult(
  opts: {
    inventory?: Ingredient[];
    thresholdN?: number;
    pantryEnabled?: boolean;
    recipe?: Recipe;
  } = {},
): Promise<RecipeMatchResult> {
  const inv = gratinInventory();
  const recipe = opts.recipe ?? (await gratinRecipe());
  const out = match(
    [recipe],
    opts.inventory ?? inv.all,
    {
      thresholdN: opts.thresholdN ?? 0,
      pantryEnabled: opts.pantryEnabled ?? true,
      allergyFilter: [],
      selectedNames: ['Spinach', 'Chicken breast'],
    },
    TEST_NOW,
  );
  expect(out).toHaveLength(1);
  return out[0];
}

function renderDetail(result: RecipeMatchResult, onBack = jest.fn()) {
  render(
    <ThemeProvider>
      <RecipeDetailScreen result={result} selectedCount={2} onBack={onBack} />
    </ThemeProvider>,
  );
  return { onBack };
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

/** The line card of an ingredient, found by its visible name. */
function lineOf(name: string) {
  return screen.getByText(name).parent!.parent!;
}

describe('S08 content', () => {
  it('shows title, image, source name, why-suggested and the persistent allergen note', async () => {
    const result = await gratinResult();
    renderDetail(result);
    expect(screen.getByTestId('detail-title').props.children).toBe(
      'Potato Gratin with Chicken',
    );
    expect(screen.getByTestId('detail-image').props.source.uri).toMatch(
      /^https:\/\/www\.themealdb\.com\//,
    );
    expect(screen.getByText('Source: instagram.com')).toBeTruthy();
    expect(screen.getByTestId('detail-why').props.children).toBe(
      'Uses 2 of your 2 selected products: Chicken breast, Spinach. Missing: nothing.',
    );
    expect(screen.getByText(ALLERGEN_PERSISTENT_NOTE)).toBeTruthy();
    expect(ALLERGEN_PERSISTENT_NOTE).toBe(
      'Allergen information is incomplete. Check the ingredients yourself.',
    );
  });

  it('shows every step in full, numbered, as written by the source', async () => {
    const result = await gratinResult();
    renderDetail(result);
    const steps = result.recipe.steps;
    expect(steps.length).toBeGreaterThan(0);
    steps.forEach((step, i) => {
      const row = screen.getByTestId(`detail-step-${i}`);
      expect(within(row).getByText(`${i + 1}.`)).toBeTruthy();
      expect(within(row).getByText(step)).toBeTruthy();
    });
    expect(screen.queryByTestId(`detail-step-${steps.length}`)).toBeNull();
  });

  it('says so when the source gave no steps', async () => {
    const recipe = { ...(await gratinRecipe()), steps: [] };
    renderDetail(await gratinResult({ recipe }));
    expect(screen.getByTestId('detail-no-steps')).toBeTruthy();
  });

  it('falls back to a blank box when the image fails', async () => {
    renderDetail(await gratinResult());
    fireEvent(screen.getByTestId('detail-image'), 'error');
    expect(screen.queryByTestId('detail-image')).toBeNull();
    expect(screen.getByTestId('detail-image-blank')).toBeTruthy();
  });

  it('shows a Demo badge only for a demo recipe', async () => {
    const recipe = { ...(await gratinRecipe()), isDemo: true };
    renderDetail(await gratinResult({ recipe }));
    expect(screen.getByTestId('detail-demo')).toBeTruthy();
  });

  it('has no Save button unless the caller passes `save`, and no stepper, no time or servings', async () => {
    const recipe = { ...(await gratinRecipe()), steps: ['Mix it.'] };
    renderDetail(await gratinResult({ recipe }));
    expect(screen.queryByText(/save/i)).toBeNull();
    expect(screen.queryByLabelText(/save/i)).toBeNull();
    const text = allText();
    expect(text).not.toMatch(/servings?\b/i);
    expect(text).not.toMatch(/\bmin(ute)?s?\b/i);
    expect(text).not.toMatch(/\btime\b/i);
    expect(text).not.toMatch(/nutrition|kcal|calories/i);
    expect(screen.queryByLabelText(/serving/i)).toBeNull();
  });

  it('never claims safety, spoilage, freshness or allergen freedom (own wording, steps excluded)', async () => {
    const recipe = { ...(await gratinRecipe()), steps: ['Mix it.'] };
    const expiredPotatoes = testLot('l-potatoes', 'Potatoes', 1000, 'g', {
      expiryDate: testDay(-1),
      dateType: 'useby',
    });
    const inv = gratinInventory({ potatoes: expiredPotatoes });
    renderDetail(
      await gratinResult({ recipe, inventory: inv.all, thresholdN: 10 }),
    );
    const text = allText();
    expect(text).not.toMatch(/\b(safe|unsafe|spoiled|fresh|expired)\b/i);
    expect(text).not.toMatch(/allergy-safe|allergen-free|allergen free/i);
    expect(text).not.toMatch(/\b0 allergens?\b/i);
  });
});

describe('S08 ingredient lines', () => {
  it('shows the measure text as written and the state word for available, not verified and pantry', async () => {
    const result = await gratinResult();
    renderDetail(result);

    const potatoes = lineOf('Potatoes');
    expect(within(potatoes).getByText('800g')).toBeTruthy();
    expect(within(potatoes).getByText('✓ Available')).toBeTruthy();

    const spinach = lineOf('Spinach');
    expect(within(spinach).getByText('Topping')).toBeTruthy();
    expect(within(spinach).getByText('Quantity not verified')).toBeTruthy();

    const oil = lineOf('Olive Oil');
    expect(within(oil).getByText('2 tblsp')).toBeTruthy();
    expect(within(oil).getByText('Pantry staple assumed')).toBeTruthy();
  });

  it('shows the pantry word only when the pantry toggle is on', async () => {
    renderDetail(await gratinResult({ pantryEnabled: false, thresholdN: 10 }));
    expect(screen.queryByText('Pantry staple assumed')).toBeNull();
    const oil = lineOf('Olive Oil');
    expect(within(oil).getByText('Missing')).toBeTruthy();
  });

  it('shows a missing line with its shortfall as text', async () => {
    const inv = gratinInventory({
      potatoes: testLot('l-potatoes', 'Potatoes', 500, 'g'),
    });
    const result = await gratinResult({
      inventory: inv.all,
      thresholdN: 1,
    });
    expect(result.missingCount).toBe(1);
    renderDetail(result);
    const potatoes = lineOf('Potatoes');
    expect(within(potatoes).getByText('Missing')).toBeTruthy();
    expect(
      within(potatoes).getByText('need 800 g, have 500 g, short by 300 g'),
    ).toBeTruthy();
    expect(within(potatoes).getByText('800g')).toBeTruthy();
    expect(screen.getByTestId('detail-why').props.children).toMatch(
      /Missing: 1 ingredient\.$/,
    );
  });

  it('shows a missing product that is absent from the fridge', async () => {
    const inv = gratinInventory();
    const without = inv.all.filter(l => l.name !== 'Bacon');
    renderDetail(await gratinResult({ inventory: without, thresholdN: 1 }));
    const bacon = lineOf('Bacon');
    expect(within(bacon).getByText('Missing')).toBeTruthy();
    expect(within(bacon).queryByText(/Your lot/)).toBeNull();
  });

  it('notes an only-expired Use by lot and does not count it as available', async () => {
    const expired = testLot('l-potatoes', 'Potatoes', 1000, 'g', {
      expiryDate: testDay(-1),
      dateType: 'useby',
    });
    const inv = gratinInventory({ potatoes: expired });
    renderDetail(await gratinResult({ inventory: inv.all, thresholdN: 1 }));
    const potatoes = lineOf('Potatoes');
    expect(within(potatoes).getByText('Missing')).toBeTruthy();
    expect(
      within(potatoes).getByText('Your lot: Use by date has passed'),
    ).toBeTruthy();
    expect(within(potatoes).queryByText('✓ Available')).toBeNull();
  });

  it('shows allergen status unknown on every ingredient line, never a zero', async () => {
    const result = await gratinResult({ thresholdN: 10 });
    renderDetail(result);
    const n = result.recipe.ingredients.length;
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const card = screen.getByTestId(`detail-line-${i}`);
      expect(within(card).getByText(ALLERGEN_UNKNOWN_TEXT)).toBeTruthy();
    }
    expect(screen.getAllByText(ALLERGEN_UNKNOWN_TEXT)).toHaveLength(n);
  });

  it('gives every line a spoken label with name, measure and state', async () => {
    renderDetail(await gratinResult());
    const potatoes = lineOf('Potatoes');
    expect(potatoes.props.accessible).toBe(true);
    expect(potatoes.props.accessibilityLabel).toBe(
      'Potatoes, 800g, available, allergen status unknown',
    );
    expect(lineOf('Spinach').props.accessibilityLabel).toBe(
      'Spinach, Topping, quantity not verified, no amount given, allergen status unknown',
    );
  });
});

describe('S08 Start cooking', () => {
  it('is disabled without a handler and does nothing', async () => {
    const { onBack } = renderDetail(await gratinResult());
    const button = screen.getByTestId('detail-start-cooking');
    expect(within(button).getByText('Start cooking')).toBeTruthy();
    expect(button.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(button);
    expect(onBack).not.toHaveBeenCalled();
  });

  it('calls onStartCooking when enabled', async () => {
    const onStart = jest.fn();
    render(
      <ThemeProvider>
        <RecipeDetailScreen
          result={await gratinResult()}
          selectedCount={2}
          onBack={jest.fn()}
          onStartCooking={onStart}
        />
      </ThemeProvider>,
    );
    const button = screen.getByTestId('detail-start-cooking');
    expect(button.props.accessibilityState.disabled).toBe(false);
    fireEvent.press(button);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('says Resume cooking and names the step when a session is running', async () => {
    render(
      <ThemeProvider>
        <RecipeDetailScreen
          result={await gratinResult()}
          selectedCount={2}
          onBack={jest.fn()}
          onStartCooking={jest.fn()}
          resumeStep={2}
        />
      </ThemeProvider>,
    );
    expect(screen.getByText('Resume cooking')).toBeTruthy();
    expect(screen.getByTestId('detail-cook-note').props.children).toMatch(
      /You left off at step 3 of/,
    );
  });

  it('is disabled with a reason when the recipe has no steps', async () => {
    const base = await gratinRecipe();
    render(
      <ThemeProvider>
        <RecipeDetailScreen
          result={await gratinResult({ recipe: { ...base, steps: [] } })}
          selectedCount={2}
          onBack={jest.fn()}
          onStartCooking={jest.fn()}
        />
      </ThemeProvider>,
    );
    expect(
      screen.getByTestId('detail-start-cooking').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(screen.getByTestId('detail-cook-note')).toBeTruthy();
  });
});
describe('S08 links', () => {
  let openURL: jest.SpyInstance;
  let canOpenURL: jest.SpyInstance;
  beforeEach(() => {
    openURL = jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValue(undefined as unknown as void);
    canOpenURL = jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
  });
  afterEach(() => {
    openURL.mockReset();
    canOpenURL.mockReset();
  });

  it('opens the original URL in the system browser', async () => {
    renderDetail(await gratinResult());
    fireEvent.press(screen.getByTestId('detail-source-link'));
    await waitFor(() => expect(openURL).toHaveBeenCalledTimes(1));
    expect(canOpenURL).toHaveBeenCalledWith(
      'https://www.instagram.com/p/BHxR7hYBJ6P',
    );
    expect(openURL).toHaveBeenCalledWith(
      'https://www.instagram.com/p/BHxR7hYBJ6P',
    );
    expect(screen.queryByTestId('detail-link-error')).toBeNull();
  });

  it('shows the failure text when openURL rejects, never a success', async () => {
    openURL.mockRejectedValue(new Error('no browser'));
    renderDetail(await gratinResult());
    fireEvent.press(screen.getByTestId('detail-source-link'));
    expect(await screen.findByTestId('detail-link-error')).toBeTruthy();
    expect(screen.getByText(LINK_FAILED_TEXT)).toBeTruthy();
  });

  it('shows the failure text and does not call openURL when canOpenURL says no', async () => {
    canOpenURL.mockResolvedValue(false);
    renderDetail(await gratinResult());
    fireEvent.press(screen.getByTestId('detail-source-link'));
    expect(await screen.findByTestId('detail-link-error')).toBeTruthy();
    expect(openURL).not.toHaveBeenCalled();
  });

  it('opens the YouTube link when the recipe has one', async () => {
    renderDetail(await gratinResult());
    fireEvent.press(screen.getByTestId('detail-youtube-link'));
    await waitFor(() => expect(openURL).toHaveBeenCalledTimes(1));
    expect(openURL).toHaveBeenCalledWith(
      'https://www.youtube.com/watch?v=p3u8eiy3yHI',
    );
  });

  it('shows no YouTube link when the recipe has none', async () => {
    const recipe = { ...(await gratinRecipe()), youtubeURL: null };
    renderDetail(await gratinResult({ recipe }));
    expect(screen.queryByTestId('detail-youtube-link')).toBeNull();
    expect(screen.getByTestId('detail-source-link')).toBeTruthy();
  });

  it('shows the source name without a link when there is no usable URL', async () => {
    const recipe = {
      ...(await gratinRecipe()),
      sourceURL: 'ftp://example.org/recipe',
    };
    renderDetail(await gratinResult({ recipe }));
    expect(screen.queryByTestId('detail-source-link')).toBeNull();
    expect(screen.getByTestId('detail-no-source-link')).toBeTruthy();
    expect(screen.getByText('Source: instagram.com')).toBeTruthy();
  });
});

describe('S07 to S08 and back', () => {
  function setup(provider: ReturnType<typeof createFixtureProvider>) {
    const inv = gratinInventory();
    render(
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
        />
      </ThemeProvider>,
    );
  }

  it('opens the detail from a card, goes back to the same results and does not search again', async () => {
    const provider = createFixtureProvider();
    setup(provider);
    await screen.findByTestId('results-list');
    const callsAfterSearch = [...provider.calls];
    expect(callsAfterSearch.length).toBeGreaterThan(0);

    fireEvent.press(screen.getByTestId(`recipe-${GRATIN_ID}`));
    expect(screen.getByTestId('recipe-detail-screen')).toBeTruthy();
    expect(screen.getByTestId('detail-title').props.children).toBe(
      'Potato Gratin with Chicken',
    );
    // The list (and its scroll view) stays mounted under the detail.
    expect(
      screen.getByTestId('results-scroll', { includeHiddenElements: true }),
    ).toBeTruthy();

    fireEvent.press(screen.getByTestId('detail-back'));
    expect(screen.queryByTestId('recipe-detail-screen')).toBeNull();
    expect(screen.getByTestId('results-list')).toBeTruthy();
    expect(screen.getByTestId(`recipe-${GRATIN_ID}`)).toBeTruthy();
    expect(screen.queryByTestId('results-loading')).toBeNull();

    await act(async () => {
      await Promise.resolve();
    });
    expect(provider.calls).toEqual(callsAfterSearch);
  });

  it('opening the detail makes no network call', async () => {
    const provider = createFixtureProvider();
    setup(provider);
    await screen.findByTestId('results-list');
    const before = provider.calls.length;
    fireEvent.press(screen.getByTestId(`recipe-${GRATIN_ID}`));
    await act(async () => {
      await Promise.resolve();
    });
    expect(provider.calls.length).toBe(before);
  });
});
