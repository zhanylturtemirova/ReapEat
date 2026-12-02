# Review of the Reap & Eat Kiro configuration

Review of the steering files, four skills, three agents, two workflow recipes, the TypeScript hook and `KIRO-HANDOFF.md`. The folder is not a git repository, so the files were read directly and checked against `ReapEat/package.json`, `ReapEat/src`, `ReapEat/docs`, `ios/`, the spec and `docs/*.md`. I re-ran `npx tsc --noEmit` (exit 0), `npm run lint` (exit 0), `npx jest --no-coverage` (22 tests, 5 suites, pass), `xcrun devicectl list devices` ("No devices found") and `node .kiro/skills/reap-eat-design/scripts/contrast.js` (exit 1, 10 failing pairs). No file was edited.

The configuration is mostly accurate and honest about unknowns. Versions, commands, test counts, contrast numbers and device state all match the repository. The problems are in the workflow wiring, in agent permission patterns that do not enforce the stated limits, and in a few places where steering and the requirements say different things.

Watch for: (1) the `feature-delivery` recipe calls an agent `semantic_reviewer` that is not defined anywhere in `.kiro/agents/` and gives it no file list (confirmed); (2) shell allow-patterns such as `node *`, `find *`, `cat *` and `npx eslint *` let agents change code or install packages despite the deny lists (confirmed); (3) `recipe-rules.md` forbids offering a way to loosen the allergy filter, but requirement 6.5 says to offer to adjust preferences (confirmed); (4) the `reap-eat-mobile` skill tells the agent to install dependencies and edit `Info.plist` and steering, which the builder agent may not do (confirmed).

**Verdict**: NEEDS_CHANGES (approve with changes once the four blocking items are fixed)

## High-level view

The steering files are factually sound. A handful of claims are wrong or unsourced: the NitroImage note, the task 0.4 status in the handoff, and the "A06" label on the spinach example. Allergen, pantry, rounding and unknown-quantity rules are marked as proposals where they are open, which is the right treatment.

The workflows have a finite loop (`maxIterations: 3`, `onMaxIterations: "pause"`), a file-based stop condition that is reset in the first step, and no illegal `previous.output` use. Their weak points are an undefined reviewer agent, an approval pause that exists only as prompt text, stale `review-findings.md` between features, and `BLOCKED` not stopping the loop.

Permissions are expressed as glob allow-lists that are broader than the prose limits. The agents are described as read-only or no-install, but the patterns do not enforce that. The mobile skill also contradicts the builder agent about who may install, edit `Info.plist` and update steering.

## Issues (14)

Blocking
1. **Undefined `semantic_reviewer`** (confirmed) — `feature-delivery` step `review-behaviour` uses an agent that does not exist in `.kiro/agents/`. Add it, or confirm it is built in and say so, and give it a file list (`{{implement.output}}`) and the plan.
2. **Permission patterns bypass the stated limits** (confirmed) — `node *` (builder), `find *`, `cat *`, `sqlite3 *`, `npx eslint *` and `npx tsc *` allow writes outside the write rules, package installs through `node -e`, network calls, `find -delete`, and `eslint --fix` or `tsc --outDir` by "read-only" agents. Narrow them to exact commands (`node .kiro/skills/*/scripts/*.js`, `npx eslint .`, no `sqlite3 *` for non-builder agents) or accept and document that prompts are the only control.
3. **Mobile skill contradicts builder agent** (confirmed) — the skill tells the agent to run `--save-exact` installs, `pod install`, add Info.plist strings and update `.kiro/steering/tech.md`. The builder is forbidden to install, edit Info.plist, or write `.kiro/steering/**` and `KIRO-HANDOFF.md`. Rewrite the skill steps as "ask the author", and say who updates tech.md and the handoff.
4. **Allergy empty-result rule contradicts requirement 6.5** (confirmed) — `recipe-rules.md` says the user is "never offered a way to loosen it". Requirement 6.5 and SCREENS ST04 say to offer to adjust preferences, without silently relaxing. Reword the steering to "never relax automatically", or ask the author. The steering itself says to stop on such a conflict.

