# DATA-02 report: product names, forms, synonyms, ambiguity

Status: proposal-stage work (roadmap is a reconstruction, not an approved plan). Date 2026-12-05. Intermediate format `reapeat-catalog-intermediate/2-product`, not loadable into the app, `appCompatible:false`. Recipe matching, the missing-ingredient limit N and the app are unchanged. Nothing is approved.

## 1. What was built
- `normalizer-v2/normalize.py`: rule-based parser; `build_v2.py`: reads `v1-draft/` (read only) and writes `v2-draft/`.
- Output per ingredient line (one row per v1 line, same order): source `rawLine` and `text` unchanged, `legacyName`, `measures` (value, range, unit, source), `product` (status, name, base, form, state, size, headWord, candidates, evidence), `alternatives`, `extras` (notes, purpose, parentheticals), copied hints.
- `v2-draft/ambiguity-queue.jsonl`: every line whose product is ambiguous, unknown, generic or an alternative group. `product-name-index.json`: every derived name with counts. `synonyms-v0.json`: proposal table.
- Rule: a name is built only by removing words from a documented list (state, size, prep, adverbs, measure, purpose). Any other word stays in the name. If one product cannot be supported, `name` is `null` and the candidates are listed.

## 2. Result on the 1000 recipes
| Status | Lines | Meaning |
| --- | --- | --- |
| derived | 7260 | name derived from the text; not verified as correct |
| generic | 173 | derived, but only a generic word (flour, oil, cheese, meat ...) |
| alternativeGroup | 310 | "A or B" with two complete products; both kept, group is a candidate |
| ambiguous | 441 | several products possible; name null, candidates listed |
| unknown | 52 | no name could be derived without guessing; name null |
| notAnIngredient | 13 | group header or note line |
| total | 8249 | = the number of v1 lines (8249) |

Distinct product names: 2177. Lines in the ambiguity queue: 976.

| Open status | Reason | Lines |
| --- | --- | --- |
| ambiguous | alternativesUnresolved | 228 |
| ambiguous | bareWordMeansSeveralProducts | 198 |
| unknown | digitsLeftInName | 30 |
| unknown | secondQuantityInText | 15 |
| ambiguous | cloveLinkOnly | 13 |
| unknown | textAfterPurpose | 7 |
| ambiguous | slashAlternativeOrSynonym | 2 |

