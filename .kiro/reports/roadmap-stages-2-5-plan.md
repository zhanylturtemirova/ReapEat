# Roadmap stages 2 to 5: plan (planned, not started)

Date: 2026-12-09 (reports read up to `data-06c-quantities-2026-12-09.md` by name; stage 1 files were not re-verified). Plan only. No application code, no command run except reading files and a JSON syntax check of the graph below.

**Why this is a report and not an edit of `tasks.md`.** The owner asked to append the section "## Roadmap stages 2–5 (planned, not started)" to `.kiro/specs/reap-eat-ios-app/tasks.md`. This agent's standing rules allow writing only under `.kiro/reports/` and `.kiro/workflow-output/` and forbid editing specs and `tasks.md`. The text of sections 3 and 4 is written so that it can be pasted unchanged at the end of `tasks.md` (before or after the "Task Dependency Graph" heading as marked). `tasks.meta.json`, `requirements.md`, `design.md`, `ReapEat/` and the research folder were not touched.

Evidence levels used below: **Jest**, **Simulator**, **Physical iPhone** (an agent or the owner records the output; "author-reported" stays separate). Nothing in this plan has been implemented or verified.

## 1. Stage 1 (in progress) as a dependency block

Called `S1` in the graph. Stage 1 has no numbered tasks in `tasks.md` (searched for "catalog", "DATA-0", "CC BY": no hit). Its record is in `.kiro/reports/`: `data-01` to `data-06c`, `catalog-audit-2026-12-05.md`, `recipe-source-decision-2026-12-02.md`, `match-groups-2026-12-06.md`. Facts used here, taken from those reports and not re-checked:
- v3 draft catalog of 1000 Wikibooks Cookbook recipes: 452 machine-passed, 0 admitted, every record `draft`, `releaseApproved: false`.
- Servings and yields are kept as text lines and never parsed into numbers (`statedYieldLines`). So kcal per serving (stage 4) is unavailable for most catalog recipes until someone decides otherwise.
- Photo metadata from Commons exists for 535 records (398 with issues); `isAIGenerated` is null.
- The release recipe source is undecided (REL-02): TheMealDB test key cannot ship to the App Store; supporter key costs GBP 10 (outside the approved budget, provider pages contradict each other); Wikibooks is CC BY-SA 4.0 with attribution and share-alike.

Stage 1 outputs that later tasks wait for: **S1-a** admitted local catalog (or another permitted source) behind `RecipeProviderAdapter`; **S1-b** verifiable matching (line states, `match()`, groups; mostly done); **S1-c** the owner's recipe-source licence decision.

## 2. Mapping of each stage item to existing requirements and tasks

Legend: EXISTS = implemented and at least Jest-verified; PART = partly built; NEW = nothing exists.

### Stage 2. Adding products
| Item | Existing | State | New work |
| --- | --- | --- | --- |
| Manual entry | R3, R21.x, task 34.1 (`AddProductScreen`, `ProductDraftForm`) | EXISTS. Jest + Simulator; manual add persistence on phone is author-reported | none, only the camera-denied check |
| Packaging OCR | R2, R21 to R23, tasks 9, 10, 11, 37.1, 38.1; Q1, Q3, Q24 | EXISTS at Jest + Simulator; phone output never captured (0.4, 37.3, 10.2 open) | none in stage 2; Q3 (German date keywords) stays open |
| Single vegetable or fruit recognition, white cabbage first | none | NEW. Apple Vision text OCR is not a classifier | feasibility, model choice, test protocol, abstain rule |
| Unclear frame offers choices or manual entry | R21 draft flow, S04 "Check this" marker | PART (draft editing exists, no candidate list) | candidate list UI |
| User confirms name, then quantity and date separately | R21, R22 (expiry and manufacture date separate), `ProductDraftForm` | PART (form exists with separate fields; a "name first" step does not) | confirm-name step |
| Camera denied: manual stays available | ST06, R21, `cameraAccess.ts`, `cameraGuard` | PART. Permission only on tapping Scan (built); real denial not run on a phone | audit and device run |
| Barcode lookup for sauces and pastes (BARCODE-01, added 2026-12-13) | Out of scope in `requirements.md`; OCR draft (R21) and manual entry exist | NEW. Plan only, see section 9 | spec change, live-terms check, 20-package pilot |

