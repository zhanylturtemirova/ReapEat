# Vision Framework OCR — Feasibility Test Result

**Task:** 0.4 (and 37, first step only)
**Status:** PARTIAL. Mac still-image runs (Results 1 and 3), a simulator run (Result 4) and phone-camera photos recognised on the Mac (Result 5, 2026-12-01) are recorded below. The device run (Result 2: recognition ON the phone, raw lines, speed) is still **PENDING**; the author reports that the camera scan works on the phone (AUTHOR-REPORTED, not captured).

---

> ⚠️ **GATE (updated 2026-11-30):** this gate originally said task 10.1 could not begin before a device run. The decision note of 2026-11-22 in `tasks.md` says recognition work waits for the OCR record of task 37, not for a device run. Task 10.1 was implemented after the Mac and simulator results above were recorded, and tested in Jest and on the simulator. What still needs the device section is the **verdict** "feasible on a phone" (task 0.4) and any claim about camera photos, speed and permissions.

---

## Result 1: Mac, still photos (2026-11-30)

**Evidence level, exactly:** Mac, Apple Vision `VNRecognizeTextRequest`, 6 recompressed still photos, German packaging. NOT the iOS simulator app, NOT the React Native module, NOT a physical iPhone, NOT live camera.

### Setup

| Item | Value |
| --- | --- |
| Script | `ReapEat/scripts/vision-ocr-check.swift` (single file, no dependencies; compile with `swiftc`) |
| Raw output | `ReapEat/docs/feasibility/vision-ocr-raw-2026-11-30.json` (text, confidence and boxes only, no images) |
| macOS | 26.7.3 (build 25G342) |
| Xcode / Swift | Xcode 26.6 (17F113), Apple Swift 6.3.3 |
| Request | `recognitionLevel = .accurate`, `recognitionLanguages = ["de-DE", "en-US"]`, run once with `usesLanguageCorrection = true` and once with `false` |
| German supported | Yes. `supportedRecognitionLanguages()` on this Mac listed `de-DE` (30 languages in total) |
| Timing | Per request, after one discarded warm-up run. Mac only |
| Input | `ReapEat/docs/feasibility/ocr-samples/` (960x1280 JPEGs, 77 to 123 KB, apparently recompressed by a messenger, so weaker than camera originals). The folder is git-ignored: the photos show the author's hand and fridge |

The "expected" column below is my own reading of the photos, made before I looked at the OCR output. Small print at 960x1280 can be misread by me too, so it is not ground truth.

### Results per image

Result scale: exact (characters identical), partly (found with errors or incomplete), missed (not in the output). "n/a" means the item is not printed on that face.

| # | Photo | Product | Name | Net quantity | Printed date | Wrong reads | Time on / off (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 17.52.40 | clever Schmelzkäse, tub bottom | partly: "clever" exact; no product name is printed on this face | exact: "e 250 g" (also "8 Eckerl =") | expected `27.03.2027` and `L6258B11 14:30`: **missed**, no line for the stamp in either setting | "95190S" for the upside-down "906156"; nutrition value "2,0 g" where I read "7,0 g" (both settings; my reading is uncertain); with correction off "GEPRUFTE" for "GEPRÜFTE" | 257 / 220 |
| 2 | 17.52.54 | Deluxe Tomatensauce, jar back and lid | partly: "Tomatensauce mit Ru" (cut by the thumb), "AUCE" | exact: "350 g e/330 ml" and "330 ml" | expected `29 10 2028`: **exact** ("29 10 2028 LR30", batch code cut short, both settings) | "10.34 FD5 NA32" for the first stamp line (I read "10 34 FD5 NA32"; the orchestrator read "N0.34"; cannot be settled at this resolution); "LR30" for "LR302"; "Dis: siehe Deckel." for "bis: siehe Deckel."; "Strcichgold" and "BILA" are other products in the background; ingredient text mostly garbled | 289 / 164 |
| 3 | 17.52.56 | Kärntnermilch Vollmilch, carton top | exact: "Vollmilch", "Latte intero"; brand misread | exact: "e 500 ml" | expected `13.12.26`: **partly**, read as "12.26 203056" (on) and "12.2620356" (off). The day "13." is lost | "Kärtnermilch" (on) and "Kämtnermilch" (off) for "Kärntnermilch"; "203056" and "20356" for batch "L260316"; "clevor", "HAL", "VOlL" and "OSSEE" are background products | 156 / 121 |
| 4 | 17.52.58 | same milk, front | exact: "Vollmilch", "Latte intero"; brand misread ("Käminermilch") | n/a (no quantity on this face, I see none) | n/a (no date); no false date | "clever" is the carton behind, not this product; "OHNE Sen TECHNIK" is the "OHNE GEN TECHNIK" badge; "HUTZI" and "EE2OESTEL1E" noise (off) | 125 / 118 |
| 5 | 17.53.00 | Deluxe Tomatensauce, front | exact: "Deluxe", "TOMATENSAUCE", "mit aromatischem Rucola und Parmigiano Reggiano" | exact: "330 ml" | n/a (none printed); no false date | "FUR" for "FÜR" (both settings) | 114 / 88 |
| 6 | 17.53.02 | clever Schmelzkäse Eckerl Mix, lid | partly: "SCHMELZKASE ECKERL MiX" (Ä read as A, i as "i") | exact: "250 g" | n/a (none printed); no false date | "SCHMELZKASE" for "SCHMELZKÄSE" (both settings), "PUTENSCHiNKEN" | 126 / 111 |

