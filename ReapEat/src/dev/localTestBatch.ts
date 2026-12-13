/**
 * DEBUG ONLY (DATA-07). The test-build batch: 25 Wikibooks recipes (catalog `wikibooks-test`,
 * `3.3.1-test1`) built by `reapeat-catalog-research/data06d-pilot/build_test_batch.py` from the 27
 * pilot candidates. Every entry has `admitted: false` (the owner has not decided: this is NOT public
 * admission) and `testBuild: true` (it passed the machine and readability checks). No photos. Text
 * is CC BY-SA 4.0 with source URL, revision id, authors link and the change note on each recipe.
 * Loaded only through devRecipeSource.ts, which is loaded by a `require` inside an `__DEV__`
 * conditional, so a production bundle does not contain it.
 */
import { LocalCatalog } from '../integrations/recipes/LocalCatalogAdapter';
import batch from './data/wikibooks-test-batch.json';

export const TEST_BATCH_CATALOG_ID = 'wikibooks-test';

export function createTestBatchCatalog(): LocalCatalog {
  // A deep copy: the adapter and the tests never share the imported object.
  return JSON.parse(JSON.stringify(batch)) as LocalCatalog;
}
