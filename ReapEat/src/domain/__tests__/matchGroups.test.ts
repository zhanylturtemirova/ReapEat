/**
 * Groups of a match (S07 card, S08). Built on the real match(): selected eggs, unselected cheese
 * in the fridge, no butter. Proves the grouping and N in Jest only.
 */
import { match } from '../recipeMatching';
import { ALSO_USES_LABEL, IN_FRIDGE_LABEL, MISSING_LABEL, USES_SELECTED_LABEL, matchGroups, quantityNotVerifiedTexts } from '../recipeResultText';
import { Ingredient, Recipe } from '../../types';

const NOW = new Date(2026, 11, 6, 12);
const unknown = { type: 'unknown' as const };
const omelette: Recipe = {
  id: 'test:omelette', title: 'Omelette', imageURL: null, cookingTimeMinutes: null, servings: null,
  steps: ['Cook.'], sourceURL: null, sourceName: 'test', isDemo: false, nutrition: null,
  ingredients: [
    { name: 'Eggs', quantity: 3, unit: 'pcs', measureText: '3', allergenStatus: unknown },
    { name: 'Cheese', quantity: 50, unit: 'g', measureText: '50 g', allergenStatus: unknown },
    { name: 'Butter', quantity: 10, unit: 'g', measureText: '10 g', allergenStatus: unknown },
  ],
};
const lot = (id: string, name: string, quantity: number, unit: string, over: Partial<Ingredient> = {}): Ingredient => ({
  id, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false, ...over,
});
const opts = (thresholdN: number, pantryEnabled = false) => ({ thresholdN, pantryEnabled, allergyFilter: [], selectedNames: ['Eggs'] });
const eggs = lot('e', 'Eggs', 3, 'pcs');

describe('selected eggs, unselected cheese, no butter', () => {
  it('N=1: passes with three groups; cheese costs no N', () => {
    const [r] = match([omelette], [eggs, lot('c', 'Cheese', 50, 'g')], opts(1), NOW);
    expect(r.missingCount).toBe(1);
    expect(r.lines.map(l => [l.ingredient.name, l.state, l.selected])).toEqual([
      ['Eggs', 'ok', true], ['Cheese', 'ok', false], ['Butter', 'missing', false],
    ]);
    expect(matchGroups(r, 'search')).toEqual([
      { key: 'usesSelected', label: USES_SELECTED_LABEL, items: ['Eggs'] },
      { key: 'alsoUses', label: ALSO_USES_LABEL, items: ['Cheese'] },
      { key: 'missing', label: MISSING_LABEL, items: ['Butter (needs 10 g)'] },
    ]);
  });
  it('N=0: does not pass', () => {
    expect(match([omelette], [eggs, lot('c', 'Cheese', 50, 'g')], opts(0), NOW)).toEqual([]);
  });
  it('20 g cheese for 50 g: two missing positions, each once; fails N=1, shows at N=2', () => {
    const inv = [eggs, lot('c', 'Cheese', 20, 'g')];
    expect(match([omelette], inv, opts(1), NOW)).toEqual([]);
    const [r] = match([omelette], inv, opts(2), NOW);
    expect(r.missingCount).toBe(2);
    expect(matchGroups(r, 'search')).toEqual([
      { key: 'usesSelected', label: USES_SELECTED_LABEL, items: ['Eggs'] },
      { key: 'missing', label: MISSING_LABEL, items: ['Cheese: need 50 g, have 20 g, short by 30 g', 'Butter (needs 10 g)'] },
    ]);
  });
});

describe('existing rules are reused, not re-checked', () => {
  it('an expired Use by cheese lot is not "also uses"; it is missing with the lot note', () => {
    const expired = lot('c', 'Cheese', 50, 'g', { dateType: 'useby', expiryDate: new Date(2026, 11, 1, 12) });
    const [r] = match([omelette], [eggs, expired], opts(2), NOW);
    const g = matchGroups(r, 'search');
    expect(g.map(x => x.key)).toEqual(['usesSelected', 'missing']);
    expect(g[1].items[0]).toMatch(/^Cheese \(needs 50 g\)\. Your lot:/);
  });
  it('cheese counted in pieces cannot be compared with grams: not in a group, quantity not verified', () => {
    const [r] = match([omelette], [eggs, lot('c', 'Cheese', 1, 'pcs')], opts(1), NOW);
    expect(r.lines[1].state).toBe('quantityNotVerified');
    expect(matchGroups(r, 'search').map(x => x.key)).toEqual(['usesSelected', 'missing']);
  });
  it('a pantry staple stays out of the groups when the pantry toggle is on', () => {
    const withOil: Recipe = { ...omelette, ingredients: [...omelette.ingredients, { name: 'Olive oil', quantity: 1, unit: 'tbsp', allergenStatus: unknown }] };
    const [r] = match([withOil], [eggs, lot('c', 'Cheese', 50, 'g'), lot('o', 'Olive oil', 500, 'ml')], opts(1, true), NOW);
    expect(matchGroups(r, 'search').flatMap(x => x.items)).not.toContain('Olive oil');
  });
  it('selected but short eggs are missing, not "uses selected"', () => {
    const [r] = match([omelette], [lot('e', 'Eggs', 1, 'pcs'), lot('c', 'Cheese', 50, 'g'), lot('b', 'Butter', 10, 'g')], opts(1), NOW);
    expect(matchGroups(r, 'search')).toEqual([
      { key: 'alsoUses', label: ALSO_USES_LABEL, items: ['Cheese', 'Butter'] },
      { key: 'missing', label: MISSING_LABEL, items: ['Eggs: need 3 pcs, have 1 pcs, short by 2 pcs'] },
    ]);
  });
  it('empty groups are hidden: everything selected and available gives one group', () => {
    const all = { ...opts(0), selectedNames: ['Eggs', 'Cheese', 'Butter'] };
    const [r] = match([omelette], [eggs, lot('c', 'Cheese', 50, 'g'), lot('b', 'Butter', 10, 'g')], all, NOW);
    expect(matchGroups(r, 'search').map(x => x.key)).toEqual(['usesSelected']);
  });
  it('saved context: no selection is claimed, even if lines were selected', () => {
    const [r] = match([omelette], [eggs, lot('c', 'Cheese', 50, 'g')], opts(1), NOW);
    const g = matchGroups(r, 'saved');
    expect(g).toEqual([
      { key: 'inFridge', label: IN_FRIDGE_LABEL, items: ['Eggs', 'Cheese'] },
      { key: 'missing', label: MISSING_LABEL, items: ['Butter (needs 10 g)'] },
    ]);
    expect(JSON.stringify(g)).not.toMatch(/selected|Also uses/i);
  });
});

describe('a position with an ok line and an unverified line', () => {
  it('is not listed as enough stock; it stays only in the "quantity not verified" note', () => {
    const twice: Recipe = { ...omelette, ingredients: [...omelette.ingredients, { name: 'Cheese', quantity: null, unit: '', measureText: 'to serve', allergenStatus: unknown }] };
    const [r] = match([twice], [eggs, lot('c', 'Cheese', 100, 'g')], opts(1), NOW);
    expect(r.lines.filter(l => l.ingredient.name === 'Cheese').map(l => l.state)).toEqual(['ok', 'quantityNotVerified']);
    expect(matchGroups(r, 'search').flatMap(g => g.items)).not.toContain('Cheese');
    expect(quantityNotVerifiedTexts(r)).toEqual(['Cheese (to serve): no amount given']);
    expect(r.missingCount).toBe(1); // matching unchanged: butter only
  });
});
