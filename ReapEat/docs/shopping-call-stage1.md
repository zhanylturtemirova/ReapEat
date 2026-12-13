# Shopping Call, stage 1: simulation on iPhone (Debug only)

A simulated shopping call inside the Debug build. No phone number, no Twilio, no server, no keys, no real call. Nothing is written to the user's fridge or any storage.

## Where it is
- Entry: Cook tab, bottom, "Developer: Shopping Call (simulation)". Exists only when `__DEV__` is true. The Release JS bundle contains none of it (checked by bundling with `--dev false` and searching).
- Screen: `src/dev/ShoppingCallScreen.tsx`, list view `src/dev/ShoppingListView.tsx`.
- Logic, no React and no speech: `src/dev/shoppingCall/`
  - `demoData.ts`: isolated in-memory stock (3 Eggs pcs, 50 g Cheese, no Butter) and two original recipes written for this simulation: Cheese omelette (3 eggs, 50 g cheese, 10 g butter) and Simple omelette (2 eggs). `runDemoSearch` calls the existing `match()`.
  - `shoppingList.ts`: builds the list from one `RecipeMatchResult` (reads `line.state` and `result.shortfalls`; uses `availableLots`, `familyOf`, `lineAmount`, `optionalItemTexts`, `unverifiedReasonText` from the existing code).
  - `answers.ts`: `answerQuestion({question, recommendation, strictMatches})` returns the text. `strictMatches` is `match()` at N=0. A later Twilio adapter can call this unchanged.
  - `ShoppingCallSession.ts`: current recommendation, last answer (for Repeat), pending offer (switch needs "yes").
  - `ShoppingCallController.ts`: connects the session to the iOS voice. It reuses the Cooking Line voice bridge (`cookingLine/voice.ts`) and its native module. The press-to-talk logic is a copy of the Cooking Line controller's, not shared code.
- Reused: `match()`, `RecipeResultCard` (shows the groups from `matchGroups`), `PillButton`, theme. There was no shopping list in the app, so the list exists only inside this simulation and is not stored.
- Changed outside `src/dev`: `CookScreen.tsx` (one button, one Debug modal) and `releaseBundleGuard.test.ts` (now also guards `ShoppingCallScreen`).

## Rules the list follows
- To buy: positions the engine marks missing or short. Short: needed minus available (cheese 20 g of 50 g gives 30 g). Missing: the recipe's own amount. If the recipe gives no amount, the item is listed as "amount not stated" and no number is invented.
- "Quantity needs checking": positions the engine could not compare (other unit family, or no amount). The recipe's own measure is shown, and the answer says it cannot be checked. It is never called enough.
- Explicitly optional products are shown apart and are never in "To buy".
- Dates and stock rules are the engine's (expired Use by lots do not count, saved lots only).

## Run on your iPhone (Debug), short
Prerequisites and install steps are in `cooking-line-iphone-acceptance.md` (the phone must be connected and a development profile must exist). Then:
1. Metro running (`npx react-native start`), Debug build installed.
2. Cook tab > bottom > "Developer: Shopping Call (simulation)".
3. Tap the **Cheese omelette** card (N = 1 is the default). The list shows: Selected: Eggs. Already at home: Cheese. To buy: Butter: 10 g.
4. Tap **Simulate shopping call**. The screen says "Simulated call". You hear: "You can make a cheese omelette. You already have eggs and cheese. You only need to buy 10 grams of butter."
5. Tap or hold-to-talk **"Do I already have cheese?"**. You hear: "Yes. You have 50 grams of cheese. The cheese omelette needs 50 grams, so that is enough."
6. Ask **"What can I cook without buying anything?"**. You hear a simple omelette offered, and that the cheese omelette list has not changed. The list on screen is unchanged. (Optional: tap "No, keep".)
7. Tap **End**. The voice stops and the screen says "Call ended".
Extra: "Cheese 20 g" then N = 2 gives two items (30 g cheese, 10 g butter). Denying the microphone leaves the question buttons and the text field working.

## VOICE-QA-01: the checked Debug demo
Entry path (checked in Jest through the whole app, empty fridge): Cook tab > scroll to the bottom > **Developer: Shopping Call (simulation)**. The button exists only when `__DEV__` is true; it does not depend on the fridge contents. Close returns to the Cook tab.

The one scenario, with the exact expected words:
1. Tap the **Cheese omelette** card (N = 1, Cheese 50 g are the defaults). "To buy: Butter: 10 g".
2. Tap **Simulate shopping call**. Banner "Simulated call". Heard and shown: "You can make a cheese omelette. You already have eggs and cheese. You only need to buy 10 grams of butter."
3. Hold **Hold to talk** (the label turns to "Listening… let go to send"), say "What do I need to buy?", let go. Shown: "You: What do I need to buy?". Heard and shown: "For the cheese omelette, buy 10 grams of butter."
4. Tap **Repeat** (or say "Repeat"). The same sentence again.
5. Tap **End**. The voice stops, the reply is "Call ended.", the text "Call ended." appears, and the question buttons, Repeat, End, the text field and Hold to talk are disabled.

Text fallback: type "What do I need to buy?" in "Type a question" and tap **Ask** or the keyboard Send; "repeat" and "end" typed work the same way.
Microphone refused: holding the button shows "Microphone or speech recognition is not allowed. Use the question buttons or type. You can allow it in iPhone Settings > ReapEat." The label goes back to "Hold to talk" and the typed scenario still works.
Nothing heard: "I didn't hear anything. Hold the button and speak."

Tests: `__tests__/ShoppingCallDemo.test.tsx` (fake voice, and the missing native module in Jest). They do not prove the real speech, the microphone or the recognizer.

Known, not blocking:
- The first hold shows the system permission dialogs; the dialog ends the touch, so the first attempt usually ends with "I didn't hear anything". Hold again.
- The permission texts in Info.plist name only the Cooking Line demo, although Shopping Call uses the same microphone. Left as is (no permission changes in this task).
- Apple's recognizer may send audio to Apple's servers when on-device recognition is not available (the bridge does not force on-device).

## Stage 2, only a note (not built)
After the user taps "Call me", the app sends the confirmed shopping list (recipe id and title, the to-buy and to-check lines with their amounts) over HTTPS to a small server we run. The server keeps it in memory under a call id, checks the phone number the user entered, and asks Twilio to place one outbound call to that number. When the call connects, Twilio opens a Conversation Relay WebSocket to the server. The server creates a session from the stored list and calls the same `answerQuestion` logic (the answers logic is already free of React and speech), so the assistant continues the same dialogue as on the phone screen. Credentials stay on the server. The list is deleted when the call ends.

Prerequisites before stage 2:
- **Relay access:** `<ConversationRelay>` is blocked on Twilio trial accounts, so a paid (upgraded) account and acceptance of the AI/ML addendum are needed. Confirm Agent Connect as the alternative.
- **Number confirmation:** the user's own phone number must be verified by them (one-time code), and the account needs one Twilio number as the caller ID. On a trial only verified numbers can be called.
- **Costs:** per-minute Conversation Relay and voice charges, number rental, hosting. Set a spending cap first. Needs owner approval.
- **Judge access:** the rules must be read in a browser (the page was not readable by my tools). Judges need a way to receive a call (their own number verified by an owner-approved flow, or a documented test number and a recorded call) until the judging period ends on 2027-02-16 (to confirm in the rules), without personal data from real fridges.
- Also: HTTPS and WSS hosting, `X-Twilio-Signature` validation, consent text for the call, and no recording.
