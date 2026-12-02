# Discrepancy verification, 2026-11-19

Reviewer ran every check independently from `ReapEat/`. No application code, spec or tasks.md was edited.

## Commands

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 |
| `npx jest --no-coverage` | exit 0. 5 suites passed, 22 tests passed (App 1, ThemeContext 4, InventoryService 5, UserPreferencesStore 5, types 7). Console warning: "An update to FeasibilityVisionScreen ... was not wrapped in act(...)" from `setPermissionDenied` (`src/screens/FeasibilityVisionScreen.tsx:68`). The test passes but the warning is real |
| `node .kiro/skills/reap-eat-design/scripts/contrast.js` | exit 1. "10 text pair(s) below 4.5:1" |
| `xcrun devicectl list devices` | "No devices found." |
| `xcodebuild -showsdks` | iOS 26.5 and Simulator 26.5 only |

## Verdicts

| Id | Verdict |
| --- | --- |
| D1 | CONFIRMED |
| D2 | CONFIRMED (with a stale-text finding, see N2) |
| D3 | CONFIRMED |
| D4 | CONFIRMED. Requirements text is now honest. `themealdb-result.md` is not |
| D5 | PARTLY REFUTED. See below |
| D6 | PARTLY REFUTED. B3 is honest, but other files still state iOS 27 as fact |
| D7 | CONFIRMED |
| D8 | CONFIRMED |
| D9 | CONFIRMED |
| D10 | CONFIRMED |
| D11 | CONFIRMED |
| D12 | CONFIRMED |
| D13 | CONFIRMED with one weak statement. See below |

## Evidence per item

**D1 CONFIRMED.** `tasks.md:17` is `[-]` (task 0) and `tasks.md:25` is `[-]` (0.2). Status is already reset. `devicectl` found no device. `project.pbxproj` has no `DEVELOPMENT_TEAM` line (grep matched only deployment target and bundle id). Bundle id at lines 280 and 309 is `org.reactjs.native.example.$(PRODUCT_NAME:rfc1034identifier)`. `build-log.md` contains only `<!-- ... -->` placeholders. Task 1 (checkpoint, `tasks.md:49`) is `[ ]`, correct.

**D2 CONFIRMED.** `vision-ocr-result.md` header: "Status: PENDING", `Date tested: _FILL IN_`. A grep for `VNRecognize|recognizeText|import Vision` in `ReapEat/src`, `ReapEat/ios` (excluding Pods) and `App.tsx` matches only comments and placeholder text in `FeasibilityVisionScreen.tsx` (lines 9, 228). There is no Swift or Objective-C recognition code. `requirements.md:40` B1 now says "SELECTED, FEASIBILITY PENDING". `design.md:11` says the same.

**D3 CONFIRMED.** `App.tsx` returns `<FeasibilityVisionScreen />`. `__tests__/App.test.tsx` mocks `react-native-vision-camera` (`Camera`, `useCameraDevice`, `useCameraPermission`). Jest: 5 suites, 22 tests, all pass. The test only checks that render does not throw; it asserts nothing and emits the act() warning. `git status` shows `App.tsx`, `App.test.tsx`, Podfile, pbxproj, Info.plist modified and uncommitted.

**D4 CONFIRMED.** `themealdb-result.md` proves: two requests on 2026-11-06 (spinach filter returned 10 meals; lookup of id 52849 returned fields). It proves nothing about rate limits, catalogue size or licence terms, and it records no response headers. `requirements.md:58` states these as unknown and cites the free key as development and educational use. That text is honest. Remaining issues: see N3.

**D5 PARTLY REFUTED.** `requirements.md` B5, B6, B7 are all "RESOLVED" (lines 83, 89, 100). `design.md:11` lists B5 and B6 as resolved and `design.md:13` states B7 resolved, so no "open or pending" note for B7, B5, B6 remains as such. Stale text that remains:
- `design.md:11` lists "B3 (min iOS version, iOS 18 ✅)" as resolved. `requirements.md:66` says B3 is "PARTLY OPEN" and the iOS 18 keep-or-raise decision is OPEN. Contradiction.
- `design.md:818` says the pantry rule and composition policy rows are "disabled with a '(to be decided)' label until blockers resolved". Both are resolved (B5, B6), and line 817 lists `CompositionPolicyRow` as read-only. Stale.

