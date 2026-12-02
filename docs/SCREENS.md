# Screen map

Three bottom destinations: Fridge / Cook / Saved. Add via + in Fridge. Settings via a small header control. Detail pages have a back action; confirmation and ingredient editing may be sheets rather than separate full navigation destinations.

## Core journey

Welcome -> Sample fridge OR Add photo -> Review draft -> Fridge -> Cook preferences -> Recipe results -> Recipe detail -> Cooking steps -> Confirm usage -> Saved celebration -> Updated fridge.

## Screens

| ID | Screen | Content and actions | Important states |
| --- | --- | --- | --- |
| S01 | Welcome | Original kitchen illustration and ghost; Try a sample fridge / Add my ingredients | First visit; permission requested only on use |
| S02 | Fridge | Approved reference layout; names, amounts, packaging dates/types, +, What can I cook?; near-date cards receive tiny costumed ghost | Sample / real; empty; unknown date; partial stock; larger text |
| S03 | Add photo | Camera or photo library; concise framing hint; manual alternative if supported | Permission denied; cancelled; processing; recognition failure; no products detected |
| S04 | Review recognition | Editable draft list; names, amounts and units; dates entered/confirmed; add missed / remove incorrect items; Save | Uncertain fields; missing date allowed; invalid amounts; cancel leaves stock unchanged |
| S05 | Ingredient detail | Name, quantity/unit, date and date type; save; find recipes using it; remove with recoverable or confirmed action | Unknown quantity/date; empty stock; editing and discard |
| S06 | Cook preferences | Available time, servings, N including strict mode; allergy settings summary | Invalid values; no inventory; pantry rule unresolved, not silently assumed |
| S07 | Recipe results | Title, usable image, time, servings, ingredient match, exact shortfalls, original source | Loading; source failure; no matches; incomplete ingredient information |
| S08 | Recipe detail | Image, title, time, servings; why suggested; available and missing ingredients; quantities; source; save; Start cooking | Servings change recomputes quantities/matching; unknown dietary info; optional nutrition only with evidence |
| S09 | Cooking | Large readable step, step number, next/back, finish | Resume within session; long text; no mandatory animation |
| S10 | Confirm usage | Editable amounts to deduct; explicit confirm; keep inventory unchanged alternative | Partial use; insufficient stock after changes; repeat confirm must not double-deduct |
| S11 | Saved recipes | Local collection; recipe source and time; open; unsave | Empty; offline; stale inventory match is recomputed |
| S12 | Settings | Specific allergies; appearance (built 2026-12-02 as a "Follow my iPhone's light or dark setting" switch here plus a sun / moon toggle in the Fridge header, instead of a Light / Dark / System control); English; data-use explanation | Allergy metadata unknown; local-only collection limitations |

## Cross-screen states, not extra tabs

- ST01: Empty fridge, add photo or try example.
- ST02: Recognition in progress, failed, ambiguous or cancelled.
- ST03: No network; keep local inventory and saved recipes available, retry online features.
- ST04: No matching recipe; let user adjust time/N, never silently relax allergies.
- ST05: Products used successfully; ghost removes hood / celebrates, then returns to inventory. Optional motion and reduced-motion alternative.
- ST06: Camera/library permission declined; clear recovery and supported alternative.
- ST07: Unsaved changes or validation problems.

## Recipe composition

Use an old illustrated cookbook page, with readable typeset content rather than baked-in image text. A short illustration/header precedes title, time and servings. Then explain why it fits. List ingredient name, needed quantity, available quantity and shortfall. Include cooking oil/salt/etc. according to the explicit pantry policy, not as magically available ingredients. Keep original source accessible. Start cooking is the primary action. Optional nutrition must distinguish absent values from zero.

Mockup meal ideas only, not retrieved or licensed production recipes: vegetable omelette, tomato pasta, spinach toast, vegetable soup and rice with vegetables. Do not attribute invented recipes to real websites.

## Recipe source and storage

Use lawful retrieval and permitted storage; link/attribute sources. Do not promise full text or step extraction where only title/link access is available. Verify coverage early, as this affects the cooking screen. A hand-prepared demo is acceptable only when visibly labelled and never presented as live search.

## Proposed delivery order

First: S04 / S06 / S07 / S08 in both themes to validate dense forms and recipes. Then remaining screens and states. The approved image currently depicts only S02; it does not constitute approval of pixel-level artwork for every screen. Kiro should propose low-fidelity layouts for review before implementation.
