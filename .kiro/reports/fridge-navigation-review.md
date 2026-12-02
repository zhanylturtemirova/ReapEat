# Review: bottom navigation and Fridge screen

Reviewer: independent. Date of checks: re-run by the reviewer, not taken from the author's summary.
No application code, spec or steering file was edited.

## Verdict: approve with changes

The feature does what its scope says on the evidence available: the sample fridge is kept in memory and apart from the real inventory, near-date thresholds are correct at the boundaries, and Cook and Saved are honest placeholders. No blocking defect was found. Six important findings need a fix or an explicit author decision before this counts as done, mainly the silent handling of past dates and ghost placement that departs from requirement 4.1.

## Checks re-run

| Command | Result |
| --- | --- |
| `cd ReapEat && npx tsc --noEmit` | exit 0 |
| `cd ReapEat && npm run lint` | exit 0, no warnings |
| `cd ReapEat && npx jest --no-coverage` | exit 0, 10 suites, 91 tests passed |
| `node .kiro/skills/reap-eat-design/scripts/contrast.js` | exit 1, 3 pairs below 4.5:1 |

Failing contrast pairs (all on tokens that no component uses yet, as the design steering says):
- day `inputPlaceholder` on `inputBackground`: 2.86
- night `inputPlaceholder` on `inputBackground`: 1.76
- day `successText` on `background`: 4.39

All pairs used by the fridge, tab bar, buttons, date pills and banner pass in both themes. Non-text contrast (icons, borders, the dashed "+" outline, the "Sample" badge border) at 3:1 is not measured by the script and was not checked.

Evidence level: implemented and auto-verified (Jest with mocks). Simulator screenshots exist in /tmp (I looked at s-night-sample, u-xxxl-top, u-xxxl-cards). Nothing is device-verified, and no code or doc I read claims otherwise.

## Findings

### Important

**I1. A past date is treated as "near" and gets the ghost, silently.**
`src/domain/nearDate.ts:4-5, 57-63`; `src/components/IngredientCard.tsx:81-99`; test `src/domain/__tests__/nearDate.test.ts` ("treats a date that has already passed as near").
`daysUntil <= threshold` is true for every negative value, so a product three weeks past a Best before date shows the hooded ghost, the orange border and the warm pill. The behaviour is listed as open in `KIRO-HANDOFF.md` ("Past dates and the near-date ghost are not specified"), and the code comment admits it, but the author's choice was made and pinned in a test instead of asked. Also, a reaper on an overdue item reads as "spoiled", which requirement 4.5 forbids. Sighted users get no visible sign that the date has passed (the label stays "Use by 7 Nov"); only the VoiceOver label says "the date has passed".
Fix: ask the author. Until answered, either show no ghost for past dates (the safest reading of 4.5) or show a neutral text label such as "Date has passed" with no ghost and no safety implication. Rename the test so it does not pin an undecided rule, and record the decision in the handoff and `design.md`.

**I2. Ghost position differs from requirement 4.1.**
`src/components/IngredientCard.tsx:94-100, 29-33`; `src/screens/FridgeView.tsx:247-256`.
4.1 asks for the ghost "overlaid at the top-right corner of the Ingredient card ... without extending outside the card's bounding box". The code places it in a 56 pt slot above the card, left-aligned. The approved image puts it above the card, roughly centred, partly overlapping the top edge. So the code matches neither the requirement nor the image exactly. A card without a ghost in the same row gets an empty 56 pt gap (see the night screenshot, empty space above nothing when only one card in a row is near).
Fix: choose one source of truth with the author (requirement or image), update the other, and note it in `design.md`. Do not leave it implicit.

