# DATA-01 report: collector-v1 vs the frozen baseline

Status: proposal-stage work from the reconstructed roadmap, not an approved plan. Date 2026-12-05. Intermediate format `reapeat-catalog-intermediate/1`, **not loadable into the app, not compatible with `Recipe`**. Nothing is approved; fixtures are `agentChecked` only (no human sign-off).

## 1. Inputs and outputs
- Baseline (read only): `baseline-v0-2026-12-05/catalog/recipes-1000-draft.json`, sha256 `47b4d9d017f5cbb904694f37fa052863fa8b17385f4a773a7f8716f5707d086a`. The original `recipes-1000-draft.json` has the same hash.
- Source text: 1000 pinned revisions fetched again from the Wikibooks API on 2026-12-05 (`collector-v1/pinned/`, manifest sha256 per file). They are byte-identical to the text used in the audit (1000 of 1000 compared).
- Output: `v1-draft/recipes-v1-intermediate.json`, `excluded-lines.jsonl`, `legacy-not-carried.jsonl`, `run-manifest.json`. Output is deterministic (second build gives the same sha256, tested).
- Record keys differ from `Recipe` on purpose: `ingredientLines` and `procedures` instead of `ingredients` and `steps`; `name` is `null` on every line; a wrapper object instead of an array; `appCompatible:false`; `releaseApproved:false`.

## 2. Old vs new, whole set
| Measure | Old (baseline) | New (v1-draft) |
| --- | --- | --- |
| Records | 1000 | 1000 (same IDs, same revision IDs) |
| Ingredient lines | 8120 | 8236 ingredient + 3 group headers + 10 notes = 8249 |
| Recipes with ingredient subsections read | not read | 28 (group label kept per line) |
| Ingredient names chosen by the collector | 8120 (first wiki-link or text) | 0 (`name:null`; old value kept as `legacyName`) |
| Steps / procedure items | 6685 steps | 6867 items: {'step': 6752, 'note': 28, 'prose': 53, 'substep': 18, 'bullet': 16}; 6821 top-level steps after attaching notes |
| Steps starting with `File:`/`Image:` | 11 | 0 |
| Gallery captions kept separately | 0 | 118 in 12 records |
| Nested notes attached to a step | 0 (dropped) | 13 steps in 12 recipes |
| Maintenance templates captured | 0 | 25 recipes |
| Stated servings or time text (no number invented) | 0 | 167 recipes |
| Citations (`<ref>`) removed from text, URLs kept | 0 | 9 recipes |
| Page categories identical to old `provenance.categories` | n/a | 1000 of 1000 |
| `pilotExcluded` | n/a | 8 recipes, by reason in section 7 |
| Ingredient lines present in old but not in new | n/a | 0 |
| Old steps not carried as a step | n/a | 14: moved to gallery (not a step) x11; old paragraph was split into new items (bullets or headings) x3 (listed with text in `legacy-not-carried.jsonl`) |

Extraction flags (labels for review, not decisions): incompleteExtraction 4, instructionsWithoutNumberedSteps 6, maintenanceTemplate 25, multipleProcedures 7, someProcedureOnlyInGallery 4, stepsOnlyInGallery 4, tableInIngredients 2, unclaimedSectionDoubtful 5, unclaimedSectionLikelyIngredients 2, unclaimedSectionQuantityList 6.

## 3. Hints (labels, not decisions)
"to taste" is stored as `quantityByTaste`, never as `optional`. `optional` is set only by the word "optional" in the line or its heading or its parent header (`explicit`), or by phrases such as "if desired" (`possible`). "A or B" is classified but both sides stay in the text.

| Hint | Lines |
| --- | --- |
| listIntro | 3 |
| optional explicit / heading | 29 |
| optional explicit / line | 395 |
| optional explicit / parentLine | 10 |
| optional possible / line | 6 |
| optional possible / parentLine | 11 |
| or andOr | 10 |
| or orQualifier | 58 |
| or quantityOr | 38 |
| or wordOr | 770 |
| quantityByTaste explicit | 337 |
| quantityByTaste possible | 54 |

