/**
 * The REAL SavedRecipesService over a stateful fake that records statements, with recipes
 * recorded from TheMealDB. Proves the service logic and statement shapes. It is not SQLite
 * (see the simulator run for that).
 */
import { Recipe } from '../../types';
import { createSavedRecipesService } from '../SavedRecipesService';
import { createFakeSavedRecipesDb } from '../../testSupport/fakeSavedRecipesDb';
import {
  CANNELLONI_ID,
  GRATIN_ID,
  WATERZOOI_ID,
  createFixtureProvider,
} from '../../testSupport/fixtureRecipes';

const fake = createFakeSavedRecipesDb();
let clockMs = Date.UTC(2026, 11, 2, 10, 0, 0);
const service = createSavedRecipesService(
  async () => fake.db,
  () => new Date(clockMs),
);
const recipe = (id: string): Promise<Recipe> =>
  createFixtureProvider().adapter.getRecipeDetail(id);

beforeEach(() => {
  fake.reset();
  clockMs = Date.UTC(2026, 11, 2, 10, 0, 0);
});

describe('save', () => {
  it('is idempotent: a second save adds no row and keeps saved_at', async () => {
    const r = await recipe(GRATIN_ID);
    await service.save(r);
    clockMs += 60_000;
    await service.save(r);
    expect(fake.count()).toBe(1);
    expect(fake.keys()).toEqual(['themealdb:52780']);
    const [{ savedAt }] = (await service.list()).recipes;
    expect(savedAt.getTime()).toBe(Date.UTC(2026, 11, 2, 10, 0, 0));
  });

  it('stores the full recipe and returns it field for field', async () => {
    const r = await recipe(CANNELLONI_ID);
    await service.save(r);
    const got = await service.get('themealdb:52849');
    expect(got?.recipe).toEqual(r);
    expect(got?.recipe.ingredients.map(i => i.measureText)).toEqual(
      r.ingredients.map(i => i.measureText),
    );
    expect(got?.recipe.ingredients.map(i => i.allergenStatus)).toEqual(
      r.ingredients.map(i => i.allergenStatus),
    );
    expect(got?.recipe.sourceURL).toBe(r.sourceURL);
    expect(got?.recipe.youtubeURL).toBe(r.youtubeURL);
    expect(got?.recipe.isDemo).toBe(false);
  });

  it('a demo recipe and a TheMealDB recipe with the same id are two rows', async () => {
    const r = await recipe(GRATIN_ID);
    await service.save(r);
    await service.save({ ...r, isDemo: true });
    expect(fake.keys().sort()).toEqual(['demo:52780', 'themealdb:52780']);
  });
});

describe('unsave', () => {
  it('removes exactly that row with one DELETE', async () => {
    await service.save(await recipe(GRATIN_ID));
    await service.save(await recipe(WATERZOOI_ID));
    fake.statements.length = 0;
    await service.unsave('themealdb:52780');
    expect(fake.keys()).toEqual(['themealdb:53466']);
    expect(fake.writes()).toHaveLength(1);
    expect(fake.writes()[0].sql).toMatch(/^DELETE FROM saved_recipes WHERE id = \?/);
    expect(fake.writes()[0].params).toEqual(['themealdb:52780']);
  });

  it('unsaving something that is not saved changes nothing', async () => {
    await service.save(await recipe(GRATIN_ID));
    await service.unsave('themealdb:1');
    expect(fake.count()).toBe(1);
  });
});

describe('list, isSaved, get', () => {
  it('lists newest first, ties broken by insertion order', async () => {
    await service.save(await recipe(GRATIN_ID));
    clockMs += 5_000;
    await service.save(await recipe(CANNELLONI_ID));
    await service.save(await recipe(WATERZOOI_ID)); // same second as the previous one
    const keys = (await service.list()).recipes.map(r => r.key);
    expect(keys).toEqual([
      'themealdb:53466',
      'themealdb:52849',
      'themealdb:52780',
    ]);
  });

  it('isSaved and get follow the table', async () => {
    const r = await recipe(GRATIN_ID);
    expect(await service.isSaved('themealdb:52780')).toBe(false);
    expect(await service.get('themealdb:52780')).toBeNull();
    await service.save(r);
    expect(await service.isSaved('themealdb:52780')).toBe(true);
    await service.unsave('themealdb:52780');
    expect(await service.isSaved('themealdb:52780')).toBe(false);
  });

  it('skips a corrupt row, reports it, and keeps the row', async () => {
    await service.save(await recipe(GRATIN_ID));
    fake.insertRaw('themealdb:broken', '{not json', 1);
    fake.insertRaw('themealdb:odd', JSON.stringify({ id: 'odd' }), 2);
    const list = await service.list();
    expect(list.recipes.map(r => r.key)).toEqual(['themealdb:52780']);
    expect(list.unreadable).toBe(2);
    expect(fake.count()).toBe(3);
    await expect(service.get('themealdb:broken')).rejects.toThrow(
      /could not be read/,
    );
  });
});

describe('scope', () => {
  it('touches no table except saved_recipes', async () => {
    const r = await recipe(GRATIN_ID);
    await service.save(r);
    await service.isSaved('themealdb:52780');
    await service.list();
    await service.get('themealdb:52780');
    await service.unsave('themealdb:52780');
    expect(fake.statements.length).toBeGreaterThan(4);
    expect(fake.otherTableStatements()).toEqual([]);
  });

  it('a failed write throws and leaves the table as it was', async () => {
    await service.save(await recipe(GRATIN_ID));
    fake.setFailWrites(true);
    await expect(service.save(await recipe(WATERZOOI_ID))).rejects.toThrow();
    await expect(service.unsave('themealdb:52780')).rejects.toThrow();
    expect(fake.keys()).toEqual(['themealdb:52780']);
  });
});