Totals on these photos:

- Date stamps: 3 printed, 3 products. **Vision read 1 of 3 exactly** (`29 10 2028`), 1 partly (`13.12.26` came back as `12.26` with the day missing) and missed 1 (`27.03.2027`, no line for it at all).
- Net quantity: 5 of 5 printed quantities exact (250 g twice, 330 ml twice, 500 ml once; the jar also gave "350 g e/330 ml").
- Product name: a usable name came out on 4 of 6 photos (milk front, tomato front, cheese lid, milk top). The tub bottom has none to read and the jar back is cut.
- Brands and accents: the "Kärntnermilch" brand was misread on both milk photos; "Ä" and "Ü" were lost on the all-caps lines in both settings.

### Date photo against name photo, per product

| Product | Photo with the date | Would that photo alone be enough? |
| --- | --- | --- |
| Schmelzkäse | #1 (tub bottom) | No. The date was not read, and the face has no product name, only "clever" and "250 g". The lid photo (#6) gives name and 250 g but has no date. |
| Tomatensauce | #2 (jar back, lid stamp) | Partly. It gave the date exactly, "330 ml" and "350 g e/330 ml", and a truncated name ("Tomatensauce mit Ru"). The front photo (#5) gives the clean name. |
| Vollmilch | #3 (carton top) | For name and quantity yes ("Vollmilch", "500 ml"). For the date no: the day was lost. The front photo (#4) added nothing that #3 lacked. |

### Language correction on against off

| Aspect | Observation |
| --- | --- |
| Date lines | Identical on the jar ("29 10 2028 LR30" in both). On the milk "12.26 203056" (on) against "12.2620356" (off): off dropped a digit and a space. No date digit was changed by language correction in this set. The cheese stamp was missed in both. |
| Umlauts | On restored "GEPRÜFTE"; off gave "GEPRUFTE". "SCHMELZKASE" and "FUR" were wrong in both. |
| Number text | On normalised spacing ("25 g" against "25g") |
| Confidence | **On: every line reported 1.0**, including wrong reads ("Khetlauct", "Strcichgold"). Off: coarse steps 0.3, 0.5 and 1.0. With correction on, the confidence value cannot separate good lines from bad ones, so the 0.6 "check this" threshold in task 11.1 would never fire. With it off it is a weak signal (0.3 on all of the nutrition numbers, 1.0 on some garbage) |
| Speed | Off was faster on all 6 images (88 to 220 ms against 114 to 289 ms) |

Two or more settings on the same image are not independent samples, so this is 6 photos, not 12.

### Strings that look like dates but are not

The date parser (task 38) must not turn these into dates. All appeared in the OCR output, or are printed next to the stamp:

| Text | Where | Why it could be mistaken |
| --- | --- | --- |
| `14:30` | printed after `L6258B11` on photo 1 | A time. It was not in the OCR output (the stamp was missed) but it would be in a correct read |
| `10.34` ("10.34 FD5 NA32") | jar lid, first stamp line | Fits day.month or a time. 10.34 is not a valid date, but "10 34" could be tried as month and two-digit year |
| `12.26` | milk, left of the lost day | Matches month.two-digit-year (December 2026). The real stamp is `13.12.26`, so a parser that accepts it would produce a date without a day. The design treats month and year only, and a two-digit year, as ambiguous, which is the right outcome |
| `203056`, `12.2620356` | misread batch "L260316" | Six or more digits |
| `L6258B11`, `LR302`, `FD5 NA32`, `L260316`, `85/A/03624` | stamps | Batch and line codes. `85/A/03624` contains slashes and digits |
| `10053053`, `9 010437 004275`, `95190S`, `BY 70025` | lot number, barcode, approval mark | Long digit runs |
| `3,5%`, `1206 kJ/291 kcal`, `8400 kJ/2000 kcal`, `800W`, `1-2 Min.`, `ca. 5 Min.`, `4 Tagen` | nutrition and preparation text | Digits with separators, and `1-2` reads like a day range |

### What the evidence supports

On these photos, Vision on a Mac read 1 of 3 printed date stamps exactly, 1 partly and missed 1. It read all 5 printed net quantities exactly, and product names where they were printed in large type. It misread small and curved text and lost accents in capitals. The result is: **name and quantity from front labels looked usable on this sample; the stamped date was not reliable, and the reads of the date photo cannot be trusted without the user checking the date.** That matches the product rule that a recognised date is only a draft for the user to confirm.

### Limits

- n = 3 products, 6 photos, 3 date stamps. One of three is not a rate.
- JPEGs recompressed by a messenger at 960x1280; camera originals are sharper. The result may be better or worse on camera photos. This is not tested.
- One lighting (dim fridge light), a hand holding the product, glare on glass and foil in places.
- German and Austrian packaging only. Nothing is known about English packaging.
- Still images on a Mac. No live camera frames, no speed on a phone (timings above are Mac figures), no check of the same API on iOS 18 or 27.
- The "expected" column is my own reading of 960x1280 images. Where I and the orchestrator disagreed (first stamp line on the jar) it stays open.
- Why the cheese stamp was missed is not known. Untested ideas: low contrast of the light ink stamp on the white lid, a tilted line, a dark photo. No preprocessing was tried.

### New open questions

