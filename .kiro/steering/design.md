---
inclusion: fileMatch
fileMatchPattern: ["ReapEat/src/screens/**/*", "ReapEat/src/components/**/*", "ReapEat/src/theme/**/*", "ReapEat/App.tsx"]
---

# Design — Reap & Eat

Approved reference: `design/approved-day-night.png` (open it and look; it cannot be embedded as text) (fridge screen only). Full direction: `docs/DESIGN.md`. Screen behaviour: `docs/SCREENS.md`. Low-fidelity layouts: `.kiro/specs/reap-eat-ios-app/design.md`. The image is a visual reference. The app must use real text and real controls, never the picture as its interface.

## Look

- A vintage hand-painted storybook cottage kitchen: watercolour and gouache, paper texture, fine sepia outlines, warm wood, a cream enamel fridge on the right, a window on the left, shelves behind, terracotta tiles, herbs, checked linen.
- Day and night show the same room with the same objects in the same places. Night adds a crescent moon and stars outside the window, a warm lamp inside and soft cool window light.
- Night also darkens the lower interface: cocoa and plum surfaces, slightly lighter cards, cream text, apricot date tags. Changing only the header illustration is not enough.
- Fridge layout in the reference: illustration on top, heading "My little fridge" in a serif face with a square [+] button at its right, two columns of ingredient cards, a full-width pumpkin button "What can I cook?" with a pot icon, a bottom bar with Fridge, Cook, Saved (active tab as a filled rounded pill).
- Ingredient card: food picture, name, quantity, date pill below. Date types are written out: "Use by 7 Nov", "Best before 14 Nov", "Date not set".

## The ghost

- A small ivory and blue-white ghost with soft drooping side lobes, tiny eyes, rosy cheeks, and a stitched apron pocket with a rosemary sprig. Same identity in every pose and theme. Friendly and comforting, never scary.
- Normal pose: sits on the fridge and welcomes.
- Near-date products: a tiny ghost in a charcoal-plum hooded cape with a small rounded scythe appears directly above the product card (author decision 2026-11-19). The face stays visible. It never covers a date, a quantity or a button. It is dress-up and never means the food is spoiled or unsafe.
- Appears for Use by within 2 days and Best before within 3 days. A product with no date never gets it (no invented urgency). A date that has already passed keeps the ghost and shows the visible text "Date has passed" (author decision 2026-11-19). The text is a plain fact: it never says the food is spoiled or unsafe.
- After a cooking confirmation: the ghost cheers or takes the hood off. Copy such as "A little kitchen magic." No guilt, shame, threats or streaks.

## Rules for every screen

- Use real `Text` and accessible controls. Date, quantity and button labels stay readable. Illustrations may crop on small phones, controls never do.
- Support the largest Dynamic Type sizes, VoiceOver labels on every control and on the ghost state (for example "Use by 7 Nov, use soon"), and Reduce Motion (`AccessibilityInfo.isReduceMotionEnabled`) with a still alternative.
- Read colours from `useTheme()`. No colour literals in screens. Reduce decoration on dense screens such as review and cooking steps.
- Every screen needs loading, empty and error states (SCREENS.md, ST01 to ST07).
- Production illustrations are separate original assets (backgrounds per theme, food, ghost poses). Keep their generation prompts. Do not copy third-party artwork or the user's screenshots.