### Stage 3. Seasonality and shopping
| Item | Existing | New work |
| --- | --- | --- |
| Region choice, Austria first, no geolocation | `UserPreferences` (AsyncStorage), Settings S12 first version (task 25.1 open) | NEW preference field and Settings row. No geolocation permission is requested anywhere today |
| Versioned seasonal reference with sources | none | NEW data file, sources, licence |
| No label without data | none | NEW rule and test |
| Seasonal boost after N filter | `recipeMatching.ts` ranking (selected used, then missing count, then input order) | NEW rank key placed after filtering; must not change which recipes pass |
| Shopping list from shortages | `missingItemTexts`, `MatchedLine` states (`missing`, `short`, `quantityNotVerified`, shortfall in units), S07 "Missing" group | PART: shortfall numbers exist; no list, no storage, no screen |
| Alternatives: user picks one | catalog `lineAlternativeGroup` (239 recipes flagged in `defect-queue.jsonl`), `alternatives` reading in normalizer | PART in research data; app has no alternative-group handling |
| Unknown measure shown as unknown | `quantityNotVerified`, `unverifiedReason` (R28, Q11 proposal, not confirmed by the author) | EXISTS for display; list reuse is new |
| Prices v1 manual | none | NEW (schema v3 migration, form, calc) |
| Nearby-store prices | none | NEW research item only, no build |

### Stage 4. Calories and cooking mode
| Item | Existing | New work |
| --- | --- | --- |
| Approximate kcal | R20, task 29 (OPTIONAL), `NutritionInfo` type, Q: none on source | NEW and larger than 29: reviewed ingredient mapping, edible mass, nutrition data source, raw or cooked flag. Task 29 only parses provider nutrition, and TheMealDB has none |
| kcal per serving only if servings known | Q8, Q9 deferred; no servings in the first version; catalog yields are text | NEW rule; most recipes will show the limit text instead |
| Cooking mode, one step, Back/Next, large text | R9, task 20 (S09 done at Jest + Simulator), `CookingStepsScreen` | PART: verify large text, resume, Reduce Motion; Dynamic Type on S09 is UNCHECKED (Q18) |
| Step photo only on its step, author and licence kept | none (S08 shows a recipe image only) | NEW. Needs a per-step image field in the recipe type and in the catalog schema |
| Steps understandable without photos | S09 | acceptance test, not code |

### Stage 5. Design and App Store preparation
| Item | Existing | New work |
| --- | --- | --- |
| Keep watercolour art and themes, less decoration on working screens | `docs/DESIGN.md`, steering `design.md`, R14, tasks 4, 7.3, 22.1 (open), 25.1 (open) | review pass per screen |
| Sharp source art | all art is interim, cut from the approved image (Q19, Q25, Q27) | NEW: production assets with kept generation prompts |
| Contrast, Dynamic Type, VoiceOver, Reduce Motion | task 27.1 to 27.4 (all open), Q17, Q18 | extend 27 to the stage 2 to 4 screens; do not duplicate it |
| Build with a permitted recipe source | REL-02 report, Q7, Q13 | depends on S1-c |
| Test matrix: clean install and update, camera, matching, shopping, offline, sources, privacy | R13, R15, R18, task 26.3, 28.1 (open), Q20, Q21, Q28 | NEW plan and run records |
| Icon, screenshots, support/privacy URL, review note | `PrivacyInfo.xcprivacy` is a template file; no icon art, no URL | NEW |
| Physical iPhone run recorded separately | 0.2, 0.4, 28.1 (open), Q24 | one record, not mixed with Jest or simulator |

## 3. Proposed section for `tasks.md` (paste at the end of Part C, before "## Notes")

