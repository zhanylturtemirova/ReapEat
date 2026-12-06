# DATA-03 report: five pilot candidates and four DATA-01 exclusions

Date 2026-12-05. Proposal stage, agent-checked only (no human sign-off). Every record stays `draft`, `releaseApproved=false`, `isAIGenerated=null`. App and baseline untouched. Facts: `source-facts.json`, `candidates.json`; images in `img/`.

## 1. Rules applied (author's decisions for the pilot)
"A or B" is one line, satisfied by any confirmed variant, else one shortage. Explicit optional lines are outside N. "To taste" stays required, quantity unknown, depends on pantry settings. Ambiguous required products exclude the recipe until clarified. A generic product needs an exact or reviewed match. Dried, fresh and canned are never equated. Modifiers are kept; a one-word match does not count. These rules were used to choose candidates (no optional, no "or", no ambiguous line). Nothing was implemented in the app.

## 2. Candidates
Source checks for all: the pinned revision text fetched live by `oldid` equals the stored text; the pinned revision is still the latest; ingredient and step counts equal the wikitext (6/6, 6/5, 5/5, 5/6, 7/6); text licence of the site is CC BY-SA 4.0 (API `rightsinfo`); authors are the page-history contributors.

| ID | Title | Text | Photo | Blockers |
| --- | --- | --- | --- | --- |
| 123453 | Grilled Aubergine | complete (6 lines, 6 steps; servings "2 persons", time "15 minutes" as stated). Source says "aubergine (eggplant)", so the synonym is confirmed by the text itself | **empty**: Commons file "Grilled Aubergine and Pesto Sandwich03" shows a toasted sandwich, a different dish. CC BY-SA 4.0, Homemade-Flavours, would be correct if the dish matched | none for text |
| 404206 | Pan-Fried Shanghai Noodles | complete (6, 5) | kept: noodles, shiitake, bok choy match. Sharon Chen, CC BY 3.0, via Foodista, Commons "reviewed licenses" | Page says text was "Originally posted to Foodista by user Sharon Chen", CC-BY. Catalog attribution names only Wikibooks contributors, so it is incomplete. Foodista terms (archive snapshot 2026-04-14) require a link back and the text "Foodista.com – The Cooking Encyclopedia Everyone Can Edit", licence version not stated there; live page gave HTTP 429 |
| 464982 | Champorado | complete (5, 5); notes section kept apart | kept: chocolate porridge with milk swirl. Josh James, CC BY 2.0, Flickr, bot-reviewed | "2 spoons cocoa powder": no unit size, show original text, no scaling. Water is given relative to rice. No servings or time |
| 308380 | Spaghetti Aglio e Olio | complete (5, 6). "1–2 cloves of garlic" names garlic, so clove = garlic holds; "Black pepper" is not the bare ambiguous word | **empty**: file is "Aglio, Olio e Peperoncino", photo shows red chilli that the recipe does not list (dish variant). CC BY-SA 2.0, matsuyuki | none for text; quantities missing for oil, pepper, parsley |
| 449542 | Peanut Butter Cookies (Egg-Free) | complete (7, 6) | kept: baked fork-pressed cookies match. Mark Fickett, CC BY-SA 2.5, 2006 | none |

Replaced during the check: **200524 Dry Rub Barbecue Ribs** (first draw). Rejected for the pilot: "6 tbsp Barbecue Rub" is a separate recipe page and "dry applewood chunks" is fuel, not a pantry item; the photo (sauce-glazed country-style ribs) does not match dry-rub spareribs and was left empty.

Photo evidence: author and licence match the live Commons page in all six cases; upload dates 2006 to 2018 (all before current image generators), which supports but does not prove origin, so `isAIGenerated` stays `null`. I looked at all six images. Licence texts were not read beyond the Commons metadata and licence URLs.

Synonym and cloves checks (agentChecked): the only synonym hit in the five is aubergine/eggplant (123453), confirmed by the source text. The only clove line is 308380, garlic named in the line. No candidate has an `ambiguous`, `unknown`, `alternativeGroup` or optional line.

DATA-02 defect found by this check and fixed: `spoons` was missing from the unit list, so 464982 produced the name "spoons cocoa powder". Now `cocoa powder`, unit `spoon`; also `slab` and `coconut aminos`. Two regression tests added (59 pass). It shows the earlier spot checks missed errors, so the DATA-02 error rate on the whole set is still unknown.

## 3. DATA-01 exclusions rechecked
Live text equals the pinned text for all four.

| ID | Finding | Verdict |
| --- | --- | --- |
| 155935 | The whole ingredient list is a table (8 rows: flour, baking soda, salt, sugar (optional), shortening, buttermilk, all-purpose flour, butter (optional)); nothing outside the table is a list of ingredients | Exclusion correct. Needs a hand-made ingredient list from the table |
| 481689 | "Cake goop": a 3-row table (oil or neutral oil, shortening, flour) for greasing cake pans, not a dish | Exclusion correct. A reviewer may drop it as not a recipe |
| 486328 | Two real ingredient groups sit outside "Ingredients" ("Boil/Braising Paste" 4 lines, "Balado Chili Sambal" 5 lines) and step 1 uses the braising paste; page also carries a maintenance template; sambal has lines such as "red curly or large red chilies" and "1 tsp salt & 1/2 tsp sugar" | Exclusion correct. Ingredient list incomplete |
| 155618 | "Additional Fillings" is a level-3 variations list under "Notes, tips, and variations"; the base ingredient list (10 lines) and 9 steps are complete | Exclusion looks like a **false positive** of the DATA-01 title rule ("filling"). Keep excluded until a person confirms; then the rule should treat sections nested under notes/variations as `quantity/variation` notes |

## 4. Blockers and open items
1. 404206: add Sharon Chen / Foodista attribution fields and confirm the Foodista licence version (try the live page later) before any pilot use.
2. Photos for 123453 and 308380 stay empty; a suitable photo needs a person's choice.
3. No human reviewed any candidate; all five remain agentChecked drafts. Pilot of 20 to 30 needs 15 to 25 more checks.
4. Text-origin check is limited to page notes, history comments and the wikitext; absence of a copy note is not proof of originality.
5. Quantity gaps (oil, pepper, parsley, water) mean no scaling for these recipes.

Stopped after this report as requested.
