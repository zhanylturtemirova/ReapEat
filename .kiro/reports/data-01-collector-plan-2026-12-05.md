# DATA-01 plan: fix the collector (proposal, not implemented)

Date: 2026-12-05. Branch `catalog-audit`. Status: **proposal for the author's review.** The roadmap (`reapeat-catalog-research/ROADMAP-FOR-KIRO-2026-12-05.md`) is itself a proposal reconstructed from discussion, not the original approved plan. Task IDs below keep that status. No app code, no dependency, no push, no publication.

## 1. Reconciliation of the roadmap with the audit

| Topic | Roadmap | Audit report | Result |
| --- | --- | --- | --- |
| 6 of 20 rejected; 5 of 11 random with wrong main name | stated, do not extend to 1000 | same numbers | agree; rates describe the sample only |
| `cloves` | not automatically garlic | first version defaulted to garlic | **audit was wrong, corrected** (commit 5dab760). Ambiguous stays ambiguous |
| `noUnitOnlyNamesInKnownUnitList` | narrow list, excluded clove(s) on purpose, did not cover `can` | called the README claim false | **overstated, corrected.** The check is narrow, green proves nothing about names. Fix the description and add meaningful checks; do not special-case failures |
| `or` | not always an alternative product | counted 817 as lost alternatives | corrected: counts are lines containing "or", to be classified |
| ≤2 ingredients or steps | not proof of incompleteness | listed as incomplete | corrected: review queue only |
| README "gallery remnants excluded" | not mentioned | I cited it | **could not re-find the sentence; removed** |
| Old vs new set | keep old JSON, SHA, audit; new set as a separate version with change report | not done at the time | done: `baseline-v0-2026-12-05/` (read-only, SHA manifest, 60 MB; the 293-file `raw/` cache is not copied, pinned revisions can be fetched again by revision ID) |

## 2. Boundaries

- Touch only the catalog research folder. Do not edit `baseline-v0-2026-12-05/`, `recipes-1000-draft.*` or the old scripts.
- New code in `reapeat-catalog-research/collector-v1/` (copy of the old scripts as a start, plus tests and fixtures). Output goes to `reapeat-catalog-research/v1-draft/`, never over the old files.
- Source of truth: the pinned `revisionId` wikitext of each page. Fetch with a descriptive User-Agent and 1 s delay, store it so the run is repeatable.
- DATA-01 extracts and labels. It does **not** decide product names (DATA-02), approve anything, or fill servings, time, quantities.
- `releaseApproved=false` and `review.status='draft'` on every record in the new version.

## 3. Changes, defect by defect

Root cause for most defects: `collect_catalog.py` splits the page at every heading level 2 to 4, keeps only sections whose title contains "ingredient", reads only lines starting `*` for ingredients and `#` (not `#*`, `#:`) for steps, and takes the first wiki-link text as the name.

| Defect | Change | Output field |
| --- | --- | --- |
| D6 subsections | Build a heading tree. The ingredient area is the "Ingredients" heading plus its deeper subheadings, until the next heading of the same or higher level. Sub-headings such as Equipment, Notes, Variations are excluded by name | each line gets `group` (subheading text or null) |
| D5 headings and nested lists | Keep `*` depth. A line with children (`**`) and no quantity becomes `lineKind:"groupHeader"`, its children get `parentLine`. Nothing is dropped | `lineKind`, `depth`, `parentLine` |
| D4 first wiki-link | Stop choosing a name. Keep every link as `links[{target,label}]`, plus `rawLine` and `measureText`. `name` is set to `null` in v1 and the old value goes to `legacyName` for the diff. DATA-02 decides names | `rawLine`, `links`, `name:null`, `legacyName` |
| D7 optional | Record hints, no decision: heading containing "optional" (group level), "(optional)" or "optional" in the line, "to taste" | `hints.optional:{source:"heading"|"line",text}` |
| D8 `or` | Detect " or " and classify by heuristic as `productOr`, `measureOr` (both sides are quantities), or `unclassified`. Never choose a side. Never drop text | `hints.or:{kind,text}` |
| D9 nested step notes | `#*` and `#:` lines attach to the previous step as `notes[]`. Plain `1.` lines and unnumbered procedure paragraphs are captured and marked by source. Several procedure headings stay separate procedures | `steps[{text,notes[],source}]`, `procedures[{heading,steps}]` |
| D10 gallery | Parse `<gallery>` and `File:…\|caption` into `gallery[{file,caption}]`. Never into `steps`. If a recipe's only instructions are gallery captions, `steps=[]`, the record is kept with `extractionFlags:["stepsOnlyInGallery"]` and is not eligible for the pilot until a person decides what to do with the captions | `gallery`, `extractionFlags` |
| D11 maintenance templates | Capture `{{Incomplete recipe\|reason=…}}` and other templates whose name suggests cleanup, stub or dispute. Report all template names seen in the 1000 pages and count them | `maintenanceTemplates[{name,reason}]` |
| D12 categories | Categories stay page metadata (`sourceCategories`). No code path may derive an ingredient, allergen or cuisine claim from them | test |
| Citations | Strip `<ref>…</ref>` from text, but keep the cited URLs in `citations[]` (483701 cites external blogs, a licence question) | `citations` |
| Serving and time | Read `servings`, `time` from the recipe summary template only as stated text with the template line as evidence; no parsing into numbers in DATA-01 | `statedServingsText`, `statedTimeText` |

