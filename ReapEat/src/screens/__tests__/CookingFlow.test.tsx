/**
 * S09 steps, S10 Confirm Usage and the celebration, with the REAL InventoryService on a stateful
 * fake database that records every statement (src/testSupport/fakeInventoryDb.ts). Proves the
 * flow rules and the statements the service issues. It does not prove real SQLite (see the
 * simulator check), the camera, layout on a device or VoiceOver.
 */
import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import CookingFlowScreen from '../CookingFlowScreen';
import ConfirmUsageScreen from '../ConfirmUsageScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { Ingredient, Recipe, RecipeMatchResult } from '../../types';
import { match } from '../../domain/recipeMatching';
import {
  ALREADY_RECORDED_TEXT,
  CELEBRATION_TEXT,
  CONFIRM_SUMMARY_TEXT,
  ENTER_AMOUNT_TEXT,
} from '../../domain/cookingText';
import { defaultCookingSessions } from '../../state/cookingSession';
import { fakeDb } from '../../testSupport/fakeInventoryDb';
import { testLot } from '../../testSupport/fixtureRecipes';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock(
  '../../storage/db',
  () => require('../../testSupport/fakeInventoryDb').dbMockModule,
);
let mockUuidCounter = 0;
jest.mock('uuid', () => ({ v4: () => `id-${++mockUuidCounter}` }));

const dayAt = (offset: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, 12);
};

const STEPS = [
  'Peel the potatoes.',
  'Slice the onions.',
  'Layer everything in a dish.',
  'Bake until golden.',
];

function recipe(): Recipe {
  const ing = (
    name: string,
    quantity: number | null,
    unit: string,
    measureText: string,
  ) => ({
    name,
    quantity,
    unit,
    measureText,
    allergenStatus: { type: 'unknown' as const },
  });
  return {
    id: 'gratin',
    title: 'Test gratin',
    imageURL: null,
    cookingTimeMinutes: null,
    servings: null,
    steps: STEPS,
    ingredients: [
      ing('Potatoes', 800, 'g', '800g'),
      ing('Onions', 3, 'pcs', '3'),
      ing('Parmesan', null, 'pcs', 'Topping'),
      ing('Flour', 500, 'g', '500g'),
      ing('Olive oil', 30, 'ml', '30ml'),
    ],
    sourceURL: null,
    sourceName: 'test',
    isDemo: false,
    nutrition: null,
  };
}

const POTATOES = testLot('potatoes', 'Potatoes', 1000, 'g', {
  expiryDate: dayAt(6),
  dateType: 'useby',
});
const ONIONS = testLot('onions', 'Onions', 5, 'pcs');
const PARMESAN = testLot('parmesan', 'Parmesan', 100, 'g');
const FLOUR = testLot('flour', 'Flour', 1, 'kg');
const OIL = testLot('oil', 'Olive oil', 500, 'ml');
const LOTS: Ingredient[] = [POTATOES, ONIONS, PARMESAN, FLOUR, OIL];

function resultFor(inventory: Ingredient[] = LOTS): RecipeMatchResult {
  const out = match(
    [recipe()],
    inventory,
    { thresholdN: 10, pantryEnabled: true, allergyFilter: [] },
    new Date(),
  );
  expect(out).toHaveLength(1);
  return out[0];
}

function renderConfirm(
  over: Partial<React.ComponentProps<typeof ConfirmUsageScreen>> = {},
) {
  const props = {
    result: resultFor(),
    onBack: jest.fn(),
    onKeepUnchanged: jest.fn(),
    onRecorded: jest.fn(),
    onDone: jest.fn(),
    ...over,
  };
  const view = render(
    <ThemeProvider>
      <ConfirmUsageScreen {...props} />
    </ThemeProvider>,
  );
  return { ...props, ...view };
}

function renderFlow() {
  const onExit = jest.fn();
  const onFinished = jest.fn();
  const view = render(
    <ThemeProvider>
      <CookingFlowScreen
        result={resultFor()}
        onExit={onExit}
        onFinished={onFinished}
      />
    </ThemeProvider>,
  );
  return { onExit, onFinished, ...view };
}

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const type = (id: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(id), text);
const disabled = (id: string) =>
  screen.getByTestId(id).props.accessibilityState.disabled === true;
const amount = (lotId: string) =>
  screen.getByTestId(`usage-amount-${lotId}`).props.value;

async function openS10() {
  const view = renderConfirm();
  await screen.findByTestId('usage-intro');
  return view;
}