```markdown
---

## Roadmap stages 2–5 (planned, not started)

Added 2026-12-09 as a plan. Nothing here is implemented or verified. Existing tasks are not renumbered or changed. Stage 1 has no task numbers; it is referenced as `S1`:
- S1 Stage 1 (in progress): real catalog and verifiable matching. S1-a admitted local catalog (or another permitted source) behind `RecipeProviderAdapter`. S1-b verifiable matching (line states, groups). S1-c owner decision on the release recipe source (TheMealDB supporter key, Wikibooks CC BY-SA, own authored set, or no store release).
- "Spec first" means the requirement and design text must be written and approved by the author before the task starts (the lists are in the roadmap report `.kiro/reports/roadmap-stages-2-5-plan.md`, section 4).
- Budget rule for every task below: no paid API, no server, no telephony. A dependency install needs the author's approval.

### Stage 2 — Adding products

- [ ] 43. Spec first: requirements and design for produce recognition and the add-by-name flow
  - Goal: write R29 (produce recognition) and the design section; decide the on-device route and the abstain rules before code.
  - Depends on: 9.1, 10.1, 11.1 (done), Q23 (library photo, open).
  - Spec first: this task is the spec.
  - Evidence level: document review by the author.
  - Open decisions: model route (Apple built-in image classification, or a Core ML model with a licence), model size, whether a dependency or a bundled model file is allowed.

- [ ] 44. Camera denied: manual entry stays available (audit and fix)
  - Goal: with camera permission denied or restricted, Add and Cook scan show a clear recovery and a working manual path; no dead end.
  - Depends on: 34.1, 9.2, 21.
  - Spec first: no (R21, ST06 exist).
  - Evidence level: Jest + Simulator (permission reset with `simctl privacy`); the real denial dialog is Physical iPhone.
  - Open decisions: none.

- [ ] 45. Produce recognition feasibility: route, licence, size, speed
  - Goal: try the chosen on-device route on still photos on the Mac and simulator; record model licence, bundle size and time per image. No image leaves the device.
  - Depends on: 43, owner decision on the model route.
  - Spec first: yes, 43.
  - Evidence level: Mac and Simulator for the record; speed on a phone is Physical iPhone only and stays "unmeasured" until run.
  - Open decisions: model licence; whether a pretrained model is accepted; dependency approval; confirm no cloud option (cloud needs consent and is outside the EUR 0 rule).

- [ ] 46. Produce test protocol and photo set (white cabbage first)
  - Goal: write the protocol and run it. At least: several angles (whole, cut, in a bag, on a shelf), lighting (daylight, fridge light, dim, glare), backgrounds, and look-alikes (green cabbage, savoy, Chinese cabbage, iceberg lettuce, cauliflower, kohlrabi). Record per photo: true label, first choice, confidence, top-3. Report first-choice accuracy, top-3 accuracy, and every confident-wrong case separately. Do not publish a single accuracy number without the count.
  - Depends on: 45.
  - Spec first: protocol is in 43.
  - Evidence level: Mac or Simulator for photos taken earlier; Physical iPhone for photos taken in the app and recognised on the phone (record the raw output).
  - Open decisions: minimum photos per class; accepted rate of confident-wrong results; photos stay private and git-ignored (as the OCR samples).

- [ ] 47. ProduceRecognizer interface, fake, and abstain rule
  - Goal: a `ProduceRecognizer` behind an interface (like `TextRecognizer`), a fake for Jest, thresholds taken from 46, and an abstain result when the top choice is weak or the top two are close. Never writes to the inventory.
  - Depends on: 46, 38.1 pattern, `scanGuard` (extend it).
  - Spec first: yes, 43.
  - Evidence level: Jest. Native part: Simulator.
  - Open decisions: thresholds (owner reviews the 46 numbers).

- [ ] 48. Name-first confirm flow with choices and manual fallback
  - Goal: after a produce photo show up to three named choices plus "Something else" (manual entry). An unclear frame shows the choices and manual entry, never a silent first guess. The user confirms the name; quantity and date are entered afterwards, in separate fields. Unknown date stays allowed.
  - Depends on: 47, 11.1 (S04), 44.
  - Spec first: yes, 43.
  - Evidence level: Jest + Simulator (temporary driver for taps, labelled as such).
  - Open decisions: English display names for produce; whether the name field is prefilled from the first choice (proposal: not prefilled, shown as a chip, in line with the OCR name rule).

- [ ] 49. Checkpoint — Stage 2 complete
  - Goal: the author runs Add by photo (packaging and produce), manual add, and camera-denied on the iPhone; the run is recorded in a separate file.
  - Depends on: 44, 46, 48, 0.4, 37.3.
  - Evidence level: Physical iPhone. Report "author-reported" unless the output is captured.

### Stage 3 — Seasonality and shopping

- [ ] 50. Spec first: requirements and design for seasonality, shopping list and prices
  - Goal: write R30 (seasonality), R31 (shopping list), R32 (prices) and the design sections.
  - Depends on: S1-b.
  - Evidence level: document review by the author.
  - Open decisions: see 51, 54, 56.

- [ ] 51. Seasonal reference data for Austria (versioned, with sources)
  - Goal: a versioned data file: region, product name, months, source, source URL, retrieved date, licence, version. Austria first. Unknown product or region gives no entry.
  - Depends on: 50, owner decision on the data source.
  - Spec first: yes, 50.
  - Evidence level: Jest (schema and a test that every entry has a source). Data accuracy is a document review, not a test.
  - Open decisions: which source (a public Austrian agency calendar or a similar publication) and whether its licence allows bundling; who reviews the months. UNKNOWN: no source has been checked.

- [ ] 52. Region setting (manual, no geolocation)
  - Goal: a region choice in Settings stored in `UserPreferences`, default "not set". No location permission, no network call.
  - Depends on: 25.1 (Settings first version, open), 3.1.
  - Spec first: yes, 50.
  - Evidence level: Jest + Simulator.
  - Open decisions: wording; list of regions at first release (only Austria).

- [ ] 53. Seasonal label and boost after base filtering
  - Goal: show "In season in Austria" only when the region has data for that product and month. A region without data shows no label. The boost is a ranking key applied only to recipes that already pass N, allergies and expired-use-by; a Jest test proves the set of passing recipes is identical with and without the boost.
  - Depends on: 51, 52, S1-b, 14.3 (matching, done).
  - Spec first: yes, 50.
  - Evidence level: Jest + Simulator.
  - Open decisions: how the boost orders against "more selected products used" (proposal: after missing count, before input order); how a recipe is called seasonal (all produce lines, or at least one).

- [ ] 54. Shopping list domain and storage
  - Goal: items from confirmed shortages only: need 50 g, have 20 g, list 30 g. For an alternative group the user picks one option before it enters the list. A line with an unknown measure is listed as "amount unknown" and keeps the source line text. Same product from two recipes is merged only inside one unit family. Storage: a new table in a schema v3 migration with backup and a migration test.
  - Depends on: S1-a, S1-b, 14.3, 2.2, 32.1 (migration pattern), 50.
  - Spec first: yes, 50.
  - Evidence level: Jest (fake database) + Simulator (real SQLite, v2 to v3 migration with a hand-made file).
  - Open decisions: what "confirmed" means (proposal: the user taps "Add to shopping list" on S08 and sees each line first); pantry staples (proposal: not listed unless the pantry toggle is off); whether the list survives cooking.

- [ ] 55. Shopping list screen and entry points
  - Goal: a list screen reachable from S08 and from the Cook tab, with check-off and remove, loading, empty and error states. No fourth bottom tab unless the author agrees.
  - Depends on: 54.
  - Spec first: yes, 50 (and `docs/SCREENS.md` needs a new screen id, e.g. S15, plus a low-fidelity layout for review).
  - Evidence level: Jest + Simulator; VoiceOver and large text are Physical iPhone or open.
  - Open decisions: place in navigation.

- [ ] 56. Prices v1: manual, per package or per unit
  - Goal: the user types a price per package (with package size) or per unit for a product. Show two numbers separately: cost of the needed quantity (30 g of a 500 g pack at 2.00 EUR is 0.12 EUR) and the total to pay for whole packages (1 pack, 2.00 EUR). Unknown unit family, missing price or missing package size shows "No price". Currency: EUR only at first.
  - Depends on: 54, 55, 50.
  - Spec first: yes, 50.
  - Evidence level: Jest (calculation, rounding up to whole packages) + Simulator.
  - Open decisions: currency and rounding display; whether prices are stored per product name or per lot.

- [ ] 57. Research: nearby-store prices (no build)
  - Goal: a written report for one region and one store chain: is there a data source with permission to use it in an app (not scraping), the store, price date, package size, coverage of our ingredient names, update frequency, licence. Without a source that passes, the app shows "No price".
  - Depends on: 50.
  - Spec first: no.
  - Evidence level: document (live pages read with dates, as in REL-02). No code.
  - Open decisions: region; whether an open-data feed counts; budget stays EUR 0, so any paid or key-gated API is excluded unless the owner decides.

- [ ] 58. Checkpoint — Stage 3 complete
  - Goal: seasonal label, boost, shopping list and manual prices work in Jest and on the simulator; the owner checks the list and prices on the iPhone.
  - Depends on: 53, 55, 56, 57.
  - Evidence level: Jest + Simulator; Physical iPhone recorded separately.

### Stage 4 — Calories and cooking mode

- [ ] 59. Spec first: requirements and design for calories and cooking mode
  - Goal: write R33 (calorie estimate) and R34 (cooking mode extensions), and mark R20 as the base. Define wording: "about", the data source label, raw or cooked, and the "cannot calculate" texts.
  - Depends on: S1-a, 20.1, 29.1 (optional, open).
  - Evidence level: document review by the author.

- [ ] 60. Nutrition data source decision
  - Goal: pick one source with a licence that allows bundling a subset in the app, with attribution text. Record name, version, licence, fields (kcal per 100 g, edible portion, raw or cooked state).
  - Depends on: 59.
  - Spec first: no (this is the decision for 61).
  - Evidence level: document (pages read with dates).
  - Open decisions: the source. Candidates are not checked and are named only as leads: USDA FoodData Central, Open Food Facts, an Austrian or German national food composition table. Licence, share-alike effects and size are UNKNOWN. No paid source.

- [ ] 61. Reviewed ingredient mapping table
  - Goal: a reviewed mapping from normalized ingredient names (catalog and TheMealDB) to nutrition entries, with edible mass factor (peel, core, bones), raw or cooked state, and a review status per row. Unmapped or ambiguous ingredients (for example generic "pepper", "cheese") stay unmapped, never guessed.
  - Depends on: 60, S1-a, `ingredientName.ts`.
  - Spec first: yes, 59.
  - Evidence level: Jest (schema, every row has source and reviewer status). Mapping correctness is human review, state the sample size.
  - Open decisions: who reviews; coverage target before the feature is shown at all.

- [ ] 62. Calorie calculation engine with limits
  - Goal: total kcal for a recipe from mapped lines with comparable units (g, ml with a density only when the mapping gives it). kcal per serving only when servings are known from the source and the data is sufficient. Otherwise show the limit: which lines are unmapped, which have unknown quantity, that servings are unknown. Cooked versus raw: use the state in the mapping; do not apply cooking yield factors unless the source supplies them. Never show 0 for missing data (R20.3).
  - Depends on: 61, 14.3, 59. Uses the servings field, which is null for TheMealDB and for most catalog recipes (14.1 deferred, Q8).
  - Spec first: yes, 59.
  - Evidence level: Jest (including property tests only if `fast-check` is approved, Q14).
  - Open decisions: minimum share of lines mapped to show a number (proposal: all lines of the position set that affect more than a small share, owner decides); whether to reopen servings (Q8, Q9) for the catalog.

- [ ] 63. Show the estimate on S08 with source and limits
  - Goal: a "Calories (approximate)" block on S08 with source label, "about", and the limit text. Extends 29.1 and replaces its provider-only parsing; 29.1 stays as it is.
  - Depends on: 62, 18.1.
  - Spec first: yes, 59.
  - Evidence level: Jest + Simulator. Never a health or diet claim.
  - Open decisions: exact copy.

- [ ] 64. Cooking mode review: one step, Back/Next, large text
  - Goal: check S09 against the stage 4 wording: one step at a time, Back and Next, text that scales to the largest Dynamic Type, long steps scroll, session resume, no mandatory animation. Fix only what fails.
  - Depends on: 20.1, 20.2 (done), 27.2.
  - Spec first: yes, 59 (R34 only states what exists today plus the large-text check).
  - Evidence level: Jest + Simulator at the largest accessibility size; reading comfort on the phone is Physical iPhone.
  - Open decisions: none.

- [ ] 65. Step photos with author and licence
  - Goal: an optional photo per step in the recipe type, shown only on its own step, with author, licence and source URL kept next to it and shown on a credits line. A step without a licence record shows no photo. Steps must read correctly with no photo.
  - Depends on: S1-a (catalog schema must carry per-step images), 64, 59.
  - Spec first: yes, 59 (and a design change to the recipe type and the catalog package schema).
  - Evidence level: Jest + Simulator.
  - Open decisions: which sources have step photos at all (UNKNOWN: DATA-06 reports recipe photos only, 535 with metadata, 398 with issues); whether photos are stored offline (licence dependent, as in REL-02).

- [ ] 66. Checkpoint — Stage 4 complete
  - Depends on: 63, 64, 65.
  - Evidence level: Jest + Simulator; Physical iPhone recorded separately.

### Stage 5 — Design and App Store preparation

- [ ] 67. Spec first: release readiness requirements
  - Goal: write R35 (sources and attribution screen), R36 (privacy and data), R37 (release test matrix). Add the sources screen to `docs/SCREENS.md`.
  - Depends on: S1-c.
  - Evidence level: document review by the author.

- [ ] 68. Design pass on working screens
  - Goal: keep the watercolour art and both themes; reduce decoration on dense screens (S04, S07, S08, S09, S10, shopping list). Production assets replace the interim art, with generation prompts kept. Source art is checked at 3x resolution.
  - Depends on: 22.1, 25.1, 7.3, 55, 63, 65, Q19, Q25, Q27.
  - Spec first: no (steering `design.md` and `docs/DESIGN.md` apply); new screens need low-fidelity layouts first.
  - Evidence level: Simulator screenshots; sharpness on the phone is Physical iPhone.
  - Open decisions: who produces the final art; licence of any font (Georgia stand-in).

- [ ] 69. Accessibility pass on all stage 2 to 4 screens
  - Goal: contrast, Dynamic Type at the largest sizes, VoiceOver and Reduce Motion. Fold into 27.1 to 27.4; no second parallel pass. Fix the success text colour before its first use (3.82:1 today) and measure the notice and warning colours (Q17, Q18).
  - Depends on: 27.1, 27.2, 27.3, 68.
  - Evidence level: Jest (contrast script) + Simulator; VoiceOver order and Reduce Motion smoothness are Physical iPhone only.

- [ ] 70. Release recipe source, sources screen and attribution
  - Goal: ship with the permitted source chosen in S1-c. Build the sources screen: source name, licence, link, attribution per recipe, changes made, and the statement that the app never says a recipe is allergy-safe. Remove the TheMealDB test-key path from a release build if it is not the chosen source.
  - Depends on: S1-a, S1-c, 67, Q7, Q13.
  - Spec first: yes, 67.
  - Evidence level: Jest + Simulator (offline attribution visible); legal reading is the owner's.
  - Open decisions: TheMealDB supporter key (GBP 10, outside the budget, needs the provider's written answer) versus Wikibooks CC BY-SA (share-alike on adapted text) versus own authored set versus no store release. UNKNOWN: whether a CC BY-SA adapted catalog bundled in a closed app is acceptable.

- [ ] 71. Privacy and data declarations
  - Goal: a privacy policy and a support page at public URLs, `PrivacyInfo.xcprivacy` filled to match the real behaviour, the empty `NSLocationWhenInUseUsageDescription` removed (Q21), camera text kept. Statement: data stays on the phone; no account; images are not sent anywhere (check that stays true after stage 2).
  - Depends on: 67, 52 (no geolocation), 45 (on-device only).
  - Spec first: yes, 67.
  - Evidence level: Jest (a test that no analytics or network call exists outside the recipe adapter) + document. App Store privacy answers are the owner's.
  - Open decisions: where the URLs are hosted at EUR 0; the owner's name and contact in the policy.

- [ ] 72. Release build hygiene
  - Goal: a Release build that runs without Metro (Q28); confirm the dev-only files and screens are absent (Q20, `FeasibilityVisionScreen`, Cook developer buttons); the existing `release-bundle-check-2026-12-06.md` is the starting point.
  - Depends on: 70, 28.1.
  - Evidence level: command output (bundle inspection), then Physical iPhone for the run.
  - Open decisions: signing for a store build needs the paid Apple Developer Program (the only approved payment per the recipe-source report); the owner confirms.

- [ ] 73. Release test matrix
  - Goal: a written matrix and a run record for: clean install; update from the previous build with an existing v2 and v3 database; camera allowed and denied; matching and N; shopping list; offline use (airplane mode: Fridge, Saved, shopping list, cooking); sources screen; privacy texts. Each row says Jest, Simulator or Physical iPhone, and what was not run.
  - Depends on: 26.3, 49, 58, 66, 69, 70, 71, 72.
  - Evidence level: all three, listed per row. Never promote a Simulator result to a device result.

- [ ] 74. Store materials (no publishing)
  - Goal: app icon, screenshots from real app screens (not mock-ups), support URL, privacy URL, a review note (no login, camera use, recipe sources, no medical claims), age rating answers, app description in English.
  - Depends on: 68, 70, 71, 73.
  - Evidence level: document and screenshots. Nothing is submitted, uploaded or published by an agent.
  - Open decisions: icon art; screenshot device sizes; owner approves all copy.

- [ ] 75. Physical iPhone run record (separate file)
  - Goal: the owner or an agent with the device runs the full journey (add, select, recipe, shopping list, cook, confirm) and the camera cases; raw output and photos are saved as one dated record. Author-reported statements stay marked.
  - Depends on: 72, 28.1, 0.2.
  - Evidence level: Physical iPhone only.
  - Open decisions: iPhone 18 availability (unknown).

- [ ] 76. Checkpoint — Stage 5 ready for owner's go/no-go
  - Depends on: 73, 74, 75.
  - Evidence level: review only. Publishing is not part of this plan and needs the owner's explicit approval.
```