Important
5. **Approval pause is prompt-only** (likely) — the `plan` step relies on the agent obeying "do nothing else until they answer". The recipe format has no approval node. Verify that `send_message` blocks the workflow, otherwise `implement` can start unapproved.
6. **`send_message` and `need_input` are undefined** (likely) — the agents' `tools` are `read`, `write`, `shell` only. The workflow says `send_message severity warning`, the builder prompt says "signal need_input". Use one name and confirm the tool exists.
7. **Stale `review-findings.md`** (confirmed) — `plan` resets only `review-status.json`. A findings file from a previous feature persists, and round numbers restart, so `implement` may "fix" old findings. Have `plan` delete or overwrite the findings file.
8. **`BLOCKED` and `CHANGES_REQUESTED` cannot stop early** (confirmed) — the stop condition matches only `APPROVED`. A `BLOCKED` verdict still runs up to 3 iterations. Acceptable if intended, but state it, or add a stop on `BLOCKED`.
9. **Cross-container references** (possible) — `final-report` uses `{{implement.output}}` and `{{decide.output}}` from inside the `repeat`. Check that the engine resolves step ids inside a container from later steps and returns the last iteration.
10. **NitroImage claim has no source** (confirmed) — `tech.md` says VisionCamera 5 "was reported as blocked by a missing NitroImage pod during task 0.1". The string appears only in `tech.md`, not in tasks.md, build-log or feasibility docs. Cite a source or mark it unverified.
11. **Handoff says 0.4 "stays in progress"** (confirmed) — `tasks.md:35` shows `[ ]` (not started), not `[-]`. Change one of them.
12. **Open items stated as rules** (confirmed) — "N is a whole number from 0 to 10" and worked example 16 (N=11 rejected) come only from a comment in `src/types/index.ts` and `design.md:115`, not from requirements. Worked example 10 (allergy "milk" matches line "Milk") assumes name-based allergen detection that the same steering file says is undecided. Label both as proposals.

Minor
13. **Mislabelled example and stale doc** (confirmed) — `recipe-rules.md` calls the 2→4 servings spinach example "A06"; `docs/ACCEPTANCE.md` A06 is "scale 1 serving to 2". `ACCEPTANCE.md` A07 still says "Decide inclusion policy" although B6 is resolved. `vision-ocr-result.md` still lists the iPhone XR. Property IDs "P1 to P5" in the recipes skill follow tasks.md, not design.md numbering (design Property 1 is sample labelling).
14. **Small gaps** — the near-date rule ("≤ 2 days") does not say what happens for past dates; the handoff says `DEVELOPMENT_TEAM` is "empty" but the key is absent from `project.pbxproj`; `tech.md` omits `@react-native-community/masked-view` and `@react-native/new-app-screen`; the hook's `.last-typescript-check` stamp should be git-ignored before the repository goes public; the hook's `for f in $(find ...)` breaks on file names with spaces; the builder cannot write `ReapEat/__mocks__` or jest setup files.

<details>
<summary>Details</summary>

### Workflow wiring in feature-delivery

Template references point backwards. `{{plan.output}}` is used inside the loop, `{{review-behaviour.output}}` and `{{review-rules.output}}` are used in `decide` after the `parallel` node, and no step uses `previous.output`, so the first-node and parallel-branch rules are not broken. Node types are limited to `step`, `repeat` and `parallel`. The `repeat` has `maxIterations: 3`, `onMaxIterations: "pause"` and a `fileCheck` stop condition on `verdict == APPROVED`. The first step writes `PENDING` so the condition cannot be satisfied by an old file. The author sees the loop limit as a pause, and `final-report` is told to say if approval was not reached.

The reviewer branch `review-behaviour` has two problems. Its agent `semantic_reviewer` has no definition in this repository, so its permissions are unknown, and "do not edit files" is only a prompt line. Its prompt also lacks the list of changed files and the plan, because the folder is not a git repository and there is no diff to fall back on. Pass `{{implement.output}}` (it is allowed there; only `previous.output` is restricted in a parallel branch).

Per-step permissions otherwise line up. `plan`, `decide` and `final-report` write only under `.kiro/workflow-output/` and `.kiro/reports/`, which the analyst may write. `implement` writes under `ReapEat/src` and `__tests__` and runs `npx tsc`, `npm run lint` and `npx jest`, all allowed for the builder. If the engine does not set the working directory to `ReapEat/`, a `cd ReapEat && npx tsc` command will not match the `npx tsc *` pattern (possible; check).

### Permission patterns versus prose limits

