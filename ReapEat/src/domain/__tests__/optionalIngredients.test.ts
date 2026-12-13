/**
 * Explicitly optional ingredients (DATA-06 follow-up): an optional position never counts toward N;
 * a missing field means the old behaviour. Palatschinken lines are copied from the pinned
 * Wikibooks revision 4535125 (page 101906) of Cookbook:Palatschinken (Czech/Austrian Crepes), as v3 extracted them.
 */
import { match } from '../recipeMatching';
import { matchGroups, missingItemTexts, OPTIONAL_LABEL, optionalItemTexts, pantryTexts, quantityNotVerifiedTexts } from '../recipeResultText';
import { detailLineViews } from '../recipeDetailText';
import { parseStoredRecipe, serializeRecipe } from '../savedRecipe';
import { Ingredient, Recipe, RecipeIngredient } from '../../types';

const NOW = new Date(2026, 11, 7, 12);
const u = { type: 'unknown' as const };
const ing = (name: string, quantity: number | null, unit: string, measureText: string, optional?: boolean): RecipeIngredient =>
  ({ name, quantity, unit, measureText, allergenStatus: u, ...(optional === undefined ? {} : { optional }) });
const recipe = (ingredients: RecipeIngredient[]): Recipe => ({
  id: 'test:palatschinken', title: 'Palatschinken (Czech/Austrian Crepes)', imageURL: null, cookingTimeMinutes: null, servings: null,
  steps: ['Mix.', 'Fry.'], ingredients, sourceURL: null, sourceName: 'test', isDemo: false, nutrition: null,
});
const PALATSCHINKEN = (optionalFlags = true) => recipe([
  ing('milk', 250, 'ml', '250 ml milk'),
  ing('flour', 150, 'g', '150 g flour (wheat or spelt)'),
  ing('egg', 3, 'pcs', '3 eggs'),
  ing('salt', null, '', '1 pinch salt'),
  ing('rum', null, '', 'A few drops rum (optional)', optionalFlags ? true : undefined),
  ing('mineral water', null, '', 'Mineral water (optional, makes the dough more fluffy)', optionalFlags ? true : undefined),
]);
const lot = (id: string, name: string, quantity: number, unit: string): Ingredient => ({
  id, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false,
});
const BREAKFAST = [lot('b1', 'Eggs', 6, 'pcs'), lot('b2', 'Milk', 1, 'l'), lot('b3', 'Flour', 1, 'kg'), lot('b4', 'Butter', 250, 'g')];
const opts = (thresholdN: number, pantryEnabled = true) => ({ thresholdN, pantryEnabled, allergyFilter: [], selectedNames: ['Eggs', 'Milk', 'Flour'] });

describe('Palatschinken with optional rum and mineral water', () => {
  it('N=0: passes, missingCount 0; the optional lines are shown separately', () => {
    const [r] = match([PALATSCHINKEN()], BREAKFAST, opts(0), NOW);
    expect(r.missingCount).toBe(0);
    expect(missingItemTexts(r)).toEqual([]);
    expect(optionalItemTexts(r)).toEqual([
      'rum (A few drops rum (optional)): not in your fridge',
      // "water" is a pantry staple word (existing rule), so with pantry on it is not missing either.
      'mineral water (Mineral water (optional, makes the dough more fluffy)): pantry staple',
    ]);
    const g = matchGroups(r, 'search');
    expect(g.map(x => x.key)).toEqual(['usesSelected', 'optional']);
    expect(g[1].label).toBe(OPTIONAL_LABEL);
    expect(g[0].items).toEqual(['milk', 'flour', 'egg']);
  });
  it('the same recipe without the field keeps the old behaviour: fails at N=0, rum counts (missingCount 1)', () => {
    expect(match([PALATSCHINKEN(false)], BREAKFAST, opts(0), NOW)).toEqual([]);
    const [r] = match([PALATSCHINKEN(false)], BREAKFAST, opts(1), NOW);
    expect(r.missingCount).toBe(1);
    expect(missingItemTexts(r)).toEqual(['rum (A few drops rum (optional))']);
    expect(r.lines.every(l => l.optional === false)).toBe(true);
    expect(optionalItemTexts(r)).toEqual([]);
  });
  it('an optional line in the fridge keeps the existing quantity rule, still not counted', () => {
    const [r] = match([PALATSCHINKEN()], [...BREAKFAST, lot('b5', 'Rum', 1, 'pcs')], opts(0), NOW);
    // "A few drops" has no usable quantity, so it is "quantity not verified" as before.
    expect(optionalItemTexts(r)[0]).toBe('rum (A few drops rum (optional)): quantity not verified');
    expect(r.missingCount).toBe(0);
  });
  it('detail lines say optional; a required missing line still says Missing', () => {
    const [r] = match([PALATSCHINKEN()], BREAKFAST.filter(l => l.name !== 'Milk'), opts(1), NOW);
    expect(r.missingCount).toBe(1);
    const v = detailLineViews(r);
    expect(v[0].stateWord).toBe('Missing');
    expect(v[4].stateWord).toBe('Optional · not in your fridge');
  });
  it('saved and read back: the field survives, and the match is the same', () => {
    const back = parseStoredRecipe(serializeRecipe(PALATSCHINKEN()));
    expect(back.ingredients.map(i => i.optional)).toEqual([undefined, undefined, undefined, undefined, true, true]);
    expect(match([back], BREAKFAST, opts(0), NOW)).toEqual(match([PALATSCHINKEN()], BREAKFAST, opts(0), NOW));
  });
  it('a stored row with a non-boolean optional value is unreadable, not silently required', () => {
    const bad = JSON.parse(serializeRecipe(PALATSCHINKEN()));
    bad.ingredients[4].optional = 'yes';
    expect(() => parseStoredRecipe(JSON.stringify(bad))).toThrow();
  });
});