**I3. Dynamic Type is capped on tab labels and headings, and the banner has no cap.**
`src/navigation/TabBar.tsx:85-89` (max 1.3 plus `adjustsFontSizeToFit`, min 0.8); `src/theme/typography.ts:16-17` (headings 1.6); requirement 14.4 asks for readability "at the system's largest accessibility text size". Capping and shrinking is a defensible trade-off, but it is a silent decision against 14.4 and the design steering ("Support the largest Dynamic Type sizes"). At the same time `bannerTitle` (`FridgeView.tsx:84-90`) and the card text are uncapped, so in `u-xxxl-top.png` the banner title is far larger than the screen title that the cap holds at 1.6, and the screen title "Sample fridge" wraps onto two lines. Words wrap at spaces, not mid-word, in the screenshots I read ("Use by 20 / Nov" breaks at a space, which is acceptable but separates the date from its type).
Fix: record the caps as an accepted deviation (author decision) or remove the tab-label shrink. Give `bannerTitle` the same cap as the other headings. Keep "20 Nov" together with a non-breaking space in `formatShortDate` if the author wants the date unbroken. Which text size the "xxxl" screenshots used is not recorded; state it (the largest is AX5).

**I4. The date shown on screen goes stale after midnight.**
`src/state/useFridge.ts:41, 56`; `src/screens/FridgeScreen.tsx:17-25`.
`now` is set only when a load finishes. The refresh runs only when the Fridge tab regains focus. If the app stays open on the Fridge tab overnight, or returns from the background, ghosts, pill colours and "date has passed" speech use yesterday's date. Sample dates are also built from this `now`.
Fix: refresh `now` on `AppState` change to `active` and schedule a timer for the next local midnight (clear it on unmount), or compute `now` at render time through a small `useToday()` hook. Add a test with fake timers.

**I5. Tests that cannot fail, and mocks that hide the claim "writes nothing".**
`__tests__/App.test.tsx:57-58`; `src/state/__tests__/useFridge.test.tsx:83-84`.
Both assert `Object.keys(mock)` equals `['allIngredients']`. The mock is defined with exactly that key a few lines earlier, so the assertion passes whatever the production code does. If `useFridge` called `InventoryService.add`, the test would throw "not a function" only on that call path, but nothing asserts the absence of the call. The sample-fridge isolation is true by reading the code (`useFridge.ts:77-81` never calls a writer), but the tests do not prove it.
Fix: mock all `InventoryService` methods with `jest.fn()` and assert `add`, `update`, `remove`, `deduct` were not called after "Try a sample fridge" and "Back to my fridge".

**I6. Requirement 1.4 is not met: leaving the sample has no confirmation.**
`src/screens/FridgeView.tsx:193-198`.
Requirement 1.4 says the transition from the sample to the real inventory shows a confirmation action. "Back to my fridge" switches at once. Nothing is lost (the sample is never saved), so the risk is low, but the requirement is mandatory. Related: requirement 1.1 and 1.2 (Welcome screen S01) do not exist yet; the sample is offered only from the empty state. Say so in the handoff rather than leaving it implied.
Fix: either add a confirmation, or write down in the handoff that 1.4 is deferred to the S01 task.

### Minor

**M1. Persisting a sample item is not blocked at the storage layer.**
`src/storage/InventoryService.ts:55-80`, `ingredientToRow` (line 48 writes `is_sample`).
`add()` accepts `isSample: true`. The Fridge never calls it, and `useFridge.ts:54` filters stray sample rows out of the real list, which means a sample row that did get stored would be invisible and undeletable rather than rejected. Fix: reject `isSample: true` in `add` and `update` with a typed error, and test it.

**M2. `useFridge` can loop if a caller passes an inline reader or clock.**
`src/state/useFridge.ts:44-75`. `load` depends on `[reader, clock]`, and the effect depends on `load`. The defaults are stable and `FridgeScreen` passes none, so there is no loop today. Fix: store `reader` and `clock` in refs, or document the requirement. Also, `refresh` and `retry` can run at the same time and an older response can overwrite a newer one; add a request counter.

**M3. No Reduce Motion handling, and no test of it.**
The ghost is static, so requirement 4.4 (still alternative) is met by omission, as the comment in `Ghost.tsx:6` says. No code reads `AccessibilityInfo.isReduceMotionEnabled`. Fine today; add it with the first animation (ST05).

