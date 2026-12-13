# Cooking Line demo on iPhone (Debug only)

A Debug-only mode of the cooking steps screen (S09) for one original recipe, "Tomato garlic toast". It reads steps aloud with the iOS system voice and takes spoken commands through iOS speech recognition. No server, no Twilio, no network calls from this code.

## What is in the app
- `src/dev/CookingLineScreen.tsx`: S09 plus Read aloud, Repeat, Stop and Hold to talk.
- `src/dev/cookingLine/`: dialogue engine and recipe, copied from the `reapeat-cooking-line` repository (a Jest test compares the copy with the original when both repos sit side by side).
- `ios/ReapEat/CookingLineVoice.swift` and `.m`: iOS speech. Wrapped in `#if DEBUG`, so a Release build contains no code for it.
- Entry: Cook tab, bottom of the screen, button "Developer: Cooking Line demo (voice)". The button exists only when `__DEV__` is true.
- `Info.plist` gained two permission texts (microphone, speech recognition). They are in every build, Release included, although only Debug code uses them. **Before an App Store build, decide whether to keep them or remove them with the Debug code** (see "Before any release").

## Run on your iPhone
Needs: iPhone with Developer Mode on, connected by cable or on the same Wi-Fi as the Mac, and your Apple developer team (already set in the project as `8LA8QBPBLG`, bundle id `com.zhanyl.reapeat`). Commands are run from `ReapEat/`.

1. Install JS dependencies (only if `node_modules` is missing): `npm install`
2. Install iOS pods (only if `ios/Pods` is missing or after native changes): `cd ios && bundle exec pod install && cd ..`
3. Start Metro in a separate terminal and leave it running: `npx react-native start`
4. Find the phone name: `xcrun xctrace list devices`
5. Build and install the Debug build on the phone:
   `npx react-native run-ios --device "<your iPhone name>" --mode Debug`
   (this builds with the command line, it does not have to bring Xcode to the front). If signing fails, open the project once in Xcode, Signing & Capabilities, and pick your team.
6. On the phone, the first launch may ask you to trust the developer: Settings > General > VPN & Device Management.
7. The phone must reach Metro on the Mac (same Wi-Fi). Shake the phone and use "Configure Bundler" if it cannot connect.
8. Open the Cook tab, scroll to the bottom, tap "Developer: Cooking Line demo (voice)".

Permission prompts appear the first time you hold "Hold to talk": speech recognition first, then the microphone. If you refuse either, the screen shows a note and all buttons, Read aloud and Stop keep working. To allow it later: Settings > ReapEat.

Speech recognition is set to English (US). Speak English. Apple may send speech to its servers when on-device recognition is not available for your phone and language.

## One-minute scenario
Use a quiet room, the phone volume up and the silent switch off.

| Time | Do | Expect |
| --- | --- | --- |
| 0:00 | Open the demo. Tap **Read aloud** | You hear "Step 1 of 5. Dice the tomatoes…". The screen shows Step 1 of 5 |
| 0:10 | Hold **Hold to talk**, say "Next step", let go | You hear Step 2 of 5 (peel the garlic). The label changes to Step 2 of 5. "You: …" shows what was heard |
| 0:20 | Hold, say "How much garlic?", let go | You hear "The recipe lists garlic: 1 clove." The screen still shows Step 2 of 5 |
| 0:30 | Hold, say "Repeat", let go | You hear Step 2 of 5 again |
| 0:40 | Tap **Read aloud**, and while it speaks tap **Stop** | The voice stops at once. The step stays 2 of 5 |
| 0:50 | Tap **Next**, then **Previous**, then **Repeat** | Same step on screen and in the voice each time (steps 3, then 2, then 2 read aloud) |
| 1:00 | Tap **← Back** | The screen closes and any speech stops |

Also try once: deny the microphone (Settings > ReapEat) and repeat the buttons.

## Before any release
- The Debug-only Swift/Objective-C files compile to nothing outside Debug. Still, build a Release archive and confirm the app does not contain `CookingLineVoice` before uploading anything.
- The two new `Info.plist` strings say "Debug builds only". Remove them, or keep them knowingly, before an App Store build.
- `src/__tests__/releaseBundleGuard.test.ts` now also guards `CookingLineScreen` (the require must stay inside an `__DEV__` conditional). Re-check the Release bundle with the command in that file's header.

## Not changed
No Twilio, no server, no signing settings, no publication. S09's own behaviour is unchanged (it gained an optional `extra` slot that the normal flow does not use).
