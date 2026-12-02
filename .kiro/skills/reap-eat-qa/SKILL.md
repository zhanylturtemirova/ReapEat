---
name: reap-eat-qa
description: Verify Reap & Eat behaviour and write an honest evidence-based test report. Covers user journeys (sample fridge, photo recognition review, recipe search, missing-ingredient limit N, allergy filtering, cooking, usage confirmation and repeated taps), data persistence, network failures, camera permission denial, and the difference between Jest, simulator and physical iPhone results. Use when asked to test, verify, review readiness, check acceptance examples A01 to A14, or report what works.
---

# Reap & Eat QA

Read first: [docs/ACCEPTANCE.md](../../../docs/ACCEPTANCE.md), [tech steering](../../steering/tech.md), [recipe-rules steering](../../steering/recipe-rules.md). Scenario list with the acceptance mapping: [references/scenarios.md](references/scenarios.md). Report format: [references/report-template.md](references/report-template.md).

## Procedure

1. Record the environment first: Mac and Xcode version, Node, device model and iOS version (or "none connected"), build date and how the build was made, simulator version if used. Run `xcrun devicectl list devices` to see what is connected.
2. Run the automatic checks from `ReapEat/`: `npx tsc --noEmit`, `npm run lint`, `npx jest --no-coverage`. Keep each exit code.
3. For each scenario in the list, decide the strongest evidence available now: Jest, simulator, physical iPhone. If none can run, mark it "Not run" and say why.
4. Run the scenarios that can run. Include failure paths: no network, permission denied, empty inventory, invalid amounts, repeated confirm, app restart.
5. Compare the result with the expected result in the scenario. Record the actual result in your own words, not a copy of the expectation.
6. For each defect: steps, expected, actual, severity, and where it was seen.
7. List the unverified conditions at the end.

## Rules for the report

- Three levels, never mixed: implemented, auto-verified (commands passed), device-verified (seen on a physical iPhone). A Jest pass is not a device result.
- A scenario is "Pass" only with evidence you collected in this run. Anything inferred from reading code is "Not run (code read only)".
- Never write that a feature works because a test with a mock passes. State what the mock replaces.
- Report unknowns as unknown. Do not round up.
- Do not edit the code under test while testing. Report defects; fixing is a separate step.

## Done when

The report follows the template, every scenario has a status, evidence or a reason, the environment is recorded, and the unverified list is present.
