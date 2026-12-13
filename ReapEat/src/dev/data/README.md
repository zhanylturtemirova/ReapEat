# Debug and test data: provenance

Debug builds and Jest only. Both files are loaded through `src/dev/localTestBatch.ts`, which is reached only by a `require` inside an `__DEV__` conditional, so they are absent from a production bundle (`src/__tests__/releaseBundleGuard.test.ts`, and the `--dev false` bundle check in the DATA-07 to DATA-09 reports).

## `wikibooks-test-batch.json`

- Content: 27 recipes adapted from the Wikibooks Cookbook (catalog id `wikibooks-test`, version `3.3.1-test2`), built by `build_test_batch.py` / `build_data08.py` in the local research folder (DATA-07, DATA-08).
- Licence: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). This file, as adapted material, stays under CC BY-SA 4.0. The licence does not extend to the app code that reads it.
- Attribution, per recipe, in `recipe.attribution`: authors (`textAuthors`, the page history link on en.wikibooks.org), the pinned revision (`sourceVersion`), the licence name and URL, and the changes made (`changes`: converted from the pinned wikitext to structured lines; product names derived by rules; measures kept as written; no step text changed).
- Photos: none (`imageURL` and `attribution.photo` are null in every entry).
- Not admitted for release. The release recipe source is an open owner decision (S1-c in `tasks.md`).

## `wikibooks-test-batch-dishes.json`

- Written for the ReapEat project (DATA-09, 2026-12-13): a hand-read class (main, side, ...) and the main products of each recipe in the batch above. Recipe titles and ids refer to the batch; no recipe text is copied.
