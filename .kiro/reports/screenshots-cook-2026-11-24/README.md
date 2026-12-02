# Cook tab screenshots, 2026-11-26 (simulator only)

Device: iPhone 17 simulator (iOS 26.5), Debug build, Metro on 8081. Content size was `accessibility-medium`, so text is large. Not a physical iPhone. Nothing here is device-verified.

## How these were made (read before trusting them)

- Tapping is not available, so a **temporary harness** was used and then removed:
  - 5 extra rows were inserted into the simulator's `reapeat.db` with `sqlite3` while the app was stopped: Milk 500 ml (Use by tomorrow), Milk 1 l (Use by 5 Dec), Rice 500 g (Best before 21 Nov, passed), Flour 1 kg (no date), Eggs 6 pcs (Use by today).
  - The author's Milk (Use by 25 Nov, now passed because today is 26 Nov) was kept and shows in the "Use by date has passed" group.
  - A temporary edit made the Cook tab the start tab, auto-selected three lots (Milk 1 l, Rice, Milk 500 ml), auto-opened the "Recipe search is not built yet" box and scrolled to a fixed offset.
- **The selected state in these images comes from the harness calling the selection hook, not from a finger tap.** Real taps are covered only by Jest.
- The first screenshot after an appearance switch can be mid-transition; the night/day files here were retaken after waiting.
- Afterwards the simulator data container was restored from a full backup (file list identical, SQL dump identical), the two source files were restored byte for byte, and `grep` found no `HARNESS` or `zz-harness` text in `ReapEat/src`, `App.tsx`, `__tests__`, `index.js`, `package.json` or this folder.

## Files

| File | Shows |
| --- | --- |
| `cook-night-1-top.png`, `cook-day-1-top.png` | Top of the list. Rice (passed Best before) is selected and shows "Best before date has passed. Check the product yourself." with a ghost. Eggs (Use by today) has a ghost and is not selected. |
| `cook-night-2b-scrolled-900.png`, `cook-day-2-scrolled-900.png` | Milk 1 l (Use by 5 Dec, no ghost, selected), Flour ("Date not set", no ghost), the "Use by date has passed" group with the author's Milk (ghost, no checkbox, cannot be selected). |
| `cook-night-2-scrolled-1400.png`, `cook-night-3-bottom.png`, `cook-day-3-bottom.png` | Stepper for N, enabled "Find recipes" button, the "Recipe search is not built yet" box (no recipes shown), developer Vision button (shown because this is a Debug build). |
| `cook-night-4-N-restored-after-relaunch.png` | N = 4 after the app was relaunched with the code that sets N removed. N was read back from AsyncStorage. |

## Not shown or not checked

- Empty-inventory state, loading and error states (Jest only).
- The disabled "Find recipes" state with its hint (Jest only).
- Real finger taps, VoiceOver, Reduce Motion, the largest accessibility text size, a small phone.
- Rice and Flour have no food picture (no art exists for them), so the picture slot is blank.
- A physical iPhone: not used.
