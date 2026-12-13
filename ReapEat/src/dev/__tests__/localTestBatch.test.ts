/**
 * DATA-07 test batch (Debug only): the catalog loads under the app's own rules, is a TEST batch (not public
 * admission), has no photos, keeps source facts, and keeps unknown quantities unknown. Also the adapter scope:
 * the default scope never serves a test-build entry.
 */
import {
  LocalCatalog,
  LocalCatalogAdapter,
  validateLocalCatalog,
} from '../../integrations/recipes/LocalCatalogAdapter';
import { createTestBatchCatalog, TEST_BATCH_CATALOG_ID } from '../localTestBatch';
import { adapterFor } from '../devRecipeSource';

const catalog = () => createTestBatchCatalog();

describe('test batch catalog', () => {
  it('passes the app validation: 27 entries, none publicly admitted, all flagged for the test build', () => {
    const entries = validateLocalCatalog(catalog());
    expect(entries).toHaveLength(27);
    expect(entries.every(e => e.admitted === false)).toBe(true);
    expect(entries.every(e => e.testBuild === true)).toBe(true);
  });

  it('every recipe carries source, version, authors, licence, change note and no photo', () => {
    for (const { recipe: r } of validateLocalCatalog(catalog())) {
      const a = r.attribution!;
      expect(r.id.startsWith(`${TEST_BATCH_CATALOG_ID}:`)).toBe(true);
      expect(r.sourceURL).toMatch(/^https:\/\/en\.wikibooks\.org\/wiki\/Cookbook:/);
      expect(a.sourceVersion).toMatch(/^\d+$/);
      expect(a.textAuthors).toMatch(/Wikibooks contributors \(https:\/\/en\.wikibooks\.org\/wiki\/Cookbook:.*action=history\)/);
      expect(a.textLicense).toBe('CC BY-SA 4.0');
      expect(a.textLicenseURL).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
      expect(a.changes).toMatch(/no step text changed/);
      expect(r.imageURL).toBeNull();
      expect(a.photo).toBeNull();
      expect(r.steps.length).toBeGreaterThan(0);
      expect(r.servings).toBeNull();
    }
  });

  it('unknown quantities stay unknown: no number, no unit, the measure text kept', () => {
    let unknown = 0;
    for (const { recipe: r } of validateLocalCatalog(catalog())) {
      for (const i of r.ingredients) {
        if (i.quantity === null) {
          unknown += 1;
          expect(i.unit).toBe('');
          expect((i.measureText ?? '').trim()).not.toBe('');
        }
      }
    }
    expect(unknown).toBeGreaterThan(0);
  });

  it('a stated "to taste" line is kept as written and unknown (Nigerian Egg Stew)', () => {
    const stew = validateLocalCatalog(catalog()).find(e => e.recipe.id.endsWith(':446973'))!.recipe;
    const salt = stew.ingredients.find(i => i.name === 'salt')!;
    expect(salt.measureText).toBe('Salt, to taste');
    expect(salt.quantity).toBeNull();
    expect(salt.optional).toBeUndefined(); // "to taste" is not optional
  });

  it('DATA-08: the two added recipes carry source, revision, authors link and licence, with unknown amounts kept unknown', () => {
    const all = validateLocalCatalog(catalog());
    const chips = all.find(e => e.recipe.id.endsWith(':447607'))!.recipe;
    expect(chips.title).toBe('Potato Chips');
    expect(chips.sourceURL).toBe('https://en.wikibooks.org/wiki/Cookbook:Potato_Chips');
    expect(chips.attribution!.sourceVersion).toBe('4503524');
    expect(chips.attribution!.textAuthors).toContain('Cookbook:Potato_Chips?action=history');
    expect(chips.ingredients.map(i => [i.name, i.quantity, i.unit, i.measureText])).toEqual([
      ['potato', null, '', 'Potatoes'],
      ['vegetable oil', null, '', 'Vegetable oil'],
      ['salt', null, '', 'Salt'],
    ]);
    const stew = all.find(e => e.recipe.id.endsWith(':469521'))!.recipe;
    expect(stew.attribution!.sourceVersion).toBe('4630337');
    expect(stew.attribution!.textLicense).toBe('CC BY-SA 4.0');
    const cabbage = stew.ingredients.find(i => i.name === 'white cabbage')!;
    expect([cabbage.quantity, cabbage.unit, cabbage.measureText]).toEqual([2, 'kg', '2 kg white cabbage']);
    const water = stew.ingredients.find(i => i.name === 'water')!;
    expect([water.quantity, water.unit, water.measureText]).toEqual([null, '', '6 dl water']); // dl is not converted
    for (const r of [chips, stew]) {
      expect(r.imageURL).toBeNull();
      expect(r.attribution!.photo).toBeNull();
    }
  });

  it('DATA-08: recipes judged not to be dishes or with a data defect are not in the batch', () => {
    const ids = validateLocalCatalog(catalog()).map(e => e.recipe.id);
    for (const n of ['150880', '302143', '56140', '96894']) {
      expect(ids).not.toContain(`${TEST_BATCH_CATALOG_ID}:${n}`); // Potatoes Anna, Rice Milk, Carrot Jam, Toum
    }
  });

  it('the deferred recipes are not in the batch', () => {
    const ids = validateLocalCatalog(catalog()).map(e => e.recipe.id);
    expect(ids).not.toContain(`${TEST_BATCH_CATALOG_ID}:462086`); // Sauerkraut II
    expect(ids).not.toContain(`${TEST_BATCH_CATALOG_ID}:219421`); // Stuffing
  });
});

describe('adapter scope', () => {
  it('default scope serves nothing from the batch (nobody is admitted); testBuild scope serves all 27', async () => {
    const pub = new LocalCatalogAdapter(catalog());
    const test = new LocalCatalogAdapter(catalog(), { scope: 'testBuild' });
    expect(pub.size).toBe(0);
    expect(test.size).toBe(27);
    expect(await pub.searchByIngredient('Eggs')).toEqual([]);
    const found = await test.searchByIngredient('Eggs');
    expect(found.length).toBeGreaterThan(0);
    expect((await test.getRecipeDetail(found[0].id)).id).toBe(found[0].id);
    await expect(pub.getRecipeDetail(found[0].id)).rejects.toThrow();
  });

  it('testBuild scope ignores a public flag on an entry without the test flag', () => {
    const c: LocalCatalog = catalog();
    c.entries[0] = { ...c.entries[0], admitted: true, testBuild: false };
    expect(new LocalCatalogAdapter(c, { scope: 'testBuild' }).size).toBe(26);
    expect(new LocalCatalogAdapter(c).size).toBe(1);
  });

  it('the Debug source "batch" is the test-build scope and "themealdb" has no local adapter', () => {
    expect(adapterFor('themealdb')).toBeUndefined();
    const a = adapterFor('batch') as LocalCatalogAdapter;
    expect(a.size).toBe(27);
    expect(adapterFor('batch')).toBe(a); // one instance
    expect(adapterFor('local')).not.toBe(a);
  });
});