/** Every string rendered anywhere in the current tree. */
function allText(): string {
  const parts: string[] = [];
  const walk = (node: unknown) => {
    if (typeof node === 'string') {
      parts.push(node);
    } else if (Array.isArray(node)) {
      node.forEach(walk);
    } else if (node && typeof node === 'object') {
      const n = node as {
        children?: unknown;
        props?: Record<string, unknown>;
      };
      for (const key of ['accessibilityLabel', 'accessibilityHint']) {
        const v = n.props?.[key];
        if (typeof v === 'string') {
          parts.push(v);
        }
      }
      walk(n.children);
    }
  };
  walk(screen.toJSON());
  return parts.join(' | ');
}

beforeEach(() => {
  fakeDb.reset();
  fakeDb.seed(LOTS);
  defaultCookingSessions.reset();
  mockUuidCounter = 0;
});

describe('S09 cooking steps', () => {
  it('shows the first step, "Step 1 of 4", Next, and a disabled Previous', () => {
    renderFlow();
    expect(screen.getByTestId('step-label').props.children).toBe('Step 1 of 4');
    expect(screen.getByTestId('step-text').props.children).toBe(STEPS[0]);
    expect(disabled('step-previous')).toBe(true);
    expect(screen.queryByTestId('step-finish')).toBeNull();
    expect(screen.getByTestId('step-next')).toBeTruthy();
  });

  it('uses large readable text (20 pt or more)', () => {
    renderFlow();
    const style = screen.getByTestId('step-text').props.style;
    const flat = Array.isArray(style) ? Object.assign({}, ...style) : style;
    expect(flat.fontSize).toBeGreaterThanOrEqual(20);
    expect(flat.lineHeight).toBeGreaterThan(flat.fontSize);
  });

  it('steps forward and back, and "I finished cooking" appears only on the last step', () => {
    renderFlow();
    press('step-next');
    press('step-next');
    expect(screen.getByTestId('step-label').props.children).toBe('Step 3 of 4');
    expect(screen.queryByTestId('step-finish')).toBeNull();
    press('step-previous');
    expect(screen.getByTestId('step-text').props.children).toBe(STEPS[1]);
    press('step-next');
    press('step-next');
    expect(screen.getByTestId('step-label').props.children).toBe('Step 4 of 4');
    expect(screen.queryByTestId('step-next')).toBeNull();
    expect(screen.getByText('I finished cooking')).toBeTruthy();
  });

  it('writes nothing and reads no storage on start, stepping and finishing the steps', () => {
    renderFlow();
    press('step-next');
    press('step-previous');
    press('step-next');
    press('step-next');
    press('step-next');
    expect(fakeDb.statements).toEqual([]);
  });

  it('opening S10 by finishing only reads the fridge and writes nothing', async () => {
    renderFlow();
    for (let i = 0; i < 3; i++) {
      press('step-next');
    }
    await act(async () => {
      press('step-finish');
    });
    await screen.findByTestId('usage-intro');
    expect(fakeDb.writes()).toEqual([]);
  });

  it('keeps the current step when the user leaves and returns in the same app session', () => {
    const first = renderFlow();
    press('step-next');
    press('step-next');
    expect(screen.getByTestId('step-label').props.children).toBe('Step 3 of 4');
    press('steps-back');
    expect(first.onExit).toHaveBeenCalledTimes(1);
    first.unmount();

    renderFlow();
    expect(screen.getByTestId('step-label').props.children).toBe('Step 3 of 4');
    expect(screen.getByTestId('step-text').props.children).toBe(STEPS[2]);
    expect(fakeDb.statements).toEqual([]);
  });

  it('a session after a recorded usage starts again at step 1', async () => {
    const { onFinished } = renderFlow();
    for (let i = 0; i < 3; i++) {
      press('step-next');
    }
    await act(async () => {
      press('step-finish');
    });
    await screen.findByTestId('usage-intro');
    await act(async () => {
      press('usage-confirm');
    });
    await screen.findByTestId('cooking-done-screen');
    expect(defaultCookingSessions.get('gratin')).toBeUndefined();
    press('done-back-to-fridge');
    expect(onFinished).toHaveBeenCalledTimes(1);
  });
});

