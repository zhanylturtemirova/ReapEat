# Starter recipe catalog audit and pilot plan

Date: 2026-12-05. Branch: `catalog-audit` (local, not pushed). Scope: audit and plan only. No source switch, no app change, no dependency, no data published.
Catalog: `reapeat-catalog-research/recipes-1000-draft.json`, sha256 `47b4d9d0…086a` (matches `validation.json`). Audience: people who cook at home.

## 1. Conclusion

The catalog is usable as a **source of draft text and provenance**, not as a recipe set the app can match against. The structure is sound: 1000 unique IDs (`wikibooks:<pageId>`), 0 type violations against the app's `parseStoredRecipe`, every record carries revision, author URL and licence. The ingredient **names**, which drive matching and the missing-ingredient limit N, are not reliable. In the 11 randomly drawn records, 5 had a wrong or missing main ingredient (about 45%, n is small, so the true rate is uncertain but clearly not near zero). Nothing in the catalog should be marked verified or approved at this point.

A pilot is feasible on 20 to 50 records **after** a parser fix and a human check of each record. Section 5 lists the order.

Checks that `README`/`validation.json` report (unique IDs, schema, sha256, "no unit-only names") are structural. They do not prove a recipe is accurate, safe, or that a photo shows the dish. One of them is also false (see D1).

## 2. Method and limits

- Counts, ID/type checks and whole-set statistics: all 1000 records.
- Independent re-parse of all 1000 pinned revisions against the collector output.
- 20 records read by hand against freshly fetched pinned wikitext (`index.php?oldid=<revId>&action=raw`): 9 chosen for risk, 11 drawn at random (seed 20261205, 2 forced no-photo). Error rates below come only from the random 11.
- Photos: Commons file pages for the 16 sampled records that have a photo (author, licence, description via API). I looked at 4 images (457220, 447334, 461943, 483701). The other 12 were checked by metadata only. 4 sampled records have no photo.
- Not done: a check of recipe safety, taste, or real-world cooking results. Not done: reading the 980 other records by hand.

## 3. Discrepancy table

| ID | Finding | Count / example IDs |
| --- | --- | --- |
| D1 | Ingredient name is only a unit (`cloves`, `clove`, `can`). `validation.json` check `noUnitOnlyNamesInKnownUnitList` is true, but it tests a narrow list (weights, volumes, pinch, dash) that deliberately or accidentally omits `clove`, `cloves` and `can`; a green result says nothing about name quality | 75: 32188, 28381, 479561, 38515, 424774, 483578, 38143, 404365, 248890, 88223 |
| D2 | Name starts with a unit word | 69: 457448, 4258, 66139, 164314 |
| D3 | Quantity text left in the name | 80 with digits: 203935, 159806, 479673, 23257, 424774, 414107, 15968 |
| D4 | Name taken from the first wiki link, not the ingredient | 483760 ("1 green bell [[pepper]]" → `pepper`); 15295 (`chopped` instead of feta); 133321 (`boiled` instead of beef); 461943 (`deep frying` instead of cooking oil); 77701 (`black gram` instead of black gram flour); 442591 (`lentil`, `taro` instead of lentil flour and minced vegetables) |
| D5 | Heading lines kept as ingredients | 14077, 30765, 464709, 25802 |
| D6 | Ingredient subsections skipped (collector reads only headings containing "ingredient") | 17 recipes, e.g. 393530 (9 lines), 156848 (12), 480537 (11), 193629 (10), 31180 (8), 483804, 145660 |
| D7 | Optional subsection flattened, `optional` lost | 237175 (5 optional items), 30765 |
| D8 | "A or B" alternatives reduced to the first item | 817 measure texts contain "or"; 15295, 457220, 461943, 452454, 457339 |
| D9 | Steps lost or not captured | 40 recipes with unparsed procedure lines; 8 with dropped nested `#*` notes (14077, 156848, 447935, 132675, 166463, 71932, 483790, 4696) |
| D10 | Wiki gallery markup in steps | 12 steps in 56657, 4696, 230109, 294156, 291017, 165066, 66181, 174763, 149410, 234048, 34185 |
| D11 | Maintenance template `{{Incomplete recipe}}` not captured | 25 pages: 483760, 483763, 476554, 483578, 483707, 479561, 483749, 486328, 483579, 471903, 474496, 483127, 483750, 474452 … |
| D12 | Page category list does not match text | 452454 lists "almond", 483760 lists dryfish/thyme/ginger; none is in the text |
| D13 | Servings and time are null although 212 source pages have them | do not fill; a later parser task can read them as stated |
| D14 | All `quantity` null and `unit` empty | 8120 ingredient lines. Original wording is in `measureText` |
| D15 | Duplicate procedure (brief plus detailed) | 4696 |
| D16 | Photo shows a different dish | 457220 (see section 4) |