## 4. Proposed Task Dependency Graph extension

Add after wave 18 (`28.2`). Wave ids continue from 19. `S1` is the stage 1 block (in progress, no numbers). The graph format stays the same, so the whole JSON of `tasks.md` is replaced by the old waves plus these. Existing waves are not changed. Same caveat as the existing note: it orders work roughly and does not prove it.

```json
{"id": 19, "tasks": ["S1"]},
{"id": 20, "tasks": ["43", "50", "59", "67"]},
{"id": 21, "tasks": ["44", "45", "51", "52", "54", "57", "60"]},
{"id": 22, "tasks": ["46", "53", "55", "61", "70"]},
{"id": 23, "tasks": ["47", "56", "62", "64", "71"]},
{"id": 24, "tasks": ["48", "63", "65", "72", "BARCODE-01"]},
{"id": 25, "tasks": ["49", "58", "66", "68"]},
{"id": 26, "tasks": ["69"]},
{"id": 27, "tasks": ["73"]},
{"id": 28, "tasks": ["74", "75"]},
{"id": 29, "tasks": ["76"]}
```

Notes for the graph: wave 25 holds three stage checkpoints (49, 58, 66), which do not depend on each other. The spec tasks (43, 50, 59, 67) are in wave 20, before every task of their stage that says "Spec first: yes". Every new task is placed in a wave later than all of its new-task dependencies (checked by hand and by script).

