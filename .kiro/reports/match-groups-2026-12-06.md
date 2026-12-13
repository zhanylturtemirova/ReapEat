# Unselected fridge products in results (S07 card, S08)

Date 2026-12-06. Uncommitted, branch `catalog-audit`. No simulator or device run (Jest, tsc, lint only; Xcode and Simulator were not used).

## Change
- `src/types/index.ts`: `MatchedLine.selected` (true when the line's product is a selected search name).
- `src/domain/recipeMatching.ts`: `match()` sets `selected`; matching rules, N and ranking are unchanged.
- `src/domain/recipeResultText.ts`: `matchGroups(result, 'search' | 'saved')` reads the line states of `match()` per position. Groups: `Uses selected` (selected, state ok), `Also uses from your fridge` (not selected, state ok = enough stock in a comparable unit), `Missing` (missing or short, existing shortfall text). Saved context: `In your fridge` and `Missing`, no selection claimed. Quantity-not-verified and pantry lines keep their own notes. Empty groups are hidden.
- `src/components/RecipeResultCard.tsx`: the "Uses your" and "Missing: …" lines are replaced by the groups (`recipe-<id>-group-<key>`). The missing count stays in the card's accessibility label.
- `src/screens/RecipeDetailScreen.tsx`: groups block above Ingredients (`detail-group-<key>`), new prop `matchContext` (default 'search').
- `src/screens/SavedRecipesScreen.tsx`: passes `matchContext="saved"`.

## Checks
| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 |
| `npx jest --no-coverage` | 66 suites, 1174 tests passed (14 new; 2 assertions in `RecipeResultsScreen.test.tsx` updated from the old "Uses your" / "Missing: nothing" lines) |

Example (eggs selected, cheese not selected, no butter), proven in `src/domain/__tests__/matchGroups.test.ts` and on both surfaces in `src/screens/__tests__/MatchGroupsScreens.test.tsx`:
- 50 g cheese, N=1: shown; `Uses selected: Eggs`, `Also uses from your fridge: Cheese`, `Missing: Butter (needs 10 g)`; card and S08 from the search are the same.
- N=0: not shown.
- 20 g cheese: N=1 not shown; N=2 shows `Missing: Cheese: need 50 g, have 20 g, short 30 g; Butter (needs 10 g)`, missingCount 2.
- Saved recipe opened from S11: `In your fridge: Eggs, Cheese`, `Missing: Butter (needs 10 g)`, no "Uses selected".
- Rules kept: an expired Use by lot is Missing with the lot note; cheese in pcs against grams is "quantity not verified" and in no group; a pantry staple with the toggle on is in no group; selected eggs that are short are Missing.

## Not done
- Visual check of the new lines on the simulator or a phone (layout, Dynamic Type, VoiceOver).
- `.kiro/steering/recipe-rules.md` does not describe these groups yet.

## Follow-up check (2026-12-06, later)
- Found: a position with one `ok` line and one `quantityNotVerified` line ("Cheese 50 g" plus "Cheese, to serve") was listed in "Also uses from your fridge" and in "Quantity not verified" at once. Fixed in `matchGroups`: only a position whose lines are all `ok` goes into a uses group. Matching, N and ranking unchanged (missingCount in the test stays 1).
- Added checks: the mixed position (`matchGroups.test.ts`); pantry ("Not counted (pantry staples): Salt" on the card, "Pantry staple assumed" on S08) and unknown quantity ("Quantity not verified: Chives (to taste)" on the card, "Quantity not verified" on S08) on the S07 card, S08 from the search and S08 from Saved (`MatchGroupsScreens.test.tsx`).
- Rules recorded in `.kiro/steering/recipe-rules.md`, section "Result groups".
- Commands: `npx tsc --noEmit` exit 0; `npm run lint` exit 0; 7 targeted suites 128 tests passed; full `npx jest --no-coverage` 66 suites, 1177 tests passed.
- Needs a visual check: layout, Dynamic Type and VoiceOver of the group lines on the simulator or a phone.
