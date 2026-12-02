# How Kiro was used in Reap & Eat

- The Kiro desktop app (the Kiro IDE) was used for the whole project: specs, steering, skills, custom agents, sub-agent delegation, workflows and a hook all live in `.kiro/` at the repository root.
- The app is Reap & Eat, an iOS cooking app (React Native + TypeScript) that turns the food a student already has into a cooking plan and puts products with a close date first.
- This file states what was done with Kiro, where the files are, and which statements could not be verified from the repository. Statements marked UNVERIFIED are the author's account or an inference, not something a file proves.

## Built with Kiro

Reap & Eat was built in the Kiro desktop app (the Kiro IDE). The project uses Kiro specs (requirements, design and tasks), steering files, agent skills, three custom agents, sub-agent delegation, two workflow recipes and one hook, all under `.kiro/`. Sections 2 and 3 say what each part contains and how far it was verified; the workflows and the hook were not observed running in the IDE.

## For judges: 60-second tour

1. [README.md](README.md): what the app does, evidence levels, known limits, a short "Built with" section.
2. [KIRO-USAGE.md](KIRO-USAGE.md) (this file): which Kiro features were used, where their files are, what is UNVERIFIED.
3. [KIRO-HANDOFF.md](KIRO-HANDOFF.md): current state per area, decisions, open issues, how the Kiro configuration is meant to be used.
4. [.kiro/specs/reap-eat-ios-app/](.kiro/specs/reap-eat-ios-app/): `requirements.md`, `design.md`, `tasks.md` (status notes and an evidence level on every task).
5. [.kiro/steering/](.kiro/steering/): product, tech, structure, design and recipe-rules steering (also `.kiro/skills/`, `.kiro/agents/`, `.kiro/workflows/`, `.kiro/hooks/`).
6. [.kiro/reports/](.kiro/reports/): review reports and 15 screenshot folders, each with a README that says how the shots were taken.

Checked against the repository on 2026-12-02 (working tree). Counts below were made by reading or counting files in this repository. Commit history: see section 7 and `git log`.

## 1. Built with

| Part | What | Version or source |
| --- | --- | --- |
| Kiro | Kiro desktop app (IDE): specs, steering, skills (agent skills), custom agents, sub-agents, workflows, hooks | `.kiro/` (version of the IDE: UNVERIFIED, not recorded in the repository) |
| App framework | React Native, React | 0.88.1, 19.3.0 (`ReapEat/package.json`, exact) |
| Language | TypeScript | `^6.0.3` in `package.json`, 6.0.3 installed |
| Local database | react-native-sqlite-storage | 6.0.1 |
| Preferences | @react-native-async-storage/async-storage | 3.1.1 |
| Navigation | @react-navigation/native, bottom-tabs, stack | 7.5.1, 7.21.0, 7.12.1 (with react-native-screens 4.30.1, react-native-safe-area-context 5.11.1, react-native-gesture-handler 3.5.0) |
| Camera | react-native-vision-camera (with react-native-nitro-modules) | 4.7.3 (0.37.2) |
| Text recognition | Apple Vision (`VNRecognizeTextRequest`) through the app's own Swift module | `ReapEat/ios/ReapEat/TextRecognizerModule.swift` and `.m` |
| Recipes | TheMealDB public API, called through axios | axios 1.21.0 |
| IDs | uuid, react-native-get-random-values | 11.1.0, 2.1.0 |
| Tests | Jest, @testing-library/react-native | 29.7.0, 12.9.0 installed (`^` ranges in `package.json`) |
| Lint and format | ESLint, Prettier | 8.57.1, 2.8.8 |
| Also installed, unused template leftovers | @react-native-community/masked-view, @react-native/new-app-screen | 0.1.11, 0.88.1 |

Runtime dependencies are pinned exactly. Several dev dependencies use `^` ranges (`jest`, `typescript`, `@testing-library/react-native`, `eslint`, and others).

## 2. Kiro features used

### 2.1 Specs (requirements-first)

Location: `.kiro/specs/reap-eat-ios-app/`. `.config.kiro` records `"workflowType": "requirements-first"` and `"specType": "feature"`. Files: `requirements.md` (664 lines), `design.md` (1535 lines), `tasks.md` (906 lines), `tasks.meta.json` (167 lines). Line counts as of the documentation pass of 2026-12-02.

**requirements.md**
- 28 requirements. Requirements 1 to 18 are labelled MANDATORY, 19 (YouTube or Instagram import) and 20 (nutrition) are labelled OPTIONAL. Requirements 21 to 28 were added on 2026-11-22 for the camera flow and Cook scan.
- 178 numbered acceptance criteria. 172 start with an EARS keyword: WHEN (78), THE (54), IF (28), WHERE (8), WHILE (4). The other 6 are two "BEFORE implementing ..." feasibility criteria in requirement 17 and four "FOR ALL ..." property criteria (round trip, agreement, metamorphic) in requirements 22, 23, 26 and 27.
- A glossary of 33 terms, an Introduction, and an "Out of Scope" list.
- Decisions B1 to B11 under "Decisions and Resolved Questions". B1 to B8 were answered by the author and checked against current sources on 6 November 2026; B9 to B11 were added on 2026-11-22.
- An open-questions table Q1 to Q29 (29 rows) with status and "needed before". UNKNOWN is used where nobody checked.
- Later requirements end with an "Evidence reachable" line (Jest, Simulator, Physical iPhone only).