## 5. Specs to write before each stage starts (not written, `requirements.md` and `design.md` untouched)

| Stage | Requirements to write | Design sections to write |
| --- | --- | --- |
| 2 Produce recognition | R29: scope (single produce item, white cabbage first, English names); on-device only, no image leaves the phone; result is a suggestion, never an inventory write until the user confirms; abstain rule and choices list; confident-wrong tracking; camera denied keeps manual entry; name confirmed before quantity and date; no claim of freshness or safety from a photo | `ProduceRecognizer` interface and fake; native module or model packaging; candidate-list UI (S03 and S04 additions); test protocol and result record format in `ReapEat/docs/feasibility/`; `scanGuard` extension; Correctness Property for "recognition never writes" |
| 3 Seasonality | R30: manual region, default unset, no geolocation; seasonal label only with sourced data; versioned reference with source, licence and retrieved date; no label without data; boost only after N, allergy and expiry filtering and never changes the passing set | Data file schema and version field; ranking key order in `recipeMatching.ts`; Settings region row; sources text for the reference |
| 3 Shopping list | R31: list only from user-confirmed shortages; need, have, list quantities; merge rules per unit family; one choice per alternative group; unknown measure shown as unknown; list survives restart; no auto-purchase | Table and schema v3 migration; list screen S15 layout; entry points; interaction with pantry toggle; states (empty, error) |
| 3 Prices | R32: manual prices per package or per unit; cost of needed quantity and total for whole packages shown separately; "No price" when missing or not comparable; nearby-store prices only after the research item and a permitted source; prices never block a recipe | Price table; calculation rules and rounding; copy; research-record template for task 57 |
| 4 Calories | R33 (extends R20): about-values only, from reviewed mappings, edible mass, source label, raw versus cooked; per serving only with known servings and sufficient data; otherwise the limit text; absent is never zero; no health or diet claim | Mapping table schema and review status; engine and limit codes; S08 block; licence and attribution of the nutrition source |
| 4 Cooking mode | R34 (extends R9): one step, Back and Next, large text up to the largest Dynamic Type, step photo only on its own step with author and licence kept, steps readable without photos | Step image field in recipe type and catalog package; S09 credits line; resume behaviour |
| 5 Release | R35 sources and attribution screen; R36 privacy and data declarations; R37 release test matrix and evidence separation; "no publishing without the owner's approval" | Sources screen S16 (sketch); privacy manifest mapping; Release build checklist; store-material list |