1. German date keywords: none of the three date stamps carried a keyword. Printed keywords such as "MHD", "mindestens haltbar bis", "verbrauchen bis" and "bis: siehe Deckel" are German. Which keyword set the DateParser accepts (task 38 lists English only, Q3) is open. Without a keyword the date type would be `unknown` and the user would pick Use by or Best before.
2. German product names against an English recipe search. TheMealDB needs "milk", not "Vollmilch", and "tomato sauce" or "tomatoes", not "Tomatensauce". A German-to-English name map, or the user typing the English name, is undecided.
3. Two-digit year: `13.12.26` must be ambiguous per requirement 23 (a suggestion chip, never prefilled).
4. Unspaced or space-separated dates: `29 10 2028` has spaces and no separator. The design lists spaces as a separator, but the unusual layout needs a test.
5. Day lost in a partial read (`12.26` for `13.12.26`): the parser must not return a date for month and year alone.
6. Background products in the frame ("clever" carton behind the milk, "Streichgold", "BILA"): the name extractor needs the largest or most central text, not the first brand it sees.
7. Confidence is 1.0 on everything with language correction on. Decide whether to run with it off, or to run both and compare lines.
8. Accents lost on capitals ("SCHMELZKASE"): the name normaliser should fold accents before matching.
9. A date-stamp-only photo may need a second attempt (retake prompt) when no date line is found.

### Result table for the author's template (Mac run)

| Field | Value |
|-------|-------|
| Date tested | 2026-11-30 |
| Device used | **none (Mac, macOS 26.7.3, Xcode 26.6)** |
| iOS version | not applicable |
| Product tested | 3 products on 6 photos: clever Schmelzkäse, Deluxe Tomatensauce, Kärntnermilch Vollmilch |
| Raw OCR output | `vision-ocr-raw-2026-11-30.json` |
| Number of text items detected | 7 to 39 lines per photo (see the raw file) |
| Were any ingredient names detected? | Product names: yes, on 4 of 6 photos. Ingredient list text on the jar back: garbled |
| Was any date text detected? | 2 of 3 stamps found, 1 exact, 1 partly. 1 missed |
| Verdict | **Needs further testing.** Not a device result. No claim of feasibility on a phone |

---

## Result 2: physical iPhone (PENDING)

| Field | Value |
|-------|-------|
| Date tested | PENDING |
| Device used | PENDING (iPhone 17, iOS 27.0.1, author-reported) |
| Raw OCR output | PENDING |
| Verdict | PENDING |
| Author-reported, 2026-12-01 | The app ran on her iPhone 17 (iOS 27.2.1): permission dialog worked, a manual save persisted, a milk scan with the in-app camera "passed like the test". **AUTHOR-REPORTED, not observed by an agent.** The raw recognition output of the phone was NOT captured, so its quality and speed are unmeasured. Camera originals from the app were recognised later on the Mac: see Result 5 |

The Feasibility Vision Test screen (`FeasibilityVisionScreen.tsx`) only captures a photo and runs no OCR. The native text-recognition module now exists (task 37.1, Result 4) and is used by the Add by photo and Cook scan screens, so a device run can be made through those screens once an install works (see `ReapEat/docs/FIRST_BUILD.md`).

### Pass / Fail criteria (unchanged)

| Criterion | Required for pass |
|-----------|-------------------|
| Camera opens without crash | Yes |
| At least one text item detected on a real label | Yes |
| At least one recognisable ingredient word detected | Preferred (not hard gate) |
| Date pattern detected (`DD/MM/YYYY`, `MM/YYYY`, etc.) | Preferred (not hard gate) |

If the camera opens but zero text items are detected on a real label, evaluate the **Google Cloud Vision fallback** (1,000 requests/month free tier, not rechecked) before Phase 2 recognition work. It would send images off the device and needs explicit user consent (requirement 13).

## Fallback plan

If `VNRecognizeTextRequest` returns no usable text on the test device:

