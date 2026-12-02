# Fridge header: theme toggle, Allergens button, centered title (2026-12-02)

Level: **simulator only** (iPhone 17 simulator, iOS 26.5, Debug build, Metro on 8081). Not a phone. No agent has seen this on a device.

## How the shots were taken

| Files | Method |
| --- | --- |
| `header-light-default`, `header-dark-default`, `header-light-ax-medium`, `header-dark-ax-medium` | Real app, no driver. `xcrun simctl ui <id> appearance light/dark` and `content_size large / accessibility-medium`, app relaunched, `simctl io screenshot`. Appearance in the app was `system` (no preference saved), so the app followed the simulator. Data: the author's single Milk lot. |
| `toggle-1-before-light`, `toggle-2-after-dark` | **Temporary driver** (a component in `App.tsx`, deleted afterwards). It called `setAppearance('dark')` 14 s after launch, which is the same call the toggle makes. **No real tap happened.** The simulator was light, content size large. |
| `settings-top-dark` | Temporary driver rendered `SettingsScreen` (initialSection="allergens") over the app. It is the top of the screen, not scrolled. The scroll-to-section call was NOT observed on a screen (Jest only). |
| `sample-header-dark` | Temporary driver rendered `FridgeView` in sample mode with `createSampleFridge()`. Not the real "Try a sample fridge" path. |

The first driver run (a warm-up) saved appearance `dark` to the preferences. That first "before" shot was night, so it was discarded. The preference file was deleted and the pair was taken again from the empty state.

## What the shots show (looked at by me)

- Day shots (`*-light-*`, `toggle-1-before-light`) are day: sunny window, light theme, **moon** in the toggle. Night shots (`*-dark-*`, `toggle-2-after-dark`, settings, sample) are night: moon and stars in the window, lamp, **sun** in the toggle. I opened each file to confirm.
- The icons are our own Views, not the author's stock reference. The sun reads as a sun (disc with eight rays). The moon reads as a crescent. At this size both are clear.
- Order from the left: Add (+), Allergens pill, toggle (rightmost). All sit below the status bar over the illustration. The title is centered on one line ("My little fridge", "Sample fridge").
- At accessibility-medium the title still fits one line (shrunk), the card is single column, and the cluster stays on one row. The Allergens pill grows a little.
- Settings has the title "Allergens and settings" and starts with the Allergens section. The Light/Dark/System control is gone.

## Not checked / problems seen

- Real taps, VoiceOver, the largest text sizes, legibility over the art on a phone: DEVICE-ONLY, not done.
- Status bar: the clock and icons follow the **iPhone's** appearance, not the app's. In the "after" shot (iPhone light, app forced dark) the dark clock sits on dark art and is hard to read. Same on the Settings shot. Open issue; not fixed (needs a `StatusBar` decision).
- The semi-opaque control surface was only seen over this one painting. Its contrast with the art is not measured (the unit test uses the colour with alpha ignored).
- Light and dark Settings were not both shot; only dark.

## Restored afterwards

Simulator appearance dark, content size accessibility-medium. `App.tsx` restored from a backup and diffed identical. The app preference file was deleted (the container's `RCTAsyncLocalStorage_V1` folder is empty, as before). SQLite untouched: one lot, Milk 1 l; `saved_recipes` has 0 rows.
