import {
  openRankedSlice,
  rankBySelectedNames,
  searchBySelectedNames,
} from '../searchBySelection';
import { createPagedProvider } from '../../../testSupport/pagedProvider';

describe('searchBySelection paging helpers (fake provider, Jest only)', () => {
  it('rankBySelectedNames makes only search requests', async () => {
    const p = createPagedProvider(30);
    const r = await rankBySelectedNames(p.adapter, ['Milk', 'milk', 'Eggs']);
    expect(r.ranked).toHaveLength(30);
    expect(r.searchedNames).toEqual(['Milk', 'Eggs']);
    expect(r.ranked[0].matchedNames).toEqual(['Milk', 'Eggs']);
    expect(p.detailCalls()).toEqual([]);
  });

  it('openRankedSlice opens only the asked slice and never searches', async () => {
    const p = createPagedProvider(30);
    const { ranked } = await rankBySelectedNames(p.adapter, ['Milk']);
    const before = p.searchCalls().length;
    const slice = await openRankedSlice(p.adapter, ranked, 10, 10);
    expect(slice.error).toBeNull();
    expect(slice.candidates.map(c => c.recipe.id)).toEqual(
      Array.from({ length: 10 }, (_, k) => `m${k + 11}`),
    );
    expect(p.searchCalls().length).toBe(before);
  });

  it('openRankedSlice returns the recipes opened before a failure, and the error', async () => {
    const p = createPagedProvider(30);
    p.failDetailIds.add('m4');
    const { ranked } = await rankBySelectedNames(p.adapter, ['Milk']);
    const slice = await openRankedSlice(p.adapter, ranked, 0, 10);
    expect(slice.candidates.map(c => c.recipe.id)).toEqual(['m1', 'm2', 'm3']);
    expect(slice.error).not.toBeNull();
  });

  it('the old searchBySelectedNames still opens the first 10, reports the rest and rejects on failure', async () => {
    const p = createPagedProvider(112);
    const r = await searchBySelectedNames(p.adapter, ['Milk']);
    expect(r.candidates).toHaveLength(10);
    expect(r.skippedCandidateCount).toBe(102);
    expect(r.capped).toBe(true);
    p.failDetailIds.add('m2');
    await expect(searchBySelectedNames(p.adapter, ['Milk'])).rejects.toThrow();
  });
});