`wordOr` is a heuristic bucket: it holds product alternatives ("soy sauce or yeast extract") but also adjective pairs and lists. DATA-02 decides which are real alternatives.

## 4. Defects D4 to D12
| Defect | Result |
| --- | --- |
| D4 first wiki-link used as name | No name is chosen. `rawLine`, `text`, `links` kept. Examples 15295 `chopped`, 133321 `boiled`, 461943 `deep frying`, 77701 `black gram`, 442591 `lentil` now have `name:null` and the full text (hand-written tests). Choosing real names is DATA-02. |
| D5 heading lines kept as ingredients | 3 `groupHeader` lines with children linked by `parentLine` (14077, 464709, 30765); 10 prose or notes-section lines labelled `note`. |
| D6 ingredient subsections skipped | 17 audit pages: the line count of lines in non-ingredient-titled subsections equals the independent audit count in all 17 (tested). 5 pages compared line by line with the wikitext by the agent: 393530, 156848, 480537, 193629, 31180. |
| D7 optional subsection | 237175: 5 lines plus the intro note carry `optional explicit (heading)`; 30765: 10 children inherit it from the header line. |
| D8 alternatives | classified, text unchanged (section 3). |
| D9 nested step notes | attached as `notes` to the previous step: 13 steps in 12 recipes (the audit counted 8 recipes whose `#:`/`#*` lines were dropped; `##` sub-steps, which the old collector turned into steps, are now notes of their step too). Unnumbered prose/bullets are kept with their kind; 6 recipes have no numbered step. |
| D10 gallery in steps | 11 steps starting with `File:` before (the audit counted 12 because it also counted one step in 4696 that contained `File:` in the middle), 0 now. Captions are in `gallery`. 4 recipes have only gallery captions as instructions: kept in full, flagged `stepsOnlyInGallery`, `pilotExcluded:true`. Captions are not turned into steps. 4 recipes have one procedure that is mostly gallery (flag `someProcedureOnlyInGallery`, not excluded). |
| D11 maintenance template | 25 recipes with name and reason text. |
| D12 categories | kept as `sourceCategories` metadata only; tested that 452454 lists almond and has no almond ingredient. |

## 5. Lines left out of ingredients and steps, with source text and reason
Every exclusion is in `excluded-lines.jsonl` with `id`, `area`, `section`, `raw` (source text) and `reason`. Totals:

| Reason | Lines | Records | Sample (id: raw) |
| --- | --- | --- | --- |
| category link (kept in sourceCategories) | 3466 | 430 | wikibooks:414626: `[[Category:Algerian recipes/{{PAGENAME}}]]` |
| image markup | 33 | 29 | wikibooks:159806: `[[image:serviettenknoedel_combine.jpg/thumb/308x308px/Mixing the ingre` |
| interlanguage link | 24 | 13 | wikibooks:13114: `[[ru:Блины]]` |
| inline image markup removed from a line (caption kept here) | 7 | 6 | wikibooks:96894: `[[Image:Jern Toum.jpg/thumb/Wooden mortar used to prepare toum/300x300` |
| template line (kept in templates) | 4 | 4 | wikibooks:4696: `{{DEFAULTSORT:Chocolate Cake, 1-2-3-4}}` |
| empty after removing markup | 3 | 2 | wikibooks:464385: `#` |
| table in ingredient list (content not parsed; full text in manual review queue) | 2 | 2 | wikibooks:155935: `{/ class="wikitable" style="background: none;color:inherit;"
!Ingredie` |

Category lines are kept as `sourceCategories`; template lines are kept in `templates`. Table markup content is not parsed (flag `tableInIngredients`). All other exclusions are image, empty or language-link markup. Examples of the non-category rows:

- wikibooks:159806 (procedure): `[[image:serviettenknoedel_combine.jpg|thumb|308x308px|Mixing the ingredients]]` (image markup)
- wikibooks:11865 (procedure): `[[Image:fries cooking.jpg|thumb|308x308px|In the oil.]]` (image markup)
- wikibooks:96894 (inline): `[[Image:Jern Toum.jpg|thumb|Wooden mortar used to prepare toum|300x300px]]` (inline image markup removed from a line (caption kept here))
- wikibooks:469253 (inline): `[[File:Roti jala penang.JPG|thumb|Shaping the pancake]]` (inline image markup removed from a line (caption kept here))
- wikibooks:13114 (procedure): `[[ru:Блины]]` (interlanguage link)
- wikibooks:4696 (procedure): `[[ar:كعكة-1-2-3-4]]` (interlanguage link)
- wikibooks:464385 (procedure): `#` (empty after removing markup)
- wikibooks:99174 (ingredients): `<div style="column-count: 2; -moz-column-count: 2;">` (empty after removing markup)
- wikibooks:155935 (ingredients): `{| class="wikitable" style="background: none;color:inherit;"
!Ingredient
!Count
!Volume
<ref group="` (table in ingredient list (content not parsed; full text in manual review queue))
- wikibooks:481689 (ingredients): `{| class="wikitable"
!Ingredient
!Volume
!Weight
|-
|[[Cookbook:Vegetable Oil|Vegetable oil]] or ano` (table in ingredient list (content not parsed; full text in manual review queue))

## 6. Checks
`python3 -m unittest discover -s collector-v1/tests`: Ran 79 tests in 3.136s OK

- `test_rules.py`: 46 hand-written rule tests on synthetic wikitext (subsections, headers, hints, or kinds, notes, gallery, templates, citations, cloves untouched).
- `test_fixtures.py`: 27 pinned pages with expected results, status `agentChecked`, `humanSignOff:null`, plus 12 hand-written defect tests (the 27-fixture comparison is one test).
- `test_whole_set.py`: 20 invariants on all 1000 records (no markup residue, no old ingredient line lost, every old step accounted for, every exclusion has source text and reason, D6 counts equal the audit, baseline hash unchanged, deterministic output).
These checks show that the extractor does what the rules say. They do not show that a recipe is correct, safe or approved.

## 7. Closure step: incomplete extraction, review queue, exclusion reasons
- Pilot exclusion is a list of reasons per record, not one rule. Excluded: 8 records. Reasons: ingredientTableNotRead 2, stepsOnlyInGallery 4, unclaimedSectionLikelyIngredients 2.
  - `stepsOnlyInGallery`: 56657, 291017, 165066, 174763
  - `ingredientTableNotRead`: 155935, 481689 (the whole table text is in the review queue)
  - `unclaimedSectionLikelyIngredients`: 486328, 155618 (486328: "Boil/Braising Paste", "Balado Chili Sambal"; 155618: "Additional Fillings", a variations list under Notes)
- `incompleteExtraction=true` on 4 records (every reason except gallery-only). Their missing sections are saved as raw text in `manual-review-queue.jsonl`; they are not turned into ingredients.
- Every list section outside the recognised ingredient/procedure area is stored per record (`unclaimedSections`, raw text kept): doubtful 5, knownNonRecipe 834, likelyIngredients 3, quantityListInNotes 6. `knownNonRecipe` means a standard heading such as Notes, Equipment, Serving with no quantity lines.
- Review queue: 16 items ({'doubtful': 5, 'likelyIngredients': 3, 'quantityListInNotes': 6, 'tableNotRead': 2}). `doubtful` and `quantityListInNotes` records are queued for a person but are not excluded from the pilot; `manualReviewRequired=true` on 15 records.
- Independent accounting check against the pinned wikitext: every `*`/`#` list line of every page is found in an ingredient line, step, unclaimed section, table, exclusion, gallery or template of the record (tested, 0 unaccounted).

