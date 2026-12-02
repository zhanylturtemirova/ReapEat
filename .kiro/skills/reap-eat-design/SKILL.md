---
name: reap-eat-design
description: Build and review the approved Reap & Eat visual design. Covers the watercolour day and night kitchen, the ghost mascot and its near-date costume, ingredient cards and date pills, bottom navigation, theme tokens, loading, empty and error states, and accessibility (Dynamic Type, VoiceOver, Reduce Motion, contrast). Use when building or changing a screen, component, theme token or illustration, or when checking a screen against design/approved-day-night.png.
---

# Reap & Eat design work

Read first: [design steering](../../steering/design.md) and [docs/DESIGN.md](../../../docs/DESIGN.md). Look at `design/approved-day-night.png` (open the image; text descriptions are not enough). The image covers the fridge screen only. Every other screen gets a low-fidelity layout approved by the author before pixel work (layouts are in the spec `design.md`).

## Procedure

1. Identify the screen (S01 to S12) and read its row in [docs/SCREENS.md](../../../docs/SCREENS.md), including its states.
2. Build with real `Text` and real controls from theme tokens (`useTheme()`). No colour literals, no screenshots as UI.
3. Build both themes together. Day and night keep the same layout and room. Night darkens the content surfaces as well as the header.
4. Build the states: loading, empty, error, and the screen-specific ones (unknown date, partial stock, permission denied, offline).
5. Ghost: normal pose, near-date costume (Use by within 2 days, Best before within 3 days, never without a date), celebration. The costume never covers a date, quantity or button, and never implies spoilage or safety. Provide a still alternative for Reduce Motion.
6. Accessibility pass: largest Dynamic Type size, VoiceOver label and order for each control, touch targets, Reduce Motion, contrast.
7. Compare with the reference using [references/review-checklist.md](references/review-checklist.md).

## Contrast

Run `node .kiro/skills/reap-eat-design/scripts/contrast.js` from the repository root after any token change. Text pairs need 4.5:1. On 2026-11-19 ten pairs failed, including "Date not set" in both themes. See the steering for the list. Do not describe the design as accessible while pairs fail.

## Done when

- The checklist is filled in, with a screenshot of each theme (simulator or device) or a statement that none was taken.
- Contrast script output is attached, with the exit code.
- No screen relies on colour alone to carry a meaning (dates also say "Use by" or "Best before").
- Anything not checked (VoiceOver on a device, large text on a device) is listed as unverified.

## Pitfalls

- A fridge-only reference does not approve other screens.
- AI-generated art is provenance-tracked: keep the prompt with each asset (see DESIGN.md). No franchise characters, no third-party artwork.
- Font licences are unchecked. Do not add a font without checking.
