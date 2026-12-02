# Ghost screenshots, 2026-12-01 (normal ghost, "costume comes off", calm empty states)

Level: **simulator** only (iPhone 17 simulator `41EC80DD-B134-4269-B1E7-4CB1E662746B`, iOS 26.5, Debug bundle from the running Metro on 8081, no native rebuild). **Nothing here was checked on a physical iPhone.** Smoothness, frame rate and how Reduce Motion behaves on a phone are DEVICE-ONLY and were not measured.

All ghost art is interim: cut from the AI-generated reference `design/approved-day-night.png` (see `ReapEat/src/assets/reference/README.md`).

## How the shots were taken

No taps. A temporary driver replaced `App.tsx` (backed up first, restored afterwards, byte-identical; the driver appears nowhere in the code now). It had three scenes:

- `done`: rendered the real `CookingDoneScreen` and remounted it every 7 s. A small grey label at the top ("driver t=... ms, reduceMotion=...") was part of the driver, not the app. It shows the time since that mount, as rendered in that frame, and the value the app read from `AccessibilityInfo.isReduceMotionEnabled()`. The times in the file names are that label. They are approximate: the label updates every 50 ms and the screenshot command takes about 200 to 300 ms.
- `s07`: the real `RecipeResultsScreen` with the live TheMealDB adapter (real network) and one in-memory lot (Spinach 300 g, no date), N = 0. Nothing was written: searching has no storage path.
- `cook`: the real `CookScreen` inside a one-tab navigator built by the driver (the blue triangle tab bar at the bottom is the library default, NOT the app's tab bar). For an empty fridge the database files were moved aside before launch, so the app created a fresh empty database; afterwards the original files were copied back.

Appearance was switched with `xcrun simctl ui <id> appearance`. Reduce Motion was switched with `xcrun simctl spawn <id> defaults write com.apple.Accessibility ReduceMotionEnabled -bool true` and read back as `1`; the app also reported `reduceMotion=on` in the driver label after a relaunch. It was set back to `false` and read back as `0`.

The day shots were opened and checked: light peach background (`#FBD9B1` sampled), day card. Which ghost is in each file was checked twice: by looking at a contact sheet of all eight frames, and by sampling the pixel colour at the hood position (plum `#825852` = costume, ivory = normal ghost).

## Files

| File | Shows |
| --- | --- |
| `night-01-t066-costume.png`, `day-01-t267-costume.png`, `day-02-t467-costume.png` | Costumed ghost at the start. Text and "Back to my fridge" already visible |
| `night-02-t567-crossfade.png` | Mid-crossfade: costume fading, normal ghost appearing |
| `night-03-t966-hop.png`, `day-03-t867-hop.png` | Normal ghost raised and slightly larger (the hop) |
| `night-04-t2384-rest.png`, `day-04-t2266-rest.png` | Normal ghost resting still |
| `day-reduce-motion-on-t200.png`, `night-reduce-motion-on-t117.png`, `night-reduce-motion-on-t733.png` | Reduce Motion on: only the still normal ghost. In a run of 28 night screenshots (driver labels 117 ms to 4851 ms after mount, plus a 6950 ms frame) and 28 earlier day screenshots, the hood pixel was never the costume colour |
| `day-s07-no-match.png`, `night-s07-no-match.png` | S07 "No recipes match" with the normal ghost (10 live recipes, N = 0) |
| `day-cook-empty.png`, `night-cook-empty.png` | Cook tab "Nothing to cook with yet" with the normal ghost. N = 1 comes from the stored preference (read only) |

No day mid-crossfade frame was caught (the crossfade lasts about 250 ms).

## Not checked

- Physical iPhone: nothing. Smoothness and real timing are not measured; timings above are screenshot delays, not frame times.
- VoiceOver (the ghost is hidden from it by design; checked in Jest only).
- Largest Dynamic Type sizes (shots at accessibility-medium only).
- The Fridge empty state with the new text and normal ghost (Jest only). The Fridge screen in the real app was seen only with the author's Milk lot after the restore, where the costume correctly sits above the passed Use by card.

## End state (cleanup)

- App terminated; `reapeat.db`, `-wal`, `-shm` copied back from `/tmp/reapeat-container-backup-ghost-220233`. SHA-1 of all three equal to the backup (`74f3f155...`, `608eeb74...`, `da39a3ee...`). `diff -rq` of the container against the backup differs only in caches and the dev bundle file `tmp/ReactNativeDevBundle.js`.
- After relaunching the real app: sqlite3 shows one ingredient, `Milk|1.0|l|2026-11-25|useby|0`, `cooking_sessions` has 0 rows, `integrity_check` ok.
- `App.tsx` restored (identical to the backup). Appearance dark, content size accessibility-medium, Reduce Motion `0`.
