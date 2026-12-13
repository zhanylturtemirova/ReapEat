# Author-provided iPhone screen recordings, review of 2026-12-02

Scope: what the recordings visibly show of the user scenario. Nothing else.

Limits (apply to every file below):
- The recordings are the author's evidence of a visible user scenario on her iPhone. No agent captured them.
- They do **not** measure OCR accuracy. There is no ground-truth comparison of recognised text. A date read from a carton on screen is a visible observation only.
- They do **not** identify the build type (Debug or Release) and must not be used as proof of it.
- Frames were sampled (8 per file, evenly spaced, middle of each eighth). Anything between the sampled frames was not seen. Clock times are on-screen iPhone times (CET); file creation times are UTC (`ffprobe` tag), one hour earlier.
- No video was copied into the repository. Frames are in `/tmp/rpreplay-frames/` (outside the repository). Nothing in `Downloads` was deleted or changed.
- Tools: `ffprobe` and `ffmpeg` from `/opt/homebrew/bin` (frames scaled to 402 px width, tiled 4 x 2 per file), `mdls`. The images were looked at with the image-capable read tool.

## Files

| File | Size (bytes) | Duration | Resolution, codec | Created (UTC, `ffprobe` tag) | On-screen clock |
| --- | --- | --- | --- | --- | --- |
| `RPReplay_Final1796227447.MP4` | 69,720,725 | 50.9 s | 1206 x 2622, HEVC, 60 fps, with audio track | 2026-12-02 16:04:07 | 17:03 to 17:04 |
| `RPReplay_Final1796228622.MP4` | 25,000,540 | 32.4 s | same | 16:23:42 | 17:23 |
| `RPReplay_Final1796229162.MP4` | 33,959,762 | 55.4 s | same | 16:32:42 | 17:31 to 17:32 |
| `RPReplay_Final1796229828.MP4` | 41,722,784 | 23.9 s | same | 16:43:48 | 17:43 |
| `RPReplay_Final1796230068.MP4` | 30,885,484 | 27.8 s | same | 16:47:48 | 17:47 |

The audio tracks were not listened to.

## 1. `...227447` (50.9 s), add a product by photo

Frame times (s): 3.2, 9.6, 15.9, 22.3, 28.7, 35.0, 41.4, 47.8.
- 3.2 and 9.6: Fridge tab, dark theme. Two cards, "Orange j..." 1 l and "Yogurt" 180 ml, both "Date not set". Header controls (+, "Allergens", sun icon), "What can I cook?" button, tab bar Fridge / Cook / Saved.
- 15.9: "Add product" form: "Scan with camera" button, Name, Quantity, Unit, Date type (Use by / Best before / Unknown selected), optional Manufacture date, Save (disabled look) and Cancel.
- 22.3: "Scan with camera", "Step 2 of 2: Photograph the date text (optional)". A close-up of a white carton with a stamped date reading "13.12.26" (out of focus). Buttons "Take photo" and "Skip".
- 28.7: "Check the product": the captured photo of a carton labelled "Vollmilch", the note "We filled in only what we could read from your photos...A date or a photo never shows that food is safe to eat." Name field filled with "Vollmilch", chips "Vollmilch" and "Latte intero", Quantity 500 ml with a "Check this" marker, keyboard open.
- 35.0 and 41.4: an orange panel "We are not sure about the date": "Printed: 13.12.26 (Date type not printed)", a chip "13 Dec 2026", a note that the two-digit year makes the century a reading and not a fact, buttons "Type a date" and "None of these (no date)". Date type stays "Unknown".
- 47.8 (17:04): back on the Fridge with a new card "Milk" 500 ml "Use by 13 Dec" next to the two earlier cards. The name was changed from "Vollmilch" to "Milk" between frames (keyboard suggestions in earlier frames show "Milk"); the edit itself was not sampled.
- Not seen in the sampled frames: step 1 of the camera flow, any permission dialog, any error state.

## 2. `...228622` (32.4 s), edit, select, find recipes

Frame times (s): 2.0, 6.1, 10.1, 14.2, 18.2, 22.3, 26.3, 30.4.
- 2.0: Fridge with Milk 500 ml "Use by 13 Dec".
- 6.1: "Edit product" for Milk: Use by selected, Expiry date being typed (day "3", month 12, year 2026), numeric keypad.
- 10.1 and 14.2: Fridge, Milk now "Use by 3 Dec" with a small hooded ghost with a scythe above the card.
- 18.2: Cook tab: "Scan a product" button, "1 selected" (Milk, with the ghost), Orange juice, Yogurt, a stepper "Missing ingredients allowed" at 10, "Find recipes".
- 22.3 and 26.3: the same Cook screen with the "Cook" title drawn over the status-bar clock (visible overlap in these two frames; the 18.2 frame shows the title just below the clock).
- 30.4: "Recipes for you": "Chosen: Milk", "Missing allowed: 9", "Opened 10 of 112 recipes found for Milk." Cards "Apam balik" and "Arroz con Leche Recipe", each "Missing: 5 ingredients" with a list, "Not counted (pantry staples)", an "Allergen info incomplete" tag and a source site name. Visible detail: the stepper showed 10 at 26.3 and the results show 9 at 30.4; what happened between is not in the sampled frames.

## 3. `...229162` (55.4 s), recipe, cooking, confirm usage