describe('S10 proposal', () => {
  it('prefills only comparable amounts, converted into the lot unit', async () => {
    await openS10();
    expect(screen.getByTestId('usage-intro').props.children).toBe(
      CONFIRM_SUMMARY_TEXT,
    );
    expect(amount('potatoes')).toBe('800');
    expect(amount('onions')).toBe('3');
    expect(amount('flour')).toBe('0.5'); // 500 g of a 1 kg lot
  });

  it('leaves a free-text line and a pantry staple empty, and says to enter the amount', async () => {
    await openS10();
    expect(amount('parmesan')).toBe('');
    expect(amount('oil')).toBe('');
    expect(
      screen.getByTestId('usage-need-amount-parmesan').props.children.join(''),
    ).toBe(`Quantity not verified. ${ENTER_AMOUNT_TEXT}`);
    expect(screen.queryByTestId('usage-need-amount-potatoes')).toBeNull();
    expect(screen.queryByTestId('usage-need-amount-olive oil')).toBeNull();
    expect(screen.getByTestId('usage-pantry-olive oil')).toBeTruthy();
  });

  it('lists the changes before confirming, as lot, from X to Y', async () => {
    await openS10();
    expect(screen.getByTestId('usage-change-potatoes').props.children).toMatch(
      /^Potatoes \(Use by .+\): from 1000 g to 200 g$/,
    );
    expect(screen.getByTestId('usage-change-onions').props.children).toBe(
      'Onions (Date not set): from 5 pcs to 2 pcs',
    );
    expect(screen.getByTestId('usage-change-flour').props.children).toBe(
      'Flour (Date not set): from 1 kg to 0.5 kg',
    );
    expect(screen.queryByTestId('usage-change-parmesan')).toBeNull();
    expect(screen.queryByTestId('usage-change-oil')).toBeNull();
  });

  it('reads the fridge but writes nothing while the proposal is shown', async () => {
    await openS10();
    expect(fakeDb.writes()).toEqual([]);
  });

  it('does not offer an Expired_Use_By_Lot of the same product', async () => {
    fakeDb.seed([
      testLot('potatoes-old', 'Potatoes', 500, 'g', {
        expiryDate: dayAt(-2),
        dateType: 'useby',
      }),
    ]);
    await openS10();
    expect(screen.queryByTestId('usage-lot-potatoes-old')).toBeNull();
    expect(screen.getByTestId('usage-lot-potatoes')).toBeTruthy();
  });

  it('proposes the earliest usable lot first and lets the user change it', async () => {
    fakeDb.seed([
      testLot('potatoes-soon', 'Potatoes', 300, 'g', {
        expiryDate: dayAt(1),
        dateType: 'useby',
      }),
    ]);
    await openS10();
    // 800 g needed: 300 g from the earlier lot, the rest from the later one.
    expect(amount('potatoes-soon')).toBe('300');
    expect(amount('potatoes')).toBe('500');
    type('usage-amount-potatoes-soon', '0');
    type('usage-amount-potatoes', '800');
    await act(async () => {
      press('usage-confirm');
    });
    expect(fakeDb.quantity('potatoes-soon')).toBe(300);
    expect(fakeDb.quantity('potatoes')).toBe(200);
  });
});

describe('S10 validation', () => {
  it('never allows more than the lot holds: inline error, Confirm disabled, nothing written', async () => {
    await openS10();
    type('usage-amount-potatoes', '1001');
    expect(screen.getByTestId('usage-error-potatoes').props.children).toBe(
      'You only have 1000 g in this lot.',
    );
    expect(disabled('usage-confirm')).toBe(true);
    await act(async () => {
      press('usage-confirm');
    });
    expect(fakeDb.writes()).toEqual([]);
    type('usage-amount-potatoes', '1000');
    expect(screen.queryByTestId('usage-error-potatoes')).toBeNull();
    expect(disabled('usage-confirm')).toBe(false);
  });

  it('rejects text that is not a number', async () => {
    await openS10();
    type('usage-amount-onions', 'three');
    expect(screen.getByTestId('usage-error-onions')).toBeTruthy();
    expect(disabled('usage-confirm')).toBe(true);
  });

  it('empty or 0 means no change to that lot, and an unchecked line is left out', async () => {
    await openS10();
    type('usage-amount-onions', '');
    type('usage-amount-flour', '0');
    press('usage-check-potato');
    expect(disabled('usage-confirm')).toBe(true); // nothing left to change
    expect(screen.getByTestId('usage-no-changes')).toBeTruthy();
    type('usage-amount-onions', '1');
    // Re-check the potatoes: their suggestion is still in the field.
    press('usage-check-potato');
    await act(async () => {
      press('usage-confirm');
    });
    expect(fakeDb.deductions()).toEqual([
      ['potatoes', 800],
      ['onions', 1],
    ]);
  });

  it('a pantry staple changes only when the user types an amount', async () => {
    await openS10();
    expect(screen.getByTestId('usage-pantry-olive oil')).toBeTruthy();
    type('usage-amount-oil', '30');
    expect(screen.getByTestId('usage-change-oil').props.children).toBe(
      'Olive oil (Date not set): from 500 ml to 470 ml',
    );
  });

  it('a free-text line (Parmesan) changes only after the user enters an amount', async () => {
    await openS10();
    type('usage-amount-parmesan', '20');
    await act(async () => {
      press('usage-confirm');
    });
    expect(fakeDb.deductions()).toContainEqual(['parmesan', 20]);
    expect(fakeDb.quantity('parmesan')).toBe(80);
  });
});

