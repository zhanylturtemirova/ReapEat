# Add by photo: simulator screenshots (2026-11-30)

## Evidence level (read this first)

- **Simulator only** (iPhone 17 simulator, iOS 26.5, Xcode 26.6). **Not a phone. Not the camera.**
- **Real native text recognition** (the app's own Swift module `ReapEatTextRecognizer`, Apple Vision, language correction off) run on the author's **real still photos** from `ReapEat/docs/feasibility/ocr-samples/`. These are "sample photos, not the camera".
- **A temporary development tool drove the taps.** Tapping is not available here, so a throw-away driver (deleted afterwards) called the same hooks and views the screens use: `useScanFlow` + `ScanFlowView`, `useReviewDraft` + `ProductDraftView`, `saveReviewedProduct` on the real `InventoryService` and real SQLite, `useFridge` + `FridgeView`. The real `AddProductScreen` buttons, the Scan button, the permission request and the dev sample list were **not** tapped in the simulator (they are covered in Jest only).
- The S04 "lower" shots are the same screen shifted up by the driver, because scrolling was not available.
- The date-type answers (Best before for all three) and the milk quantity "1 l" were **test choices by the driver**, not facts about the products. The milk quantity is not printed on the photographed face, so the driver typed it, as a user would.
- Not checked: the live camera, the camera permission dialog, camera photo quality, VoiceOver, the largest Dynamic Type sizes.

## Photo pairs

| Product | Label photo | Date photo |
| --- | --- | --- |
| cheese | photo_2026-11-30 17.53.02.jpeg | IMG_3304.HEIC |
| jar | photo_2026-11-30 17.53.00.jpeg | IMG_3306.HEIC |
| milk | photo_2026-11-30 17.52.58.jpeg | IMG_3303.HEIC |

## Folders

- `night/` (dark appearance, accessibility-medium text): cheese, jar and milk through capture, S04 and (night only) save to real SQLite; `16` is the Fridge right after the saves; `17` is the Fridge after an app relaunch at **extra-small text** (to show all lots on one screen).
- `day/` (light appearance): cheese and milk through capture and S04 without saving; `17` is the Fridge after relaunch at extra-small text. All day shots were opened and checked: light backgrounds.

File order per product: `01/11` capture step 1 with the photo waiting for "Use this photo", `02/12` capture step 2 (date photo), `03/13` S04 top (recognition result), `04/14` S04 lower (date question or date chips), `05/15` S04 after the driver's choices. Jar is `06` to `10` (night only).

## What the screens show

- Cheese: name SCHMELZKÄSE and 250 g from the label (quantity carries "Check this", confidence 0.3). The stamp 27.03.2027 has no Use by / Best before word, so the form shows "We found 27.03.2027. Is this Use by or Best before?" with Use by, Best before and "This is not an expiry date (discard)". Save stays disabled until one is chosen. Expiry stays empty until then.
- Jar: TOMATENSAUCE, 330 ml, found date "29 10 2028", same question.
- Milk: name Vollmilch, no quantity, the stamp 13.12.26 is ambiguous (two-digit year). Expiry stays empty, the reading "13 Dec 2026" is a chip, plus "Type a date" and "None of these".
- Name chips include a misread ("Serviervorschilag" for "Serviervorschlag"). Real recognition is imperfect, which is why every field stays editable.

## Database (sqlite3, `reapeat.db` in the simulator container)

After the night run (before restore), the table held the author's Milk 1 l (unchanged) plus: SCHMELZKÄSE 250 g bestbefore 2027-03-27; TOMATENSAUCE 330 ml bestbefore 2028-10-29; Vollmilch 1 l bestbefore 2026-12-13 (expiry stored at local noon). The Fridge showed them after an app relaunch (`night/17`, `day/17`).

## Cleanup

The database was restored from a backup taken before the run; a `.dump` diff against the backup was identical and only `Milk|1.0|l|useby` remains. The driver file was deleted, `App.tsx` was restored byte-identical to the backup, appearance is dark and text size is accessibility-medium again.
