# REL-02: recipe source for a public App Store release (research and decision preparation)

Checked: 2026-12-04 22:35 CET (all pages fetched live on that date). Scope: research only. No code, dependency, Kiro setting, build or git change. Nothing was registered, accepted, paid for or published. Only public pages and public endpoints were used: TheMealDB's documented public test key `1` (one lookup, development use) and the Wikibooks public API (no key). The author's constraints: the only approved payment is the Apple Developer Program; free app, no login, no own backend; ingredient search; a limit on missing ingredients (done client-side); ingredients, quantities when present, steps and a visible source; save and reopen recipes offline; English UI.

## 1. Short conclusion

1. **The current test key cannot be used for a public App Store release.** Two official TheMealDB pages say so in plain words (section 3). This confirms the blocker found in REL-01.
2. **No source was found that is free, allows storing recipes offline, supports ingredient search, has steps, needs no secret key and fits the whole scenario without extra work.** I say this directly.
3. The closest technical fit is TheMealDB **with a supporter key** (documentation page: GBP 10 one-off "lifetime upgrade"). It costs money outside the approved budget, and the provider's own pages contradict each other on how a free app is treated, so a written confirmation from the provider is needed before paying.
4. The only free source whose licence clearly allows keeping copies offline is the **Wikibooks Cookbook** (CC BY-SA 4.0), but it is a different, smaller, unstructured source: it needs a wikitext parser, attribution and share-alike handling, and it changes the first-release content. That is a product decision, not mine.
5. Spoonacular and API Ninjas fail (storage ban, secret key, price). Details below.

## 2. Comparison table

| Source | Permission for a public / possibly commercial app | Cost | Limits | Ingredient search | Offline copy | Images | Server needed | Fit to our scenario |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **TheMealDB, test key `1`** (current) | **No** for app-store release ("You cannot publish apps to an appstore unless you are a paid subscriber"; key `1` is for development and educational use) | 0 | FAQ says unlimited; terms mention a rate limit without a number | One main ingredient per call (V1). Multi-ingredient is premium (V2 beta) | Terms let you copy content returned by official endpoints; no explicit offline sentence | Custom, user-made artwork; credit and link back; per-image licence flag was null in the sample | No (key sits in the URL path) | Technically fits (verified fields); **legally blocked** for the store |
| **TheMealDB, supporter key** | Terms: app-store publishing allowed to paid subscribers. FAQ asks commercial apps for a commercial Patreon tier: unclear for a free app | GBP 10 one-off (documentation page); 14-day refund (terms) | "Unlimited" (FAQ); "within the rate limit" (terms), no number found | Adds multi-ingredient filter and full-database listing (V2 beta) | As above (no explicit offline sentence) | May use their artwork but must mention TheMealDB as source | No | **Best technical fit, costs money, needs provider confirmation** |
| **Spoonacular** | Subscription licence; may not copy or store data | Free plan 0 (no card on its own site; card required on RapidAPI); paid from USD 29/month | Daily points quota (free quota number not read: UNVERIFIED); HTTP 402 when used up | Yes ("Find Recipes by Ingredients") | **No**: only recipe id, title and image URL may be kept; anything else at most 1 hour and only with prior written permission | Image URL may be kept | Key must be kept confidential: shipping it in an app exposes it, so a proxy server would be needed (inference) | **Fails** (offline, key) |
| **API Ninjas Recipe API** | Free plan: personal, non-commercial, development only; may not share Output with third parties | Free 0; Developer USD 39/month billed yearly (list 59); Business USD 99/month (list 149) | Free: 3,000 calls/month, 100 per hour, attribution required | Ingredient search is **premium only** | Caching/storing allowed only on Business and above | No images in the response | Secret key in a request header (same exposure issue) | **Fails** (budget) |
| **Wikibooks Cookbook** (CC BY-SA 4.0 + GFDL) | **Yes**, with attribution link, licence notice, mention of changes, and share-alike for modified text | 0, no key | Public API, descriptive User-Agent required; no numeric limit found for app-scale use: UNVERIFIED | Full-text search (257 hits for "milk eggs flour" in the Cookbook namespace) and "Recipes using X" categories | **Yes** under the licence, with attribution kept on every copy | On Wikimedia Commons with per-file licences (not checked) | No (public API; or a build-time import bundled into the app) | **Fits the licence and budget, not the effort**: wikitext parsing, about 3,800 pages, uneven quality |

