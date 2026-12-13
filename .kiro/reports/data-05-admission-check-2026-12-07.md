# Recipe admission check for the local catalog (draft)

Date 2026-12-07. Research folder only; the app, Xcode and Simulator were not touched; nothing published. All real records stay `draft`, `releaseApproved=false`.

## Files (`reapeat-catalog-research/data05-admission/`)
- `admission.py`: checks and package builder. Output is a `LocalCatalog` (formatVersion 1) in the shape `LocalCatalogAdapter` reads; `validate_package` mirrors the app's rules (id prefix, attribution, photo and credits together, ingredient types). Mirrored in Python, not run through the TypeScript code.
- `owner-decisions.json`: one entry per candidate; `text` and `photo` are separate fields. Only the owner fills them.
- `run_real.py`: runs the five DATA-04 candidates; writes `out/catalog-package.json` and `out/admission-report.json`.
- `tests/synthetic.py`, `tests/test_admission.py`: original test recipes through the real collector and normalizer; 16 tests.
- `out/synthetic-package.json`, `out/synthetic-report.json`: the success run.

## Checks per candidate
1. Source version: SHA-256 of the pinned wikitext equals the pinned manifest; revision id is in the revision URL.
2. Composition and steps: ingredient lines equal the `*` lines of the Ingredients area; steps equal the numbered `#` lines; one procedure; no heading or note lines; no DATA-01 exclusion or maintenance template; every line has a derived product name (ambiguous, unknown or "A or B" blocks).
3. Text rights: licence CC BY-SA 4.0, authors link present, no outside-source marker ("Originally posted", "Foodista", "©" and similar); a `<ref>` is a warning.
4. Owner text decision: `admit` with reviewer and date; anything else keeps the recipe out.
5. Photo, separately: `keep` (needs file, author, licence, licence URL, Commons page, image URL), `none`, or pending. Pending or `none` puts the recipe in without photo; it never blocks the text.
Measures: `measureText` is the source line. A number goes into `quantity` only for one plain amount in g, kg, ml, l, or a plain count (pcs). "2 spoons", "1–2", "1 can (12 oz)", cups and spoons stay `quantity: null`.

## Results
`python3 -m unittest discover -s tests`: 16 tests, OK.
- Success run (synthetic): Test Lemon Rice (text admitted, photo kept) and Test Bean Salad (text admitted, photo pending, written without photo) are in the package. Test Carrot Soup (text pending) and Test Fruit Bowl (text admitted but "Originally posted to Foodista") are not. The package passes `validate_package`.
- Blocker tests: checksum mismatch, a lost step or line, rejected or unsigned text, a licence that is not accepted, an ambiguous product, "keep" photo without facts (text still in, no photo).
- Real candidates, current state: `out/catalog-package.json` has **0 entries**.
- Dry run with a pretend "admit" for all five (in memory, not saved): all five pass every check, so the only blocker today is the owner's decision. Shanghai Noodles (404206) with a pretend "admit" is still blocked: `The page names an outside source ("foodista", "Originally posted", "Foodista"); text rights must be confirmed.`

## Why each candidate is not in the package
| ID | Blocker (exact) | Photo | Warnings for the reviewer |
| --- | --- | --- | --- |
| wikibooks:123453 Grilled Aubergine | Owner text decision is missing. | pending (agent proposal: none, file shows a sandwich) | 6 lines kept as written: ea, oil, tablespoons, teaspoon |
| wikibooks:464982 Champorado | Owner text decision is missing. | pending (agent proposal: keep) | "Water (about 4–6 times the rice volume)", "2 spoons cocoa powder", "1 can (12 oz) evaporated milk" kept as written |
| wikibooks:308380 Spaghetti Aglio e Olio | Owner text decision is missing. | none (owner instruction, 2026-12-05) | 5 lines kept as written (range, cloves, no quantity) |
| wikibooks:449542 Peanut Butter Cookies (Egg-Free) | Owner text decision is missing. | pending (agent proposal: keep) | 7 lines in cups and teaspoons kept as written |
| wikibooks:360917 Omelette of Breadcrumbs | Owner text decision is missing. | pending (agent proposal: keep) | 4 lines kept as written; the page cites a book in `<ref>` (history note) |

Outside this script, also open before a release build: the licence decision for CC BY-SA text and CC photos in the App Store build, and how a real catalog is offered in Release (today only the Debug pilot exists).