Frame times (s): 3.5, 10.4, 17.3, 24.2, 31.2, 38.1, 45.0, 51.9.
- 3.5: "Recipes for you" list (same two cards).
- 10.4: recipe "Blini Pancakes": "Save recipe" button, "Allergen information is incomplete. Check the ingredients yourself.", ingredient list with states "Missing", "Pantry staple assumed", "Quantity not verified" and "Allergen status unknown" on every line.
- 17.3: scrolled ingredient list (Buckwheat, Flour, Salt, Yeast, Milk 1 cup, Butter, Egg).
- 24.2: cooking, "Step 1 of 13" with the instruction text, Previous (disabled look) and Next.
- 31.2: "Step 9 of 13: Pan-Fry the Blini".
- 38.1: "Used ingredients?": Milk ticked, "Quantity not verified. Enter the amount you used", Used 500 ml typed, "This will change: Milk (Use by 3 Dec): from 500 ml to 0 ml", "Confirm and update fridge", numeric keypad.
- 45.0 and 51.9: a card "A little kitchen magic. Your fridge now shows what is left." with a ghost picture and "Back to my fridge".
- Not seen: the Confirm tap itself, any error state.

## 4. `...229828` (23.9 s), Saved recipe and airplane mode

Frame times (s): 1.5, 4.5, 7.5, 10.4, 13.4, 16.4, 19.4, 22.4.
- 1.5: Fridge: only Orange juice and Yogurt remain (no Milk card).
- 4.5: the Blini Pancakes detail, scrolled, tab bar with Saved active.
- 7.5: iOS Control Centre open with the "Screen Recording" indicator; the Wi-Fi and airplane controls are visible.
- 10.4: app-switcher style view of the app (Blini Pancakes, "Saved" tab), status bar showing the airplane icon.
- 13.4: the iPhone home screen (app icons, a Google Translate widget, a "55" badge on Messages). The ReapEat icon is a plain grid placeholder with the label "ReapEat".
- 16.4 to 22.4: the app reopened with the airplane icon in the status bar. "Saved" tab lists "Blini Pancakes, Source: thespruceeats.com" with "Remove". The detail opens: "Checked against your fridge as it is right now. Missing: 6 ingredients." (it said 5 before the milk was used up), "Saved" button, steps listed, all with no network indicator.
- Visible only: a saved recipe opened while the status bar shows airplane mode. How the app was closed and reopened is not in the sampled frames.

## 5. `...230068` (27.8 s), theme toggle

Frame times (s): 1.7, 5.2, 8.7, 12.1, 15.6, 19.1, 22.6, 26.0.
- 1.7: Fridge in dark theme with a sun icon in the header.
- 5.2 to 26.0: Fridge in light theme with a moon icon; the same two cards. The screen is unchanged in the seven light frames. The tap itself is not in a sampled frame.
- The header art differs in crop between the first and the later frames only through the theme change; no layout fault was seen.

## Developer UI, errors, and the build

No yellow warning toast and no red error box appeared in any sampled frame. No conclusion about the build type is drawn from that. No frame shows the Metro or Xcode UI.

## Flags before publishing any video

- `...229828`: frames 7.5 and 13.4 show the iOS Control Centre with mobile carrier names, the home screen with the names of other installed apps, a Google Translate widget and a Messages badge (55). Review or crop before publishing.
- All files: the status bar shows the time and battery; the clock reads 17:03 to 17:47 on 2026-12-02. Nothing else personal was seen in the other four files (product photos show a carton only). The audio tracks were not listened to, so voices or notification sounds are UNKNOWN.

## Other recordings, listed only (not reviewed, not copied)

Mac screen recordings on the Desktop:

| File | Size (bytes) | Duration | Resolution |
| --- | --- | --- | --- |
| `Screen Recording 2026-12-02 at 17.50.40.mov` | 19,139,147 | 25.9 s | 3024 x 1964 |
| `Screen Recording 2026-12-02 at 19.30.01.mov` | 2,420,130,214 | 2036.2 s (33.9 min) | 3024 x 1964 |

Folder `/Users/zhanylturtemirova/Documents/funds and grands/reapeat-demo/` (72 entries, the author's demo drafts, not reviewed). Videos in it:

| File | Size (bytes) | Duration |
| --- | --- | --- |
| `ReapEat-demo-draft-v1.mp4` and `ReapEat-demo-draft-v1 copy.mp4` | 22,105,410 each | 166.6 s |
| `ReapEat-demo-final.mp4` | 22,106,680 | 167.6 s |
| `ReapEat-intro-v2.mp4`, `-v3-semicircle.mp4`, `-v4-oval.mp4` | 340,696 / 343,952 / 349,462 | 4.0 s each |
| `ReapEat-outro-v4-oval.mp4` | 409,158 | 4.0 s |
| `intro.mp4`, `outro.mp4` | 293,534 / 376,601 | 3.0 s / 4.0 s |
| `clip01..05-edited.mp4` | 5,415,405 / 2,325,197 / 4,338,457 / 5,231,360 / 1,997,418 | 43.1 / 30.2 / 46.2 / 18.8 / 26.2 s |
| `clip01..05-landscape-preview.mp4` | 6,049,834 / 2,519,267 / 5,748,725 / 6,005,601 / 1,402,702 | 51.0 / 32.4 / 55.4 / 23.9 / 27.8 s |

The folder also holds images, scripts, frames and fonts (not listed).