**M4. Past and unknown handling on the card is untested at the screen level.** `FridgeView.test.tsx` has no real item with a past date and no check of the "date has passed" speech. Add them with the I1 fix.

**M5. The "+" button and "What can I cook?" in the sample mode.**
`FridgeView.tsx:163-178, 271-277`. The disabled "+" is labelled "not available yet" and has a caption (good). The "What can I cook?" button is enabled and leads to a placeholder that says nothing is built. That is honest, but for real mode with items it is a primary-looking button to an empty feature. Consider disabling it with a hint, matching the empty-state "Add ingredients (coming soon)" button. The dashed "+" outline uses `separator`, which is likely below 3:1 (unmeasured).

**M6. The `ThemeProvider` preference load has no error path.** `src/theme/ThemeContext.tsx:51-55`: `UserPreferencesStore.get().then(...)` has no `.catch` and no unmount guard (an unhandled rejection on storage failure; state set after unmount in tests). Outside the requested scope but the new navigation depends on it.

**M7. Reference differences worth recording.** Day near-date pill is orange, the image uses pink/red. Reference has a rosemary-sprig pocket, painted background, pot and tab icons, a normal ghost on the fridge; the code uses Views, emoji and Georgia. All are labelled placeholders (`Ghost.tsx:1-3`, `KitchenHeader.tsx:1-6`, `foodGlyph.ts:1`, `TabBar.tsx:9`). The emoji glyph for tab icons and the pot in the CTA label (`FridgeView.tsx:272`) are read as text; the CTA overrides the label, good. The first-launch order and the heading "My little fridge" match the reference.

**M8. Time zone assumption.** `nearDate.ts:29-31` compares local calendar days, correct for dates built from local components. `InventoryService` stores epoch seconds; a date later parsed from "YYYY-MM-DD" as UTC would be off by one day west of UTC. No such code exists yet; add a test when the date picker or OCR parser is written.

**M9. Housekeeping.** `ios/ReapEat/Info.plist` now has `NSCameraUsageDescription` and its template warning comment was removed; this is for the camera feasibility screen and not part of the requested scope. The feasibility entry in Cook is guarded by `__DEV__` (`CookScreen.tsx:26`), but the `Modal` is rendered in release builds with `devOpen` false; harmless, remove before release as already noted.

## Checklist against the requested areas

1. Sample data reaching real storage or shown as real: not reachable through the Fridge code (see I5 for test weakness, M1 for the API gap). Sample cards carry a "Sample" badge, a banner, a title and a VoiceOver "sample item".
2. Near-date logic: correct at 0, 2, 3, 4 days, at all hours, across a month boundary and for unknown types, invalid dates and null. Wrong only by decision for past dates (I1). Not tested across a daylight-saving change; `Math.round` on whole-day differences handles it.
3. Effects: no loop today (M2), the unmount guard exists, no double load on first focus. Stale after midnight (I4).
4. Dead controls: the disabled "+" and the "coming soon" button are disabled, labelled and explained. Cards are not tappable and do not look so (requirement 3.2 not built). The Cook button leads to a placeholder (M5).
5. Accessibility: roles and labels present on tabs, buttons, cards and headings; touch targets at least 48 pt; the ghost is hidden from VoiceOver and its meaning is in the card label. Dynamic Type: I3. Reduce Motion: M3. Focus order was not checked on a device.
6. Colour literals: none in screens or components (grep of `src` outside `tokens.ts`, tests and the feasibility screen). The ghost and kitchen colours come from token objects.
7. Claims: code comments are honest about placeholders and open questions. The `App.test.tsx` header correctly says it proves wiring only. The weak assertions are in I5.
8. Device verification: none claimed. Simulator screenshots only; the largest-size setting used is not recorded (I3).
9. Silent decisions: past dates (I1), ghost position (I2), Dynamic Type caps (I3), no sample exit confirmation (I6).
10. Reference differences: I2, M7.