Semantic duplicates: 44 groups share a normalised title. Most are real variants (Guacamole I, II, III and Chile-free; Coq au Vin I to III; Zhug I to III; Hummus I, III and Greek). Titles that differ only by spelling: 483763/452684 (Msemmen/Msemen), 483127/457342 (Nshima/Nsima), 15298/200157 (Tiramisu spelling). One pair has ≥85% ingredient overlap: 439565/439567. Rule: group as variants of one dish in the UI and do not drop any; merge only after a human decision.

Possibly incomplete: 40 with ≤2 ingredients, 46 with ≤2 steps. A small count alone does not prove a record is incomplete (Frappé has 5 steps, Igbouh Ahi 3 ingredients, both match the source); these are a review queue. 25 are flagged by Wikibooks itself (D11). All stay `draft`.

## 4. The 20 checked records

Status words: **rejected** = fix needed before any use. **draft** = keep, with the stated reason. **candidate** = text matched source and no defect found in the fields I checked; still needs the second human check, **not approved**.

| ID | Title | Photo | Status and evidence |
| --- | --- | --- | --- |
| 483760 | Bafa | yes, CC BY 3.0, Adriao | draft: 16 lines and 16 steps match source; name `pepper` (D4); page carries Incomplete-recipe template; newer low-review content |
| 32188 | Arroz con Pollo | yes, CC BY-SA 2.5, Kobako | draft: name `cloves` (D1) |
| 28381 | Baba Ganoush | yes, CC BY 2.0, Breville USA | draft: name `clove` (D1) |
| 14077 | Onigiri | yes, CC BY 2.0, yomi955 | draft: nested method notes lost, "100 ml" dropped from name, heading kept as ingredient, tuna filling text cut (D5, D9) |
| 30765 | Imitation Cheese (Vegan) | yes, CC BY-SA 3.0 | draft: heading as ingredient, `ea.` as name, optional items flat (D5, D7) |
| 4696 | 1-2-3-4 Cake | yes, CC BY-SA 2.5 | draft: two procedures merged, gallery lines in steps (D10, D15) |
| 56657 | Cirdingis | yes, public domain | **rejected**: the only step is `File:Cirdingis30.png\|1. Make a "crater"…`; the real instructions are image captions |
| 237175 | Chimichurri | yes, CC BY-SA 3.0 | draft: "Optional ingredients" subsection flattened, 5 items now look required (D7). The repeated "Allow to rest 30 minutes" step is in the source, not a bug |
| 483701 | Ekpang Nkukwo | yes, CC BY-SA 4.0, Jostbrain | **rejected**: steps cite external blogs inside `<ref>`, typos ("plam"), no quantities; photo shows a stew, but I cannot tell it is this dish |
| 15295 | Albanian Fried Meatballs | none | **rejected**: `chopped` replaces feta; oil/butter alternative lost (D4, D8) |
| 456803 | Irio | none | candidate: 6 ingredients and 4 steps match; source gives no quantities |
| 447334 | Igbouh Ahi | yes, CC BY-SA 4.0 | candidate for text. `Pepper, blended` is ambiguous (chilli or black pepper). Photo shows raw bambara nuts in a plastic tub, not the roasted dish |
| 457220 | Fasolia | yes, CC0, flagged `illustrative_dish_photo` | text candidate (cilantro-or-parsley alternative lost). **Photo is wrong**: file is "Fasolada", a white-bean tomato soup, the recipe uses green beans |
| 461943 | Sylheti Handesh | yes, CC BY-SA 4.0 | **rejected**: `deep frying` is an ingredient, frying oil lost; the molasses/sugar alternative lost. Photo is a mixed plate of Nungora and Handesh, so it shows the dish among others |
| 20252 | Frappé Coffee | none | candidate: text matches; `Tall glass of cold water` is a name, `optional` only survives in `measureText` |
| 77701 | Papadam | yes, CC BY 2.5, Oskay | draft: `black gram` should be black gram flour (D4); "8 cups" flour looks odd and is copied as source says |
| 133321 | Ropa Vieja | yes, public domain, Marc Averette | **rejected**: name `boiled` replaces beef. Photo is a Cuban dinner plate that includes the dish |
| 442591 | Masyaura | yes, CC BY-SA 3.0 | **rejected**: names `lentil`, `taro`; "minced vegetables" lost. Photo shows masauras being fried, while the recipe ends at drying |
| 457339 | Asida | yes, CC BY-SA 4.0, flagged `illustrative_dish_photo` | draft: honey/dates and cinnamon/cardamom alternatives lost. Photo is a Saudi (Qatif) sugar asida, the recipe is Sudanese, so it is a dish-variant photo, not a photo of this recipe |
| 452454 | Yemenite Charoset I | none | candidate: text matches; marjoram-or-oregano alternative lost |

