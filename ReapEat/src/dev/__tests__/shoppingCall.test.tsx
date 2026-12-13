/**
 * Shopping Call simulation (Debug only). The matching is done by the existing match() engine on
 * isolated demo data. These tests prove the list, the spoken answers and the screen flow with a
 * FAKE voice. They do not prove the real iOS voice or microphone.
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ShoppingCallScreen from '../ShoppingCallScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { Recipe, RecipeIngredient } from '../../types';
import { ListenStart, unavailableVoice, Voice } from '../cookingLine/voice';
import {
  CHEESE_OMELETTE,
  DEMO_NOW,
  DEMO_RECIPES,
  demoInventory,
  runDemoSearch,
  SIMPLE_OMELETTE,
} from '../shoppingCall/demoData';
import { answerQuestion, initialAnswer, speakBuy } from '../shoppingCall/answers';
import { ShoppingCallController } from '../shoppingCall/ShoppingCallController';
import { ShoppingCallSession } from '../shoppingCall/ShoppingCallSession';
import { buildShoppingList, buyLineText } from '../shoppingCall/shoppingList';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const OPENING =
  'You can make a cheese omelette. You already have eggs and cheese. You only need to buy 10 grams of butter.';

function sessionFor(opts: { cheeseGrams?: number; n: number; recipeId?: string; recipes?: Recipe[] }) {
  const inventory = demoInventory({ cheeseGrams: opts.cheeseGrams });
  const run = (n: number) =>
    runDemoSearch({ thresholdN: n, cheeseGrams: opts.cheeseGrams, inventory, recipes: opts.recipes });
  const results = run(opts.n);
  const chosen = results.find(r => r.recipe.id === (opts.recipeId ?? CHEESE_OMELETTE.id));
  if (!chosen) {
    throw new Error('recipe not in results');
  }
  return new ShoppingCallSession({ chosen, strictMatches: run(0), inventory, now: DEMO_NOW });
}

const titles = (n: number, cheeseGrams?: number) =>
  runDemoSearch({ thresholdN: n, cheeseGrams }).map(r => r.recipe.title);

describe('matching on the demo data (existing engine)', () => {
  it('N=0 gives only the simple omelette; N=1 gives both', () => {
    expect(titles(0)).toEqual(['Simple omelette']);
    expect(titles(1).sort()).toEqual(['Cheese omelette', 'Simple omelette']);
  });

  it('cheese 20 g: the cheese omelette is gone at N=1 and back at N=2', () => {
    expect(titles(1, 20)).toEqual(['Simple omelette']);
    expect(titles(2, 20).sort()).toEqual(['Cheese omelette', 'Simple omelette']);
  });
});

describe('shopping list', () => {
  it('base basket: only 10 g of butter to buy', () => {
    const s = sessionFor({ n: 1 });
    const l = s.recommendation;
    expect(l.selectedUsed).toEqual(['Eggs']);
    expect(l.alreadyHave).toEqual(['Cheese']);
    expect(l.toBuy.map(p => [p.name, p.buy])).toEqual([['Butter', [{ quantity: 10, unit: 'g' }]]]);
    expect(l.toCheck).toEqual([]);
    expect(l.missingCount).toBe(1);
  });

  it('cheese 20 g at N=2: two items, 30 g cheese and 10 g butter', () => {
    const l = sessionFor({ n: 2, cheeseGrams: 20 }).recommendation;
    expect(l.missingCount).toBe(2);
    expect(l.toBuy.map(p => [p.name, p.buy[0].quantity, p.buy[0].unit, p.status])).toEqual([
      ['Cheese', 30, 'g', 'short'],
      ['Butter', 10, 'g', 'missing'],
    ]);
    expect(l.alreadyHave).toEqual([]);
  });

  it('an amount that cannot be compared shows the recipe measure and is not "enough"', () => {
    const slice: RecipeIngredient = {
      name: 'Cheese',
      quantity: 2,
      unit: 'slice',
      measureText: '2 slices',
      allergenStatus: { type: 'free' },
    };
    const recipe: Recipe = {
      ...CHEESE_OMELETTE,
      id: 'demo-slice',
      title: 'Slice omelette',
      ingredients: [CHEESE_OMELETTE.ingredients[0], slice],
    };
    const s = sessionFor({ n: 1, recipeId: 'demo-slice', recipes: [recipe] });
    const l = s.recommendation;
    expect(l.toBuy).toEqual([]);
    expect(l.toCheck.map(p => p.name)).toEqual(['Cheese']);
    expect(l.toCheck[0].recipeMeasure).toBe('2 slices');
    expect(l.toCheck[0].unverifiedReason).toMatch(/slice/);
    expect(l.alreadyHave).toEqual([]); // not listed as enough
    const opening = s.opening();
    expect(opening).toMatch(/can't check the amount of cheese \(the recipe says 2 slices\)/);
    expect(opening).not.toMatch(/already have[^.]*cheese/);
    const cheese = s.ask('Do I already have cheese?').text;
    expect(cheese).toMatch(/can't compare it with the recipe \(2 slices\)/);
    expect(cheese).not.toMatch(/enough/);
  });

  it('an explicitly optional product is never a required purchase', () => {
    const parsley: RecipeIngredient = {
      name: 'Parsley',
      quantity: 5,
      unit: 'g',
      measureText: '5 g',
      optional: true,
      allergenStatus: { type: 'free' },
    };
    const recipe: Recipe = {
      ...CHEESE_OMELETTE,
      id: 'demo-parsley',
      ingredients: [...CHEESE_OMELETTE.ingredients, parsley],
    };
    const l = sessionFor({ n: 1, recipeId: 'demo-parsley', recipes: [recipe] }).recommendation;
    expect(l.toBuy.map(p => p.name)).toEqual(['Butter']);
    expect(l.missingCount).toBe(1);
    expect(l.optional.join(' ')).toMatch(/Parsley/);
  });

  it('a missing product with no stated amount is listed without an invented amount', () => {
    const salt: RecipeIngredient = {
      name: 'Truffle',
      quantity: null,
      unit: '',
      measureText: 'to taste',
      allergenStatus: { type: 'free' },
    };
    const recipe: Recipe = {
      ...SIMPLE_OMELETTE,
      id: 'demo-truffle',
      ingredients: [...SIMPLE_OMELETTE.ingredients, salt],
    };
    const s = sessionFor({ n: 1, recipeId: 'demo-truffle', recipes: [recipe] });
    const p = s.recommendation.toBuy[0];
    expect(p.buy).toEqual([]);
    expect(p.amountUnknown).toBe(true);
    expect(buyLineText(p)).toMatch(/amount not stated/);
    expect(s.opening()).toMatch(/truffle, but the recipe does not say how much/);
  });
});

describe('spoken answers', () => {
  it('opening line for the base basket', () => {
    expect(sessionFor({ n: 1 }).opening()).toBe(OPENING);
  });

  it('What should I buy? lists the confirmed shortfalls', () => {
    expect(sessionFor({ n: 1 }).ask('What should I buy?').text).toBe(
      'For the cheese omelette, buy 10 grams of butter.',
    );
    expect(sessionFor({ n: 2, cheeseGrams: 20 }).ask('What should I buy?').text).toBe(
      'For the cheese omelette, buy 30 grams of cheese and 10 grams of butter.',
    );
  });

  it('Do I already have cheese? sufficient stock', () => {
    expect(sessionFor({ n: 1 }).ask('Do I already have cheese?').text).toBe(
      'Yes. You have 50 grams of cheese. The cheese omelette needs 50 grams, so that is enough.',
    );
  });

  it('Do I already have cheese? insufficient stock says how much to buy', () => {
    expect(sessionFor({ n: 2, cheeseGrams: 20 }).ask('Do I already have cheese?').text).toBe(
      'You have 20 grams of cheese, but the cheese omelette needs 50 grams. You need to buy 30 grams of cheese more.',
    );
  });

  it('every spoken purchase equals a line of the list', () => {
    for (const [n, cheese] of [[1, 50], [2, 20]] as const) {
      const s = sessionFor({ n, cheeseGrams: cheese });
      const said = s.ask('What should I buy?').text;
      for (const p of s.recommendation.toBuy) {
        expect(said).toContain(speakBuy(p));
        // same number in the visible line
        expect(buyLineText(p)).toContain(`${p.buy[0].quantity} ${p.buy[0].unit}`);
        expect(speakBuy(p)).toContain(`${p.buy[0].quantity} `);
      }
      expect(initialAnswer(s.recommendation)).toContain(speakBuy(s.recommendation.toBuy[0]));
    }
  });

  it('a product that is not in the recipe gets an explicit answer', () => {
    expect(sessionFor({ n: 1 }).ask('Do I have milk?').text).toMatch(/not in the cheese omelette/);
  });

  it('unclear input gets the help text', () => {
    const t = sessionFor({ n: 1 }).ask('blorp').text;
    expect(t).toMatch(/Sorry, I didn't get that/);
  });
});

describe('another recipe needs confirmation', () => {
  it('What can I cook without buying anything? offers the simple omelette and changes nothing', () => {
    const s = sessionFor({ n: 1 });
    const before = JSON.stringify(s.recommendation);
    const t = s.ask('What can I cook without buying anything?');
    expect(t.text).toMatch(/Without buying anything you can make a simple omelette\./);
    expect(t.text).toMatch(/shopping list for the cheese omelette has not changed/);
    expect(s.pendingOffer).toBe(SIMPLE_OMELETTE.id);
    expect(JSON.stringify(s.recommendation)).toBe(before);
    expect(s.recommendation.recipeId).toBe(CHEESE_OMELETTE.id);
    // an unrelated question in between does not switch either
    s.ask('What should I buy?');
    expect(s.recommendation.recipeId).toBe(CHEESE_OMELETTE.id);
  });

  it('no keeps the recipe; yes switches and the list follows', () => {
    const s = sessionFor({ n: 1 });
    s.ask('What can I cook without buying anything?');
    expect(s.ask('no').text).toMatch(/keeping the cheese omelette/);
    expect(s.recommendation.recipeId).toBe(CHEESE_OMELETTE.id);
    expect(s.pendingOffer).toBeNull();
    expect(s.ask('yes').text).toBe('There is nothing to confirm.');
    expect(s.recommendation.recipeId).toBe(CHEESE_OMELETTE.id);

    s.ask('What can I cook without buying anything?');
    const t = s.ask('yes');
    expect(t.text).toMatch(/^Switched to the simple omelette\. You can make a simple omelette\./);
    expect(t.text).toMatch(/You already have eggs\. You don't need to buy anything\./);
    expect(s.recommendation.recipeId).toBe(SIMPLE_OMELETTE.id);
    expect(s.recommendation.toBuy).toEqual([]);
  });

  it('with nothing that fits without buying, it says so and keeps the list', () => {
    const s = sessionFor({ n: 2, cheeseGrams: 20 });
    // at N=0 only the simple omelette fits even here, so use a stock with no eggs instead
    const inventory = demoInventory({ cheeseGrams: 20 }).filter(i => i.name !== 'Eggs');
    const results = runDemoSearch({ thresholdN: 3, inventory });
    const chosen = results.find(r => r.recipe.id === CHEESE_OMELETTE.id)!;
    const strict = runDemoSearch({ thresholdN: 0, inventory });
    expect(strict).toEqual([]);
    const text = answerQuestion({
      question: 'What can I cook without buying anything?',
      recommendation: buildShoppingList(chosen, inventory, DEMO_NOW),
      strictMatches: strict,
    });
    expect(text.text).toMatch(/Nothing in your recipes fits without buying something/);
    expect(text.offerRecipeId).toBeUndefined();
    expect(s.recommendation.recipeId).toBe(CHEESE_OMELETTE.id);
  });
});

// ─── voice ─────────────────────────────────────────────────────────────────────────

interface FakeVoice extends Voice {
  spoken: string[];
  stops: number;
  transcript: string;
  startResult: ListenStart;
  listenStops: number;
}

function fakeVoice(): FakeVoice {
  let resolveSpeech: (() => void) | null = null;
  const v: FakeVoice = {
    canSpeak: true,
    canListen: true,
    spoken: [],
    stops: 0,
    listenStops: 0,
    transcript: '',
    startResult: 'started',
    speak(text) {
      v.spoken.push(text);
      return new Promise<void>(res => {
        resolveSpeech = res;
      });
    },
    stop() {
      v.stops++;
      resolveSpeech?.();
    },
    startListening: () => Promise.resolve(v.startResult),
    stopListening: () => {
      v.listenStops++;
      return Promise.resolve(v.transcript);
    },
  };
  return v;
}

const flush = () => act(async () => {});
const titleOf = (id: string) => DEMO_RECIPES.find(r => r.id === id)?.title ?? null;

describe('ShoppingCallController', () => {
  it('speaks the opening, answers, repeats, and End stops the voice', () => {
    const voice = fakeVoice();
    const c = new ShoppingCallController(sessionFor({ n: 1 }), voice, titleOf);
    c.start();
    expect(voice.spoken).toEqual([OPENING]);
    c.ask('Do I already have cheese?');
    expect(voice.spoken.at(-1)).toBe(c.getState().lastReply);
    c.repeat();
    expect(voice.spoken.at(-1)).toBe(voice.spoken.at(-2)); // same answer again
    const stops = voice.stops;
    c.end();
    expect(voice.stops).toBeGreaterThan(stops);
    expect(c.getState().ended).toBe(true);
    expect(c.getState().speaking).toBe(false);
    const n = voice.spoken.length;
    c.ask('What should I buy?');
    expect(voice.spoken.length).toBe(n); // nothing is spoken after End
  });

  it('keeps the offer visible and the list unchanged until yes', () => {
    const c = new ShoppingCallController(sessionFor({ n: 1 }), fakeVoice(), titleOf);
    c.ask('What can I cook without buying anything?');
    expect(c.getState().pendingTitle).toBe('Simple omelette');
    expect(c.getState().recommendation.recipeId).toBe(CHEESE_OMELETTE.id);
    c.ask('yes');
    expect(c.getState().pendingTitle).toBeNull();
    expect(c.getState().recommendation.recipeId).toBe(SIMPLE_OMELETTE.id);
  });

  it('hold to talk: the transcript is answered and read', async () => {
    const voice = fakeVoice();
    voice.transcript = 'What should I buy?';
    const c = new ShoppingCallController(sessionFor({ n: 1 }), voice, titleOf);
    await c.pressTalk();
    await c.releaseTalk();
    expect(c.getState().lastHeard).toBe('What should I buy?');
    expect(voice.spoken.at(-1)).toBe('For the cheese omelette, buy 10 grams of butter.');
  });

  it.each<ListenStart>(['denied', 'unavailable'])(
    'microphone %s: a notice, and questions, Repeat and End still work',
    async result => {
      const voice = fakeVoice();
      voice.startResult = result;
      const c = new ShoppingCallController(sessionFor({ n: 1 }), voice, titleOf);
      await c.pressTalk();
      expect(c.getState().listening).toBe(false);
      expect(c.getState().notice).not.toBeNull();
      c.ask('What should I buy?');
      expect(voice.spoken.at(-1)).toBe('For the cheese omelette, buy 10 grams of butter.');
      c.repeat();
      c.end();
      expect(c.getState().ended).toBe(true);
    },
  );

  it('with no voice at all everything still works as text', async () => {
    const c = new ShoppingCallController(sessionFor({ n: 1 }), unavailableVoice, titleOf);
    c.start();
    expect(c.getState().notice).toMatch(/not available/);
    c.ask('Do I already have cheese?');
    expect(c.getState().lastReply).toMatch(/50 grams of cheese/);
    await c.pressTalk();
    await c.releaseTalk();
    c.end();
    expect(c.getState().ended).toBe(true);
  });

  it('dispose stops speech and the microphone', async () => {
    const voice = fakeVoice();
    const c = new ShoppingCallController(sessionFor({ n: 1 }), voice, titleOf);
    c.start();
    await c.pressTalk();
    const stops = voice.stops;
    c.dispose();
    expect(voice.stops).toBeGreaterThan(stops);
    expect(voice.listenStops).toBe(1);
  });
});

// ─── screen ────────────────────────────────────────────────────────────────────────

describe('ShoppingCallScreen', () => {
  const renderScreen = (voice: Voice, onClose = jest.fn()) =>
    render(
      <ThemeProvider>
        <ShoppingCallScreen voice={voice} onClose={onClose} />
      </ThemeProvider>,
    );
  const text = (id: string) => {
    const c = screen.getByTestId(id).props.children;
    return (Array.isArray(c) ? c : [c]).flat(5).map((x: any) => (typeof x === 'string' ? x : x?.props?.children ?? '')).join('');
  };

  it('the end-to-end path: choose the omelette, hear the list, ask, switch, End', async () => {
    const setItem = jest.spyOn(AsyncStorage, 'setItem');
    const voice = fakeVoice();
    renderScreen(voice);

    // N=1 by default: both recipes. N=0 leaves one. Not chosen yet: the call button is disabled.
    expect(screen.getByTestId('result-demo-cheese-omelette')).toBeTruthy();
    expect(screen.getByTestId('result-demo-simple-omelette')).toBeTruthy();
    fireEvent.press(screen.getByTestId('n-0'));
    expect(screen.queryByTestId('result-demo-cheese-omelette')).toBeNull();
    fireEvent.press(screen.getByTestId('n-1'));

    // the card shows the engine's groups
    expect(text('result-demo-cheese-omelette-group-missing')).toMatch(/Butter/);

    fireEvent.press(screen.getByTestId('result-demo-cheese-omelette'));
    expect(text('sl-buy')).toBe('To buy: Butter: 10 g');
    expect(text('sl-selected')).toBe('Selected for the search: Eggs');
    expect(text('sl-have')).toBe('Also needed, already at home: Cheese');

    fireEvent.press(screen.getByTestId('simulate-call'));
    expect(screen.getByTestId('simulated-call-banner')).toBeTruthy();
    expect(screen.getByText('Simulated call')).toBeTruthy();
    expect(screen.getByTestId('call-reply').props.children).toBe(OPENING);
    expect(voice.spoken).toEqual([OPENING]);

    fireEvent.press(screen.getByTestId('ask-0'));
    expect(screen.getByTestId('call-reply').props.children).toBe(
      'For the cheese omelette, buy 10 grams of butter.',
    );
    fireEvent.press(screen.getByTestId('ask-1'));
    expect(screen.getByTestId('call-reply').props.children).toMatch(/50 grams of cheese.*enough/);

    fireEvent.press(screen.getByTestId('ask-2'));
    expect(screen.getByTestId('call-reply').props.children).toMatch(/simple omelette/);
    expect(text('sl-buy')).toBe('To buy: Butter: 10 g'); // unchanged
    expect(screen.getByTestId('call-yes')).toBeTruthy();

    fireEvent.press(screen.getByTestId('call-repeat'));
    expect(voice.spoken.at(-1)).toMatch(/simple omelette/);

    fireEvent.changeText(screen.getByTestId('call-input'), 'What should I buy?');
    fireEvent.press(screen.getByTestId('call-ask'));
    expect(screen.getByTestId('call-reply').props.children).toMatch(/10 grams of butter/);

    const stops = voice.stops;
    fireEvent.press(screen.getByTestId('call-end'));
    expect(voice.stops).toBeGreaterThan(stops);
    expect(screen.getByTestId('call-ended')).toBeTruthy();

    // nothing was written to storage
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it('cheese 20 g: N=1 hides the cheese omelette, N=2 shows it with two items', () => {
    renderScreen(fakeVoice());
    fireEvent.press(screen.getByTestId('cheese-20'));
    expect(screen.queryByTestId('result-demo-cheese-omelette')).toBeNull();
    fireEvent.press(screen.getByTestId('n-2'));
    fireEvent.press(screen.getByTestId('result-demo-cheese-omelette'));
    expect(text('sl-buy')).toBe('To buy: Cheese: 30 g; Butter: 10 g');
  });

  it('the call button needs a chosen recipe', () => {
    renderScreen(fakeVoice());
    fireEvent.press(screen.getByTestId('simulate-call'));
    expect(screen.queryByTestId('simulated-call-banner')).toBeNull();
  });

  it('a refused microphone shows a note and the question buttons keep working', async () => {
    const voice = fakeVoice();
    voice.startResult = 'denied';
    renderScreen(voice);
    fireEvent.press(screen.getByTestId('result-demo-cheese-omelette'));
    fireEvent.press(screen.getByTestId('simulate-call'));
    fireEvent(screen.getByTestId('call-talk'), 'pressIn');
    await flush();
    expect(screen.getByTestId('call-notice')).toBeTruthy();
    fireEvent.press(screen.getByTestId('ask-0'));
    expect(screen.getByTestId('call-reply').props.children).toMatch(/10 grams of butter/);
  });

  it('leaving the screen stops the voice', () => {
    const voice = fakeVoice();
    const view = renderScreen(voice);
    fireEvent.press(screen.getByTestId('result-demo-cheese-omelette'));
    fireEvent.press(screen.getByTestId('simulate-call'));
    const stops = voice.stops;
    view.unmount();
    expect(voice.stops).toBeGreaterThan(stops);
  });
});

describe('isolation', () => {
  it('the simulation never imports storage, the fridge state or Twilio', () => {
    const fs = require('fs');
    const path = require('path');
    const dirs = [path.resolve(__dirname, '../shoppingCall')];
    const files: string[] = [
      path.resolve(__dirname, '../ShoppingCallScreen.tsx'),
      path.resolve(__dirname, '../ShoppingListView.tsx'),
      ...dirs.flatMap(d =>
        fs.readdirSync(d).map((f: string) => path.join(d, f)),
      ),
    ];
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      const specifiers = Array.from(src.matchAll(/from\s+['"]([^'"]+)['"]/g)).map(
        (m: any) => m[1] as string,
      );
      for (const spec of specifiers) {
        expect(spec).not.toMatch(
          /storage|useFridge|InventoryService|async-storage|sqlite|twilio|^ws$/i,
        );
      }
    }
  });
});