The analyst and reviewer are described as unable to change code, and the builder as unable to install anything. The rule lists are allow-patterns on the command prefix. `cat *` matches `cat x > ReapEat/src/a.ts`. `find *` matches `find . -delete` and `-exec`. `npx eslint *` matches `--fix`. `node *` for the builder matches `node -e "..."`, which can run `npm install`, make network calls or publish. The deny lists also miss `npm ci`, `npm update`, `yarn`, `pod update`, `gem`, `brew` and `gh`. If unmatched commands default to "ask", the real risk is limited to the allowed prefixes above, but the agents' descriptions overstate the guarantee. Nothing in the files lets an agent publish: `git push` and `curl` are denied, `git` itself is not allowed, and the builder prompt, handoff and skills all forbid publication and paid services.

### Skill and agent conflicts

The mobile skill step 3 says to install with `--save-exact` and run `pod install`, asking the author only when the dependency costs money, needs an account or sends data off the device. The product rule here is that the author decides about dependencies. The recipes skill is correct on this point ("ask before installing" `fast-check`). Step 4 asks to add the photo-library string to `Info.plist`; the builder agent prompt forbids editing `Info.plist`. Step 3 and "Done when" also require updating `tech.md` and the handoff, which no agent may write.

### Allergy and pantry consistency

Requirement 6.4 and B6 (show with warning) agree with the steering, the QA scenarios and the worked examples. The requirement 6.5 conflict is described in the Issues list. Pantry staples: requirement B5 and the settings label list oil, salt, pepper and "common seasonings"; the design and tasks lists add sugar and water. The steering marks the list as unconfirmed, which is the right call. Rounding is flagged undecided in the steering, the recipes skill and the worked examples, and `tasks.md:259` ("round up to 2 decimals") is correctly called out. N=0 and the "one missing position per shortfall" rule match requirement 5.2, 5.7 and A05. Near-date thresholds (Use by ≤ 2 days, Best before ≤ 3 days) agree across requirements 4 and 12, `design.md` steering, the design skill and task 7.2.

### Factual checks that passed

All 17 runtime dependency versions in `tech.md` match `package.json`, and all are exact. Installed versions match for VisionCamera 4.7.3, axios 1.21.0, TypeScript 6.0.3, ESLint 8.57.1, Jest 29.7.0, Testing Library 12.9.0, Prettier 2.8.8, AsyncStorage 3.1.1. Node v24.18.0, npm 11.18.0, Xcode 26.6 and the single iOS 26.5 SDK match the machine. The four database tables match `db.ts`. The vision-camera import appears only in `FeasibilityVisionScreen.tsx`, axios is unused, and the navigation packages are unused (`App.tsx` renders the feasibility screen). The handoff test counts (7, 5, 5, 4, plus one App test = 22) are correct, and its note that the "system maps to dark" test does not assert dark mode is correct (`ThemeContext.test.tsx:61-70`). Deployment target 18.0, the template bundle identifier, the placeholder-only `build-log.md` and the absence of devices are confirmed. The design steering's ten failing contrast pairs match the script output exactly, and the fridge-screen description (serif heading, [+] button, two columns, pumpkin button, Fridge / Cook / Saved tabs, "Use by", "Best before", "Date not set") matches `design/approved-day-night.png`.

### Hook

`typescript-checks-after-task.json` uses the `PostTaskExecution` trigger and runs a local script. The script runs only `tsc` and `lint`, skips when nothing changed, and exits 1 on failure. It cannot publish, spend or install. Its remaining problems are the minor ones listed above.

### Decisions made silently

None of the four open items (rounding, servings and time for TheMealDB recipes, allergen derivation, unknown-quantity handling) is settled silently; each is marked as a proposal. The silent items are those listed as 4, 12 and 14: the allergy "never offered a way to loosen" rule, the 0 to 10 range and name-based allergen example, and the past-date behaviour of the ghost.

</details>

<details>
<summary>File map</summary>

Reviewed: `.kiro/steering/{product,tech,structure,design,recipe-rules}.md`; `.kiro/skills/reap-eat-{mobile,recipes,design,qa}/` including references and `contrast.js`; `.kiro/agents/reap-eat-{analyst,builder,reviewer}.json`; `.kiro/workflows/{project-review,feature-delivery}.workflow.json`; `.kiro/hooks/typescript-checks-after-task.json` and `scripts/check-typescript.sh`; `KIRO-HANDOFF.md`. Compared against `ReapEat/package.json`, `ReapEat/src`, `ReapEat/docs`, `ReapEat/ios`, `.kiro/specs/reap-eat-ios-app/*`, `docs/*.md` and `design/approved-day-night.png`. There is no git diff; the folder is not a repository.

</details>
