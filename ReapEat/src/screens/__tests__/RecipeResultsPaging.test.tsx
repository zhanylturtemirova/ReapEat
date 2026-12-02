/**
 * S07 "Check more recipes" with a fake provider of 112 hits (Jest only). Proves texts, buttons,
 * busy state, banner and wiring. It does not prove the live service, layout, VoiceOver,
 * Dynamic Type or anything on a device.
 */
import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import RecipeResultsScreen, {
  RecipeResultsScreenProps,
} from '../RecipeResultsScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { RecipeProviderAdapter } from '../../integrations/recipes';
import { TEST_NOW, testLot } from '../../testSupport/fixtureRecipes';
import {
  PagedProvider,
  createPagedProvider,
} from '../../testSupport/pagedProvider';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const milk = testLot('l-milk', 'Milk', 500, 'ml');

function setup(
  adapter: RecipeProviderAdapter,
  over: Partial<RecipeResultsScreenProps> = {},
) {
  const onClose = jest.fn();
  render(
    <ThemeProvider>
      <RecipeResultsScreen
        adapter={adapter}
        selectedLots={[milk]}
        inventory={[milk]}
        thresholdN={4}
        pantryEnabled
        allergyFilter={[]}
        now={TEST_NOW}
        onClose={onClose}
        {...over}
      />
    </ThemeProvider>,
  );
  return { onClose };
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

const progress = () =>
  (screen.getByTestId('results-progress').props.children as string).toString();

async function tapMore(expectedProgress: string) {
  fireEvent.press(screen.getByTestId('results-more'));
  await waitFor(() => expect(progress()).toBe(expectedProgress));
}

describe('S07 first result with many recipes found', () => {
  it('says 10 of 112 were opened, offers both actions and never says "found" for the opened count', async () => {
    const provider = createPagedProvider(112);
    setup(provider.adapter);
    await screen.findByTestId('results-empty');
    expect(progress()).toBe('Opened 10 of 112 recipes found for Milk.');
    expect(screen.getByText('No recipe fits yet.')).toBeTruthy();
    expect(screen.getByTestId('results-empty-text').props.children).toBe(
      'Opened 10 of 112 recipes, each needs more than 4 missing ingredients (or is excluded by your allergy filter).',
    );
    expect(screen.getByText('Check 10 more recipes')).toBeTruthy();
    expect(screen.getByText('Change missing allowed')).toBeTruthy();
    // text guard: no old wording, no completeness claim
    const text = allText();
    expect(text).not.toMatch(/were found|was found|not opened/);
    expect(text).not.toMatch(/complete|all 112|Checked all/i);
  });

  it('the summary line is a polite live region', async () => {
    const provider = createPagedProvider(112);
    setup(provider.adapter);
    await screen.findByTestId('results-empty');
    expect(
      screen.getByTestId('results-progress').props.accessibilityLiveRegion,
    ).toBe('polite');
  });

  it('the button has a clear label that includes the current count', async () => {
    const provider = createPagedProvider(112);
    setup(provider.adapter);
    await screen.findByTestId('results-empty');
    const button = screen.getByTestId('results-more');
    expect(button.props.accessibilityRole).toBe('button');
    expect(button.props.accessibilityLabel).toBe(
      'Check 10 more recipes. Opened 10 of 112 recipes found for Milk.',
    );
  });

  it('opens nothing more until the user taps', async () => {
    const provider = createPagedProvider(112);
    setup(provider.adapter);
    await screen.findByTestId('results-empty');
    await act(async () => {
      await new Promise<void>(r => setTimeout(r, 50));
    });
    expect(provider.detailCalls()).toHaveLength(10);
  });

  it('"Change missing allowed" closes the screen', async () => {
    const provider = createPagedProvider(112);
    const { onClose } = setup(provider.adapter);
    await screen.findByTestId('results-empty');
    fireEvent.press(screen.getByTestId('results-change-n'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('S07 Check more', () => {
  it('shows a busy state that replaces the button while loading, then the new count and matches', async () => {
    const provider = createPagedProvider(112, { 14: 2 });
    let release: () => void = () => undefined;
    const gate = new Promise<void>(r => {
      release = r;
    });
    let gated = false;
    const adapter: RecipeProviderAdapter = {
      searchByIngredient: provider.adapter.searchByIngredient,
      getRecipeDetail: async id => {
        if (gated) {
          await gate;
        }
        return provider.adapter.getRecipeDetail(id);
      },
    };
    setup(adapter, { thresholdN: 2 });
    await screen.findByTestId('results-empty');
    gated = true;
    fireEvent.press(screen.getByTestId('results-more'));
    const busy = await screen.findByTestId('results-more-busy');
    expect(busy.props.accessibilityState).toEqual({
      busy: true,
      disabled: true,
    });
    expect(screen.queryByTestId('results-more')).toBeNull();
    await act(async () => {
      release();
    });
    await screen.findByTestId('results-list');
    expect(progress()).toBe('Opened 20 of 112 recipes found for Milk.');
    expect(screen.getByTestId('recipe-m14')).toBeTruthy();
    expect(screen.queryByTestId('results-more-busy')).toBeNull();
    expect(screen.getByTestId('results-more')).toBeTruthy();
    // The list stays on screen and the empty state is gone; no new search was made.
    expect(provider.searchCalls()).toHaveLength(1);
  });

  it('the 6th batch ends with the stop message and no button', async () => {
    const provider = createPagedProvider(112);
    setup(provider.adapter);
    await screen.findByTestId('results-empty');
    for (const n of [20, 30, 40, 50]) {
      await tapMore(`Opened ${n} of 112 recipes found for Milk.`);
    }
    await tapMore(
      'Checked 60 of 112 recipes. The search stops here to protect the free recipe source.',
    );
    expect(screen.queryByTestId('results-more')).toBeNull();
    expect(screen.getByText('Change missing allowed')).toBeTruthy();
    expect(allText()).not.toMatch(/Checked all/);
    expect(provider.detailCalls()).toHaveLength(60);
  });

  it('the last partial batch is labelled with its size and ends with "Checked all"', async () => {
    const provider = createPagedProvider(25);
    setup(provider.adapter);
    await screen.findByTestId('results-empty');
    await tapMore('Opened 20 of 25 recipes found for Milk.');
    expect(screen.getByText('Check 5 more recipes')).toBeTruthy();
    await tapMore('Checked all 25 recipes.');
    expect(screen.queryByTestId('results-more')).toBeNull();
  });

  it('with matches, the button sits below the list and the summary above it', async () => {
    const provider = createPagedProvider(112, { 3: 1 });
    setup(provider.adapter);
    await screen.findByTestId('results-list');
    expect(screen.getByTestId('recipe-m3')).toBeTruthy();
    expect(screen.getByTestId('results-more')).toBeTruthy();
    expect(progress()).toBe('Opened 10 of 112 recipes found for Milk.');
    // New recipes are appended and the earlier card stays rendered.
    await tapMore('Opened 20 of 112 recipes found for Milk.');
    expect(screen.getByTestId('recipe-m3')).toBeTruthy();
  });

  it('several names: the summary uses the merged total of distinct recipes', async () => {
    const provider = createPagedProvider(112);
    const spinach = testLot('l-spinach', 'Spinach', 100, 'g');
    // The fake returns the same 112 ids for every name, so the merged total stays 112.
    setup(provider.adapter, {
      selectedLots: [milk, spinach],
      inventory: [milk, spinach],
    });
    await screen.findByTestId('results-empty');
    expect(progress()).toBe(
      'Opened 10 of 112 recipes found for Milk, Spinach.',
    );
    expect(provider.searchCalls()).toEqual(['search:Milk', 'search:Spinach']);
  });
});

describe('S07 failure in a later batch', () => {
  it('keeps the shown recipes, shows the banner with Retry and recovers', async () => {
    const provider = createPagedProvider(112, { 3: 1 });
    setup(provider.adapter, { thresholdN: 1 });
    await screen.findByTestId('results-list');
    provider.failDetailIds.add('m15');
    fireEvent.press(screen.getByTestId('results-more'));
    await screen.findByTestId('results-more-failed');
    expect(allText()).toContain(
      'The last batch could not be loaded (network or provider). Showing the recipes checked so far (14 of 112).',
    );
    expect(screen.getByTestId('recipe-m3')).toBeTruthy();
    expect(screen.getByTestId('results-more-retry')).toBeTruthy();
    expect(screen.queryByTestId('results-more')).toBeNull();
    // never called complete
    expect(progress()).toBe('Opened 14 of 112 recipes found for Milk.');
    expect(allText()).not.toMatch(/Checked all/);

    provider.failDetailIds.clear();
    fireEvent.press(screen.getByTestId('results-more-retry'));
    await waitFor(() =>
      expect(progress()).toBe('Opened 24 of 112 recipes found for Milk.'),
    );
    expect(screen.queryByTestId('results-more-failed')).toBeNull();
    expect(screen.getByTestId('recipe-m3')).toBeTruthy();
    expect(provider.searchCalls()).toHaveLength(1);
  });

  it('no-match state with a failed batch still offers Change missing allowed', async () => {
    const provider = createPagedProvider(112);
    setup(provider.adapter);
    await screen.findByTestId('results-empty');
    provider.failDetailIds.add('m11');
    fireEvent.press(screen.getByTestId('results-more'));
    await screen.findByTestId('results-more-failed');
    expect(screen.getByText('Change missing allowed')).toBeTruthy();
    expect(allText()).toContain('(10 of 112)');
  });
});

describe('S07 failure in the first search (R28.8)', () => {
  it('shows the error state, no results, no summary, no Check more', async () => {
    const provider: PagedProvider = createPagedProvider(112);
    provider.failSearch = true;
    setup(provider.adapter);
    await screen.findByTestId('results-network-error');
    expect(screen.queryByTestId('results-list')).toBeNull();
    expect(screen.queryByTestId('results-progress')).toBeNull();
    expect(screen.queryByTestId('results-more')).toBeNull();
  });
});