## 3. Known errors from the audit
- Old unit-only names (`clove`, `cloves`, `can`): 39 lines. Now: derived/clove x17; ambiguous/None x13; derived/garlic x8; derived/tomato x1. No product is a unit word.
| Recipe | Source text | Old name | New name | State / form |
| --- | --- | --- | --- | --- |
| 15295 | 2 tablespoons chopped feta cheese | chopped | feta cheese | ['chopped'] / None |
| 133321 | 1 kg boiled beef (preferably flank steak, but any meat with  | boiled | beef | ['boiled'] / None |
| 461943 | Cooking oil for deep frying | deep frying | cooking oil | [] / oil |
| 77701 | 8 cups black gram flour | black gram | black gram flour | [] / flour |
| 442591 | 4 cups black lentil flour | lentil | black lentil flour | [] / flour |

"black gram" and "black gram flour" are different names; the form `flour` is kept with the name and also in `form`, with `base` `black gram`.

## 4. Cloves
- 199 lines with clove/cloves that are a single product. Garlic named in the same line: 169 (garlic, `clove` as count unit). Spice with a text or unit reason (whole, ground, tsp, tbsp, g): 17. Only an editor link to the spice page `Cookbook:Clove`: 13 (ambiguous, `leaning: clove (spice)`, not decided). No evidence at all: 0 (ambiguous).
- A clove line is never turned into garlic unless the line itself names garlic. A link to the spice page alone is recorded as a lean, because a link can be wrong. Recipe context is not used.
- Lines that contain cloves inside an alternative or an unknown line are reported under their own status.

## 5. Other ambiguity
- Bare words with several products stay ambiguous: black pepper/bell pepper/chili pepper x137; coriander leaf (cilantro)/coriander seed x44; fresh chili pepper/chili powder x10; mustard seed/prepared mustard/mustard powder x7. "ground", "cracked" or a link to the generic pepper page do not decide it. Colour and type words (black, white, bell, cayenne, chili ...) are identity words and stay in the name.
- "A or B": 310 lines are candidate groups (both sides are complete products); 228 stay unresolved because a shared noun or adjective is possible ("beef or lamb heart", "chicken or vegetable broth", "ground red or black pepper") or a side is itself ambiguous. Alternatives of prep words ("diced or grated tomatoes") are one product with two states.
- A second quantity or a second product in the same line (`secondQuantityInText`, `textAfterPurpose`, digits left) makes the line `unknown`; the text is kept for a person.
- Generic names (kept, but flagged): flour x71, oil x59, fish x10, cheese x10, meat x7, nut x4, vegetable x3, topping x3, seasoning x2, spice x1, sweetener x1, herb x1, stock x1.

## 6. Forms, states, synonyms
- Forms (kept in the name and in `form`): oil x418, flour x267, powder x191, leaf x132, sauce x104, juice x101, seed x77, paste x76, extract x40, stock x35, broth x21, flake x18, syrup x15, zest x11.
- States removed from the name and kept as labels (top 12): ground x297, fresh x223, chopped x162, dried x122, grated x76, dry x54, diced x41, sliced x39, minced x34, cooked x31, crushed x30, warm x29. Whether dried, canned or fresh counts as the same product is not decided (section 8).
- Synonym table `synonyms-v0.json` is an agent proposal from general knowledge, not checked against a source and not reviewed by a person. Only `sameProduct` entries set `canonicalName`; `regionalConflict` (shrimp/prawn, cornstarch/cornflour) and `approximate` entries are listed but not applied. Matches in the catalog: green onion [sameProduct] x15; cilantro [sameProduct] x13; all-purpose flour [approximate] x11 (not applied); superfine sugar [sameProduct] x11; powdered sugar [sameProduct] x10; shrimp [regionalConflict] x4 (not applied); eggplant [sameProduct] x3; bell pepper [sameProduct] x3; heavy cream [approximate] x2 (not applied); zucchini [sameProduct] x1.
- Bare "coriander" is never mapped to cilantro (leaf or seed).

## 7. Checks
`python3 -m unittest discover -s normalizer-v2/tests`: Ran 57 tests in 1.524s OK
- Hand-written cases (agentChecked, no human sign-off): known errors, cloves (garlic, spice, ambiguous, link-only), pepper, forms, measures, alternatives, nothing dropped silently.
- Whole-set invariants: one row per v1 line with unchanged `rawLine`/`text`/`legacyName`; names clean (no digits, no unit words, no leftover state words, none of `chopped`, `boiled`, `deep frying`, `cloves`, `can`, bare `pepper`); every ambiguous line has at least two candidates and `name:null`; the clove classification is recomputed from the source text and compared; the ambiguity queue holds every open line; output is deterministic.
- Manual spot checks of random `derived`/`generic` lines (three rounds of 45, 60 and 50 lines) found and fixed: a slash alternative, `medium-size`, the shared-noun alternatives, purpose phrases that swallowed a second product, trailing nouns (`head`, `stalk`), `branches`/`serving` as units, and prep phrases without a comma. After the last round three faults had been found in 50 lines; the fixes were tested on those lines but a fourth fresh sample was not drawn. The error rate on the whole set is therefore unknown and probably not zero. `derived` means "built from the text by documented rules", not "verified".

## 8. Decisions for the author (not decided here)
| # | Question | Why it matters | Proposal (not applied) |
| --- | --- | --- | --- |
| 1 | Does an `alternativeGroup` ("A or B") satisfy a recipe line if the user has one of the products? How does it count toward N? | 310 lines | Satisfied by any one item; missing counts as 1 when none is present. |
| 2 | Do lines with `optional: explicit` count toward N? | 395+ lines | Do not count optional lines as missing, show them separately. |
| 3 | How are `quantityByTaste` lines (salt, pepper, oil) treated: pantry staple, or normal line? | 337 explicit lines | Keep as normal lines until the staple list is decided. |
| 4 | How do `ambiguous` and `unknown` lines count? | 493 lines | Never count as available (roadmap rule); count as missing or ask the user. |
| 5 | Do `generic` names (flour, oil, cheese) match any specific type, or only themselves? | 173 lines | Only themselves until specific types are mapped. |
| 6 | Does state matter (fresh, dried, canned, frozen, boiled)? | many lines | Match on name only; show the state to the user. |
| 7 | Do identity modifiers matter for matching (extra-virgin olive oil vs olive oil, white sugar vs sugar)? `headWord` is exposed for a later rule. | many lines | Exact name first, then headWord as a suggested match the user confirms. |
| 8 | Who reviews `synonyms-v0.json` and the clove link-only lines? | 13 clove lines | A person with cooking knowledge; no automatic application until then. |

## 9. Limits
1. All results are agent-derived and agent-checked. No human review, no approved record.
2. English only; units are not converted; quantities are parsed, not validated.
3. Modifiers that are not on the removable list stay in the name, so two lines for the same product can have different names ("cooking oil", "vegetable oil", "extra-virgin olive oil"). Merging them is a reviewed-table job, not a guess.
4. Compound lines (two products or two quantities in one line) are `unknown` on purpose.
5. Tables (155935, 481689) and unclaimed sections (486328, 155618) are still excluded from the pilot by DATA-01 and are not parsed here.
6. The app, its matching code and the current TheMealDB path are unchanged.

## 10. Five before and after examples
### 1. 15295: `2 tablespoons chopped feta cheese`
- Before (old catalog name): `chopped`
- After: status `derived`, name `feta cheese`, state ['chopped'], form `None`, candidates []; measures [(2.0, 'tbsp')]
- Source line kept: `2 tablespoons chopped feta cheese`

### 2. 32188: `4 cloves of fresh garlic, minced`
- Before (old catalog name): `cloves`
- After: status `derived`, name `garlic`, state ['fresh'], form `None`, candidates []; measures [(4.0, 'clove')]
- Source line kept: `4 cloves of fresh garlic, minced`

### 3. 424774: `10 cloves`
- Before (old catalog name): `cloves`
- After: status `ambiguous`, name `None`, state [], form `None`, candidates ['garlic', 'clove (spice)'], leaning `clove (spice)`; measures [(10.0, 'clove')]
- Source line kept: `10 cloves`

### 4. 77701: `8 cups black gram flour`
- Before (old catalog name): `black gram`
- After: status `derived`, name `black gram flour`, state [], form `flour`, candidates []; measures [(8.0, 'cup')]
- Source line kept: `8 cups black gram flour`

### 5. 483760: `500 g clams or mussels, cleaned`
- Before (old catalog name): `clams or mussels, cleaned`
- After: status `ambiguous`, name `None`, state [], form `None`, candidates ['clam', 'mussel']; measures [(500.0, 'g')]
- Source line kept: `500 g clams or mussels, cleaned`