**D6 PARTLY REFUTED.** `requirements.md:46` and `:71-73` are honest: "author-reported", "UNVERIFIED". `KIRO-HANDOFF.md:71-72` and `tech.md:66-67` agree. Unverified claims still present:
- `tasks.md:27`: "Archive and install on iPhone 17 (iOS 27) and iPhone 18 (iOS 27)".
- `tasks.md:492`: "Install on iPhone 17 (iOS 27) and iPhone 18 (iOS 27)".
- `vision-ocr-result.md:14` and `:29` still name an iPhone XR as the test device, though the XR is no longer a target.
- The word "confirmed" next to an OS version no longer occurs in any `.md` I searched.

**D7 CONFIRMED.** The script exit code is 1. Day failures: primaryActionText 4.36, datePillUnknownText 2.70, tabActive 3.73, tabInactive 3.12, inputPlaceholder 2.86, successText 4.39. Night failures: datePillNormalText 4.15, datePillUnknownText 1.49, tabInactive 2.12, inputPlaceholder 1.76. Total 10. Requirement 14.7 (`requirements.md:331`) demands WCAG 2.1 AA. The `design.md` and requirements still call the tokens as if acceptable only in the steering file; tokens are unchanged.

**D8 CONFIRMED.** `InventoryService.ts:120` throws `DuplicateCookingSessionError`. The same file's doc comment (lines 104 to 106) says both "this is a no-op (idempotent)" and "@throws DuplicateCookingSessionError", which contradicts itself. `design.md:105`, `:733`, `:1103` and `tasks.md:73` say no-op. Requirement 10.4 (`requirements.md:274`) only demands no second subtraction, so the code meets the requirement and the design and tasks text is the outlier. The test at `InventoryService.test.ts` ("throws DuplicateCookingSessionError on second confirm") locks in the throw. `recipe-rules.md` already says the screen must treat it as "already recorded".

**D9 CONFIRMED.** `fast-check` is absent from `package.json` and `node_modules` (count 0). `InventoryService.test.ts` has 5 example tests. Its header comment (line 2) says "Property-based tests", which is wrong. The tests use a hand-written in-memory mock (`mockDb`, `makeTx`) injected through `jest.mock` of `react-native-sqlite-storage` (`openDatabase: jest.fn(...)`), parsing SQL by string prefix. No real SQLite runs, so the SQL in `db.ts` and `InventoryService.ts` is unexecuted. Tasks 2.4 and 2.5 are `[ ]*` (optional, unchecked), which is correct. Task 2.3 is `[x]`, justified only as "implemented".

**D10 CONFIRMED.** `tasks.md:259` says "rounding up to 2 decimal places". No requirement states a rounding rule (R5.3, R5.4, R8.2 mention scaling only). `recipe-rules.md` records it as undecided. Rounding eggs to 1.25 or rounding a 0.001 g overage up has no stated meaning.

**D11 CONFIRMED.** `themealdb-result.md` lists allergens and cooking time as "Not available" and nothing about servings. Requirement 5.3, 8.1 and 8.2 (`requirements.md:196, 225, 241-242`) require servings scaling, cooking time and serving count on cards. No requirement says what to do when the provider lacks them. The feasibility doc proposes `cookingTimeMinutes = 0`, which would make a recipe pass any time filter or show "0 min" (an invented value). Open.

**D12 CONFIRMED.** `^` ranges in devDependencies: `@babel/core`, `@babel/preset-env`, `@babel/runtime`, `@testing-library/react-native`, `@types/jest`, `@types/react`, `@types/react-test-renderer`, `eslint`, `jest`, `typescript` (10 entries). `typescript` is `^6.0.3`. `design.md:32` says "All dependencies must be pinned ... No open ranges". The task 0.1 bullet lists only runtime packages, and `tech.md` says several dev dependencies use `^`, so the files are consistent with each other but not with design.md:32. Note `@babel/runtime` is a runtime-relevant package listed under devDependencies.