Also glanced at Edamam (developer page, no registration): its own page forbids caching except a few macro nutrients, a recipe URI, title and image on some paid plans, and only inside a password-protected user account; every plan requires its attribution badge. Dropped without further research because it cannot support offline recipe storage.

## 3. Verified facts (with sources)

TheMealDB (all fetched 2026-12-04 22:35 CET):
- https://www.themealdb.com/api.php: "You can use the test API key '1' during development of your app or for educational use ... However you must become a supporter if releasing publicly on an appstore." Supporters get the beta V2 API with multiple ingredient filters, can add meals and images, and "list the full database rather than limited to 100 items". Sign-up "on Paypal"; key is emailed. Contact: thedatadb (at) gmail.com.
- https://www.themealdb.com/terms_of_use.php (TheDataDB Ltd): "Free API Usage: You may use our API to lookup data and artwork for your development projects. You cannot publish apps to an appstore unless you are a paid subscriber." "Paid API Usage: ... as long as you stay within the rate limit. You can use our custom artwork in your projects but must mention us as the source of the data." "Content use: You can scrape, copy and modify any content returned from the API, as long as you use the official end points ... cannot remove or alter any copyright or trademark notices." Artwork is user-created; do not pass it off as your own; link back; check the `strCreativeCommons` flag. "Single lifetime subscription ... one off payment." 14-day refund. No reselling.
- https://themealdb.com/documentation: "If you are shipping an app publicly, you should become a supporter to get a production API key and access the unlimited V2 endpoints." Premium-only items are marked "GBP 10 lifetime upgrade" (multi-ingredient filter, random 10, latest 10).
- https://themealdb.com/faq.php: "Are there any limits on the API? No limits, the API has unlimited usage." "I'm have a commercial app, can I use the database? Yes! But we expect you to sign up on a commecial tier for Patreon support." Key is sent by email after Patreon sign-up.
- Contradictions between pages: PayPal (api.php) versus Patreon (faq.php); "lifetime GBP 10" (documentation, terms) versus "commercial tier" (FAQ); "unlimited" (FAQ) versus "rate limit" (terms, no number). No geographic restriction appears on any page read.
- Real test, one lookup with the public test key (lookup.php?i=52772, "Teriyaki Chicken Casserole"): fields present: idMeal, strMeal, strCategory, strArea, strInstructions (steps as text lines), strMealThumb, strTags, strYoutube, strIngredient1..20 and strMeasure1..20 (measures are free text such as "3/4 cup", "2", "1 (12 oz.)"). strSource, strImageSource, strCreativeCommonsConfirmed and dateModified were **null** for this meal. There is no servings, time or allergen field. So the visible source falls back to TheMealDB's own page for such recipes.

