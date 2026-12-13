/**
 * DEBUG ONLY (Shopping Call simulation). The answer logic, pure: no React, no speech, no storage,
 * no Twilio. Input: the question, the current recommendation (a ShoppingList) and the structured
 * result of the existing matcher at N=0. Output: the text to show and to speak. Every figure comes
 * from the same ShoppingList that the screen shows, so what is said equals what is listed.
 * A later phone adapter can call `answerQuestion` unchanged.
 *
 * Nothing here changes the recommendation. Switching to another recipe needs a separate
 * confirmation, handled by ShoppingCallSession.
 */
import { RecipeMatchResult } from '../../types';
import { normalizeIngredientName } from '../../domain/ingredientName';
import {
  Amount,
  ShoppingList,
  ShoppingPosition,
} from './shoppingList';

export type Intent =
  | 'buy'
  | 'have'
  | 'noBuy'
  | 'repeat'
  | 'end'
  | 'yes'
  | 'no'
  | 'unknown';

export interface Answer {
  text: string;
  intent: Intent;
  /** Set when the answer offers another recipe. The recommendation is NOT changed by this. */
  offerRecipeId?: string;
}

export interface AnswerInput {
  question: string;
  recommendation: ShoppingList;
  /** match() at N=0 on the same stock and selection. */
  strictMatches: RecipeMatchResult[];
}

// ─── Spoken wording ────────────────────────────────────────────────────────────────────

const UNIT_WORDS: Record<string, [string, string]> = {
  g: ['gram', 'grams'],
  kg: ['kilogram', 'kilograms'],
  ml: ['milliliter', 'milliliters'],
  l: ['liter', 'liters'],
};

const num = (n: number) => String(Math.round(n * 100) / 100);

/** "10 grams of butter", "3 eggs", "1 piece of lemon", "2 tbsp of oil". */
export function speakAmount(a: Amount, name: string): string {
  const n = name.toLowerCase();
  const words = UNIT_WORDS[a.unit];
  if (words) {
    return `${num(a.quantity)} ${a.quantity === 1 ? words[0] : words[1]} of ${n}`;
  }
  if (a.unit === 'pcs') {
    return a.quantity === 1 ? `1 piece of ${n}` : `${num(a.quantity)} ${n}`;
  }
  return `${num(a.quantity)} ${a.unit} of ${n}`;
}

/** "10 grams" without the product, for "needs 10 grams". */
function speakBare(a: Amount): string {
  const words = UNIT_WORDS[a.unit];
  if (words) {
    return `${num(a.quantity)} ${a.quantity === 1 ? words[0] : words[1]}`;
  }
  return a.unit === 'pcs' ? `${num(a.quantity)} pieces` : `${num(a.quantity)} ${a.unit}`;
}