**D13 CONFIRMED, one weak statement.** Checked against files and commands:
- "tsc exit 0, lint exit 0, 22 tests in 5 suites": reproduced.
- "Data types 7 tests, InventoryService 5, UserPreferencesStore 5, Theme 4": reproduced.
- "SQLite never run, tests use a mock; fast-check not installed": confirmed (D9).
- "System maps to dark test does not assert dark mode": confirmed. `ThemeContext.test.tsx:61-71` only asserts `typeof tokens.background === 'string'`.
- "Contrast not checked" (Colour tokens row): outdated. It was checked on 2026-11-19 (D7) and 10 pairs fail. Change to "10 text pairs fail AA".
- "Vision screen only captures a photo, runs no OCR": confirmed.
- "No device connected, nothing device-verified": confirmed.
- Decision table (iOS 18.0 set, Xcode 26.6 with 26.5 SDK, iPhone 17 author-reported): confirmed. `Podfile:8` is `platform :ios, '18.0'`.
- "TheMealDB selected, live query works": confirmed for two requests.
- "The folder is not a git repository yet" (Rules section): partly wrong. The repository root is not a git repo (`git rev-parse` fails there), but `ReapEat/` has its own `.git` with one commit ("Initial commit") and uncommitted changes. Say so.

## Discrepancies the list missed

**N1 (important) `KIRO-HANDOFF.md` Rules section, git state.** See D13. The contest needs a public repository with genuine `.kiro` history. `.kiro` is outside the only git repository, so its history is not being recorded. Fix: initialise git at the repository root, or move the decision to the author and record it.

**N2 (important) `ReapEat/docs/feasibility/vision-ocr-result.md:14, 29` and the screen text.** The test instructions say the screen "will log the photo URI" and "display live OCR output" and name an iPhone XR. Update the target device to iPhone 17 and state that no OCR runs in the screen.

**N3 (important) `themealdb-result.md:6, 102`.** Status "FEASIBLE for MVP" and "Decision: Proceed" are broader than the evidence. It was "Tester: Kiro (automated live fetch)" with no saved raw responses, and the doc says "No key, no account required" without noting the licence caveat in `requirements.md:58`. It also sets allergens to unknown and cooking time to 0, which conflicts with the recipe rules (time must show as unknown, not 0). Fix: add the caveat and replace "0" with "null / unknown".

**N4 (important) `design.md:99` vs code.** The interface says `deduct(amounts): void` with no `cookingSessionId` and no async. The code is `deduct(amounts, cookingSessionId): Promise<void>`. Update the design.

**N5 (minor) `design.md:11`.** See D5: B3 listed as resolved.

**N6 (minor) `requirements.md:45`.** "accessed via react-native-vision-camera + Core ML". VisionCamera 4.7.3 gives no text recognition and no Core ML code exists. Reword to match `tech.md` (native module still to be written).

**N7 (minor) `__tests__/App.test.tsx`.** Renders without assertions, so a broken screen still passes. Add one assertion (for example on the "Capture Photo" label or the permission-denied text) and wrap the permission effect in `act`.

**N8 (minor) `ThemeContext.test.tsx:61`.** The test named "maps system to dark when OS is dark" cannot fail on a dark-mode bug. Rename or fix it (also in the handoff table, already flagged).

## Recommended actions (no edits made)

1. D5/N5: fix `design.md:11` and `:818`.
2. D6: change `tasks.md:27` and `:492` to "iPhone 17 (author-reported iOS 27.0.1)" and drop the iPhone 18 OS claim.
3. D8: pick one behaviour. The code's throw is fine; update `design.md:105, 733, 1103`, `tasks.md:73` and the `InventoryService.ts` comment.
4. D7: fix the 10 token pairs, rerun the script until exit 0.
5. D10, D11: author decisions (rounding, servings and time unknown). Block task 14.1 until decided.
6. D9: add `fast-check`, and add at least one test that runs the SQL against real SQLite (a device or simulator run).
7. N1: decide on git for the root.