Random 11 only: wrong or missing main ingredient name 5 (15295, 461943, 133321, 442591, 77701); lost alternatives 3 more; fully clean 3 (456803, 447334, 20252 on text). Photos of the 16: 13 `image_used_on_recipe_page`, 2 `illustrative_dish_photo` (457220 wrong dish, 457339 variant). Author and licence in the catalog match the live Commons page for all 16. `isAIGenerated` stays `null` (unknown) for all; "not AI" cannot be shown from these pages, so none may be called a verified real photo.

### The 67 records without a photo

`missing-photos.json` is a queue of IDs, not a source of images. Do not add stock or generated photos. Keep `photo` absent and `imageURL` null. The UI needs the ghost mascot with a plain dish-type tint (no photo, no credit line, no "photo" label). A later task may add own photos by the author, with the author as credited rights holder.

## 5. Proposed normalisation (separate table, original line kept)

Keep `measureText` and the original ingredient line unchanged. Add a derived field `normalizedName` produced by a separate table, so the source stays recoverable.

| Rule | Example |
| --- | --- |
| Strip leading quantity, unit and bracketed amounts | `(½ cup) uncooked rice` → `rice` |
| Strip prep words after comma or in front | `medium tomatoes, diced` → `tomato` |
| Singular form | `cloves of garlic` → `garlic` |
| `clove`/`cloves`: garlic only when the same line names garlic (169 lines); spice when the line says whole/ground (13 lines). With no evidence (17 lines, e.g. 424774 "10 cloves", 88223, 19267) the name stays **ambiguous** (garlic or clove spice); recipe context is weak evidence and does not resolve it. *Corrected 2026-12-05; the first version of this row wrongly defaulted to garlic.* | 32188, 28381, 479561 (garlic); 38143 (spice); 424774 (ambiguous) |
| `pepper` stays ambiguous (black, bell, chilli); resolve from link target or neighbouring word, else mark `ambiguous` and do not match | 483760, 447334, 15295 |
| Use the head noun of the line, never the first link text | D4 list |
| Alternatives `A or B` become a group, matching either | 15295, 457220 |
| Optional marker from text or from an "Optional" subsection | 237175, 20252 |
| Synonyms (needs reviewer): cilantro/coriander leaf, aubergine/eggplant, courgette/zucchini, caster/superfine sugar, plain/all-purpose flour | |
| Heading lines (end with ":" or "following") are not ingredients | D5 |

Alternatives (`or`): 817 lines contain "or", which can be alternative products, alternative measures ("1 cup or 240 ml") or explanation; classify each, keep the raw text, never drop it.

Acceptance for the table: regression tests on all 75 D1, 69 D2, 80 D3 names and the 20 records above.

## 6. Integration design (local catalog, first 20 to 50 records)

Adapter: a `LocalCatalogAdapter` behind the existing recipe-provider interface, reading a bundled file. It returns the same `Recipe` objects, so `recipeMatching`, N and allergen code stay unchanged. It filters by an explicit allowlist of IDs, not by a field the catalog sets itself.

Fields (all optional, so existing `parseStoredRecipe` and saved TheMealDB recipes keep working; extra JSON fields already survive `serializeRecipe`):
`provenance` (pageId, revisionId, revisionURL, authorsURL, textLicense, licenseURL, changes), `photo` (fileName, author, license, licenseURL, sourceURL), `review` (status, reason, reviewer, date), `catalogVersion`. A migration is only needed for a typed model and for export; old rows need none. Personal recipes are untouched.

Rules:
- New records: `releaseApproved=false`. A record enters the pilot only through the allowlist plus a human review entry.
- Do not guess missing fields. Servings, time, quantity and unit stay null unless the source states them.
- Quantity unknown: scaling off, show the original `measureText`. Matching treats quantity as not verified (already `quantityNotVerified`).
- Allergens: `{type:'unknown'}` is not "safe". Keep the existing warning. Never show allergy-safe wording.
- "Sources & credits" block on the recipe card **and** in the saved offline copy: text source with link, page version, licence, "changes made", photo author and licence. Saving must copy these fields, or the saved copy loses the attribution.
- Photos offline: do not download all 933. Estimate first (thumbnail width 400 px, roughly 40 to 80 KB each, so 933 files are about 40 to 75 MB; measure it, this is an estimate). Pilot: cache only photos of saved recipes, cap the cache (for example 50 MB, to be decided), add "Clear photo cache" in Settings, show the no-photo tile when offline. A remote image URL is not offline availability.
- No-photo UI: as in section 4.