## 8. Final list of DATA-01 limitations
1. Product names are not determined (`name:null`); the old name errors live on in `legacyName` only. DATA-02 handles them.
2. Table content is not read: 155935, 481689 are excluded (`ingredientTableNotRead`) until their tables are restored by hand.
3. Sections outside the "ingredient" headings are never promoted to ingredients. 486328 and 155618 are excluded until a person decides; other `likelyIngredients`, `quantityListInNotes` and `doubtful` sections are only queued. The triage uses title words and quantity-plus-unit lines, so it can miss an ingredient list that has neither, and it can queue notes that are not ingredients.
4. Prose-only sections (no list lines) outside the recognised area are not queued; their titles are listed in `sectionTitles`.
5. `wordOr`, `quantityByTaste possible` and `optional possible` are phrase-based labels, not decisions. "to taste" inside a sentence is only `possible`.
6. Instructions without numbered steps (6 recipes) are kept as `prose` or `bullet` items; whether they count as steps is a review decision. Steps that mix several procedures (7 recipes) are kept separate.
7. Gallery captions are never promoted to steps; recipes that rely on them are excluded.
8. Fixtures (27 pages) and the five-page D6 check are agent-checked only; no human sign-off. Tests prove the rules, not recipe correctness or safety.
9. Page text may be wrong or unsafe, or may cite outside sources (483701); extraction does not judge this. Page categories can disagree with the text and are metadata only.
10. Photos, licences, servings and time numbers are untouched (DATA-03). Nothing is approved: all 1000 records are `draft`, `releaseApproved=false`, `appCompatible=false`.

## 9. Five before and after examples
### 1. 393530 Arisa Pitha: subsections of the ingredient list
- Before: 2 ingredient lines (only "Additional ingredients"): 200 g vegetable oil or ghee; Sesame seeds
- After: 11 lines in groups Dough (6), Filling (3), Additional ingredients (2). Dough lines now present, e.g. 2 L (8.5 cups) water / 0.5 kg jaggery or raw sugar / ½ tsp salt

### 2. 14077 Onigiri: heading line, filling list and dropped notes
- Before ingredients: '(½ cup) uncooked Japanese-style short grain rice'; 'Filling of choice, such as any of the following:'; 'Umeboshi (pickled plums), stones removed'; 'tuna'; 'salmon'; 'Cooked egg'; 'Katsuobushi'; 'Nori'. Steps: 4; the two `#*` method notes of step 3 were dropped.
- After: line 1 is a `groupHeader` ("Filling of choice, such as any of the following:") with 5 children (`parentLine` 1), the tuna line keeps its full text, the first line keeps "100 ml (½ cup)". Step 3 has `notes` = 2.

### 3. 56657 Cirdingis: instructions only in image captions
- Before: 1 step: `File:Cirdingis30.png|1. Make a "crater" in the middle of flo`, the other captions lost.
- After: `steps` empty, 24 captions in `gallery` (e.g. `1. Make a "crater" in the middle of flour`), flag `stepsOnlyInGallery`, `pilotExcluded:true`, reason `stepsOnlyInGallery`.

### 4. 237175 Chimichurri: optional subsection
- Before: 16 flat names, nothing marked optional (`thyme`, `lemon`, `bay leaf`, `coriander`, `bell pepper` looked required).
- After: group `Optional ingredients`; 6 lines (1 note + 5 ingredients) carry `optional explicit` with source `heading`. "Red chile flakes, to taste" carries `quantityByTaste explicit` and is not optional.

### 5. 15295 Albanian Fried Meatballs: name taken from the first link
- Before: name `chopped` for the line `2 tablespoons chopped feta cheese` (feta lost as a name).
- After: `name:null`, `text` `2 tablespoons chopped feta cheese`, `links` ['Cookbook:Tablespoon', 'Cookbook:Chopping', 'Cookbook:Feta_Cheese'], `legacyName` `chopped`. The product name (feta) is chosen in DATA-02, not guessed here.

## 10. Deviations from the DATA-01 plan
- `productOr` became `wordOr`: the heuristic cannot tell a product alternative from an adjective pair, so the label does not claim it.
- "to taste" is `quantityByTaste` (author correction); `optional` needs the word "optional" or a phrase like "if desired" (`possible`).
- Added kinds not in the plan: `note` lines, `substep`, `prose`, `bullet` items, `inlineImages` exclusions, interlanguage-link exclusions, `tableInIngredients` flag, `schemaVersion` and `appCompatible:false`.
- Fixtures cover 27 pages instead of 12; D6 uses all 17 audit pages as a count check and 5 as a line-by-line check.