function joinList(items: string[]): string {
  if (items.length <= 1) {
    return items.join('');
  }
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const article = (title: string) =>
  `${/^[aeiou]/i.test(title) ? 'an' : 'a'} ${title.toLowerCase()}`;

/** Spoken form of the confirmed purchases of one position, e.g. "10 grams of butter". */
export function speakBuy(p: ShoppingPosition): string {
  return joinList(p.buy.map(a => speakAmount(a, p.name)));
}

function confirmedBuyPhrases(list: ShoppingList): string[] {
  return list.toBuy.filter(p => p.buy.length > 0).map(speakBuy);
}

function unknownAmountPhrases(list: ShoppingList): string[] {
  return list.toBuy
    .filter(p => p.buy.length === 0 || p.amountUnknown)
    .map(p => p.name.toLowerCase());
}

/** What cannot be compared. States the recipe's own measure, never that there is enough. */
function checkSentence(list: ShoppingList): string {
  if (list.toCheck.length === 0) {
    return '';
  }
  const parts = list.toCheck.map(p => {
    const m = p.recipeMeasure === '' ? 'no amount' : p.recipeMeasure;
    return `${p.name.toLowerCase()} (the recipe says ${m})`;
  });
  return ` I can't check the amount of ${joinList(parts)}, so please check it yourself.`;
}

function unknownAmountSentence(list: ShoppingList): string {
  const names = unknownAmountPhrases(list);
  return names.length === 0
    ? ''
    : ` Also buy ${joinList(names)}, but the recipe does not say how much.`;
}

/** The opening line of the call for a recommendation. */
export function initialAnswer(list: ShoppingList): string {
  const have = list.positions.filter(p => p.status === 'enough').map(p => p.name.toLowerCase());
  const buys = confirmedBuyPhrases(list);
  let text = `You can make ${article(list.recipeTitle)}.`;
  if (have.length > 0) {
    text += ` You already have ${joinList(have)}.`;
  }
  if (buys.length === 1) {
    text += ` You only need to buy ${buys[0]}.`;
  } else if (buys.length > 1) {
    text += ` You need to buy ${joinList(buys)}.`;
  } else if (list.toBuy.length === 0) {
    text += " You don't need to buy anything.";
  }
  return text + unknownAmountSentence(list) + checkSentence(list);
}

function buyAnswer(list: ShoppingList): string {
  const buys = confirmedBuyPhrases(list);
  const title = list.recipeTitle.toLowerCase();
  let text: string;
  if (buys.length === 0 && list.toBuy.length === 0) {
    text = `You don't need to buy anything for the ${title}.`;
  } else if (buys.length === 0) {
    text = `For the ${title} I can't confirm any amount to buy.`;
  } else {
    text = `For the ${title}, buy ${joinList(buys)}.`;
  }
  return text + unknownAmountSentence(list) + checkSentence(list);
}

function haveAnswer(list: ShoppingList, p: ShoppingPosition): string {
  const title = list.recipeTitle.toLowerCase();
  const name = p.name.toLowerCase();
  const have = p.have.map(a => speakBare(a)).join(' and ');
  const need = p.need.map(a => speakBare(a)).join(' and ');
  switch (p.status) {
    case 'enough':
      return `Yes. You have ${have} of ${name}. The ${title} needs ${need}, so that is enough.`;
    case 'short':
      return `You have ${have} of ${name}, but the ${title} needs ${need}. You need to buy ${speakBuy(p)} more.`;
    case 'missing':
      return p.expiredOnly
        ? `No usable ${name} at home: your only ${name} has passed its Use by date. ${
            p.buy.length > 0 ? `The ${title} needs ${speakBuy(p)}.` : `The recipe gives no amount.`
          }`
        : `No, you don't have ${name}. ${
            p.buy.length > 0
              ? `The ${title} needs ${need}, so buy ${speakBuy(p)}.`
              : `The recipe does not say how much to buy.`
          }`;
    case 'unverified': {
      const measure = p.recipeMeasure === '' ? 'no amount' : p.recipeMeasure;
      return `You have ${have || 'some'} of ${name}, but I can't compare it with the recipe (${measure}). Please check the amount yourself.`;
    }
    case 'pantry':
      return `${p.name} is a pantry staple and is not counted in the shopping list.`;
  }
}

function positionIn(list: ShoppingList, question: string): ShoppingPosition | null {
  const q = ` ${normalizeIngredientName(question)} `;
  return list.positions.find(p => q.includes(` ${p.key} `)) ?? null;
}

// ─── Question recognition ──────────────────────────────────────────────────────────────

function tokensOf(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

const has = (w: string[], phrase: string) => {
  const p = phrase.split(' ');
  for (let i = 0; i + p.length <= w.length; i++) {
    if (p.every((x, j) => w[i + j] === x)) {
      return true;
    }
  }
  return false;
};

export function classify(question: string): Intent {
  const w = tokensOf(question);
  if (w.length === 0) {
    return 'unknown';
  }
  if (['repeat', 'again', 'say that again', 'one more time'].some(p => has(w, p))) {
    return 'repeat';
  }
  if (['end', 'stop', 'goodbye', 'bye', 'hang up', 'quit'].some(p => has(w, p))) {
    return 'end';
  }
  if (
    ['without buying', 'without shopping', 'nothing to buy', 'no shopping', 'cook without', 'for dinner', 'without buying anything']
      .some(p => has(w, p))
  ) {
    return 'noBuy';
  }
  if (['yes', 'yeah', 'yep', 'confirm', 'switch', 'ok', 'okay', 'sure'].some(p => has(w, p))) {
    return 'yes';
  }
  if (['no', 'nope', 'cancel', 'keep', 'dont'].some(p => has(w, p))) {
    return 'no';
  }
  if (['what should i buy', 'what do i need', 'shopping list', 'what to buy', 'what do i buy', 'what else', 'buy'].some(p => has(w, p))) {
    return 'buy';
  }
  if (['do i have', 'do i already have', 'have i got', 'how much', 'how many', 'have'].some(p => has(w, p))) {
    return 'have';
  }
  return 'unknown';
}

export const HELP_TEXT =
  'You can ask: What should I buy? Do I already have cheese? Or: What can I cook without buying anything?';

/** Titles at N=0, excluding the current recommendation. */
function strictOthers(input: AnswerInput): RecipeMatchResult[] {
  return input.strictMatches.filter(r => r.recipe.id !== input.recommendation.recipeId);
}

/**
 * Answers one question about the current recommendation. 'repeat', 'end', 'yes' and 'no' are
 * recognised here but acted on by the session, which holds the last answer and the pending offer.
 */
export function answerQuestion(input: AnswerInput): Answer {
  const intent = classify(input.question);
  const list = input.recommendation;
  switch (intent) {
    case 'buy':
      return { intent, text: buyAnswer(list) };
    case 'have': {
      const p = positionIn(list, input.question);
      if (!p) {
        return {
          intent,
          text: `That product is not in the ${list.recipeTitle.toLowerCase()}. ${HELP_TEXT}`,
        };
      }
      return { intent, text: haveAnswer(list, p) };
    }
    case 'noBuy': {
      const selfFits = input.strictMatches.some(r => r.recipe.id === list.recipeId);
      const others = strictOthers(input);
      const unverifiedNames = (r: RecipeMatchResult) =>
        Array.from(
          new Set(
            r.lines
              .filter(l => !l.optional && l.state === 'quantityNotVerified')
              .map(l => l.ingredient.name.toLowerCase()),
          ),
        );
      if (others.length === 0) {
        return {
          intent,
          text: selfFits
            ? `You can already make the ${list.recipeTitle.toLowerCase()} without buying anything.`
            : `Nothing in your recipes fits without buying something. Your shopping list for the ${list.recipeTitle.toLowerCase()} stays the same.`,
        };
      }
      const first = others[0];
      const check = unverifiedNames(first);
      const names = joinList(others.slice(0, 3).map(r => article(r.recipe.title)));
      return {
        intent,
        offerRecipeId: first.recipe.id,
        text:
          `Without buying anything you can make ${names}.` +
          (check.length > 0
            ? ` I can't check the amount of ${joinList(check)} for ${article(first.recipe.title)}, so please check it.`
            : '') +
          ` Your shopping list for the ${list.recipeTitle.toLowerCase()} has not changed. Say yes to switch to the ${first.recipe.title.toLowerCase()}, or no to keep it.`,
      };
    }
    default:
      return { intent, text: `Sorry, I didn't get that. ${HELP_TEXT}` };
  }
}
