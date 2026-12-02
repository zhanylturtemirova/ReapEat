# ReapEat — 7-Day Re-Sign Procedure

## Why Builds Expire

ReapEat is signed with a **personal free Apple ID** (no paid Apple Developer Program membership). Apple allows free accounts to install apps directly on a device for development purposes, but the certificate is only valid for **7 days**. After that the app stops launching until it is re-signed and re-installed from Xcode. This is a hard Apple policy limit that cannot be extended without a paid $99/year Apple Developer Program membership.

---

## How to Tell If a Build Has Expired

- The app icon is still visible on the Home Screen, but tapping it does nothing or shows **"Unable to Install"**.
- The app launches briefly then immediately crashes.
- A system alert may say **"App installation failed"** or **"This app cannot be opened"**.

If any of these happen, follow the re-sign procedure below.

---

## Step-by-Step Xcode Re-Sign Procedure

> Repeat these steps for **each device** (see [Devices](#devices) below). Only one device can be connected at a time.

1. **Connect the iPhone via USB cable.**  
   Unlock the phone. If prompted on the device with "Trust This Computer?", tap **Trust** and enter your passcode.

2. **Open Xcode** and open the `ReapEat` project (open `ios/ReapEat.xcworkspace`, not the `.xcodeproj` file).

3. **Select the connected device** as the build target in the device picker at the top of the Xcode toolbar (e.g. "iPhone 17").

4. **Check Signing & Capabilities.**  
   - In the Project Navigator, click the `ReapEat` project root.  
   - Select the **ReapEat** target → **Signing & Capabilities** tab.  
   - Confirm **Automatically manage signing** is checked.  
   - Confirm the **Team** is set to your personal free Apple ID (shown as "Your Name (Personal Team)").

5. **Build and run: Product → Run (⌘R).**  
   Xcode will compile the app, re-sign it with a fresh 7-day certificate, and install it on the device.

6. **Trust the developer certificate on the device** (first time after each new signing cycle):  
   On the iPhone, go to **Settings → General → VPN & Device Management**.  
   Under *Developer App*, tap your Apple ID, then tap **Trust "your.apple.id@example.com"**, and confirm.  
   The app will now open normally.

---

## Devices

Two iPhones are used for ReapEat testing. **Each device must be re-signed separately** — connect one, complete all steps above, then swap cables and repeat for the second device.

| Device | Notes |
|---|---|
| iPhone 17 | Primary test device |
| iPhone 18 | Secondary test device |

---

## Calendar Reminder

Set a **recurring reminder every 6 days** (one day before expiry) so you always have time to re-sign before the app stops working.

Suggested calendar event title: *"Re-sign ReapEat on [device name]"*  
Repeat: every 6 days  
Alarm: morning of the event

---

## November Launch Plan

The first builds are planned to be signed around **6 November**. Given the 7-day certificate cycle, the re-sign schedule through the 27 November target looks like this:

| Action | Approximate Date |
|---|---|
| Initial sign | ~6 November |
| Re-sign cycle 1 | ~13 November |
| Re-sign cycle 2 | ~20 November |
| Re-sign cycle 3 (target date) | ~27 November |

Plan each re-sign on the morning of the listed date. If you miss a day the app will have already expired on the device — just follow the procedure above to restore it.

---

*Requirement: R18.5 — Free provisioning re-sign documentation.*
