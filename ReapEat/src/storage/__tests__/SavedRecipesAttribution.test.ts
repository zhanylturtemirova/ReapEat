/**
 * A saved recipe keeps its source URL and credits (author, licence, photo) after a fresh read.
 * This is Jest: a NEW service instance over the SAME fake storage stands in for a restart. It is
 * not an app restart on a simulator or an iPhone.
 */
import { createSavedRecipesService } from '../SavedRecipesService';
import { createFakeSavedRecipesDb } from '../../testSupport/fakeSavedRecipesDb';
import { createTestCatalog, PASTA_ID, TEST_TEXT_AUTHORS, TEST_TEXT_LICENSE } from '../../testSupport/localTestCatalog';

it('source URL, author, licence and photo credit survive a fresh storage read', async () => {
  const fake = createFakeSavedRecipesDb();
  const pasta = createTestCatalog().entries.find(e => e.recipe.id === PASTA_ID)!.recipe;
  await createSavedRecipesService(async () => fake.db).save(pasta);

  const fresh = createSavedRecipesService(async () => fake.db);
  const [saved] = (await fresh.list()).recipes;
  expect(saved.recipe.sourceURL).toBe('https://example.invalid/reapeat-test/tomato-pasta');
  expect(saved.recipe.attribution?.textAuthors).toBe(TEST_TEXT_AUTHORS);
  expect(saved.recipe.attribution?.textLicense).toBe(TEST_TEXT_LICENSE);
  expect(saved.recipe.attribution?.photo?.sourceURL).toBe('https://example.invalid/reapeat-test/photo');
  expect(saved.recipe).toEqual(pasta);
  expect((await fresh.get(saved.key))?.recipe.attribution).toEqual(pasta.attribution);
});
