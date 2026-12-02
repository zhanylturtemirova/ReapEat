# First Device Build — ReapEat

> **Goal**: install the ReapEat debug build on your iPhone 17 (and later a second iPhone) using a free Apple ID (no paid Developer Programme membership required).
>
> **Status on 2026-12-02: installed and running on the author's iPhone 17.** On 2026-12-01 the iPhone 17 (iOS 27.0.1, later 27.2.1) was paired, Developer Mode was turned on, Xcode signing worked (team 8LA8QBPBLG, bundle id `com.zhanyl.reapeat`, Xcode Managed Profile valid until 2026-12-07, free account with the 7-day limit) and a Debug build was installed with `devicectl`. The `codesign` keychain prompt that stopped the first attempt (2026-11-30) did not block the build in the end; the author did not reset the login keychain. What the app did on the phone is **AUTHOR-REPORTED**: manual add persists after closing and reopening, the camera permission dialog and the camera scan worked, and a milk scan passed like the simulator test. No agent observed the phone, and the raw on-device recognition output was never captured, so quality and speed on the phone are unmeasured. The iPhone 18 was not tried. The task box 0.2 stays open for the author's confirmation.
>
> **Pre-requisites**: Xcode installed, CocoaPods run (`pod install` completed in `ios/`), the iPhone on iOS 18 or later (the deployment target is 18.0), unlocked, with Developer Mode on (Step 0), connected via USB.
>
> **Note:** Xcode 26.6 contains only the iOS 26.5 SDK, and the phone runs iOS 27.x. The Debug build still installed (per the sync brief; the install log was not re-read here). If Xcode says in future that the device needs support files, install the newer Xcode first and record the version in `feasibility/build-log.md`, which is still an empty template.

---

## Step 0 — Turn on Developer Mode on the iPhone

iOS 16 and later refuse to run a development build until Developer Mode is on. These are Apple's standard steps. What happened on this phone (2026-12-01): the **Developer Mode** switch did not appear until a first install attempt had been made from Xcode; after that attempt it showed up and was turned on.

1. Connect the iPhone to the Mac by cable, unlock it and tap **Trust** if asked.
2. If **Settings → Privacy & Security → Developer Mode** is missing, run any build from Xcode to the phone once (the first attempt fails, but the switch then appears; this is what happened here), or open Xcode → Window → Devices and Simulators and select the phone.
3. Switch **Developer Mode** on. The phone asks to restart.
4. After the restart, unlock the phone and confirm **Turn On** in the dialog, then enter the passcode.

---

## Step 1 — Open the workspace (not the project file)

After running `pod install`, always open the **workspace**, never the bare `.xcodeproj`:

```
open ios/ReapEat.xcworkspace
```

Or in Xcode: **File → Open** → navigate to `ios/ReapEat.xcworkspace`.

> ⚠️ Opening `ReapEat.xcodeproj` directly skips CocoaPods-managed targets and will produce linker errors.

---

## Step 2 — Add your free Apple ID to Xcode

1. **Xcode → Settings** (⌘,) → **Accounts** tab (in Xcode 26 it is "Settings", not "Preferences").
2. Click **+** → **Apple ID** → sign in with your personal Apple ID (the free tier is sufficient).
3. You should now see your name listed under **Apple IDs** with a "Personal Team" underneath it.

---

## Step 3 — Configure signing for the ReapEat target

1. In the Project Navigator (left sidebar), select the **ReapEat** project (top-most item).
2. Select the **ReapEat** target → **Signing & Capabilities** tab.
3. Make sure **Automatically manage signing** is **checked**.
4. Set **Team** to your **Personal Team** (appears as "*Your Name* (Personal Team)").

Already done (2026-11-30, used for the install of 2026-12-01): `DEVELOPMENT_TEAM` (8LA8QBPBLG) and the bundle identifier `com.zhanyl.reapeat` are in `ios/ReapEat.xcodeproj/project.pbxproj` for Debug and Release. Check that the Signing tab shows them. If Xcode reports that the bundle id is taken, pick another one that belongs to you; it must be unique among all Apple developers.

Xcode will generate a free provisioning profile automatically. If it shows a red error ("No matching provisioning profiles found"), try:
- Unchecking **Automatically manage signing**, then re-checking it.
- Clicking **Try Again** in any error banner.

---

## Step 4 — Build and install on iPhone 17

1. Connect your **iPhone 17** via USB (Developer Mode on, see Step 0).
2. In the device picker (top-centre of the Xcode toolbar), select your **iPhone 17**.
3. Press **⌘R** (or **Product → Run**).
4. Xcode will compile, sign, and push the app to the device. Watch the progress bar at the top.

### If a "Trust Developer" prompt appears on the phone

On the iPhone:
- **Settings → General → VPN & Device Management**
- Find your Apple ID under **Developer App**
- Tap **Trust "[your Apple ID]"** → **Trust**

Then press **⌘R** in Xcode again. On 2026-12-01 the app had to be trusted this way before it would open (the trust step is the standard one; the exact screens were not recorded).

### Installing from the command line (what was used)
A newer build (with the `isSimulator` constant) was installed with `xcodebuild` and `devicectl` instead of the Run button. The exact command lines were not recorded, so the form below is the standard one and is UNVERIFIED for this project: build for the phone with `xcodebuild -workspace ios/ReapEat.xcworkspace -scheme ReapEat -configuration Debug -destination 'id=<device id>' -allowProvisioningUpdates` (add `-derivedDataPath` to know where the `.app` lands), list the phone with `xcrun devicectl list devices`, install with `xcrun devicectl device install app --device <device id> <path to ReapEat.app>`, and start it with `xcrun devicectl device process launch --device <device id> com.zhanyl.reapeat`. The phone must be unlocked and connected. Later JS changes need no new install while Metro runs (see below).

