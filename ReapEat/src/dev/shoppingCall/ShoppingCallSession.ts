/**
 * DEBUG ONLY (Shopping Call simulation). The state of one simulated call, without React or speech.
 * Holds the current recommendation, the last answer (for Repeat) and an offer that waits for the
 * user's confirmation. The recommendation changes only after "yes" to an offer.
 */
import { Ingredient, RecipeMatchResult } from '../../types';
import {
  Answer,
  answerQuestion,
  classify,
  initialAnswer,
  Intent,
} from './answers';
import { buildShoppingList, ShoppingList } from './shoppingList';

export interface SessionTurn {
  text: string;
  intent: Intent;
  ended: boolean;
}

export interface SessionInit {
  /** The match result of the recipe the user chose. */
  chosen: RecipeMatchResult;
  /** match() at N=0 on the same stock and selection. */
  strictMatches: RecipeMatchResult[];
  inventory: Ingredient[];
  now: Date;
}

export class ShoppingCallSession {
  private readonly init: SessionInit;
  private list: ShoppingList;
  private pendingOfferId: string | null = null;
  private last: string;
  private over = false;

  constructor(init: SessionInit) {
    this.init = init;
    this.list = buildShoppingList(init.chosen, init.inventory, init.now);
    this.last = initialAnswer(this.list);
  }

  get recommendation(): ShoppingList {
    return this.list;
  }
  get pendingOffer(): string | null {
    return this.pendingOfferId;
  }
  get ended(): boolean {
    return this.over;
  }
  /** The opening line. */
  opening(): string {
    return this.last;
  }

  ask(question: string): SessionTurn {
    if (this.over) {
      return { text: 'The call has ended.', intent: 'end', ended: true };
    }
    const intent = classify(question);

    if (intent === 'repeat') {
      return { text: this.last, intent, ended: false };
    }
    if (intent === 'end') {
      this.over = true;
      this.pendingOfferId = null;
      return { text: 'Call ended.', intent, ended: true };
    }
    if (intent === 'yes') {
      return this.confirm();
    }
    if (intent === 'no') {
      const wasPending = this.pendingOfferId !== null;
      this.pendingOfferId = null;
      return this.say(
        {
          intent,
          text: wasPending
            ? `Okay, keeping the ${this.list.recipeTitle.toLowerCase()}. The shopping list has not changed.`
            : 'Okay.',
        },
        false,
      );
    }

    const answer: Answer = answerQuestion({
      question,
      recommendation: this.list,
      strictMatches: this.init.strictMatches,
    });
    this.pendingOfferId = answer.offerRecipeId ?? null;
    return this.say(answer, true);
  }

  private confirm(): SessionTurn {
    const id = this.pendingOfferId;
    const target = id ? this.init.strictMatches.find(r => r.recipe.id === id) : undefined;
    if (!id || !target) {
      this.pendingOfferId = null;
      return this.say({ intent: 'yes', text: 'There is nothing to confirm.' }, false);
    }
    this.pendingOfferId = null;
    this.list = buildShoppingList(target, this.init.inventory, this.init.now);
    return this.say(
      {
        intent: 'yes',
        text: `Switched to the ${this.list.recipeTitle.toLowerCase()}. ${initialAnswer(this.list)}`,
      },
      true,
    );
  }

  private say(answer: Answer, remember: boolean): SessionTurn {
    if (remember) {
      this.last = answer.text;
    }
    return { text: answer.text, intent: answer.intent, ended: this.over };
  }
}
