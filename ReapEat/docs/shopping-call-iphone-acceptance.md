# Shopping Call on a physical iPhone: acceptance report

Date: 2026-12-11. Status: **BLOCKED at step 1. Nothing built for the device, nothing installed, nothing checked on the phone.** No real call, no Twilio, no signing change.

## 1. Phone and signing (checked again today)
| Check | Result |
| --- | --- |
| iPhone visible | No. `xctrace`: "Devices Offline" (the owner's iPhone, iOS 27.2.1, UDID <iPhone UDID>). `devicectl`: `unavailable`. |
| Signing identity | 1 valid "Apple Development" identity. |
| Provisioning profile for `com.zhanyl.reapeat` | None on this Mac (both profile folders are empty). The earlier device build failed with "No profiles for 'com.zhanyl.reapeat' were found". |

Because both are unchanged, I did not repeat the device build.

**Your one next step:** connect the iPhone by cable, unlock it, tap Trust, and then run once, from `ReapEat/ios`:
`xcodebuild -workspace ReapEat.xcworkspace -scheme ReapEat -configuration Debug -destination 'id=<iPhone UDID>' -allowProvisioningUpdates build`
(this creates the development profile in your Apple account for team 8LA8QBPBLG). Tell me when it prints BUILD SUCCEEDED, and I will install and start the run below. If the phone still shows as unavailable after Trust, enable Developer Mode (Settings > Privacy & Security > Developer Mode) and restart the phone.

## 2. Build and install
| Step | Status |
| --- | --- |
| Debug build for the device | Not done (no profile) |
| Install on the iPhone | Not done (phone offline) |
| Last successful build | Simulator Debug and Release builds only. They are not an acceptance. |

## 3. Run with you at the phone (after install)
Metro runs on the Mac (`npx react-native start`). The phone must reach it on the same Wi-Fi. Volume up, silent switch off. Fill in "Observed".

**Part A: base basket (Cheese 50 g, N = 1)**
| # | Do | Expect on screen / voice | Observed |
| --- | --- | --- | --- |
| 1 | Cook tab > bottom > "Developer: Shopping Call (simulation)" | Plan screen. Basket: Eggs 3 pcs selected; Cheese 50 g at home; Butter none | |
| 2 | Tap the **Cheese omelette** card | "Chosen". List: Selected: Eggs. Already at home: Cheese. To buy: Butter: 10 g | |
| 3 | Tap **Simulate shopping call** | Banner "Simulated call". Voice: "You can make a cheese omelette. You already have eggs and cheese. You only need to buy 10 grams of butter." Same items as the list | |
| 4 | Tap "Do I already have cheese?" | "Yes. You have 50 grams of cheese. The cheese omelette needs 50 grams, so that is enough." | |
| 5 | Tap "What can I cook without buying anything?" | Voice offers a simple omelette and says the cheese omelette list has not changed. Screen list unchanged. Buttons "Yes, switch…" and "No, keep" appear | |
| 6 | Tap **No, keep** | "Okay, keeping the cheese omelette…". List still Butter: 10 g | |
| 7 | Ask #5 again, tap **Yes, switch** | "Switched to the simple omelette…". List now: To buy: nothing. Only after this tap | |
| 8 | Tap Repeat, then while it speaks tap **End** | Repeat reads the last answer. End cuts the voice at once; "Call ended."; other buttons disabled | |
| 9 | Back to the plan, then Close | Screen closes; nothing is spoken | |

**Part B: cheese 20 g**
| # | Do | Expect | Observed |
| --- | --- | --- | --- |
| 10 | Plan screen, tap "Cheese 20 g" (N = 1) | Cheese omelette card is hidden. Only Simple omelette | |
| 11 | Tap N = 2, tap Cheese omelette | List: To buy: Cheese: 30 g; Butter: 10 g | |
| 12 | Simulate shopping call | Voice: "You can make a cheese omelette. You need to buy 30 grams of cheese and 10 grams of butter." (no "already have cheese") | |
| 13 | Ask "What should I buy?" | "For the cheese omelette, buy 30 grams of cheese and 10 grams of butter." | |
| 14 | Ask "Do I already have cheese?" | "You have 20 grams of cheese, but the cheese omelette needs 50 grams. You need to buy 30 grams of cheese more." | |

**Part C: microphone denied**
Settings > ReapEat: turn Microphone off (and/or Speech Recognition off). Then in the call screen: press and hold **Hold to talk**.
| # | Expect | Observed |
| --- | --- | --- |
| 15 | A note appears: microphone or recognition not allowed, use buttons or type | |
| 16 | Question buttons, the text field + Ask, Repeat, End all still work and the voice still speaks | |

## 4. What is verified without the phone
Same as the stage 1 report: matching, list, answers, confirmation rule, End stopping the voice, and the microphone-denied path, all in Jest with a fake voice (1364 tests passing, `tsc` and `eslint` clean). The real voice, the real microphone, the permission prompts and the layout on the phone are not verified.

`<iPhone UDID>` and `<CoreDevice id>` are placeholders: the real identifiers are kept out of git. Read them on the Mac with `xcrun devicectl list devices` or `xcrun xctrace list devices`.