1. Evaluate [Google Cloud Vision API](https://cloud.google.com/vision/docs/ocr), Text Detection endpoint.
2. Free tier: 1,000 units/month.
3. Requires sending the captured image to a remote endpoint (privacy implication: document and add a user consent prompt).
4. Update `design.md` § OCR Adapter to reflect the fallback before starting task 10.1.

---

_This document is part of the Phase 0 feasibility gate. See `tasks.md` task 0.4 for full context._


---

## Result 3: Mac, camera originals and generic preprocessing (2026-11-30, second step)

**Evidence level, exactly:** Mac (macOS 26.7.3, Xcode 26.6), Apple Vision `VNRecognizeTextRequest`, 5 HEIC camera originals (4032x3024) plus a re-run of the 6 messenger JPEGs from Result 1. NOT the iOS simulator, NOT the React Native module, NOT a physical iPhone app run, NOT live camera, no phone speed. The photos were taken with an iPhone, but the OCR ran on the Mac.

Script: `ReapEat/scripts/vision-ocr-check-closeups.swift`. Raw output (text and confidence only): `ReapEat/docs/feasibility/vision-ocr-raw-closeups-2026-11-30.json`. Nothing in `ocr-samples/` was modified (read only; the viewing copies were made in `/tmp`).

### Orientation

All five HEIC files are 4032x3024 pixels (landscape). EXIF orientation is 6 (rotate 90 degrees clockwise) on IMG_3303, 3305, 3306 and 3307, so their content is upright only through EXIF. IMG_3304 has orientation 1, and its date stamp is printed sideways on the tub (text runs bottom to top in the picture). The script reads the orientation with `CGImageSource` and passes it to `VNImageRequestHandler`. The 6 messenger JPEGs have no EXIF orientation (they are 960x1280, upright). Whether an unrotated pass would also work was not tested, so "orientation must be passed" is the safe rule, not a measured need. The app must pass the orientation of the captured photo.

### File to product mapping (my reading of the images, before the OCR)

| File | What I see | Printed date as I read it | Notes |
| --- | --- | --- | --- |
| IMG_3303 | Kärntnermilch carton, top with white screw cap, stamp on the shoulder | `13.12.26`, then `L260316 /0` and `85/A/03624` | Sharp, dim fridge light, no glare on the stamp, upright via EXIF. The "1" of "12" has a smeared stroke |
| IMG_3304 | clever Schmelzkäse tub, bottom, upside down in the frame (stamp sideways) | `27.03.2027`, then `L6258B11 14:30` | Faint dot-matrix print, low contrast, dim light, a bright patch across the right half. Barcode, nutrition table and "e 250 g" are in the same frame |
| IMG_3305 | Deluxe jar, back label, thumb on the left | none | Extra photo. Lidl logo, nutrition table (cropped), barcode `2044 8721`, `~170677172~`. No date on this face |
| IMG_3306 | Deluxe jar, green lid, stamp on the lid rim | `29 10 2028` and `LR302`; first line `10:34 FD5 NA32` (a colon is visible here) | Sharp, light grey print on green, slight lid glare. Upright via EXIF |
| IMG_3307 | Milk carton front, lower part with barcode and "Latte intero" | none | Extra photo. Barcode `9 004283 008402`. Not a date close-up |

So three of the five files hold the three stamps the author named. Two files are extra and have no date. They are useful as negative samples: no date came out of them.

### Date stamps, per file and variant

Result scale: exact (the date characters identical to my reading), partly, missed. "On/off" is language correction. Variant D (manual crop) was **not run**: no camera stamp was missed in A to C.

| Stamp | A original (on / off) | B 960 px JPEG q0.5 (on / off) | C gray + stretch (on / off) |
| --- | --- | --- | --- |
| IMG_3303 `13.12.26` | exact / exact. Line `13.12.26` (conf 1.0 / 1.0) | exact / exact | exact / exact (conf 1.0 / 0.5) |
| IMG_3304 `27.03.2027` | exact / exact. Line `27.03.2027` (1.0 / 1.0) | exact / exact | exact / exact |
| IMG_3306 `29 10 2028` | exact / exact. Line `29 10 2028 LR302` (1.0 / 1.0) | exact / exact. Split as `29 10 2028` and `LR 302` (on), `LR302` (off) | **partly / partly.** Lines `29`, `10` only, `2028 LR302` lost. Worse than A |

Camera originals, variant A: **3 of 3 stamps exact** on 3 photos, with language correction on and off. Variant B (resolution and compression of the messenger copies, camera framing kept): 3 of 3 exact as well. Variant C: 2 of 3 exact, 1 partly (jar lid broke).

Other text on the same stamps, camera originals:

| File | Batch and neighbours | Read as (A, on) | Exact? |
| --- | --- | --- | --- |
| IMG_3303 | `L260316 /0`, `85/A/03624` | `L260316 10` (B: `L260316 00`, C: `L260316 A`), `85/A/03624` (B: `85/P/03624`) | batch digits right, trailing "/0" varies |
| IMG_3304 | `L6258B11 14:30` | `L6258B11 14:30` as one line (A, C); B split into `L6258B11` and `14:30` | exact |
| IMG_3306 | `10:34 FD5 NA32`, `LR302` | `10:34 FD5 NA32`, `LR302` (C: `10:34` only) | exact in A and B |

### Messenger JPEGs re-run with variant C (generic preprocessing)

| Stamp (earlier photo) | A (Result 1) | C gray + stretch |
| --- | --- | --- |
| Cheese `27.03.2027` (17.52.40) | missed | **partly.** Three separate lines `27`, `.03`, `2027` plus `8` and `2***`. Not one date line, but all three parts are present. A parser reading one line would not see a date |
| Milk `13.12.26` (17.52.56) | partly: `12.26 203056` | **nearly exact.** `13-12.26 25930362`. The day is back, but the first separator is `-` and the batch is garbled |
| Jar `29 10 2028` (17.52.54) | exact: `29 10 2028 LR30` | **worse.** `29`, `34 FD5 NA32`, `T0 2028 LR302`: "10" became "T0" and the line split. One of the earlier exact reads was lost |

So preprocessing helped two stamps and hurt one on these 6 images. It is not a safe default on this sample.

### Language correction on against off

On the three camera stamps and in all variants, no date digit differed between on and off (`13.12.26`, `27.03.2027`, `29 10 2028` identical). On the messenger milk photo, A differed in spacing and one digit run as before (`12.26 203056` against `12.2620356`), not in the date digits. Confidence: with correction on almost every line reports 1.0, including wrong reads (`95190S`, `Lataten`); with it off the values are coarse (0.3, 0.5, 1.0) and gave some signal (batch codes 0.3 to 0.5), but also lowered a correct date once (C, `13.12.26`, 0.5). Confidence is not a reliable date check. Off was faster in 13 of 15 camera image and variant pairs (see the JSON).

### Strings a DateParser must not turn into dates

New, from the camera originals (the earlier list in Result 1 still applies):

| Text | Where | Risk |
| --- | --- | --- |
| `14:30` | right after `L6258B11` on the cheese stamp, read exactly | A time. Also appears as its own line in B |
| `10:34 FD5 NA32` | jar lid, line above the date. The colon is a real colon here (the messenger copy gave `10.34`) | A time, or day.month |
| `L260316 /0`, `L6258B11`, `LR302`, `85/A/03624` | stamps | Batch codes. `L260316` has six digits that look like a date `26.03.16` |
| `9 010437 004275`, `010437 004275`, `9 004283 008402`, `2044 8721`, `~170677172~`, `506156`/`95190S` | barcodes, lot number | Long digit runs |
| `1206 kJ/291 kcal`, `8400 kJ/2000 kcal`, `15 %`, `35 %`, `81 %`, `20%`, `52 %`, `25 g`, `16 g` | cheese nutrition table | Numbers with separators |
| `13-12.26` (C on the messenger milk) | the real date, mixed separators | Must still be accepted, or flagged for the user |

Position matters: on the camera cheese photo the stamp line `27.03.2027` and the batch/time line were read as separate lines, so a parser can take the line that is a complete date and ignore the neighbours.

### Timing (Mac, per request after a discarded warm-up, not a phone)

| Variant | Range over the 5 camera images, correction on |
| --- | --- |
| A original (12 MP) | 128 to 295 ms (the dense cheese tub is the slowest) |
| B 960 px | 71 to 245 ms |
| C gray + stretch | 123 to 302 ms (excludes the image processing time itself, which was not measured separately) |

These say nothing about an iPhone.

### What the evidence supports

- On these 3 stamps, camera originals gave the exact date text in A and in B, with language correction on and off. The first step's low result (1 of 3) is therefore mainly an effect of the messenger copies and framing: B (messenger-like size and compression of the camera close-up) read all three, so the lost stamp in step 1 was not explained by resolution alone. B and the earlier JPEGs differ in more than size and compression (framing, photographer's distance, the messenger's own processing), and I cannot separate those from these files.
- Close-up framing of the date stamp looks like the main factor. Generic gray plus contrast stretch is not shown to help: 2 helped, 1 hurt, 1 camera stamp (jar) was damaged.
- Several non-date strings that look like dates are read correctly and sit next to the real stamp. The parser has to separate them.
- Extra photos without a date (IMG_3305, IMG_3307) gave no false date.

Verdict, limited to this: **a close-up photo of the date stamp, taken on a camera, can be read by Apple Vision on a Mac; it is a plausible basis for the "date photo" step. It is not proof for the app.** The user still confirms the date.

### Limits

- n = 3 stamps on 3 camera originals (plus 2 extra photos without a date), 3 products, one session, one phone, one dim indoor lighting, shot minutes apart by the same person. 3 of 3 is not a rate.
- German and Austrian packaging only. Ink and print types: dot-matrix on a white tub, ink-jet on a milk cap shoulder, laser etch on a green metal lid. No English packaging, no cans, no curved labels, no foil bags, no glare on glossy film.
- My own reading is the reference, made from a 1600 px copy before the OCR. For the faint cheese stamp I read `27.03.2027` from the same copy; the author's own description of the stamps agreed with all three.
- Variant D was not run, so no claim about crops beyond "not needed here".
- Runs on the Mac only. Not the iOS simulator, not the RN module, not a physical iPhone, not live camera frames, not iOS 18 or 27. The text recogniser on iOS may differ from macOS 26.7.3. No phone speed was measured.
- The cheese stamp sits sideways in the frame and was still read. How well it holds when the photo is taken at an angle is not tested.

### Result table for the author's template (second Mac run)

| Field | Value |
|-------|-------|
| Date tested | 2026-11-30 |
| Device used | **none (Mac, macOS 26.7.3, Xcode 26.6)**. The photos came from an iPhone camera |
| iOS version | not applicable |
| Raw OCR output | `vision-ocr-raw-closeups-2026-11-30.json` |
| Date text detected | 3 of 3 stamps exact on camera originals (A and B); C 2 of 3 |
| Verdict | **Needs further testing.** Not a device result. Task 37 and task 0.4 stay open |

Result 2 (physical iPhone) stays **PENDING**.


---

## Result 4: Simulator (iOS 26.5 simulator, native module in the RN app, still photos) (2026-11-30)

**Evidence level, exactly:** simulator (iPhone 17, iOS 26.5, Xcode 26.6), the new native module called from the React Native app, still photos only. NOT a physical iPhone. NOT live camera. NOT the camera permission flow. The device row (Result 2) stays **PENDING**.

### What was built (task 37.1)

- `ios/ReapEat/TextRecognizerModule.swift`: class `ReapEatTextRecognizer`, `VNRecognizeTextRequest`, `.accurate`, languages default `["de-DE","en-US"]`, `usesLanguageCorrection` default **false**. The image is decoded with `CGImageSource`, the EXIF orientation (`kCGImagePropertyOrientation`) goes to `VNImageRequestHandler`. Accepts `file://` URIs (percent-encoded) and plain absolute paths, JPEG and HEIC. Runs on a private serial queue, not the main thread. Box is normalised, origin **top-left** (Vision's bottom-left origin is converted). Reject codes: `E_BAD_URI`, `E_FILE_NOT_FOUND`, `E_IMAGE_UNREADABLE`, `E_VISION_FAILED`.
- `ios/ReapEat/TextRecognizerModule.m`: `RCT_EXTERN_MODULE` / `RCT_EXTERN_METHOD` declaration.
- `src/integrations/recognition/TextRecognizer.ts`: interface, `NativeTextRecognizer` (30 s timeout, `RecognitionTimeoutError`; missing module throws `TextRecognizerUnavailableError`; native rejections become `TextRecognitionError` with the native code), `FakeTextRecognizer` (labelled fake, tests only), `createTextRecognizer()` (never returns the fake).

### Bridge decision

The app runs the New Architecture (`-DRCT_NEW_ARCH_ENABLED=1` in the build log; the app starts through `RCTReactNativeFactory`). I chose a **classic native module (Swift class + `RCT_EXTERN_MODULE`)**, which RN 0.88 serves through its interop layer. Reasons: no new dependency, no pod change, no codegen, no bridging header (the `.m` file only declares the interface), and the pattern is documented and small. A Nitro module was not used: `react-native-nitro-modules` 0.37.2 is installed but was not verified for app-own modules, and it needs generated code (nitrogen), which is a new toolchain step. The interop module was verified here: the build succeeded and the module answered calls (below). TurboModule codegen would be the later migration path; not needed now.

Native edits: two new files above, plus `ios/ReapEat.xcodeproj/project.pbxproj` (2 file references, 2 build files, group and Sources entries; nothing else). `Podfile`, `Podfile.lock`, `Info.plist`, `package.json` unchanged (`Podfile.lock` compared byte-identical with the backup). Backups: `/tmp/reapeat-backup/`.

### Run

Clean build into `/tmp/reapeat-dd` succeeded (no `.pcm` error). A temporary harness (removed afterwards) called the module on the 11 sample photos, correction off and on, one discarded warm-up per setting, one timed run per file. The simulator app read the Mac paths directly, so no copies were made. Output: `/tmp/ocr-sim-results.json` (outside the repo). Also checked: a missing file rejects with `E_FILE_NOT_FOUND`; a percent-encoded `file://` URI to a HEIC works (3 lines).

### Date lines, Mac against simulator

Mac figures: Results 1 and 3 (variant A, original). "Exact" means the date characters are identical to my reading.

| Photo | Printed date | Mac | Simulator (correction off and on) |
| --- | --- | --- | --- |
| IMG_3303 (HEIC, milk cap) | `13.12.26` | exact `13.12.26` | exact `13.12.26`, same on and off |
| IMG_3304 (HEIC, cheese tub, sideways) | `27.03.2027` | exact `27.03.2027` | exact `27.03.2027`. All 40 lines have the same text as the Mac |
| IMG_3306 (HEIC, jar lid) | `29 10 2028` | exact `29 10 2028 LR302` | exact `29 10 2028 LR302` |
| 17.52.40 (JPEG, cheese) | `27.03.2027` | missed | missed, no date line |
| 17.52.54 (JPEG, jar) | `29 10 2028` | exact `29 10 2028 LR30` | exact `29 10 2028 LR30` |
| 17.52.56 (JPEG, milk) | `13.12.26` | partly: `12.26 203056` (on), `12.2620356` (off), day lost | **different:** `13-12.26 653052` (on), `13-12.26 65302` (off). Day present, first separator `-`, batch digits differ |
| IMG_3305, IMG_3307, 17.52.58, 17.53.00, 17.53.02 | none | no false date | no false date |

Close-up camera originals: 3 of 3 date lines identical to the Mac, in both settings. Messenger JPEGs: 1 of 3 exact, same as the Mac count, but the milk read differs from the Mac and is closer to the real stamp. One photo each is not a rate.

### Other differences

- Text: identical line text on IMG_3304 (40 of 40), IMG_3306 (2 of 2), 17.53.00 (7 of 7) and, with correction off, IMG_3307 (2 of 2). Not identical elsewhere. IMG_3303 batch lines differ (`L260316 A` against `L260316 10`, `85/A03624` against `85/A/03624`). The jar back (IMG_3305) shares 15 of 32 (off) lines with the Mac and the jar JPEG (17.52.54) 9 of 28 (off), mostly background and ingredient text. Counts compare exact line text only.
- Confidence: with correction on, every shared line has the same confidence as the Mac (1.0). With correction off, 0 to 4 lines per photo differ by more than 0.05 (most on IMG_3304: 4). The coarse steps (0.3, 0.5, 1.0) still appear.
- Timing: simulator **1311 to 1691 ms per image** (JS call to result, including the bridge, one run each) against **88 to 295 ms** on the Mac. Roughly 4 to 17 times slower per file, and nearly flat across image sizes, so it says nothing about an iPhone. Correction on or off made no consistent difference on the simulator (off faster on 7 of 11 files, by 2 to 230 ms).
- The simulator Vision engine and the macOS one produce mostly, not fully, identical text. The simulator is not a stand-in for the phone's neural engine.
- EXIF orientation: HEIC files with orientation 6 came out upright (readable lines), which is consistent with the orientation being passed. An unrotated comparison was not run.

### Limits

Same photos, same three products, same author's reading as Results 1 and 3. One run per file and setting. Simulator CPU, iOS 26.5. No camera, no permission prompt, no physical iPhone, no iOS 27, no timing that applies to a phone. The module was not run on live frames.

### Result table for the author's template (simulator run)

| Field | Value |
|-------|-------|
| Date tested | 2026-11-30 |
| Device used | **none. iPhone 17 simulator, iOS 26.5, Xcode 26.6** |
| Raw OCR output | `/tmp/ocr-sim-results.json` (not in the repo) |
| Date text detected | 3 of 3 camera stamps exact, 1 of 3 messenger JPEGs exact, 1 differing read (milk JPEG) |
| Verdict | **Module works on the simulator on still photos.** Not a device result. Task 0.4 stays open, Result 2 stays PENDING |


---

## Result 5: photos from the app camera on a physical iPhone 17, recognised on the Mac (2026-12-01)

**Evidence level, exactly:** Photos taken by the app camera on a physical iPhone 17, recognised later by Apple Vision on the Mac (macOS). NOT recognition on the phone, NOT live camera, NOT speed on the phone. The recognition on the phone itself is not measured here (see "Author-reported on-device facts").

### Setup

| Item | Value |
| --- | --- |
| Script | `ReapEat/scripts/vision-ocr-check-device-photos.swift` (single file, no dependencies; compile with `swiftc`) |
| Raw output | `ReapEat/docs/feasibility/vision-ocr-raw-device-photos-2026-12-01.json` (text, confidence, normalised boxes with origin top-left and elapsed ms; no images) |
| Mac | macOS 26.7.3, Xcode 26.6, Swift 6.3.3 |
| Request | `.accurate`, `["de-DE", "en-US"]`, run with `usesLanguageCorrection` false and true (one discarded warm-up per photo), original resolution, EXIF orientation read with `CGImageSource` and passed to Vision |
| Input | 7 JPEGs in `ReapEat/docs/feasibility/ocr-samples/device-2026-12-01/` (git-ignored, private), taken by the app, 4224x2376 raw pixels, EXIF orientation 6 on all (upright 2376x4224, portrait). Viewing copies were made in `/tmp` only; the originals were only read |
| Fixtures | The correction-off lines (text, confidence, box) were copied unchanged into `src/domain/__tests__/fixtures/ocr-recognition-lines.json` as photos with ids `dev-*` |

My reading of every photo was written BEFORE the OCR ran, from a 900x1600 copy. It is my reading, not ground truth.

### Per photo: my reading against Vision (correction off, the app's setting)

Scale: exact (identical), partly (found with errors or split), missed. Mac times per request, correction off / on.

| # | Photo (first 8 characters of the file name) | My reading: product, side, quantity, printed date, quality | Name read by Vision | Quantity read by Vision | Date read by Vision | False date-like strings | ms off / on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21594BC2 | Orange juice bottle (PET), neck under the orange cap. No name or quantity. Stamp `03.01.27 B K32G` (my reading). Sharp stamp, condensation drops on the bottle, laptop blurred behind, no glare on the stamp | n/a (none printed) | n/a | **partly:** three lines `03` (0.5), `01.` (0.3), `27 B K326` (0.3). Every part is there, but not as one date line. Batch `K32G` read as `K326` | none | 152 / 92 |
| 2 | 3074FC1D | S-Budget "100% Orangensaft", front, `e 1 L` bottom left of the lower band, "direkt gepresst - mit Fruchtfleisch". Hand on the left, drops on the upper bottle, slight reflections | **partly/missed:** `BUDGET` exact (1.0); the big "Orangensaft" came back as `Urangensai` (0.3) with correction off and `Orangensat` (1.0) with correction on; "100%" not read | **missed:** `e 1 L` read as `e11` (0.3), not a quantity | n/a (none printed) | none | 108 / 133 |
| 3 | 3806F0FA | Kärntnermilch Vollmilch carton, top with the stamp `13.12.26`, `L260316 /0`, `85/A/03624`. Sharp, no glare on the stamp | exact `Vollmilch` (1.0), `Latte intere` (0.5, last letter wrong), brand `Kärntermilch` (0.5, misread) | n/a (not on this face) | **exact date text, partly the line:** `13.12.26 85/40362` (0.5) and `85/Д/03624` (0.3). The batch `L260316 /0` is lost | `85/40362`, `3,5 м` (noise; the parser does not take them) | 104 / 126 |
| 4 | 99D93324 | Chocolate box (the visible print says "Voll… Schokol…"), the printed date strip `30/04/2027 2A533C 01:09:58` and the multilingual line "…stens haltbar bis: / Best before: / À consommer…". A hand covers the upper part, the lower half is dark. Sharp strip | n/a (cut: `voSchokom` 0.3) | n/a | **exact:** `30/04/2027 2A533C 01:09:58` (1.0) as one line. The keyword line was read in 2 lines (1.0 and 0.5); the leading characters are cut ("stens haltbar bis:") | `01:09:58` is a time next to the date; the parser does not take it | 123 / 190 |
| 5 | 9C83CD82 | Kärntnermilch Vollmilch carton, side with the barcode `9 004283 008402`. No quantity, no date. Sharp, lamp in the background | exact `Vollmilch` (1.0), `Latte intero` (1.0), brand `Käminermilch` (0.5, misread) | n/a | n/a | the barcode lines `9`, `004283 008402"` are not dates | 101 / 118 |
| 6 | BA758D79 | Orange juice back label: address "Abgefüllt in Deutschland für: SPAR Österr. Warenhandels-AG, Europastr. 3, A-5015 Salzburg, Österreich, www.spar.at", recycling symbol, barcode `9 100000 133508`, the word "Symbolfoto" printed sideways. No date, no quantity. Slightly angled | n/a. `Orar` (0.3) is a cut piece of "Orangensaft" | n/a | n/a | none. The barcode `100000 133508` (0.5) is not a date | 100 / 131 |
| 7 | BBF31C95 | Cookie box "Herzen Sterne Brezeln" (WEISS, "weiche Lebkuchen"), `Vollmilch` in small script at the top right, `NET WT 500g` and `(1 LB 1.66 OZ)`. No date. Sharp, slightly tilted, dim light, no glare | exact: `Herzen`, `Sterne`, `Brezeln` (1.0 each), `weiche`, `- Lebkuchen -` (0.5), `Vollmilch` (1.0), `WEISS`, `SPEZIALITÄTEN` | exact: `NET WT 500g` (1.0) and `(1 LB 1.66 OZ)` (0.5) | n/a (none printed) | none | 122 / 162 |

Totals on these 7 photos: 3 printed dates (photos 1, 3, 4): 2 as exact date text (3 and 4), 1 split into three lines (1). 2 printed quantities (2 and 7): 1 exact (`NET WT 500g`), 1 missed (`e 1 L`). No false date from the other 4 photos. Language correction on or off made no difference to any date digit. With correction on, nearly all lines report 1.0 again (the confidence still cannot separate good and bad lines), so the app keeps it off.

Not comparable with Results 1 to 4: different products, different light, a different camera app path (the in-app camera, original JPEG). n = 7 photos, 3 stamps, one session, one phone, one person.

### Why "Vollmilch" won on the cookie box (the old rule, with the real boxes)

The old extractor ranked name candidates by the smaller side of the box, in steps of 10%, and suggested the first one. Boxes of the cookie box (normalised, origin top-left; the upright image is 2376x4224, so 0.01 of the height is about 42 px):

| Line | Confidence | x | y | width | height | Smaller side | Step (log base 1.1) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `Vollmilch` (script, top right, tilted) | 1.0 | 0.573 | 0.316 | 0.259 | **0.080** | 0.080 | about -26 |
| `Brezeln` | 1.0 | 0.137 | 0.551 | 0.326 | 0.051 | 0.051 | -31 |
| `Herzen` | 1.0 | 0.152 | 0.456 | 0.300 | 0.039 | 0.039 | -34 |
| `Sterne` | 1.0 | 0.171 | 0.506 | 0.264 | 0.039 | 0.039 | -34 |
| `- Lebkuchen -` | 0.5 | 0.090 | 0.416 | 0.406 | 0.029 | 0.029 | -37 |
| `NET WT 500g`, `(1 LB 1.66 OZ)` | 1.0, 0.5 | 0.175 | 0.656, 0.681 | 0.243 | 0.026, 0.031 | not a name (digits) | |

`Vollmilch` has the tallest box of the photo, 1.57 times the height of `Brezeln`, so it ranked first, was suggested (not a brand, not a nutrition photo), and the other three words became chips in the order the author saw (Brezeln, Herzen, Sterne; ties between Herzen and Sterne went to the higher line). The box is not the letter height: the word is slanted script, and the axis-aligned box of a tilted line is taller than its letters. Its width per character is also far off the rest of the page: width / (height x characters) is 0.36 for `Vollmilch`, 0.91 for `Brezeln`, 1.28 for `Herzen`, and the median of the page is about 1.0. The photo, read by eye, shows the letters of "Vollmilch" clearly smaller than the title lines.

The title is three lines of similar height that sit directly one under the other and are centred on the same axis (centres at x = 0.302, 0.303 and 0.300; gaps 0.011 and 0.006). No single line is a name by itself. The old rule had no way to see that.

### What changed in the app because of this

See `src/domain/labelExtractor.ts` (rules in its header) and `src/domain/__tests__/labelExtractor.test.ts`. On the cookie box the name field is now empty, the first chip is `Herzen Sterne Brezeln`, `Vollmilch` stays a chip, and the quantity is `500 g` (before: empty). The joined title is not suggested on this photo, because the slanted `Vollmilch` box still counts as a bigger competitor (it is 1.57 times taller, and its size cannot be trusted). Without that line the joined title dominates and would be suggested (a derived test).

### Author-reported on-device facts (AUTHOR-REPORTED, not observed by me)

Reported by the author on 2026-12-01 after installing the app on her iPhone 17 (iOS 27.2.1):

- The camera permission dialog worked.
- A manually added product was saved and persisted.
- A milk scan with the in-app camera "passed like the test" (the same product as in the earlier simulator test; the expected stamp is `13.12.26`).
- On the cookie box the review screen prefilled the name `Vollmilch`, offered Brezeln, Herzen, Sterne as chips, left the quantity empty and set the date type Unknown with no date. This is the finding behind this section; I reproduced the same name and chips from the recorded lines of photo 7 with the old rule.

The recognition on the phone ran through the app's own native module, but **its raw output was not captured**. So the on-device result is author-reported; its quality (accuracy of the lines on the phone) and its speed are **unmeasured**. The Mac figures above must not be read as the phone's output: the iOS and macOS text recognisers differ in places (Result 4).

### Limits

- Recognition ran on the Mac, on the stored originals. The phone's own recognition of these photos was not captured.
- 7 photos, 3 products, 3 stamps. No rate can be derived.
- German and Austrian packaging again; the cookie box has English "NET WT".
- The chocolate stamp carries a German keyword line; the date parser accepts English keywords only (Q3), so the date is a found date of unknown type.
- My reading is the reference and was made from reduced copies.