describe('rules around optional', () => {
  it('"to taste" alone is not optional: a missing to-taste line still counts', () => {
    const r0 = recipe([ing('egg', 2, 'pcs', '2 eggs'), ing('chives', null, '', 'Chives, to taste')]);
    expect(match([r0], [lot('e', 'Eggs', 6, 'pcs')], { ...opts(0, false), selectedNames: ['Eggs'] }, NOW)).toEqual([]);
  });
  it('a position is optional only when every line of it is optional', () => {
    const r0 = recipe([ing('egg', 2, 'pcs', '2 eggs'), ing('cheese', 50, 'g', '50 g cheese'), ing('cheese', null, '', 'Cheese, to serve (optional)', true)]);
    const [r] = match([r0], [lot('e', 'Eggs', 6, 'pcs')], { ...opts(1, false), selectedNames: ['Eggs'] }, NOW);
    expect(r.missingCount).toBe(1);
    expect(r.lines.filter(l => l.ingredient.name === 'cheese').every(l => !l.optional)).toBe(true);
    expect(missingItemTexts(r)).toEqual(['cheese (needs 50 g cheese)']);
  });
  it('an optional line with enough stock is "in your fridge"', () => {
    const r0 = recipe([ing('egg', 2, 'pcs', '2 eggs'), ing('cheese', 50, 'g', '50 g cheese (optional)', true)]);
    const [r] = match([r0], [lot('e', 'Eggs', 6, 'pcs'), lot('c', 'Cheese', 80, 'g')], { ...opts(0, false), selectedNames: ['Eggs'] }, NOW);
    expect(optionalItemTexts(r)).toEqual(['cheese (50 g cheese (optional)): in your fridge']);
    expect(matchGroups(r, 'search').map(g => g.key)).toEqual(['usesSelected', 'optional']);
  });
  it('a short optional line is not counted and is not in Missing', () => {
    const r0 = recipe([ing('egg', 2, 'pcs', '2 eggs'), ing('cheese', 50, 'g', '50 g cheese (optional)', true)]);
    const [r] = match([r0], [lot('e', 'Eggs', 6, 'pcs'), lot('c', 'Cheese', 20, 'g')], { ...opts(0, false), selectedNames: ['Eggs'] }, NOW);
    expect(r.missingCount).toBe(0);
    expect(missingItemTexts(r)).toEqual([]);
    expect(optionalItemTexts(r)).toEqual(['cheese (50 g cheese (optional)): not enough in your fridge']);
  });
  it('optional lines leave the pantry and unverified notes; required ones stay', () => {
    const r0 = recipe([ing('egg', 2, 'pcs', '2 eggs'), ing('salt', null, '', 'Salt'), ing('olive oil', null, '', 'Olive oil (optional)', true), ing('milk', null, '', 'Milk (optional)', true)]);
    const [r] = match([r0], [lot('e', 'Eggs', 6, 'pcs'), lot('m', 'Milk', 1, 'l')], { ...opts(0, true), selectedNames: ['Eggs'] }, NOW);
    expect(pantryTexts(r)).toEqual(['salt']);
    expect(quantityNotVerifiedTexts(r)).toEqual([]);
    expect(optionalItemTexts(r)).toEqual(['olive oil (Olive oil (optional)): pantry staple', 'milk (Milk (optional)): quantity not verified']);
  });
});
