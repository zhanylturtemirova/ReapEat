# Cooking Line on a physical iPhone: acceptance report

Date: 2026-12-11. Status: **BLOCKED, not accepted.** Nothing was installed on the phone and no on-device check was run. This report separates what I verified from what is still open. No code was changed in this pass, because nothing failed that I could reproduce.

## 1. Build and install

| Step | Result |
| --- | --- |
| Phone seen by the Mac | `xctrace`: "Devices Offline". `devicectl`: state `unavailable` (the owner's iPhone, iPhone 17, iOS 27.2.1, UDID <iPhone UDID>, CoreDevice <CoreDevice id>). |
| Signing identity on the Mac | 1 valid "Apple Development" identity found. |
| Provisioning profile for `com.zhanyl.reapeat` | None on this Mac. |
| Debug build for a device (`generic/platform=iOS`, signing unchanged, no `-allowProvisioningUpdates`) | **FAILED**: "No profiles for 'com.zhanyl.reapeat' were found ... Automatic signing is disabled and unable to generate a profile. To enable automatic signing, pass -allowProvisioningUpdates." |
| Debug build for the simulator (earlier pass, signing off) | Succeeded. Not a device acceptance. |

Why I stopped: creating a development profile registers the phone and writes a profile in your Apple developer account. That is an account change I should not make unasked, and the phone is also offline.

### Owner steps to continue
1. Unplug and replug the phone (or put it on the same Wi-Fi as the Mac), unlock it, tap Trust, and make sure Developer Mode is on (Settings > Privacy & Security > Developer Mode). Check: `xcrun devicectl list devices` must show State `connected` (or `available (paired)`).
2. Allow Xcode to create the profile once (changes your Apple account, team 8LA8QBPBLG), from `ReapEat/ios`:
   `xcodebuild -workspace ReapEat.xcworkspace -scheme ReapEat -configuration Debug -destination 'id=<iPhone UDID>' -allowProvisioningUpdates build`
   Alternative: open the project in Xcode once, Signing & Capabilities, select the team.
3. From `ReapEat/`, start Metro in its own terminal: `npx react-native start`
4. Install and launch: `npx react-native run-ios --udid <iPhone UDID> --mode Debug`
5. On the phone, if asked: Settings > General > VPN & Device Management > trust the developer.
6. Open Cook tab > bottom > "Developer: Cooking Line demo (voice)". Then follow the table below.

## 2. On-device scenario (to fill in on the phone)
Record exactly what the phone says, what the screen shows and the step label after each action. Expected values come from the recipe and the dialogue tests. "Observed" is empty on purpose.

| # | Action | Expected voice | Expected screen / step | Observed voice | Observed screen | Step after |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Tap Read aloud | "Step 1 of 5. Dice the tomatoes…" | Step 1 of 5 | | | |
| 2 | Hold to talk, say "Next step", release | "Step 2 of 5. Peel the garlic clove…" | Step 2 of 5, "You: Next step" | | | |
| 3 | Hold, say "How much garlic?", release | "The recipe lists garlic: 1 clove." | Step 2 of 5 unchanged | | | |
| 4 | Hold, say "Repeat", release | Step 2 of 5 again | Step 2 of 5 | | | |
| 5 | Tap Read aloud, then Stop mid-sentence | Voice cuts off at once | Step 2 of 5 | | | |
| 6 | Tap Read aloud, then ← Back mid-sentence | Voice cuts off at once | Cook tab | | | (re-open: starts at step 1) |

## 3. Permission denied and airplane mode (to fill in)
Cases and what to record: do the buttons (Next, Previous, Repeat), Read aloud and Hold to talk each work?

| Case | Buttons | Read aloud / Stop | Hold to talk (recognition) | Screen note |
| --- | --- | --- | --- | --- |
| Microphone denied (Settings > ReapEat > Microphone off) | expected: work | expected: work | expected: not working, notice "Microphone or speech recognition is not allowed…" | |
| Speech Recognition denied (Settings > ReapEat > Speech Recognition off) | expected: work | expected: work | expected: not working, same notice | |
| Airplane mode on (Wi-Fi and cellular off) | expected: work | expected: work (the system voice is local) | **unknown**, see below | |

Airplane mode, unknown: Apple's recognizer works offline only if the English (US) on-device model is installed on the phone. If it is, recognition may work. If not, the native code gets a recognizer error and returns an empty transcript, so the screen would show "I didn't hear anything", which would be misleading. I have not seen this happen. Fix it only if the phone shows it (a distinct "recognition needs a network connection" note).

## 4. What is verified and what is not
Verified without the phone (earlier pass, still valid): the dialogue and the shared step logic in tests (29 targeted Jest tests with a fake voice), `tsc` clean, a simulator Debug build with the native module, a simulator Release build with no `CookingLineVoice` in the binary or the JS bundle.

Not verified: everything in sections 2 and 3, the real iOS voice and microphone, permission prompts, the native module loading on a device, and Metro reaching the phone.

## 5. Open questions
- Does the hold gesture feel reliable with the phone in hand (press-out while the transcript is still arriving)?
- Does the Debug build on the phone find the native module `CookingLineVoice` (the buttons would still work if not, with the notice "System voice is not available in this build")?
- Info.plist permission texts remain in all builds; decide before any App Store build (see `cooking-line-debug-iphone.md`).

## 6. Fixes
None. No failure was reproduced, because the scenario could not be run. After the owner steps, run section 2 and 3, send me the observed values, and I will fix only what reproduces.

`<iPhone UDID>` and `<CoreDevice id>` are placeholders: the real identifiers are kept out of git. Read them on the Mac with `xcrun devicectl list devices` or `xcrun xctrace list devices`.