### Expected outcome

The ReapEat app launches on the **Fridge** tab (heading "My little fridge", the bottom bar Fridge / Cook / Saved). It is not the React Native template welcome screen. No crash, no black screen.

A Debug build loads its JavaScript from Metro on the Mac. Start Metro with its input detached (`npx react-native start < /dev/null`, run from `ReapEat/`) and keep the Mac and the iPhone on the same Wi-Fi network. This worked on 2026-12-01 (author-reported): later JS changes arrive through Metro with no new install. What the app shows when Metro is not reachable on the phone was not recorded (on the simulator it shows "No script URL provided"). A Release build needs no Metro but was never built here (Q28).

What the phone can check that nothing else could: the real camera and its permission dialog, photo quality, speed of the text recognition, VoiceOver, the largest text sizes. The permission dialog and the camera scan are author-reported as working. STILL TO DO for a device record: capture the raw recognition lines on the phone for a few products, check VoiceOver, Reduce Motion and the largest text sizes, and record them as a **device** result in `ReapEat/docs/feasibility/vision-ocr-result.md` (Result 2, still PENDING; Result 5 there holds the phone-camera photos recognised on the Mac). The 7 camera originals taken by the app on 2026-12-01 were copied from the app container to `ReapEat/docs/feasibility/ocr-samples/device-2026-12-01/` with the author's consent (git-ignored, private).

---

## Step 5 — Repeat for a second iPhone (optional)

The author reported a second iPhone (called iPhone 18). Its exact model and iOS version are UNVERIFIED. Only repeat this after the iPhone 17 works.

1. Disconnect the iPhone 17; connect the second iPhone via USB, with Developer Mode on.
2. Select it in the Xcode device picker.
3. Press **⌘R**.
4. Repeat the "Trust Developer" steps above if prompted.

### Expected outcome

The same Fridge screen launches on the second iPhone.

---

## Step 6 — Record the build

Once an install succeeds:

1. Take a screenshot on the device (Side button + Volume Up).
2. Open `docs/feasibility/build-log.md` and fill in the placeholders (see that file for the template).

---

## Free-provisioning limits

| Constraint | Detail |
|---|---|
| Certificate validity | 7 days from signing date. The Xcode Managed Profile of 2026-12-01 is valid until 2026-12-07; after that the installed app stops opening until it is re-signed with the phone connected |
| Re-sign required | Connect device → Xcode → **Product → Run** again (no new code needed) |
| Max devices per free team | 3 physical devices at a time |
| Distribution | Sideload only (USB); cannot distribute via TestFlight or App Store on free tier |

See `docs/RESIGN.md` for the full re-sign procedure.

---

## Troubleshooting quick-reference

| Symptom | Fix |
|---|---|
| "Untrusted Developer" on device | Settings → General → VPN & Device Management → Trust |
| "No devices" in device picker | Unplug/replug USB; check iPhone is unlocked; try a different cable |
| Linker errors about missing frameworks | Close project; `pod install` again; reopen **workspace** |
| "Provisioning profile doesn't include the currently selected device" | Xcode → Signing → uncheck then re-check Automatic; Xcode re-creates the profile |
| Build fails with "iPhone is not available" | Device iOS version < 18.0; update iPhone OS first |
| "Developer Mode disabled" on the phone | Step 0 |
| Xcode does not support the phone's iOS version | UNVERIFIED for iOS 27.0.1 with Xcode 26.6. Try the newer Xcode |
| `codesign` asks for the login keychain password | See the next section |
| App shows "No script URL provided" | Metro is not running or was frozen by the OS. Start it with its input detached: `npx react-native start < /dev/null` |

---

## The keychain prompt (2026-11-30, no longer a blocker)

On 2026-12-01 the build went through and the prompt did not block it in the end; how it was passed was not recorded. The notes below are from the first attempt and stay as a record.

The first install attempt stopped when `codesign` asked for the **login keychain** password. The Mac password was typed and **not accepted**. The author does not want to reset the keychain, because it holds her saved passwords. Do not reset or delete the login keychain to get past this. Options that do not delete anything, none of them tried here:

- **Keyboard layout.** The password is checked against what the active keyboard layout produces. If the Mac is normally used with a Russian layout, check that the input source in the menu bar is the one the password was created with, and type it in a text field first to see the characters. This is a hint, not a diagnosis; the cause was not established.
- **Keychain Access.** Open Keychain Access and check whether the **login** keychain is unlocked. The password of the login keychain can differ from the current Mac account password (for example after a password reset). Whether that is the case here is UNKNOWN.
- Choose **Always Allow** only for `codesign` when the prompt is accepted, so it does not ask again for every file.

Reset steps for the keychain exist in Apple's documentation. They delete saved passwords and are **not** recommended here.

## Expo is not a way around this

Expo Go cannot run this app. It needs custom native code: its own Swift text-recognition module, `react-native-sqlite-storage` and `react-native-vision-camera`. Expo's documentation says Expo Go supports only libraries that are in the Expo SDK or that contain no custom native code ([Expo: Add custom native code](https://docs.expo.dev/workflow/customizing/)). A development build would be needed in any case, and signing the phone build would still apply. No written comparison of React Native and Expo existed when decision B8 was made; none exists now (open question Q22).