## 7. Sharing recipes (release 1) and shared catalog (separate)

**A. Share Sheet and import of an editable copy.** Export one recipe as a file with `formatVersion`, text fields, `attribution`, `licence`, source URL. Import must: reject unknown or newer `formatVersion`, cap file size (suggest 256 KB) and field lengths, validate types like `parseStoredRecipe`, allow only `https` URLs, display everything as plain text (no HTML, no Markdown links that run, nothing executed), and show a confirmation screen before saving. The copy is a new personal recipe and keeps the attribution of the original. A personal save does not give the user the right to pass on the full text or photos of a source whose licence forbids it; for CC BY-SA text the export carries the licence notice, for restricted sources (TheMealDB, imports) export only title and source link.

**B. Public shared catalog and search over user publications.** Not in release 1. Needs its own evaluation: storage and indexing, author identification, text and photo rights, report and block, moderation, deletion on request, support contact, cost and rate limits. Budget for backend is not approved. Apple guideline 1.2 (fetched 2026-12-05) requires, for apps with user-generated content: a way to filter objectionable material, a way to report content with timely responses, a way to block abusive users, and published contact information. Content imported from Instagram or TikTok, or from a book scan, must not enter shared search straight away: rights are unknown, so it stays private.

## 8. Open licence questions

1. Text is CC BY-SA 4.0 plus GFDL on Wikibooks. Does an app that displays adapted text count as an adaptation whose share-alike applies to the whole app, or only to the recipe text? Needs legal advice.
2. Can attribution and "changes made" be satisfied by an in-app credits screen, and is the App Store EULA compatible with CC BY-SA terms for the text?
3. Each photo has its own licence (CC0, CC BY 2.0/2.5/3.0/4.0, CC BY-SA 2.5/3.0/4.0, public domain). Per-file attribution needs to be shown. Is the CC BY-SA photo share-alike a problem for an app bundle?
4. Is a bundled catalog "distribution" of the work, and does the MIT licence of the code say anything about it? It does not cover the catalog; state that in README.
5. Commons licence of the file page can change or be corrected after our copy. Do we re-check at each catalog release?
6. For the "public domain" photos (56657, 133321) the Commons claim of the uploader is not checked by me.
7. Does a copy exported through Share Sheet need to carry the full licence text, or the link?

## 9. Tasks in order

| # | Task | Acceptance criteria |
| --- | --- | --- |
| 1 | Fix the collector: subsections, nested steps, gallery lines, maintenance template, alternatives, optional marker | Re-run on the 17 D6 pages and the 20 checked records; each matches a hand-made expected file; no `File:` in any step |
| 2 | Add `normalizedName` and the synonym table (section 5) | Tests for all D1 to D4 IDs pass; original line unchanged; ambiguous names are flagged, not guessed |
| 3 | Real structural check script that covers D1, D5, D10, D11 | It fails on the current catalog and passes after tasks 1 and 2; README claims match its output |
| 4 | Second-person review of 30 records, starting with the 5 candidates | Each entry has reviewer, date, reason; none auto-approved; disputed ones stay draft with a reason |
| 5 | Photo review for those 30 (view image, Commons page) | Each photo marked dish / dish variant / other dish; 457220-type mismatches removed; `isAIGenerated` stays null |
| 6 | Optional migration plus `LocalCatalogAdapter` with allowlist | Existing saved recipes load; `releaseApproved=false` by default; jest/tsc/lint green |
| 7 | "Sources & credits" block and saved-copy fields | Block shown on card and saved recipe; offline copy keeps all fields |
| 8 | Photo cache with cap, clear action, offline fallback | Size measured on the pilot set; airplane-mode test on a physical iPhone |
| 9 | Share Sheet export and import | Malformed, oversized and HTML files rejected in tests; confirmation shown |
| 10 | Legal check of section 8 | Written answers or an accepted risk by the author |
| 11 | Shared-catalog evaluation (7B) | Document only; decision by the author |

## 10. Corrections after review (2026-12-05)

The author's roadmap review corrected four points, applied above: the `cloves` rule, the wording about the unit-only check, the meaning of small ingredient and step counts, and the treatment of `or`. I could not find a README sentence saying gallery remnants were excluded, so that claim was removed. A frozen copy of the catalog and audit evidence is in `reapeat-catalog-research/baseline-v0-2026-12-05/` (outside git, read-only, SHA-256 manifest).

## 11. Changes made

Only this report was added, on the local branch `catalog-audit`. Pre-existing uncommitted release-cleanup changes in the working tree are not part of it. Nothing was pushed.
