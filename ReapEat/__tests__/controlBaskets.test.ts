/**
 * DATA-09: the three CONTROL baskets (src/testSupport/controlBaskets.ts), frozen before the candidate search.
 * - The digest of the baskets must equal the value written at freeze time (FROZEN.sha256 in the research folder).
 * - They are measured on the batch served by the app, at N = 0, 1, 2, with the same real search and match() as the
 *   ten baskets. Output in REAPEAT_CONTROL_OUT when set; REAPEAT_BATCH_FILE can point to another batch file to
 *   measure it instead (the BEFORE state).
 * Network is mocked to throw.
 */
import { LocalCatalog, LocalCatalogAdapter } from '../src/integrations/recipes/LocalCatalogAdapter';
import { MAX_SEARCH_REQUESTS, MAX_TOTAL_DETAIL_REQUESTS } from '../src/integrations/recipes/RecipeProviderAdapter';
import { searchBySelectedNames } from '../src/integrations/recipes/searchBySelection';
import { match } from '../src/domain/recipeMatching';
import { buildShoppingList, toBuyLineText } from '../src/domain/shoppingList';
import { createTestBatchCatalog } from '../src/dev/localTestBatch';
import { CONTROL_BASKETS, controlBasketsDigest } from '../src/testSupport/controlBaskets';
import { COVERAGE_BASKETS, COVERAGE_NOW } from '../src/testSupport/coverageBaskets';

declare const process: { env: Record<string, string | undefined> };
const fs = require('fs');
const crypto = require('crypto');
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(() => { throw new Error('network must not be used'); }) } }));

const FROZEN_DIGEST = '1d9d5811f51092f367645f156ad97fc899da80c429ed1071366cc49452acbcfa';
const OUT = process.env.REAPEAT_CONTROL_OUT;
const FILE = process.env.REAPEAT_BATCH_FILE;

describe('control baskets', () => {
  it('are exactly the baskets frozen before the candidate search, and differ from the ten', () => {
    expect(crypto.createHash('sha256').update(controlBasketsDigest()).digest('hex')).toBe(FROZEN_DIGEST);
    const ten = new Set(COVERAGE_BASKETS.map(b => b.id));
    for (const b of CONTROL_BASKETS) {
      expect(ten.has(b.id)).toBe(false);
    }
    expect(CONTROL_BASKETS).toHaveLength(3);
  });

  it('are measured at N=0/1/2 on the batch under test', async () => {
    const catalog = FILE ? (JSON.parse(fs.readFileSync(FILE, 'utf8')) as LocalCatalog) : createTestBatchCatalog();
    const adapter = new LocalCatalogAdapter(catalog, { scope: 'testBuild' });
    const rows: unknown[] = [];
    for (const b of CONTROL_BASKETS) {
      const search = await searchBySelectedNames(adapter, b.selected, { maxSearchRequests: MAX_SEARCH_REQUESTS, maxDetailRequests: MAX_TOTAL_DETAIL_REQUESTS });
      const recipes = search.candidates.map(c => c.recipe);
      const per: Record<string, unknown> = {};
      for (const n of [0, 1, 2]) {
        const m = match(recipes, b.fridge, { thresholdN: n, pantryEnabled: true, allergyFilter: [], selectedNames: b.selected }, COVERAGE_NOW);
        per[`N${n}`] = m.map(r => {
          const list = buildShoppingList(r, b.fridge, COVERAGE_NOW);
          return { id: r.recipe.id, title: r.recipe.title, missingCount: r.missingCount, usedSelected: r.usedSelectedNames, toBuy: list.toBuy.map(toBuyLineText), toCheck: list.toCheck.length };
        });
      }
      rows.push({ basket: b.id, searched: b.selected.slice(0, MAX_SEARCH_REQUESTS), found: recipes.length, ...per });
    }
    if (OUT) {
      fs.writeFileSync(OUT, JSON.stringify({ date: '2026-12-13', recipes: adapter.size, rows }, null, 1));
    }
    expect(rows).toHaveLength(3);
  });
});
