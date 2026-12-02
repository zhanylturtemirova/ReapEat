# Product decisions — 2026-11-06

Source: author answers and approval in the current conversation. Later decisions below supersede the older FridgeChef planning list. The product name is Reap & Eat.

## Audience and promise

Primary audience: students with little time and a limited food budget. Help them decide what to cook and plan a meal from ingredients they already have, prioritising ingredients whose packaging date is close. Do not equate a packaging date or recognition from a photo with food safety.

## Confirmed constraints

- iOS first. Physical devices reported by the author: iPhone 18 (standard) and iPhone XR. Check actual OS versions and build compatibility before selecting a minimum OS or stack.
- Working test version target: 27 November 2026. App Store publication is desired, but follows feasibility and signing/account checks; not promised by that date.
- Author time: about 1.5 hours daily, roughly 31.5 hours over three weeks, not a total engineering estimate.
- English UI. Planning discussion can be Russian.
- Additional service budget: EUR 0. Only Kiro is funded separately. Do not choose paid providers, subscriptions or unlimited usage assumptions.
- No mandatory registration. Inventory, saved recipes and preferences stored locally on the phone.
- Demo fridge available at first launch; explicitly labelled sample data and separate from the user's inventory.
- Specific allergy exclusions; no need to presume the author has any particular allergy.

## Mandatory release capabilities

1. Photo of fridge/products -> recognition draft -> user confirmation. User can correct names and quantities and remove mistakes. Packaging dates are manually confirmed and may remain unknown. No inventory mutation before confirmation.
2. Recipe discovery from real online sources with source attribution. A prepared local demo database alone does not fulfil online search. Provider availability, terms, cost and ingredient coverage require a real integration check.
3. Maximum missing ingredient count N, including N=0. A quantity shortfall counts as one missing ingredient position, not as one per missing unit. Portion scaling precedes matching.
4. Specific allergy filtering, with explicit incomplete/unknown composition handling. Never describe a result as guaranteed allergy-safe.
5. Inventory changes only after cooking and explicit quantity confirmation. Partial use leaves the remaining quantity; repeated submission must not subtract twice.
6. Approved day/night design, friendly ghost character, basic offline collection access and helpful failure states.

## Desired, not release guarantees

Full manual inventory management with quantities/dates; YouTube/Instagram recipe import; energy, protein, fat and carbohydrate estimates per serving; vitamin/mineral information backed by sources. Minimal correction of scanned items and date entry are part of the mandatory flow even if the full inventory editor is postponed.

## After the contest

Calendar, holidays, personal events, regional seasonality; Android; smart refrigerator integration. Photo-based estimation of the cooked meal is research only, not an acceptance gate. No automatic access to personal social-media saved items.

## Adopted screen/workflow proposals

The author authorised finalising the screen selection and handing off the previously proposed screen set on 6 November. Screen map is in SCREENS.md. Details that go beyond explicit author answers are implementation proposals to review in Kiro, not historical author decisions: exact timing for ghost appearance, pantry staples handling, substitutes, recipe providers, architecture, libraries and minimum OS.

## Contest context

Kiroween submission deadline previously checked: 4 December 2026, 14:00 Pacific / 23:00 Vienna. Recheck official rules before publishing/submitting: https://kiroween.devpost.com/rules . Public GitHub with an open-source licence and genuine .kiro development artefacts are required for submission. No remote repository or publication is authorised by this handoff. Do not claim that preparing a folder alone establishes contest eligibility.

## Feasibility questions for Kiro

- Select and explain a suitable iOS stack; none chosen yet. Do not silently impose SwiftUI, Flutter or React Native.
- Verify camera, persistence, photo recognition and real recipe search under EUR 0, with examples and limits; state blockers rather than replacing required integrations with simulated success.
- Confirm local device/OS support, development toolchain and signing. App Store/TestFlight account requirements and possible fees need checking against the zero-budget constraint.
- Clarify how pantry staples, unknown quantities, substitutions and missing dietary metadata affect matching.
- Establish a short realistic implementation plan; optional features must not delay the core flow.
