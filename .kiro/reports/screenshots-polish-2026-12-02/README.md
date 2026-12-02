# Screenshots — polish fixes (status bar, card grid, header art), 2026-12-02

**Simulator only.** iPhone 17 simulator (iOS 26.5, Xcode 26.6), simulator id
`41EC80DD-B134-4269-B1E7-4CB1E662746B`. No physical device was used. These are
not device-verified evidence; see `KIRO-HANDOFF.md` evidence levels.

Capture method: `xcrun simctl io <id> screenshot`, driven by `xcrun simctl ui
<id> appearance <light|dark>` and the Accessibility Inspector's content-size
control (default and "accessibility-medium"). For the "mixed" and "cards"
sets, a temporary driver was written into `ReapEat/App.tsx` (backed up first
to `/tmp/polish-backup/App.tsx`, restored afterwards — see the cleanup section
of the final report) to force the in-app theme independently of the simulator
OS appearance, and to show fixed in-memory ingredient lists instead of the
real SQLite data (no real data was written or read for these scenarios).
`real-os-*` screenshots show the actual installed app with its real SQLite
content (one Milk lot) and no driver involved.

## Files

| File | Scenario | What it shows |
| --- | --- | --- |
| `real-os-light-large.png` | OS appearance light, app theme light (System, default Dynamic Type) | The real app, real SQLite data, header in day art |
| `real-os-light-accessibility-medium.png` | same, content size accessibility-medium | Same scene at larger Dynamic Type |
| `real-os-dark-large.png` | OS appearance dark, app theme dark (System, default Dynamic Type) | The real app, night art, dark lower UI |
| `real-os-dark-accessibility-medium.png` | same, content size accessibility-medium | Same scene at larger Dynamic Type |
| `mixed-os-light-app-dark-default.png` | OS appearance **light**, app theme forced **dark** | Shows the app's own theme (night art, dark cards) coexists with light OS, driver-forced |
| `mixed-os-light-app-dark-axm.png` | same, content size accessibility-medium | Same mismatch at larger Dynamic Type |
| `mixed-os-dark-app-light-default.png` | OS appearance **dark**, app theme forced **light** | The reverse mismatch: day art while the OS is dark |
| `mixed-os-dark-app-light-axm.png` | same, content size accessibility-medium | Same mismatch at larger Dynamic Type |
| `cards-mixed-light-large.png` | app theme light, driver-supplied in-memory items (not sample, not SQLite) mixing near-date and plain cards, default Dynamic Type | Card-height consistency across a mixed grid |
| `cards-mixed-light-accessibility-medium.png` | same, content size accessibility-medium | Same mixed grid at larger Dynamic Type |

## What the mixed-theme screenshots are evidence for, and what they are not

The intent of the "mixed" captures was to check whether the app's own status
bar style (`ThemedStatusBar`, driven by the app's `isDark`, independent of the
iPhone's OS appearance) is visible in the rendered status bar.

**Finding: it is not, in this simulator.** Comparing `mixed-os-dark-app-light-default.png`
(app forced light while the OS is dark) against `real-os-light-large.png`
(app and OS both light): the status bar clock is dark text in both. Comparing
`mixed-os-light-app-dark-default.png` (app forced dark while OS is light)
against `real-os-dark-large.png` (app and OS both dark): the status bar clock
stays dark text in the mixed case too, where the real-dark case does not need
to rely on the app's own style because the OS and app agree.

This was investigated beyond what a screenshot alone can show:
`StatusBar barStyle` (via `ThemedStatusBar.tsx`) and `StatusBar.setHidden`
were both tried; `UIViewControllerBasedStatusBarAppearance` was toggled
`true`→`false`→`true` in `Info.plist` with a clean rebuild between tries
(`xcodebuild … clean build` into `/tmp/reapeat-dd`, log `/tmp/reapeat-build2.log`,
final state restored to `true`, unchanged from the original). None of these
changed the rendered status bar style in six attempts. The React Native
`RCTStatusBarManager` symbols are present in the built binary (checked with
`strings -a`), so the JS call is reaching native code; the reason the OS does
not honour it was not found. **This is reported as an open issue, not as a
fix** — see the final report's "open issues" section.

Because the status bar's own color cannot be relied on to always contrast
with the art underneath (a dark-text status bar over the night header, or a
light one the day header never happens in these simulator runs, but the
underlying cause is unresolved and could regress), a `StatusBarScrim`
component now draws a themed, semi-transparent strip behind the status bar
inset in `KitchenHeader`. All four screenshots in both "real" sets and both
"mixed" sets show the clock and icons legible against the art because of
this scrim, independent of whether the OS-driven status bar text color
happens to match the theme.

## What the card screenshots are evidence for

`cards-mixed-light-large.png` and `cards-mixed-light-accessibility-medium.png`
use a fixed in-memory list with a mix of: a passed-date item (Milk, needs the
"Date has passed" second line + near-date ghost + thicker border), a near-date
item with no extra line (Eggs), and plain items with no ghost (Schmelzkäse…,
Spinach with "Date not set", Tomatoes, Orangensaft). All six cards are the
same height within the grid at both text sizes, including the two in the top
row that carry the ghost and the extra "Date has passed" line — this is the
direct evidence for the `cardExtrasFor` / `cardHeight(..., extras)` fix
(`ReapEat/src/components/IngredientCard.tsx`,
`ReapEat/src/screens/FridgeView.tsx`). No gap or row-height jump is visible.

## What the header art is evidence for

Every screenshot in this folder shows the `KitchenHeader` art. None of them
show a stretched or smeared horizontal band under the status bar (the
original bug). This is the evidence for `kitchenHeaderLayout.ts` and the
`KitchenHeader.tsx` rewrite to a `cover`-style crop anchored to the bottom and
70% across, instead of an independent-axis stretch.

## Known gaps in this evidence

- No physical iPhone was used for any screenshot here. Camera, VoiceOver,
  Reduce Motion and real-device status bar behaviour are unmeasured (see
  `KIRO-HANDOFF.md`).
- The root cause of the status bar style not following the app theme in the
  simulator was not found; it may or may not reproduce on a physical device
  with Xcode's normal "based-on-content" mode. No experiment ruled this out.
- `cards-mixed-*` uses driver-supplied in-memory items, not real SQLite rows;
  it demonstrates layout only, not persistence.
- Two earlier, redundant captures of the `mixed-os-light-app-dark-*` scenario
  (identical scene, only the simulator clock time differed) were removed to
  avoid duplicate evidence; the `-default` / `-axm` pair above is the kept
  record of that scenario.
