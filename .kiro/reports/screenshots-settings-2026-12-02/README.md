# Settings (S12) and cooking-done preview: simulator screenshots, 2026-12-02

Evidence level: **iPhone 17 simulator (iOS 26.5), Debug build with Metro. Not a phone. Not device-verified.**

## How the shots were taken

- Taps are not available to the tools used. A TEMPORARY driver replaced `App.tsx` for one run. It wrapped `Pressable`, `Switch`, `TextInput` and `ScrollView` so it could call the real `onPress`, `onValueChange` and `onChangeText` handlers by `testID` (the same handlers a finger would trigger), and scrolled the screen. A Python script sent the commands, switched the simulator OS appearance with `simctl ui` and took the screenshots.
- `App.tsx` was restored from a backup and the driver deleted. The whole app data container was backed up first and restored afterwards (`diff -rq` against the backup is empty). The author's Milk lot was never changed (sqlite3 before, after the run, and after the restore are identical).
- The run changed the preferences. The preferences file after the run contained `allergyFilter ["gluten","tree nuts","kiwi"]`, `appearance "dark"`, `pantryEnabled false`. It was removed again by the restore.
- Simulator OS settings at the end: dark, accessibility-medium (as before the run).

## What the shots show

| File | Shows |
| --- | --- |
| 01, 18 night / 12 day | Fridge header with the text button "Settings" next to [+] |
| 02, 03 | Night Settings, top and allergen section (OS dark, app on System) |
| 04, 05 | **Light chosen while the OS is dark:** the app turns light at once (day shots) |
| 06 | Dark chosen |
| 07, 08 | System with the OS light, then with the OS dark: follows the OS |
| 09, 10, 11 | Day: gluten and tree nuts excluded, custom "kiwi" added, pantry switch off |
| 15, 16, 17 | Night versions of the same |
| 13, 14 / 19 | Cook tab developer buttons and the cooking-done preview (a still frame: the costume-off animation itself was not captured) |

The day shots (04, 05, 09, 10, 11, 12, 14) were opened and are light. Night shots are dark.

## Not checked

Real taps, the phone's own appearance switching, VoiceOver, the largest text sizes (only accessibility-medium), Reduce Motion, the animation frames, non-text contrast of the allergen row borders (in the night theme the border of an unselected row is hard to see).
At accessibility-medium the Fridge title "My little fridge" wraps to three lines next to the Settings and [+] buttons.
