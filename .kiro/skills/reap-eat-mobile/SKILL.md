---
name: reap-eat-mobile
description: Work on the Reap & Eat React Native 0.88 and TypeScript iOS app in ReapEat/. Covers camera and permissions (react-native-vision-camera), SQLite and AsyncStorage persistence, navigation, native iOS dependencies (CocoaPods, Info.plist), Xcode signing and device builds, and deciding what can be verified in Jest, the simulator or only on a physical iPhone. Use when adding or changing app code, installing or upgrading a dependency, editing the Podfile or Info.plist, running or debugging builds, or reporting build status.
---

# Reap & Eat mobile work

Read first: [tech steering](../../steering/tech.md) and [structure steering](../../steering/structure.md). They list the installed versions, commands and unknowns. Do not repeat or guess versions from memory.

## Procedure

1. Work from `ReapEat/`. Quote paths: the repository path contains spaces.
2. Check the starting state before changing anything: `npx tsc --noEmit`, `npm run lint`, `npx jest --no-coverage`. Note any failure that already exists.
3. Dependencies:
   - Adding or removing a dependency needs the author's approval in the current conversation. Do not install on your own. In a workflow step (agent `reap-eat-builder`) you may not install at all: stop and ask with the exact package and reason.
   - After approval: install with `--save-exact`, read peer dependencies and iOS setup first, run `cd ios && pod install` for native modules, and rebuild in Xcode.
   - Never add a dependency that costs money, needs an account, or sends data off the device without explicit approval.
   - Update the version table in `.kiro/steering/tech.md`. If your role cannot write steering (the builder agent), list the needed update in your report for the parent session.
4. Camera and permissions:
   - Ask for a permission only when the user taps the action that needs it (requirement 1.5). Never on launch.
   - Every permission needs a plain-English usage string in `ios/ReapEat/Info.plist`. `NSCameraUsageDescription` exists. When the photo-library picker is built, ask the author before editing `Info.plist` (the builder agent may not edit it).
   - Handle denial with an explanation, a link to Settings and a working alternative (ST06).
5. Storage:
   - SQLite goes through `getDatabase()` in `src/storage/db.ts`. Preferences go through `UserPreferencesStore`.
   - Jest tests mock the database, so wrong SQL still passes. Run new SQL once against a real engine (for example the `sqlite3` command line tool, in a session that may run it) and say so in the report. If you cannot, say that the SQL is unexecuted.
   - Schema changes need a versioned migration. Never drop user data.
6. Any module that needs native code (camera, SQLite) must be mocked in Jest. Keep domain logic pure so it needs no mocks.
7. Never replace a real integration with a fake success. If something cannot run here, say what is untested.
8. Remove temporary scaffolding when its task ends (`App.tsx` feasibility screen, `FeasibilityVisionScreen.tsx`).

## What can be verified where

See [references/verification-matrix.md](references/verification-matrix.md). In short: type checks, lint and unit tests run on the Mac. Layout, navigation, themes and storage can be checked in the simulator once they exist. Camera, text recognition, permission prompts, signing and real speed need a physical iPhone.

## Done when

- `npx tsc --noEmit` and `npm run lint` exit 0, and `npx jest --no-coverage` passes. Paste the exit codes and counts.
- New code has tests, or the report says why not.
- The report separates implemented, auto-verified and device-verified (see the [QA skill](../reap-eat-qa/SKILL.md)).
- Steering and `KIRO-HANDOFF.md` still match reality, or the report lists the updates a role with write access must make.

## Pitfalls

- Open `ios/ReapEat.xcworkspace`, never the `.xcodeproj`.
- Watchman fails on this Mac; Jest runs with `"watchman": false`.
- A screen that imports `react-native-vision-camera` breaks Jest without a mock (see `__tests__/App.test.tsx`).
- Free-provisioning builds expire after 7 days (`ReapEat/docs/RESIGN.md`).
