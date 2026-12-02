# Product cards: equal size, one-line names, letter placeholder (2026-12-02)

Evidence level: **simulator only** (iPhone 17, iOS 26.5, id 41EC80DD-...), **in-memory data**, **driver-driven**.
No physical iPhone was used.

## How the shots were taken
- A temporary driver screen (deleted afterwards) replaced `App.tsx` and rendered the real `FridgeView` and `CookLotCard` with seven in-memory items: Milk, Orangensaft, Schmelzkäse Eckerl Mix Kräuter Paprika, Tomatoes, Spinach, Eggs, Bread. Dates are mixed (near, far, none, one passed) so some cards have a ghost.
- Nothing was written to the database. The simulator database was compared with `sqlite3` before and after: identical rows (it holds one lot, Milk 1 l; there is no Orangensaft lot on the simulator, so the author's Orangensaft lot is not here to check).
- The driver switched scenes through a local HTTP poll; appearance and text size were set with `xcrun simctl ui`. Shots with a name ending `-b` or `-lower` are scrolled by shifting the content, not by touch.
- Card sizes were logged with a temporary `onLayout` hook in the two card files (restored afterwards).
- Day shots (03, 04, 07, 08, 11, 13) were opened and show the light theme. Night shots show the dark theme.

## Measured sizes (points, `onLayout`)
| Text size | Layout | Fridge cards (7) | Cook cards (7) |
| --- | --- | --- | --- |
| large (default) | 2 columns | all 179 x 130 | width 370, height 104 (Eggs with "Date has passed" 106.7) |
| accessibility-medium | 1 column | all 370 x 257 | width 370, height 134 to 160 |
| accessibility-extra-large | 1 column | all 370 x 343 | width 370, height 179 to 251 |

Fridge cards: identical width and height for every name length, with and without a ghost. Cook cards have a minimum height only (by request), so they differ at large text.

Note: accessibility-medium already triggers the existing single-column fallback (font scale at or above 1.35). The 2-column grid is seen at the default size (shots 01 to 04).

## Not checked
- Physical iPhone, the author's real font size, VoiceOver (all device-only; the accessibility label was checked in Jest only).
- Sample-fridge cards, the edit tap, and the passed-date second line on the Fridge card in the screenshots (Eggs sits further down; its size is in the log above).
- The gap between the quantity and the date pill is large at big text sizes (the fixed height is a safe upper bound).