**design.md**
- Overview, Architecture (stack decision, an ASCII component diagram, no Mermaid), Components and Interfaces (InventoryService, RecipeMatchingService, Date_Rules_Module, TextRecognizer, DateParser, ProductMatcher, RecognitionAdapter, RecipeProviderAdapter, PersistenceStore, ThemeEngine), Data Models (Ingredient, SQLite migration, Recipe, RecipeMatchResult, UserPreferences, CookingSession).
- Low-fidelity layouts for screens S01 to S13 and the lot-picker bottom sheet S14, cross-screen states ST01 to ST07, proposed design tokens (day and night), typography and ghost poses.
- 23 Correctness Properties (for example Property 11 "Deduction is exact and applied exactly once", Property 18 "Date format and parse round-trip", Property 21 "Scanning and selecting never change stock"), then Error Handling and Testing Strategy including evidence levels per check.
- Property-based tests are specified but not written: `fast-check` is not installed (open question Q14, needs the author's approval). `pbtResults` in `tasks.meta.json` is `{}`.

**tasks.md**
- 43 top-level tasks in five sections: Phase 0 (setup and feasibility, 2 tasks), Phase 1 (foundation, 5), Part A without camera (18), Part B camera and recognition (9), Part C remaining screens, polish and release (9). Part A, B and C were introduced in the update of 2026-11-22 ("small finished parts").
- Statuses on 2026-12-02 after the Saved recipes update (counted in the file): top-level 21 `[x]`, 1 `[-]` (task 0), 21 `[ ]`. Sub-tasks: 40 `[x]`, 1 `[-]`, 54 `[ ]`. 37 sub-tasks are optional (`*`), mostly property tests.
- 87 "Evidence level" lines, one per leaf task, plus dated "Status" notes under tasks. A task is marked done only at the evidence level its note states.
- A Task Dependency Graph (JSON): 19 waves, 93 task ids. A note in the file says it was repaired mechanically on 2026-12-02 (checkpoint tasks added) and that the old order was loose, so the graph orders work roughly and does not prove it.
- `validate_spec_format` was run on the three documents in the documentation pass of 2026-12-02 (after the edits described here) and reported "No format issues found" for `tasks.md`, `requirements.md` and `design.md`. An earlier run the same day is stated in `KIRO-HANDOFF.md` (task-status section); its output was not stored.

**Execution history (`tasks.meta.json`)**
- It records 14 task keys (tasks 0, 0.1 to 0.5, 2, 2.1 to 2.3, 3, 3.1, 4, 4.1) with 27 entries, 3 distinct `executionId` values and 1 `chatSessionId`. The epoch timestamps fall between 2026-11-08 and 2026-11-19.
- Tasks 32 to 41, 15 to 21 and the later fixes do not appear there, although `tasks.md` marks many of them done. How those tasks were executed is therefore not recorded in this file: UNVERIFIED. The dated status notes in `tasks.md`, `KIRO-HANDOFF.md` and `.kiro/reports/` are the record.
- That tasks were run as "spec task execution through an orchestrator and sub-agents" is supported only in part: `tasks.meta.json` shows spec-task executions, and `ReapEat/docs/feasibility/vision-ocr-result.md` line 96 mentions "the orchestrator". A full record of which sub-agent did which task is UNVERIFIED.

**Changes made to the specs while the project ran** (from the dated notes in the documents)

| Date | Change |
| --- | --- |
| 2026-11-06 | Product decisions and approved visual direction written (`docs/PRODUCT.md`, `docs/DESIGN.md`). Decisions B1 to B8 checked against current sources. TheMealDB feasibility test (task 0.5) |
| 2026-11-10 | The author replaced the iPhone XR with an iPhone 17 (author-reported). iOS 18 became a compatibility margin (requirements B3) |
| 2026-11-19 | Status correction: B1 changed from "RESOLVED" to "SELECTED, FEASIBILITY PENDING" because no OCR record existed. Task 0 set back to in progress. Author decisions: near-date ghost for Use by within 2 days and Best before within 3 days (B7), costumed ghost above the card, a passed date keeps the ghost and shows "Date has passed" |
| 2026-11-22 | Spec update from the confirmed flow (`docs/CONFIRMED-FLOW-2026-11-22.md`): requirements 21 to 28, decisions B9 to B11, tasks 32 to 41, Parts A, B, C. Expiry date and manufacture date become separate (B9, the wording "packaging date" retired). Passed use-by lots are excluded from matching (B10). Camera scope: one packaged product per scan, ghost on the captured photo (B11). Native text recognition needed because VisionCamera 4.7.3 has none |
| 2026-11-26 | Author decision: no servings, no cooking time, no portion scaling in this version (task 14.1 deferred, Q8 and Q9 deferred). S07 caps kept (3 names, 10 recipes). `react-native-get-random-values` installed with the author's approval |
| 2026-11-30 | Note that no React Native versus Expo comparison exists and Expo Go cannot run the app (Q22). Status sync |
| 2026-12-01 | Name-prefill rule changed after the cookie-box finding (section 5) |
| 2026-12-02 | Status sync, open questions Q24 to Q28 added, batching clarified ("Check more recipes": 10 per tap, 60 total), dependency graph repaired |
| 2026-12-02 (later) | Saved recipes (task 23) marked done at Jest + Simulator. Fridge header redesign and the "Follow my iPhone's light or dark setting" switch written into requirements R12, R14 and R16, `design.md` S02, S11 and S12, and tasks 7.3 and 25.1. Q27 changed (header art cropped), Q29 added (status bar text colour). Note "Q1 to Q15" in `tasks.md` corrected |

### 2.2 Steering

Location: `.kiro/steering/` (five files). Inclusion modes are from the front matter.

| File | Inclusion | Purpose |
| --- | --- | --- |
| `product.md` | `always` | Audience, platform, no registration, EUR 0 budget, "a date or a recognised photo never proves food is safe; never call a recipe allergy-safe" |
| `tech.md` | `always` | Exact stack and versions, commands, native iOS files, what was and was not verified on which device. Defines UNKNOWN and AUTHOR-REPORTED |
| `structure.md` | `always` | Two roots (repository root and `ReapEat/`), folder layout, conventions (domain logic pure, adapters hide providers) |
| `design.md` | `fileMatch` (`ReapEat/src/screens/**/*`, `ReapEat/src/components/**/*`, `ReapEat/src/theme/**/*`, `ReapEat/App.tsx`) | Approved visual direction, ghost rules, tokens, art and fonts, accessibility rules |
| `recipe-rules.md` | `auto` (loaded when the request matches its description) | Matching order, how N is counted, unknown quantities, pantry staples, allergy rules, search batches, deduction rules |

Examples of rules that changed behaviour (the rule, then where it shows in the project):
- "Never call a result allergy-safe": "Allergens and settings" shows one negated sentence and the text "TheMealDB provides no allergen data so this filter cannot remove any recipe yet"; recipes carry "Allergen info incomplete" (`KIRO-HANDOFF.md`, Settings row).
- "Report unknowns as unknown, do not fill from memory": TheMealDB rate limit, catalogue size and supporter price stay UNKNOWN in the spec instead of being guessed.
- "Never replace a required integration with a simulated success": the sample-photo button in development builds is gated by `__DEV__` and the native constant `isSimulator`, and nothing in the app falls back to a fake recogniser.
- "Count N as distinct missing positions": a shortfall of 2 eggs adds 1 to the missing count, not 2 (recipe-rules.md, example A05).
- "Read colours from `useTheme()`, no literals": contrast is guarded by `ReapEat/src/theme/__tests__/contrast.test.ts` (15 text pairs per theme).

### 2.3 Skills (agent skills)

Location: `.kiro/skills/<name>/SKILL.md`, each with a description that triggers it. Four skills, 11 files in total with references and one script.

| Skill | Encodes |
| --- | --- |
| `reap-eat-mobile` | Work in `ReapEat/`: camera and permissions, SQLite and AsyncStorage, navigation, CocoaPods, Info.plist, Xcode signing; a table of what can be verified in Jest, the simulator or only on a physical iPhone (`references/verification-matrix.md`) |
| `reap-eat-recipes` | Ingredient normalising, units, counting N, pantry staples, allergy filtering with incomplete data, provider adapters, deduction; TheMealDB field mapping and worked examples (`references/themealdb-mapping.md`, `references/worked-examples.md`) |
| `reap-eat-design` | The watercolour day and night kitchen, ghost and costume rules, cards and date pills, loading, empty and error states, accessibility; a review checklist and `scripts/contrast.js` |
| `reap-eat-qa` | User journeys, evidence-based test reports; `references/scenarios.md` and `references/report-template.md` (the template `feature-delivery` uses for its final report) |

How often each skill was activated in the IDE is UNVERIFIED (no log is stored).

### 2.4 Custom agents

Location: `.kiro/agents/*.json`. All three load the steering files, `KIRO-HANDOFF.md` and the four skills, and have tools `read`, `write`, `shell`.

| Agent | May | May not |
| --- | --- | --- |
| `reap-eat-analyst` | Write only under `.kiro/reports/**` and `.kiro/workflow-output/**`. Run `tsc`, lint, Jest, the contrast script, `xcrun devicectl list`, `xcodebuild -version` and `-showsdks`, plus `ls`, `wc`, `head`, `tail`, `grep` | Edit application code, specs or `tasks.md`. Shell deny list: `rm`, `sudo`, `git push`, `npm install` and variants, `yarn`, `pod`, `brew`, `gh`, `curl`, `wget`, `node -e` |
| `reap-eat-builder` | Write under `ReapEat/src`, `ReapEat/__tests__`, `ReapEat/__mocks__`, `ReapEat/docs`, `ReapEat/App.tsx`, and the two output folders. Run `tsc`, lint, Jest, contrast script | Install or remove dependencies, run pod commands, change `package.json`, `Info.plist`, the Podfile or the deployment target, call paid services, publish, update steering or `KIRO-HANDOFF.md`. Must stop and ask the author for any of these. Same shell deny list |
| `reap-eat-reviewer` | Re-run the three checks itself, review against requirements, steering and evidence levels; write only under `.kiro/reports/**` and `.kiro/workflow-output/**` | Edit application code. Same shell deny list. Findings carry severity blocking, important or minor |

The agent prompts say the permission patterns reduce risk but cannot stop every redirect, so the prompt rules still apply. `.kiro/reports/config-review.md` (2026-11-19) found that the earlier patterns were broader than the prose; the current files have narrower allow lists and a `node -e` deny. That the current files are the result of that review is an inference: UNVERIFIED.

### 2.5 Sub-agents and delegation

What the repository shows:
- Implementation was delegated to a builder role bounded by one feature (`reap-eat-builder`, which cannot install packages and must stop and ask).
- Independent review: `.kiro/reports/fridge-navigation-review.md` and `.kiro/reports/discrepancy-verification.md` are written as independent reviews that re-ran `tsc`, lint and Jest themselves ("not taken from the author's summary").
- Evidence and reports: `.kiro/reports/themealdb-result-2026-11-26.md` says it is written there "because the analyst role may write only there or to `.kiro/workflow-output/`".
- Spec documents were written with Kiro's spec workflow (section 2.1). Which sub-agent produced which document: UNVERIFIED.

Cleanup and restore rules: no file in `.kiro/steering/`, `.kiro/skills/` or `.kiro/agents/` contains a rule worded "cleanup is mandatory" or "restore the database". What exists is the practice, recorded in the README of each simulator screenshot folder (for example `screenshots-add-scan-2026-11-30`, `screenshots-cook-scan-2026-11-30`, `screenshots-edit-2026-12-01`, `screenshots-cook-flow-2026-11-26`): a temporary driver or harness was written into `App.tsx`, `App.tsx` was backed up first and restored byte-identical afterwards, the simulator database was backed up and restored (a `.dump` diff before and after is reported as identical), and the driver file was deleted. Whether this was an instruction given to sub-agents in the IDE is UNVERIFIED.

### 2.6 Workflows

Location: `.kiro/workflows/`. Two recipes, both authored and checked by hand and by the review in `.kiro/reports/config-review.md`.

- `project-review.workflow.json`: four steps (analyst collects facts, analyst lists discrepancies, reviewer verifies them independently, analyst writes `.kiro/reports/project-review-latest.md`). Research only.
- `feature-delivery.workflow.json`: plan (analyst, the author approves), then a repeat loop of at most 3 iterations (builder implements; `semantic_reviewer` and `reap-eat-reviewer` review in parallel; analyst decides and writes `review-status.json`), then a final report. It pauses at the plan and when the loop limit is reached.

**Neither workflow was run through the Kiro runtime.** Evidence: `.kiro/workflow-output/` holds only `.gitkeep`, and neither `project-review-latest.md` nor `feature-delivery-latest.md` exists. `KIRO-HANDOFF.md` says the same and adds that workflows are opt-in (`kiroAgent.workflows.enabled`) and that `validate_workflow` should be run before the first run. A run of `validate_workflow` is not recorded: UNVERIFIED. The reports `discrepancy-verification.md` and `config-review.md` were produced by the same analyst and reviewer roles by hand (not by the workflow engine).

`feature-delivery` uses an agent named `semantic_reviewer` that is not defined in `.kiro/agents/` (review item 1 of `config-review.md`). Whether the IDE provides it as a built-in sub-agent is UNVERIFIED from the repository.

### 2.7 Hooks

Location: `.kiro/hooks/typescript-checks-after-task.json` and `.kiro/hooks/scripts/check-typescript.sh`.

- Trigger in the file: `PostTaskExecution`. Action: run the shell script, timeout 300 s.
- The script runs `npx tsc --noEmit`, then `npm run lint`, in `ReapEat/`, only when a `.ts` or `.tsx` file (or `App.tsx`, `tsconfig.json`, `.eslintrc.js`, `package.json`) is newer than the stamp `.kiro/hooks/.last-typescript-check`. It prints a skip message when nothing changed, exits 1 when a check fails, and writes the stamp on success. The stamp is git-ignored (`.gitignore` line 5).
- `KIRO-HANDOFF.md` says the script was tested by hand (pass, skip, fail, recover).
- UNVERIFIED: how the IDE treats the non-zero exit code of this trigger (the handoff says it "has not been observed yet"). Also UNVERIFIED: that the IDE accepts the trigger name `PostTaskExecution` as written in the file, and that the hook ever fired automatically after a task.

### 2.8 Kiro's own tools during the work

| Tool or action | Evidence in the repository | Status |
| --- | --- | --- |
| Fetching provider and platform pages (TheMealDB terms, Apple iOS 27 compatibility page, Expo Go limits) | `themealdb-result.md` (task 0.5, 6 November 2026) lists "Tester: Kiro (automated live fetch)"; requirements B3 cites the Apple page "retrieved on 2026-11-06"; Q7 and Q22 cite the provider's and Expo's own pages | Fetches happened. Which Kiro tool (web search or web fetch) made each: UNVERIFIED |
| Live API checks run through the agent | `ReapEat/scripts/themealdb-check.js`, `.kiro/reports/themealdb-check-output.json` (31 live requests on 2026-11-26) | Evidenced |
| Running `tsc`, ESLint, Jest, `xcodebuild`, `xcrun devicectl`, `simctl`, `sqlite3` through the agent | Exit codes and counts recorded in `tasks.md` notes, `KIRO-HANDOFF.md` and `.kiro/reports/*/README.md` | Evidenced by the reports; the raw tool calls are not stored |
| `validate_spec_format` | `KIRO-HANDOFF.md` task-status section (no issues on 2026-12-02; 7 `dag-missing-task` errors fixed earlier); run again in the documentation pass of 2026-12-02 on all three spec documents (no issues) | Stated in the handoff; the first output was not stored |
| Spec task execution in the IDE ("Start task") | `tasks.meta.json` (section 2.1) | Evidenced for 14 task keys only |
| Workspace Trust dialog | `KIRO-HANDOFF.md` says the folder was in Restricted Mode on 2026-11-06; the screenshot of the dialog is not in the repository (`design/` holds only `approved-day-night.png`) | The mention of a file `design/kiro-trust-request.png` was removed from the handoff and `structure.md` on 2026-12-02. The dialog itself: author's account, UNVERIFIED |
| `prework` and `analyze_requirements` | No trace | UNVERIFIED |

## 3. What Kiro helped build

Levels are those defined in `README.md`. Sources: `README.md` table, `KIRO-HANDOFF.md` state table, task status notes.

| Level | Meaning |
| --- | --- |
| Implemented | The code exists |
| Jest | Automated tests with mocks and in-memory stand-ins; no camera, native recognition, real SQLite file or network |
| Simulator | Ran on the iPhone 17 simulator: real SQLite, real network, real native text recognition on still photos, no camera; most screenshots came from temporary drivers |
| Author-reported | The author ran it on her iPhone 17 and told us; no agent saw the phone |
| Device-verified | An agent observed or captured it on a physical iPhone. Nothing has reached this level |

| Capability | Spec part and tasks | Highest level reached |
| --- | --- | --- |
| Data model, SQLite schema v2 and migration, `InventoryService`, preferences | R13, R22, tasks 2, 3, 32 | Jest and simulator (real writes, v1 to v2 migration). Manual add persisting after relaunch: author-reported |
| Date rules and the near-date ghost (Use by 2 days, Best before 3 days) | R4, R27, task 33, 22.1 (open) | Jest and simulator. One shared module and a guard test |
| Fridge, cards, add, edit, remove by hand, Fridge header (Add, Allergens pill, sun / moon toggle) | R1, R3, R21, tasks 7.1, 12.2, 34 (7.3 open) | Jest and simulator. 12.1 stays open ("Find recipes using this" not built). The header and the status bar scrim are simulator-only; the status bar text colour does not follow the app theme in the simulator (Q29, cause not found) |
| Cook tab selection with N | R24, tasks 35, 16.1 (only the N part) | Jest and simulator |
| Recipe search, results, detail (TheMealDB, 10 per batch, 60 total) | R7, R28, tasks 15, 17, 18, 36 | Jest (recorded responses), live run from the Mac, simulator with the real API. Not run on the phone |
| Cooking steps, usage confirmation, deduction | R9, R10, tasks 20, 21 | Jest and simulator with real SQLite (double confirm left one session row). Not run on the phone |
| Native text recognition (own Swift module) | R2, task 37.1 | Mac and simulator (1.3 to 1.7 s per image on the simulator, not a phone figure). Phone: author-reported scan, output never captured. Task 0.4 and 37.3 stay open |
| Date parser, product matcher, recognition adapter, add by photo, Cook scan, ghost on the photo | R21, R23, R25, R26, tasks 9, 10, 11, 38 to 41 | Jest on recorded real OCR lines and simulator on still photos. Camera permission and scan: author-reported |
| "Allergens and settings" (S12): 14 EU allergens, pantry staples, one "Follow my iPhone's light or dark setting" switch | R6, R16, task 25.1 (open, first version only) | Jest and simulator. The allergen filter cannot remove any TheMealDB recipe yet |
| Light and dark themes (header sun / moon toggle, follow-the-iPhone switch), ghost "costume off" animation | R11, R14, tasks 4, 22 | Jest and simulator (still frames; the toggle was shot through a temporary driver, no real tap). Reduce Motion fallback: Jest only |
| Saved recipes (S11) | R12, task 23 (done) | Jest and simulator with real SQLite (save, relaunch, recompute, remove). Offline behaviour: Jest only. Author-reported OK on the phone after a fix (it had been the only broken tab); no agent saw it |
| Welcome screen, root stack, first-launch routing, "From library", property tests | R1, tasks 5.1, 8, 9.1 part, 2.4, 2.5 | Not built |
| Phone install | R18, tasks 0.2, 0.3 | Author-reported (iPhone 17, Debug build, free provisioning, profile valid until 2026-12-07). Task 0.2 left open for the author. iPhone 18 never tried |

Checks run from `ReapEat/` on 2026-12-02 in the documentation pass (whole working tree): `npx tsc --noEmit` exit 0, `npm run lint` exit 0, `npx jest --no-coverage` 1123 tests in 60 suites passed.

## 4. How the process worked

The loop, as the documents describe it:
1. Spec first: requirement and acceptance criteria in `requirements.md`, layout and properties in `design.md`, a numbered task with an "Evidence level" line in `tasks.md`.
2. Small finished parts: Part A needs no camera and finishes at Jest and simulator; Part B waits for the recognition feasibility record; Part C is polish and release.
3. Implementation by the bounded builder role, with tests.
4. Independent verification: a reviewer role re-runs `tsc`, lint and Jest and reads the files; the analyst role checks specs against code and evidence.
5. Evidence reports: 15 screenshot folders in `.kiro/reports/` (counted on 2026-12-02), each with a README that says how the shots were taken and what was not checked. `KIRO-HANDOFF.md` lists all 15.
6. Honest reporting: a task is marked done only at the level it reached; the author's phone results are labelled author-reported and never upgraded.

Problems the process caught or surfaced, and what was done:

| Problem | Where recorded | What was done |
| --- | --- | --- |
| Decisions marked RESOLVED while the feasibility record was still PENDING; task 0 marked done while 0.2 and 0.4 were open | `.kiro/reports/discrepancy-verification.md` (2026-11-19), `requirements.md` B1 status correction | B1 changed to "SELECTED, FEASIBILITY PENDING"; task 0 set back to in progress (again on 2026-11-26) |
| Workflow and agent configuration flaws (undefined agent, permission patterns broader than the prose, a skill that contradicted the builder, a steering rule that contradicted requirement 6.5) | `.kiro/reports/config-review.md` (14 issues) | Agent permission lists in the current files are narrower. Per-issue resolution is not recorded: UNVERIFIED |
| Past dates silently treated as near; ghost position differed from requirement 4.1; sample fridge left with no confirmation | `.kiro/reports/fridge-navigation-review.md` (6 important findings) | Author decisions of 2026-11-19 (passed date keeps the ghost and shows "Date has passed"; ghost above the card; no confirmation for now), written into B7 and requirement 4 |
| `uuid` v4 failed under Hermes with `crypto.getRandomValues() not supported` on the simulator; Jest did not show it | `tasks.md` decision of 2026-11-26, `tech.md` | `react-native-get-random-values` 2.1.0 installed with the author's approval, imported first in `index.js`; `ReapEat/__tests__/entryPolyfill.test.ts` guards the import |
| Wrong name prefill on the cookie box found by a scan on the real phone ("Vollmilch" from small script on the box) | `KIRO-HANDOFF.md`, `requirements.md` Q1 and Q12 | Rule changed 2026-12-01: prefill only when one text unit is at least 1.2 times larger than every other, else leave empty and show chips. The margin is thin (1.23x on one recorded photo). Side effect: "ECKERLMiX" no longer matches the saved "Schmelzkäse Eckerl Mix" (Q12 open) |
| Stale JavaScript bundle on the phone | Observed during the working session on 2026-12-02 and not recorded in an earlier repository document (now in `KIRO-HANDOFF.md` and `tech.md`). The phone showed the old card layout and no Settings button although the Mac's Metro served the new code. The installed Debug build had `ip.txt` = 192.168.254.153 (the old Wi-Fi) baked in while the Mac was on 143.205.187.170, so the app could not reach Metro and ran the cached bundle from 2026-12-01 22:26 (found by reading the app's cached `ReactNativeDevBundle.js` timestamp and `ip.txt` via `devicectl`) | Rebuilding and running from Xcode regenerated `ip.txt`, and the phone then showed the new UI (author-reported). A command-line Release build failed at code signing in a non-GUI shell (`errSecInternalComponent` on `hermesvm.framework`), so no Release build was installed (Q28) |
| Flaky tests | Observed during the working session and not recorded in an earlier repository document (now in `tech.md`, `KIRO-HANDOFF.md` and `tasks.md`). The SavedRecipes "Remove from the list" test asserted the disappearance of a confirm panel synchronously and failed in some full parallel runs | Fixed with `waitFor` and `asyncUtilTimeout` 5000 in three test files (`SavedRecipes.test.tsx`, `Settings.test.tsx`, `HeaderControls.test.tsx`; the timeout setting is present in them), then verified with repeated full runs and `--runInBand`. The documentation pass of 2026-12-02 ran the full suite once more: 1123 passed |
| Metro started as a plain background job was frozen by the OS ("No script URL provided") | `tech.md`, `README.md` | Start Metro with its input detached (`npx react-native start < /dev/null`) |
| Simulator cannot be tapped from the agent tools | Every screenshot README since 2026-11-24 | Temporary drivers called the same handlers; each README says so, and the work was reverted afterwards |
| Status bar text colour does not follow the app theme in the simulator; six attempts, cause not found | `.kiro/reports/screenshots-polish-2026-12-02/README.md`, `requirements.md` Q29 | Reported as an open issue. A `StatusBarScrim` behind the status bar keeps the clock legible. The polish changes are committed as `70e2784` (the author's statement; no git command was run in this pass). Not checked on a phone |
| Header art stretched under the status bar, unlike the approved reference | Q27, `.kiro/reports/screenshots-polish-2026-12-02/README.md` | Cropped to its own aspect ratio (`kitchenHeaderLayout.ts`); no smeared band in the simulator shots. Q27 stays open until the author accepts it against the reference |
| Spec and tasks drift: `tasks.md` dependency graph missing 7 checkpoint tasks | `KIRO-HANDOFF.md` (task-status section) | Checkpoints added to the graph on 2026-12-02 |

## 5. Pre-existing code and third-party material (disclosure)

- **React Native CLI template.** The project in `ReapEat/` was created with the React Native CLI (task 0.1 in `tasks.md`). Template files remain: the Android project (`ReapEat/android/`, unused, the app targets iOS), `AppDelegate.swift`, `SceneDelegate.swift`, `LaunchScreen.storyboard`, `PrivacyInfo.xcprivacy`, `Images.xcassets`, `ios/.xcode.env`, and the original template App, kept as `ReapEat/App.template.tsx.bak`. The two native files `TextRecognizerModule.swift` and `.m` are our own.
- **npm dependencies:** all listed in `ReapEat/package.json` (section 1). `react-native-vector-icons` is installed; font linking on iOS was not checked.
- **Recipe data:** TheMealDB (https://www.themealdb.com). The app uses the provider's public shared free test key `1` (`THEMEALDB_BASE_URL` in `ReapEat/src/integrations/recipes/TheMealDBAdapter.ts`). That key is documented by the provider and is not a secret. The provider describes it as for development and education and says a public app-store release needs a paid supporter key; the price and rate limit are UNKNOWN (Q6, Q7). Recipes show their source.
- **Text recognition:** Apple's Vision framework, on the device. Photos are not uploaded.
- **Artwork:** `design/approved-day-night.png` is an AI-generated reference concept supplied by the author; the author confirmed that publishing it is fine. Which tool generated it is not recorded: UNVERIFIED. The ghost and food art in `ReapEat/src/assets/reference/` (kitchen day and night, `ghost-reaper.png`, `ghost-normal.png`, four food pictures, tab and button icons) are cut from that image by our scripts (`ReapEat/scripts/refimg.swift`, `extract-reference-assets.sh`) and are interim placeholders. No other third-party artwork is recorded in the repository.
- **Sun and moon icons** in the Fridge header are drawn by us as React Native views (`.kiro/reports/screenshots-header-2026-12-02/README.md`: "our own Views, not the author's stock reference"). The stock reference image with a "Licensable" watermark is not in the repository, and the word "Licensable" appears in no file: that it exists and was not used rests on the author's statement.
- **Earlier planning:** `docs/PRODUCT.md` refers to an "older FridgeChef planning list" that it supersedes. Whether any code existed under that earlier name is UNVERIFIED; no such code is in this repository. The author should confirm that no application code from before the contest start is included.
- **Licence:** MIT (`LICENSE`).

## 6. Project dates

- Earliest dated project documents: `docs/PRODUCT.md` ("Product decisions, 2026-11-06"), `docs/DESIGN.md` ("approved ... on 6 November 2026"), and `ReapEat/docs/feasibility/themealdb-result.md` ("Date tested: 6 November 2026"). `requirements.md` says its decisions were verified with current sources on 6 November 2026.
- Earliest recorded Kiro task execution: 2026-11-08 (`tasks.meta.json` timestamps).
- The contest rule asks for work on or after 30 October 2026. The documents show 6 November 2026 as the earliest dated entry. They do not show whether anything was done between 30 October and 6 November, and this file does not claim it.
- Planned test build: 27 November 2026 (`tasks.md`, `requirements.md`). The iPhone 17 ran the app from 2026-12-01 (author-reported).
- Last work recorded: 2026-12-02 (status syncs, the Saved recipes and header screenshots, the polish screenshots, the git commits listed in `git log`). Contest deadline recorded in `docs/PRODUCT.md`: 4 December 2026, 14:00 Pacific, with the note to recheck the official rules.

## 7. Git history

The number of commits changes as the author commits, so it is not stated here: see `git log`. The first commits, all dated 2026-12-02, are examples: `2d6da75` Initial commit (LICENSE only), `03471b8` product docs, Kiro spec, steering, skills, agents and workflows, `1df2424` the React Native app, `e58cca8` review reports and simulator screenshots, `0eee5a3` README rewrite. Later commits include `70e2784` (the polish changes: card heights, header art crop, status bar scrim, per the author). Remote `origin` is `git@github.com:zhanylturtemirova/ReapEat.git`, default branch `main`. This pass ran no git command, so these hashes and the tracked-file claim below come from the earlier pass and the author, not from a fresh check.

The work from 2026-11-06 to 2026-12-02 was done in a local folder that was not under git, so the process history before the first push is not in git. The record of that process is `tasks.meta.json`, the dated status notes in `tasks.md`, `requirements.md` and `KIRO-HANDOFF.md`, and the dated reports and README files in `.kiro/reports/`. `.kiro/` is at the repository root and is not git-ignored; only the hook stamp `.kiro/hooks/.last-typescript-check` is. The git folder that the React Native CLI created inside `ReapEat/` was moved aside and is backed up outside the repository; `ReapEat/.git` does not exist (checked by listing). `LICENSE` (MIT) was created on GitHub.

## 8. Secrets and security check

A scan on 2026-12-02 of all tracked files and of the full git history as it was then (the first 5 commits) found no API keys, tokens or private keys. Commits made after that scan (for example `70e2784`) were not scanned in this pass: UNVERIFIED. Re-run the commands below before the deadline.
- The only "key" in the code is TheMealDB's public shared test key `1`, documented by the provider. It is not a secret.
- `ReapEat/android/app/debug.keystore` is the standard React Native template debug keystore (alias `androiddebugkey`, owner `CN=Android Debug`, public default password). It is unused because the app targets iOS.
- No `.env`, `.pem`, `.p12`, `.mobileprovision` or `.jks` files are tracked. `ReapEat/ios/.xcode.env` is the versioned template file with no secrets.
- Photos from the physical device and the author's sample photos (`ReapEat/docs/feasibility/ocr-samples/`) and local build files are git-ignored.
- Not secrets but worth knowing: `ReapEat/src/dev/devSamplePhotos.ts` contains an absolute path with the author's local user name, and `project.pbxproj` contains the Apple team id `8LA8QBPBLG` and bundle id `com.zhanyl.reapeat`.

Re-run the check from the repository root:

```
git grep -nE 'AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|github_pat_|xox[bap]-|-----BEGIN [A-Z ]*PRIVATE KEY'
git rev-list --all | while read c; do git grep -lE 'AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|ghp_[A-Za-z0-9]{30,}|github_pat_|xox[bap]-|-----BEGIN [A-Z ]*PRIVATE KEY' $c; done
git ls-files | grep -iE '\.env|\.pem|\.p12|\.mobileprovision|secret|credentials|\.jks'
```

No output from the first two commands means no match. The third lists only `ReapEat/ios/.xcode.env`. A generic assignment pattern (`api_key|secret|token|password` followed by a quoted string of 8 or more characters) also returned nothing. This is a pattern scan, not a guarantee; it does not replace a dedicated secret scanner.

## 9. Honest limits

- Nothing is device-verified. No agent saw the phone; every phone statement is the author's word. No on-device screenshot or raw recognition output is recorded. Recognition quality and speed on the phone, VoiceOver, the largest text sizes, Reduce Motion and animation smoothness are not measured. The iPhone 18 was never tried.
- Most simulator screenshots came from temporary drivers that called the same handlers, not from real touches.
- The two workflows were authored and reviewed but not run through the Kiro runtime.
- The hook's exit-code handling in the IDE is not observed.
- The process history before the first push is not in git (section 7).
- `tasks.meta.json` covers only 14 task keys, up to 2026-11-19.
- Property-based tests are not written; `fast-check` is not installed.
- The recipe source gives no servings, cooking time or allergens. TheMealDB release terms and rate limits are UNKNOWN. Product names must be English; there is no translation. Date keywords are English only.
- All artwork is interim. A Release build that runs without Metro was never made. A date on a package or a recognised photo never proves food is safe, and the app never calls a recipe allergy-safe.

## 10. Where to look

1. `README.md`: what the app does, the evidence levels, known limits, how it was built with Kiro.
2. `KIRO-HANDOFF.md`: current state per area, decisions, open issues, how the Kiro configuration is meant to be used.
3. `.kiro/specs/reap-eat-ios-app/`: `requirements.md`, `design.md`, `tasks.md` (status notes and evidence-level lines), `tasks.meta.json`.
4. `.kiro/steering/`: the five steering files (`product`, `tech`, `structure`, `design`, `recipe-rules`). Also `.kiro/skills/`, `.kiro/agents/`, `.kiro/workflows/`, `.kiro/hooks/`.
5. `.kiro/reports/`: review reports (`config-review.md`, `discrepancy-verification.md`, `fridge-navigation-review.md`), the TheMealDB check, and 15 screenshot folders with READMEs (counted on 2026-12-02).
