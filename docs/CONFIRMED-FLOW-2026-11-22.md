# Confirmed user flow — 22 November 2026

Source: the author's latest instructions in the project conversation. This supplements the existing spec and approved day/night design.

## Requested experience

1. Fridge shows saved products, quantities, packaging dates and near-date ghosts.
2. “What can I cook?” opens recipe discovery using the inventory, prioritising selected near-date ingredients. Results lead to a real recipe with ingredients, quantities, source and cooking instructions.
3. Add a packaged product by camera. Capture the product/label and, if necessary, a second close-up of its date. Review and confirm the recognised details before saving.
4. Cook also offers camera selection of a product already in the inventory. Capture its label and date, find candidate inventory records and confirm the correct record. Select it for the dish.
5. After a product is identified and its date is close, display the costumed ghost on the camera-result image along with the saved product name/date. Use the existing near-date policy in both Fridge and Cook.
6. After cooking, explicitly confirm quantities used, atomically update stock and show the celebration.

## Camera scope for this iteration

One packaged product at a time with readable label text. Initial implementation uses an actual camera capture and on-device OCR, followed by user review. The camera screen currently only captures a photo; that alone does not fulfil recognition.

The first overlay is placed on the captured/result image after identity confirmation. Continuous tracking of the product in live video is a later extension. Explain this scope clearly in the UI and delivery report.

Text recognition may propose a name from label text. It must allow correction or manual entry when the name cannot be determined. Unpackaged produce recognition requires a separate validated approach. Do not claim it is already supported.

## Dates

- Preserve the recognised text and identify the date type: Use by, Best before, Manufacture date or Unknown.
- The author mentioned manufacture date during the discussion. Show it separately; do not interpret it as a use-by date or derive an expiry without applicable shelf-life/storage information.
- Ask the user to confirm the intended packaging date, especially with multiple dates or ambiguous formats. Missing dates remain unknown.
- Preserve existing dates when selecting an existing item for cooking. An OCR discrepancy opens a review, not a silent overwrite.
- Dates help prioritisation and do not certify food safety.
- A past Use by date excludes that inventory lot from recipe availability. Show it separately with a clear message. Best before and unknown dates have distinct states.

## Inventory identity

Each stored item/lot has a stable ID. Two identical packages may have different dates. Matching must consider the label/name and confirmed date, show candidate records when ambiguous and let the user choose. Selecting a stored item for Cook must not add it to inventory again, change its quantity or deduct stock.

If no stored item matches, show a clear no-match result and offer explicit manual selection or a separate add-product flow.

## Recipe source

Use a real online provider and show its attribution. TheMealDB is the currently selected development provider. Its public App Store access terms must be resolved before public release. Search results are summaries; fetch complete recipe ingredients before applying N and displaying steps.

Preserve the agreed missing-ingredient and allergy rules. Do not invent missing cooking times, base servings, quantities or allergen guarantees. If provider limitations prevent reliable matching/scaling, report the specific limitation and propose a narrow solution.

## Delivery sequence

Build short working increments in the existing React Native app:

1. Add/edit form, persistence, product selection and Cook handoff.
2. Real online recipe discovery/detail and confirmed deduction.
3. Shared camera capture + real OCR + review, used by Add and Cook, followed by the captured-image ghost overlay.

In parallel with the first increments, run the smallest actual OCR integration proof so camera feasibility is known early. A pending camera device check does not block unrelated navigation, inventory or recipe work.

## Acceptance examples

- Add a labelled product with a confirmed date, restart and recover the same item/date.
- Correct OCR errors before save; cancel leaves stock unchanged.
- Manufacture date alone never becomes Use by.
- Scan an existing product and confirm its stored record; stock count and quantity remain unchanged.
- Two same-name items with different dates require a confirmed lot selection.
- Near-date status and ghost agree between Fridge and the camera result.
- Select one or more stored products, find a real recipe and inspect its full ingredients/source.
- Confirm partial use once; retrying the same cooking event never subtracts twice.
- Past Use by stock is excluded from available recipe ingredients.
- Report camera/recognition checks on simulator, static images and physical device separately.