Also needed: new screen ids (S15 shopping list, S16 sources) in `docs/SCREENS.md` and `design.md`, and new open questions Q30 onward in `requirements.md` for the decisions in section 6.

## 6. Open owner decisions

1. Recipe source for the store build (S1-c): TheMealDB supporter key (GBP 10, outside the approved budget, provider's pages contradict each other, written answer not yet requested), Wikibooks CC BY-SA 4.0 catalog (share-alike and attribution), own authored set, or no store release. Q7, Q13.
2. Paid Apple Developer Program for store signing: the only payment named as approved in `recipe-source-decision-2026-12-02.md`; confirm it still stands.
3. Produce model route and licence; bundle size limit; dependency approval for any package (task 45).
4. Acceptable confident-wrong rate and minimum photo count for the produce test (task 46).
5. Seasonal data source for Austria and who reviews it (task 51). No source has been checked.
6. Meaning of "confirmed shortage" and whether the shopping list is a new tab or a screen from S08 (tasks 54, 55).
7. Currency, rounding and whether prices attach to a product name or a lot (task 56).
8. Region, store and data source for nearby prices, or a decision to drop it for v1 (task 57).
9. Nutrition data source and its licence; who reviews the mapping; minimum mapping coverage (tasks 60, 61, 62).
10. Reopen servings (Q8, Q9) so that kcal per serving can exist, or accept "per serving not available" for most recipes (task 62).
11. Source of step photos; offline storage of images (task 65).
12. Final art producer and font licence (Q19, Q25, tasks 68).
13. Hosting for privacy and support pages at EUR 0; the contact name (task 71).
14. Existing open items that block this roadmap: Q3, Q12, Q14 (`fast-check`), Q16 (German names against English search), Q23 (library photo), Q24 and tasks 0.4, 37.3 (on-phone OCR output).

## 7. Validation

`tasks.md` was not modified, so its format was not re-validated in this run. The graph JSON in section 4 was checked only for syntax (see the run result in the final message). Spec validation tools were not available to this agent.

## 8. Security, accounts, payment and calls (planned, not started; added by SEC-01, 2026-12-11)

Planning only. No integration, no network to third-party services, no spending, no signing change and no publishing is part of these tasks until the owner approves each one. Each task follows `.kiro/skills/reap-eat-security/SKILL.md` and `.kiro/steering/security.md`. Findings that come first are in `sec-01-security-audit-2026-12-11.md`.

| ID | Task | Acceptance (tests first) | Needs |
| --- | --- | --- | --- |
| SEC-02 | Fix pass on product code: delete temporary photos (S1), https-only provider links (S2), plist cleanup and Debug-only microphone and speech texts (S3, S4) | Jest for delete paths (done, cancel, back, error) and for `isWebURL`; Release archive plist check; Cook with this tests still pass | Phone for the temp-file check |
| SEC-03 | Safe local storage and deletion: list every stored field, set the SQLite file protection class, decide on backup exclusion, add "delete all my data" and a path for clearing data on sign-out | Jest: deletion leaves no rows or keys; simulator: relaunch shows an empty fridge; document what iCloud backup holds | Owner decision on backup |
| SEC-04 | Dependency hygiene: run the lockfile check from the SEC-01 report, then one `npm audit` with approval, remove unused template packages, write a short upgrade policy | Report with versions and results; no package added without a recorded reason | Approval for the registry call |
| SEC-05 | Sync and sign-in design (Supabase): data list per table, token storage in the Keychain, never in AsyncStorage, local data cleared on account switch | Written design with threat notes; unit tests for the token store and the clear-on-switch rule | Owner decision on provider and region |
| SEC-06 | Two-account isolation with row level security: policies for every table, a test project with two users | Automated test: user A cannot select, update or delete user B rows; anonymous access denied; policies reviewed before any data is uploaded | Supabase project, approval |
| SEC-07 | Purchases: StoreKit or RevenueCat. Verify entitlements on a server, not from a client flag; restore purchases; refund and expiry handling; sandbox accounts | Sandbox test matrix (buy, restore, expire, refund, offline); the app never grants access from local state alone | Apple Developer Program, store setup, approval of costs |
| SEC-08 | Future calls (Twilio): validate `X-Twilio-Signature` on every webhook and on the WebSocket handshake, keep credentials on the server, per-number and per-day limits, a spending cap, explicit "Call me" consent, number verification, no recordings, delete the sent shopping list when the call ends | Unit tests with known signatures (valid, wrong, missing); limit tests; one live call only after owner approval | Twilio account, approval of costs |
| SEC-09 | Import safety for recipes and catalogs from files or links: size limit, schema validation, text only, https links only, no paths from input | Jest with oversized, malformed and hostile samples | None |
| SEC-10 | Privacy answers and manifest: write the data list (recipe source, later sync, purchases, calls), update `PrivacyInfo.xcprivacy` and the store privacy answers with the owner | Reviewed list; manifest matches real behaviour | Owner and legal wording |

Order: SEC-02, SEC-04, SEC-03, SEC-10 can run now without any new service. SEC-05 to SEC-08 wait for the owner's decisions on accounts, payment and calls, and each needs its own written data list first.

## 9. BARCODE-01: barcode lookup for packaged sauces and pastes (planned, not started; added 2026-12-13)

Plan only. No code, no network call and no spending in this step. The task text is in `tasks.md` under Stage 2 (BARCODE-01), placed in graph wave 24 because it needs task 44 (wave 21), 70 (wave 22) and 71 (wave 23). `requirements.md` lists "Barcode lookup and product databases" as out of scope, so the first step is a spec change approved by the author.

**Flow (iOS).** Scan the EAN-13, EAN-8, UPC-A or UPC-E code of one sauce or paste → one HTTPS request to Open Food Facts API v2 for that code, asking only for the fields below → an editable draft in the existing `ProductDraftForm` → the user confirms the quantity and the expiry date from the package → save through the existing confirm path. The lookup fills only fields that the response has. Nothing is stored before the user confirms.

**Draft fields.** Name, brand, ingredients, kcal, protein, fat and carbohydrates per 100 g, allergen information. An empty or missing allergen field shows "Allergen information incomplete". A filled field is shown as "from Open Food Facts" and never as allergen-free or safe. Quantity and expiry date always come from the user; the database `quantity` is at most a hint.

**Privacy.** Only the code leaves the phone. No photo, device id, fridge content or user data is sent. The photo stays local and is released by the SEC-02A rules. The request has no cookies or account. The new destination goes into the privacy list (SEC-10, task 71).

**Fallback.** Not found, offline, timeout, HTTP 429, any other error, a malformed response or missing fields: the existing OCR draft and manual entry stay available, with what the user already has kept. No automatic retry loop; at most one user-started retry. The response is validated like an import (SEC-09): size limit, types, text only, no links opened.

**Before integration (blocking, read live and record with dates).** The current API v2 terms and product endpoint, the required User-Agent format (app name, version, contact), the read rate limits, whether an app may call it directly, and the licences: ODbL for the database, DbCL for content, the image licence, and the attribution text and its place in the app. The values known from memory (custom User-Agent expected; a per-minute limit on product reads; ODbL and DbCL) were NOT checked in this step and must not be used as facts.

**Pilot.** 20 packages (sauces and pastes) from Austrian shops. Per package record: code, the scan result on the iPhone, found or not, each field present or not, and agreement with the label per field (same, minor difference, wrong). Report counts per field and the not-found list. Label photos stay private and git-ignored. Needs the author's approval for the network calls and a Physical iPhone.

**Evidence.** Terms and pilot: documents with dates. Parser, field mapping, the allergen text and every fallback: Jest with synthetic recorded responses (no real product data in fixtures unless its licence is recorded). Scan and live lookup: Physical iPhone only.

**Open decisions.** A third-party network call in the release build (the app today calls only the recipe source); the scan route (Vision barcode detection on the captured still photo, without a new dependency, or a live scanner); timeout value; German ingredient text against English recipe names (Q16).