## Tokens: proposed, not approved
Values in `ReapEat/src/theme/tokens.ts` are proposals. State on 2026-12-02 (the contrast test still guards the same 15 text pairs per theme; it was re-run and passes with the full Jest run of 2026-12-02), against WCAG AA (4.5:1 for text):
- Guarded by `src/theme/__tests__/contrast.test.ts` (15 text pairs per theme, all passing): the pairs used by the fridge, tab bar, buttons, date pills and banners, plus the Add Product form. The input placeholder (`#7A5C3A` on `#FDFAF3` by day, `#C4A583` on `#3D2B20` by night) and the error text (`#A32A1D` and `#FF6B6B` on the background) were changed for the Add form and now pass (recomputed 2026-11-26: placeholder 5.89 and 5.79, error text 5.39 and 4.88).
- Earlier Fridge changes that stay: the pumpkin button is slightly darker (`#BC4F27`), the active tab is a filled pill with dark or cream text, date pills follow the reference (night pills are light with dark text), and the "Date not set" text shares the readable pill text colour.
- Still failing: success text on the day background (`#2E7D32` on `#FBD9B1`, 3.82:1 recomputed 2026-11-26; the earlier record said 4.39). No component uses `successText` yet, so nothing on screen fails today. Fix it before the first success message is built.
- The notice and warning colours added since 2026-11-26 (S07 cap notice and "Check more" banner, the S05 passed-date note, the Settings allergen rows and notes, "quantity not verified", allergen-incomplete banner, pantry note, S09 and S10 error and stock notes, the S04 "Check this" marker, the S13 date-review panel and the passed-Best-before warning) have not been measured separately. Treat them as UNCHECKED unless they reuse a pair above. Some, such as the date-review panel, reuse `warningBackground` with `warningText`, but that pair is not in the 15 either.
- Non-text parts (icons, borders, the 3:1 rule) have not been checked. By eye on the simulator, the border of an unselected allergen row in Settings is hard to see at night.
- Re-measure after any token change with the script in the `reap-eat-design` skill (it exits 1 while any text pair fails).
## Art and fonts (interim)
- All pictures in `ReapEat/src/assets/reference/` are interim art cut programmatically from `design/approved-day-night.png`, not production assets (`README.md` there has the regeneration steps).
- Ghost art (updated 2026-12-02): `ghost-normal.png` is a normal (uncostumed) ghost cut from the reference, and `Ghost` variant `normal` now really is the normal ghost. It is used on the Fridge empty state, the S07 no-match state and the Cook empty state. The costume (`ghost-reaper.png`) appears only on near-date surfaces (Fridge and Cook cards, `PhotoGhostOverlay`) and inside the one-time costume-off sequence; `src/__tests__/ghostGuard.test.ts` enforces this. Still missing: final art for the normal pose, a shrug or empty-state pose, a joyful or celebration pose, and food art for anything outside spinach, tomatoes, eggs and bread. Foods without art show `FoodThumb`, a letter placeholder (interim). S08, S09 and S10 show no ghost. The celebration card (`CookingDoneScreen`) plays `GhostCostumeOff`: costume about 0.5 s, crossfade of 250 ms to the normal ghost with one hop, then still; Reduce Motion shows only the final still ghost; smoothness on a phone is unmeasured (DEVICE-ONLY). The header art used to be stretched in the strip under the status bar; since 2026-12-02 (commit 70e2784) it is cropped to its own aspect ratio and anchored bottom and 70% across (`kitchenHeaderLayout.ts`), so the baked top band is clipped. Not yet accepted by the author against the approved reference (Q27).
- Ghost on the captured photo (S13): a strip above the photo, right aligned, overlapping the photo's top-right corner by 16 pt; name, quantity and date sit below the photo. A still image, so Reduce Motion needs no extra path.
- Cards (2026-12-02): Fridge cards have one fixed size per text size (`cardHeight()`, font scale capped at 3.2; 179 x 130 pt at the default size in two columns; the single-column fallback starts at font scale 1.35), names on one line with tail ellipsis. Cook cards have a minimum height of 104. Open: an empty gap between quantity and date pill at large sizes.
- Fridge header (2026-12-02, commit 70e2784): a control cluster drawn over the art below the status bar (`FridgeHeaderControls`): Add (+), a text pill "Allergens" (no allergen icon art exists; accessibility label "Allergens and settings"), and a sun / moon toggle. The toggle shows the icon of the mode a tap switches TO (moon while light, sun while dark); the icons are our own drawings made of Views (`ThemeIcons.tsx`, no `react-native-svg`). Controls are 44 pt with a semi-opaque theme surface (`controlSurface`) and a thin border (`controlBorder`) so they stay readable over the painting; the Allergens label stops growing at text scale 1.2. The title is centred on one line and shrinks at larger sizes. Contrast of the control surface over the art is not measured (the test ignores alpha).
- Status bar (2026-12-02): the status bar text colour follows the iPhone, not the app theme, in the simulator (`ThemedStatusBar` has no visible effect; cause not found, Q29). `StatusBarScrim` draws a stepped semi-transparent veil behind the status bar inset in `KitchenHeader` (dark when the iPhone is dark, light when it is light, max opacity 0.55) so the clock stays legible whichever way the app and the iPhone disagree. Not checked on a phone.
- Header art (2026-12-02): both PNG files carry a smeared band in their top ~170 px. The files are unchanged; `kitchenHeaderLayout.ts` draws the picture larger than its box and shifts it so the band is clipped, keeping the aspect ratio (`ART_TOP_CROP_PX` 184, `ART_ANCHOR_X` 0.7).
- Cards (2026-12-02): cards in one grid share one height, including the optional "Date has passed" line (`cardExtrasFor` and `cardHeight(..., extras)`).
- Settings (S12, first version, titled "Allergens and settings"): opened by the "Allergens" pill; no icon art. Appearance is one switch "Follow my iPhone's light or dark setting" (on = System, the default); choosing Light or Dark is done with the header toggle, which turns the switch off. There is no Light / Dark / System control. Allergen toggles and the honesty texts are always visible; no composition row yet.
- Serif face: Georgia (ships with iOS) stands in for the reference serif in `src/theme/typography.ts`. The font is not chosen. Check the licence of any font before adding it.
- Dynamic Type: headings and tab labels are capped (`HEADING_MAX_SCALE` 1.6, `TAB_LABEL_MAX_SCALE` 1.3); body text scales fully. Screens were seen on the simulator at accessibility-medium only. The largest accessibility sizes and VoiceOver are UNCHECKED on S04, S07, S08, S09, S10 and S13 (the add-by-photo, cook-scan and cook-flow shots were taken at accessibility-medium or extra-small only).