Spoonacular (https://spoonacular.com/food-api/terms and /pricing, fetched 2026-12-04 22:35 CET): "You may not scrape the spoonacular API or in any way attempt to copy or store the information it provides"; cache of user-requested data only with prior written permission and at most 1 hour; exempt from that: recipe id, title and image URL; ingredients and instructions may not be stored. "You must agree to keep your spoonacular API key confidential." Credit the original source with name and link. Plans: Free 0, Cook 29, Culinarian 79, Chef 149 USD per month. English only. Free plan on RapidAPI requires a credit card; on its own site it does not.

API Ninjas (https://api-ninjas.com/api/recipe, /tos, /pricing, fetched 2026-12-04 22:35 CET): ToS 3.1: plans without commercial use (including Free) are for personal, non-commercial use and development, and on Free you may not "share, distribute, or make available any Output ... to any third party in any form". Pricing table: Free 3,000 calls/month, 100/hour, commercial use no, caching no, attribution yes; Developer 39/month yearly, commercial yes, caching no; Business 99/month, caching yes. Ingredient search and limit/offset are marked premium-only. Response fields: title, ingredients (name, quantity, unit), servings, instructions array.

Wikibooks (https://en.wikibooks.org/wiki/Wikibooks:Copyrights and the public API, fetched 2026-12-04 22:35 CET): text is licensed CC BY-SA 4.0 (most text dual-licensed with GFDL); attribution by hyperlink to the page(s), licence notice, indication of changes, share-alike for modifications. API: `list=search` in namespace 102 returned 257 hits for "milk eggs flour"; `Category:Recipes` reports 3,835 pages and 15 subcategories. A raw recipe page (Cookbook:Hot Milk Cake) has an Ingredients list (quantity, unit, often metric in brackets, with wiki links), a numbered Procedure, and categories such as "Recipes using whole milk"; its "Recipe summary" template carried Category and Difficulty only, no servings or time. Wikimedia requires a descriptive User-Agent (https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy).

## 4. Assumptions and limits (not verified)

- Whether a **free** app needs only the GBP 10 supporter key or the "commercial Patreon tier": the pages disagree. Only the provider can answer.
- Whether saving ingredients, steps and the source URL **offline inside the app** is allowed by TheMealDB: the terms allow copying API content but have no explicit offline or caching sentence. Whether images may be stored (not just linked) is unclear; per-image licence flags were empty in the sample.
- The numeric rate limit of TheMealDB; the exact free quota of Spoonacular; Wikimedia limits for an app with many users; Apple-specific review treatment of third-party recipe content (not researched).
- Geographic restrictions: none stated on the pages read; not verified further.
- Whether a shipped key in the app binary is acceptable to TheMealDB (their model puts the key in the URL, so it is unavoidable without a server).
- Whether TestFlight external testing counts as "publishing to an appstore" under TheMealDB's terms: not stated.
- Spoonacular and API Ninjas could not be tested (registration would be needed; not done).
- Wikibooks quality and coverage were judged from one page and two API calls only. The share-alike effect on an app that bundles an adapted dataset is a legal interpretation I did not make.
- Currency conversion of GBP 10 is not computed.

## 5. Options for the author (not decided here)

| Option | What it means | Cost | Risk / work |
| --- | --- | --- | --- |
| A. Pay TheMealDB for the supporter key | Keep the integration; swap the key; gain the multi-ingredient filter later | GBP 10 once, outside the approved budget | Needs a budget decision; confirm the free-app question first |
| B. Ask TheMealDB for written permission | One email; possibly a waiver, a confirmation that GBP 10 is enough, answers on offline storage, images and attribution | 0 | Reply time unknown; the provider may say pay; deadline-sensitive |
| C. Use the Wikibooks Cookbook | Free, offline allowed with CC BY-SA attribution; either live API or a build-time import bundled in the app | 0 | New adapter and wikitext parser; about 3,800 pages; unit and quality variance; attribution and share-alike on every recipe; changes the first-release content |
| D. Own licensed or authored database | A bundled set of recipes the author writes or licenses (own text and photos) | Time (or a licence fee) | Smallest legal risk, largest content effort; small catalogue |
| E. Do not ship to the App Store yet | Keep the simulator test build and the repository; no store release until A to D is chosen | 0 | The store release stays blocked |

Nothing here changes the current integration. Until a choice is made, the App Store submission remains blocked by the source terms.

## 6. Recommended next step

1. **Send the provider a written question (option B), at no cost**, so the decision rests on their answer rather than on contradictory pages. Draft below; it has not been sent.
2. In parallel the author decides the budget question for option A (GBP 10) and whether option C or D is acceptable as a fallback.
3. After the answers, I prepare the matching tasks (REL-02 follow-up) with the chosen source, without rewriting the app.

Draft email (for the author to send from her own address; not sent by an agent):

> Subject: Free iOS app using TheMealDB: terms and supporter key
>
> Hello, I am building a free iOS app ("ReapEat") for students that suggests recipes from the ingredients they already have. There is no login and no server of my own. I plan to publish it on the App Store. Before I do, could you please confirm in writing:
> 1. Is the GBP 10 lifetime supporter key enough for a free app on the App Store, or do you require a commercial tier (the FAQ mentions one)?
> 2. What is the rate limit for a supporter key?
> 3. May the app save a recipe's text (title, ingredients, measures, instructions, source link) on the user's device for offline reading?
> 4. May the app download and store meal images on the device, or only display them from your URLs? What is the rule when `strCreativeCommonsConfirmed` is empty?
> 5. How and where must TheMealDB be credited?
> 6. Are there any country restrictions?
> 7. Is it acceptable that the key ships inside the app?
> 8. May the test key `1` be used for TestFlight testing?
> Thank you. (name and contact)

## 7. Not done

No code, dependency, build, Kiro setting or git change; no account, agreement or payment; no server; nothing published. Existing unsaved changes were not touched (this file is new).
