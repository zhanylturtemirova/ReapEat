# Acceptance examples for the future Kiro spec

These are requirements examples, not executed tests or claims of implementation.

- A01: First launch allows a labelled sample fridge without an account. Switching to real stock does not silently copy sample ingredients.
- A02: Recognition shows a draft first. Correcting a wrong ingredient or cancelling does not alter stock before save.
- A03: A photo with no visible package date never receives a fabricated date; unknown date can be saved.
- A04: After restart, confirmed inventory, saved recipes and allergy settings remain available locally.
- A05: For a recipe needing 3 eggs with 1 egg in stock, shortfall is 2 eggs and missing count increases by exactly one. N=0 excludes it; N=1 may include it if all other requirements match.
- A06: Scaling 1 serving to 2 recomputes quantities and missing count before the result is shown.
- A07: The chosen allergy is never automatically relaxed to obtain results. Incomplete composition is explicitly marked, never called safe. Decide inclusion policy before implementation.
- A08: Live results have real source links. Mock results are labelled. Oil, seasonings and unknown quantities follow a documented rule.
- A09: Using 50 g of 100 g spinach leaves 50 g. Confirming the same cooking event twice subtracts only once. Cancelling leaves 100 g.
- A10: A network failure preserves local stock and saved recipes, offers recovery and never reports a recognition/search success that did not occur.
- A11: Light and Dark keep the same navigation and room geometry; Dark changes content surfaces too. Dates, quantities, text and controls remain readable on physical devices and with larger text.
- A12: Costumed ghost never covers a date/control, does not imply photo-based safety detection and has a still reduced-motion equivalent.
- A13: Photo recognition AND genuine online discovery have each been exercised with one real example under documented no-cost limits before being called feasible.
- A14: Acceptance is a working test build on supported actual devices by target date, not a set of mockup images. App Store distribution is a separate verified milestone.