describe('S10 confirm', () => {
  it('applies exactly the listed changes in one deduct call and tells the flow', async () => {
    const { onRecorded } = await openS10();
    await act(async () => {
      press('usage-confirm');
    });
    expect(fakeDb.deductions()).toEqual([
      ['potatoes', 800],
      ['onions', 3],
      ['flour', 0.5],
    ]);
    expect(fakeDb.quantity('potatoes')).toBe(200);
    expect(fakeDb.quantity('onions')).toBe(2);
    expect(fakeDb.quantity('flour')).toBe(0.5);
    expect(fakeDb.quantity('parmesan')).toBe(100);
    expect(fakeDb.quantity('oil')).toBe(500);
    // One deduct call: one duplicate check and one session record.
    expect(fakeDb.sessionIdsUsed()).toEqual(['id-1']);
    expect(
      fakeDb.writes().filter(w => /cooking_sessions/.test(w.sql)),
    ).toHaveLength(1);
    expect(onRecorded).toHaveBeenCalledTimes(1);
  });

  it('a double tap deducts once', async () => {
    const { onRecorded } = await openS10();
    await act(async () => {
      press('usage-confirm');
      press('usage-confirm');
    });
    expect(fakeDb.deductions()).toHaveLength(3);
    expect(fakeDb.quantity('potatoes')).toBe(200);
    expect(fakeDb.sessionIdsUsed()).toEqual(['id-1']);
    expect(onRecorded).toHaveBeenCalledTimes(1);
  });

  it('a repeated confirm of the same session changes nothing', async () => {
    await openS10();
    await act(async () => {
      press('usage-confirm');
    });
    const { InventoryService } = require('../../storage/InventoryService');
    const { DuplicateCookingSessionError } = require('../../types');
    await expect(
      InventoryService.deduct({ potatoes: 800 }, 'id-1'),
    ).rejects.toBeInstanceOf(DuplicateCookingSessionError);
    expect(fakeDb.quantity('potatoes')).toBe(200);
    expect(fakeDb.deductions()).toHaveLength(3);
  });

  it('shows "Already recorded" and changes nothing when the session was already confirmed', async () => {
    fakeDb.confirmSession('id-1');
    const { onRecorded, onDone } = await openS10();
    await act(async () => {
      press('usage-confirm');
    });
    expect(screen.getByTestId('usage-already')).toBeTruthy();
    expect(allText()).toContain(ALREADY_RECORDED_TEXT);
    expect(fakeDb.writes()).toEqual([]);
    expect(fakeDb.quantity('potatoes')).toBe(1000);
    expect(onRecorded).not.toHaveBeenCalled();
    press('usage-done');
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('insufficient stock shows an error and changes nothing', async () => {
    const { onRecorded } = await openS10();
    // The fridge changed after the screen opened: potatoes dropped to 100 g.
    fakeDb.seed([testLot('potatoes', 'Potatoes', 100, 'g')]);
    await act(async () => {
      press('usage-confirm');
    });
    expect(screen.getByTestId('usage-insufficient')).toBeTruthy();
    expect(fakeDb.writes()).toEqual([]);
    expect(fakeDb.quantity('potatoes')).toBe(100);
    expect(fakeDb.quantity('onions')).toBe(5);
    expect(onRecorded).not.toHaveBeenCalled();
    expect(disabled('usage-confirm')).toBe(false);
  });

  it('a failed write shows an error, changes nothing and allows a retry', async () => {
    const { onRecorded } = await openS10();
    fakeDb.setFailWrites(true);
    await act(async () => {
      press('usage-confirm');
    });
    expect(screen.getByTestId('usage-save-failed')).toBeTruthy();
    expect(fakeDb.quantity('potatoes')).toBe(1000);
    expect(onRecorded).not.toHaveBeenCalled();
    fakeDb.setFailWrites(false);
    await act(async () => {
      press('usage-confirm');
    });
    expect(fakeDb.quantity('potatoes')).toBe(200);
    expect(onRecorded).toHaveBeenCalledTimes(1);
  });

  it('a lot used up stays in the database with quantity 0', async () => {
    await openS10();
    type('usage-amount-potatoes', '1000');
    await act(async () => {
      press('usage-confirm');
    });
    expect(fakeDb.has('potatoes')).toBe(true);
    expect(fakeDb.quantity('potatoes')).toBe(0);
    expect(fakeDb.statements.some(s => /DELETE/i.test(s.sql))).toBe(false);
  });

  it('uses a fresh session id for every opening of S10', async () => {
    const first = await openS10();
    await act(async () => {
      press('usage-confirm');
    });
    first.unmount();
    await openS10();
    await act(async () => {
      press('usage-confirm');
    });
    const ids = fakeDb.sessionIdsUsed();
    expect(ids).toEqual(['id-1', 'id-2']);
    expect(fakeDb.quantity('potatoes')).toBe(0); // 800 then the last 200
  });
});

describe('S10 leaving', () => {
  it('"Keep fridge unchanged" and Back write nothing', async () => {
    const { onKeepUnchanged, onBack } = await openS10();
    type('usage-amount-potatoes', '500');
    press('usage-keep');
    press('usage-back');
    expect(onKeepUnchanged).toHaveBeenCalledTimes(1);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(fakeDb.writes()).toEqual([]);
    expect(fakeDb.quantity('potatoes')).toBe(1000);
  });

  it('going back from S10 to the steps keeps the step and writes nothing', async () => {
    renderFlow();
    press('step-next');
    press('step-next');
    press('step-next');
    await act(async () => {
      press('step-finish');
    });
    await screen.findByTestId('usage-intro');
    press('usage-back');
    expect(screen.getByTestId('step-label').props.children).toBe('Step 4 of 4');
    expect(fakeDb.writes()).toEqual([]);
  });
});

describe('after a recorded usage', () => {
  it('shows the celebration copy and the fridge shows the new quantities', async () => {
    renderFlow();
    for (let i = 0; i < 3; i++) {
      press('step-next');
    }
    await act(async () => {
      press('step-finish');
    });
    await screen.findByTestId('usage-intro');
    await act(async () => {
      press('usage-confirm');
    });
    await screen.findByTestId('cooking-done-screen');
    expect(screen.getByTestId('celebration-text').props.children).toBe(
      CELEBRATION_TEXT,
    );

    // What the Fridge and Cook tabs load (useFridge) after returning.
    const { InventoryService } = require('../../storage/InventoryService');
    const items: Ingredient[] = await InventoryService.allIngredients();
    const q = (id: string) => items.find(i => i.id === id)?.quantity;
    expect(q('potatoes')).toBe(200);
    expect(q('onions')).toBe(2);
    expect(q('flour')).toBe(0.5);
  });

  it('the Fridge hook hides a lot that reached 0', async () => {
    fakeDb.seed([testLot('potatoes', 'Potatoes', 0, 'g')]);
    const { renderHook } = require('@testing-library/react-native');
    const { useFridge } = require('../../state/useFridge');
    const hook = renderHook(() => useFridge());
    await waitFor(() => expect(hook.result.current.status).toBe('ready'));
    const names = hook.result.current.items.map((i: Ingredient) => i.id);
    expect(names).not.toContain('potatoes');
    expect(names).toContain('onions');
  });
});

describe('wording guard', () => {
  it('uses no safe, spoiled, fresh, expired, shame or streak wording on S09, S10 or the celebration', async () => {
    const banned =
      /\b(safe|unsafe|spoiled|spoilt|rotten|fresh|expired|waste|wasted|wasteful|guilt|shame|streak|lazy|failed to)\b/i;
    const seen: string[] = [];
    const first = renderFlow();
    seen.push(allText());
    for (let i = 0; i < 3; i++) {
      press('step-next');
      seen.push(allText());
    }
    await act(async () => {
      press('step-finish');
    });
    await screen.findByTestId('usage-intro');
    seen.push(allText());
    type('usage-amount-potatoes', '1001');
    seen.push(allText());
    type('usage-amount-potatoes', '800');
    await act(async () => {
      press('usage-confirm');
    });
    await screen.findByTestId('cooking-done-screen');
    seen.push(allText());
    first.unmount();
    for (const text of seen) {
      expect(text).not.toMatch(banned);
    }
    // The module that holds the wording, too.
    const words = require('../../domain/cookingText');
    for (const value of Object.values(words)) {
      if (typeof value === 'string') {
        expect(value).not.toMatch(banned);
      }
    }
  });
});