Unit-only names (D1), unit-prefix names (D2) and quantity-in-name (D3) are left to DATA-02, because DATA-01 no longer assigns names.

## 4. Verified expected results (fixtures)

Fixtures are the pinned wikitext files in `baseline-v0-2026-12-05/audit-evidence/pinned-wikitext-20/`. The values below come from my reading of that text, a machine-assisted check, **not** a second human's. Mark them `agentChecked` until the author or another person signs them off.

| ID | Expected after DATA-01 |
| --- | --- |
| 14077 Onigiri | rice line; `Filling of choice…:` as `groupHeader` with 5 children (umeboshi, tuna line in full with mayonnaise and chopped leeks text, salmon, egg, katsuobushi); nori line; method 1 note attached to step 3; no `legacyName`-style truncation of the tuna line |
| 30765 Imitation Cheese | `Any of the following optional ingredients:` as `groupHeader` with 10 children, each with `hints.optional` from the parent; `5 ea. (750g–1kg)` kept in `measureText`; `soy sauce or yeast extract` has `hints.or.kind=productOr` |
| 237175 Chimichurri | 11 base lines, group `Optional ingredients` with 5 lines, group-level optional hint; 7 steps, the two identical "Allow to rest for 30 minutes" kept because the source repeats them |
| 56657 Cirdingis | 6 ingredient lines; `steps=[]`; `gallery` has the 20+ captions; flag `stepsOnlyInGallery` |
| 4696 1-2-3-4 Cake | `procedures` has "Procedure (brief)" (6 steps) and "Procedure (detailed)" separately; gallery captions only in `gallery`; no `File:` in any step |
| 483760 Bafa | 16 lines, 16 steps; link `pepper` kept in `links`; `maintenanceTemplates` has the Incomplete recipe reason ("incorrect template, incorrect categories, needs to be condensed") |
| 15295, 133321, 461943, 77701, 442591 | `name:null`; `links` and `rawLine` show the original text; `legacyName` holds `chopped`, `boiled`, `deep frying`, `black gram`, `lentil` for the diff. Fixing the real names is DATA-02 |
| 457220, 457339, 452454 | `or` lines present with `hints.or.kind=productOr`, raw text intact |
| 452454 | `sourceCategories` contains "Recipes using almond"; no ingredient named almond |
| 483701 | `citations` lists the cited URLs; no `<ref>` text in steps |
| 32188, 28381, 479561 | `rawLine` intact; nothing is decided about `clove` in DATA-01 |

Whole-set checks (machine, not accuracy proofs):
- the 17 D6 pages (393530, 156848, 480537, 31180, 193629, 145660, 483804, 7656, 408816, 178946, 6472, 17921, 170967, 447935 and the rest of the list in `audit-evidence/reparse.json`) now yield the subsection lines. Their line counts equal the independent count in `reparse.json`; at least 5 of them (393530, 156848, 480537, 193629, 31180) are then compared line by line with the wikitext by a person;
- zero `File:` or `<gallery` strings in any `steps[].text`;
- 25 pages have a `maintenanceTemplates` entry (the audit count), the template names seen elsewhere are listed;
- every old ingredient line is still present as a `rawLine` in the new record (nothing lost), or listed in the diff with a reason;
- diff report old to new: records added, removed, changed fields, counts per defect class. A removal needs a stated reason.

## 5. Handling of `cloves` (for DATA-02, recorded here so DATA-01 does not pre-empt it)

| Evidence in the same line (or link target) | Result |
| --- | --- |
| names garlic (169 lines: "4 cloves of fresh garlic", "1 clove garlic", "garlic cloves") | `garlic`, unit/count word `clove` |
| link target is the spice, or "whole", "ground", "spice" (13 lines: 38143, 404365, 414107) | clove spice |
| nothing (17 lines: 424774 "10 cloves", 88223 "5 cloves", 19267 "1 clove", 38515 "Cloves") | `ambiguous`, candidates `[garlic, clove (spice)]` |

Words like "crushed" or neighbouring recipe lines are recorded as weak evidence and do not resolve it. An ambiguous ingredient is never counted as available or missing silently; the N rule for it is the author's decision (roadmap DATA-02). The same approach applies to `pepper`, `can`, and `chilli/bell pepper`.

## 6. Order of work

1. Frozen baseline (done). 2. Fixtures and failing tests from section 4. 3. Heading tree and ingredient groups. 4. Nested lists and hints. 5. Steps, procedures, gallery, templates, citations. 6. Full run on 1000 pinned revisions, diff report. 7. Human check of the D6 sample and fixtures. Then DATA-02, then 20 to 30 pilot recipes (DATA-04). The 1000 records are never treated as approved.

## 7. Questions for the author

1. Is `name:null` in the v1 draft acceptable until DATA-02, given that nothing loads v1 into the app yet?
2. Gallery captions that carry the real instructions (56657): excluded from the pilot, or turned into steps after a person edits them?
3. Who does the human sign-off on fixtures (you, or another person)? Without one the status stays `agentChecked`.
4. Scripts location: `reapeat-catalog-research/collector-v1/` is outside git. Do you want a separate repository for the catalog work?

## 8. Not done in this step

No collector code written or run; no change to the app or to the old data. This step created the frozen baseline, corrected the audit, and wrote this plan.
