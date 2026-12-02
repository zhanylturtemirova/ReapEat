import {
  buildEditedIngredient,
  draftFromIngredient,
  draftsDiffer,
} from '../productDraft';
import { Ingredient } from '../../types';

const lot: Ingredient = {
  id: 'abc',
  name: 'Milk',
  quantity: 1,
  unit: 'l',
  expiryDate: new Date(2026, 11, 13, 12),
  dateType: 'useby',
  manufactureDate: new Date(2026, 10, 1, 12),
  isSample: false,
};

describe('draftFromIngredient', () => {
  it('shows exactly the saved values', () => {
    expect(draftFromIngredient(lot)).toEqual({
      name: 'Milk',
      quantity: '1',
      unit: 'l',
      dateType: 'useby',
      expiry: { day: '13', month: '12', year: '2026' },
      manufacture: { day: '1', month: '11', year: '2026' },
    });
  });

  it('leaves dates empty for an unknown type and rounds float noise', () => {
    const d = draftFromIngredient({
      ...lot,
      dateType: 'unknown',
      expiryDate: null,
      manufactureDate: null,
      quantity: 0.30000000000000004,
    });
    expect(d.expiry).toEqual({ day: '', month: '', year: '' });
    expect(d.manufacture).toEqual({ day: '', month: '', year: '' });
    expect(d.quantity).toBe('0.3');
  });
});

describe('buildEditedIngredient', () => {
  it('keeps the id and isSample false, and changes only what was edited', () => {
    const draft = { ...draftFromIngredient(lot), name: ' Oat milk ' };
    const out = buildEditedIngredient(lot, draft);
    expect(out).toEqual({ ...lot, name: 'Oat milk' });
  });

  it('keeps the stored quantity exactly when its text was not touched', () => {
    const noisy = { ...lot, quantity: 0.30000000000000004 };
    const out = buildEditedIngredient(noisy, draftFromIngredient(noisy));
    expect(out?.quantity).toBe(0.30000000000000004);
  });

  it('Unknown clears the expiry and keeps the manufacture date', () => {
    const draft = { ...draftFromIngredient(lot), dateType: 'unknown' as const };
    const out = buildEditedIngredient(lot, draft);
    expect(out?.dateType).toBe('unknown');
    expect(out?.expiryDate).toBeNull();
    expect(out?.manufactureDate).toEqual(lot.manufactureDate);
  });

  it('returns null for an invalid draft', () => {
    const draft = { ...draftFromIngredient(lot), quantity: '0' };
    expect(buildEditedIngredient(lot, draft)).toBeNull();
  });
});

describe('draftsDiffer', () => {
  it('is false for equal drafts and true after one change', () => {
    const a = draftFromIngredient(lot);
    expect(draftsDiffer(a, draftFromIngredient(lot))).toBe(false);
    expect(draftsDiffer(a, { ...a, unit: 'ml' })).toBe(true);
  });
});
