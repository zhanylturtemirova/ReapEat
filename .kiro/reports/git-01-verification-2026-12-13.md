# GIT-01: reports checked against real runs, and what goes to git, 2026-12-13

Checks re-run on 2026-12-13 from `reap-eat/ReapEat` on the working tree that is committed (and again on a clean export of the staged files, see section 5). No GUI, simulator, Xcode or phone was used. No device was connected. No call was placed.

Evidence levels: **Jest**, **local command** (tsc, eslint, swiftc, Metro bundle, xcodebuild), **Simulator build** (compiled, not run), **Physical iPhone**, **real call**.

## 1. Per task: claim, check run today, gap

| Task | Claim in its record | Re-run today | Result | Not checked (gap) |
| --- | --- | --- | --- | --- |
| DATA-09 (`data-09-match-quality-2026-12-13.md`) | Test batch, control baskets and full-dish rules; batch absent from a production bundle | Jest `controlBaskets` 2, `dataQuality` 2, `testBatchCoverage` 5; production bundle `--dev false` searched | All passed; 0 hits for `wikibooks-test`, `Fårikål`, `Potato Chips`, `Cookbook:`, `readDevRecipeSource` | Python research tests and the env-var probe runs were not re-run (they read and write the local research folder, which is not in git). The full-suite count in the report (1424) is from before SEC-02A/B and VOICE-QA-01; today it is 1517. No phone check exists for the batch. |
| SEC-02A (scanner temporary photos; reported in chat, no separate report until now) | Owned folder `tmp/ReapEatScan`, release after last use, OCR race handled | `scripts/test-scan-capture-files.sh` (swiftc on macOS, the real `ScanCaptureFiles.swift`); Jest `scanCaptures` 8, `ScanPhotoLifecycle` 15 | 27 native checks PASS, 0 FAIL; Jest all passed; Debug simulator build compiled (VOICE-QA-01 build, same derived data) | **Physical iPhone:** that files really disappear from the app's tmp folder after done, cancel, back and error, and after an app kill. Not run. |
| SEC-02B (https-only external links; reported in chat) | One check `safeHttpsURL`, re-checked before `Linking.openURL`, unsafe links hidden, old rows readable | Jest `externalLink` 43, `ExternalLinks` 18; bundle search | All passed; the insecure-link text is in the production bundle (1 hit) | **Physical iPhone:** the system browser opening an https link; the hidden-link text with large text and VoiceOver; old saved rows on the real SQLite file. Not run. |
| VOICE-QA-01 (`ReapEat/docs/shopping-call-stage1.md`, section VOICE-QA-01) | Entry path Cook > Developer: Shopping Call; scenario list, "What do I need to buy?", Repeat, End; text fallback; refused microphone | Jest `ShoppingCallDemo` 9, `shoppingCall` 30, `releaseBundleGuard` 6; bundle search; the Debug `xcodebuild` for generic iOS Simulator without signing ran on 2026-12-13 earlier the same day (`BUILD SUCCEEDED`) | All passed; 0 hits for `Shopping Call`, `Simulated call`, `CookingLineVoice` in the production bundle | Tests use a fake voice. **Physical iPhone:** real speech output, microphone, speech recognition, the permission dialogs. Not run. **Real call:** there is none; stage 2 (Twilio) is not built, no number, no account, no server. |

Device status (unchanged since 2026-12-12): the iPhone was offline for the Mac and no development profile exists for `com.zhanyl.reapeat`; see `ReapEat/docs/cooking-line-iphone-acceptance.md` and `shopping-call-iphone-acceptance.md`.

## 2. Whole-app checks run today (working tree)

- `npx tsc --noEmit -p .`: exit 0.
- `npx eslint .`: 0 errors, 6 warnings (all in the `src/dev/cookingLine` copies, unchanged baseline).
- `npx jest` (full): 89 suites passed, 3 skipped (research probes that need the local research folder), 1517 tests passed, 3 skipped.
- `git diff --check`: clean; no trailing whitespace in the new files.
- Production bundle `npx react-native bundle --platform ios --dev false`: built; dev-only strings above absent; `Cook with this` present (1).

## 3. What was checked before staging

- Secrets: patterns for API keys, tokens, passwords, Twilio, AWS, GitHub and Stripe keys and private keys over all 144 candidate files and over the added lines of the 6 commits not yet on origin (`3ac239d` to `0a68ae1`). No hit.
- Personal data: the iPhone UDID, the CoreDevice id and the device name were in `ReapEat/docs/cooking-line-iphone-acceptance.md`, `ReapEat/docs/shopping-call-iphone-acceptance.md`, `.kiro/reports/release-readiness-2026-12-02.md` and `release-cleanup-2026-12-02.md`; a home-network IP was in `data-05-simulator-pilot-2026-12-06.md`. They were replaced by placeholders (`<iPhone UDID>`, `<CoreDevice id>`, "the owner's iPhone", `<LAN IP>`). The originals stay on this Mac only, in `.kiro/local-only/` (listed in `.git/info/exclude`, never committed). Already public on `origin/main` before this task and left as is: the free personal team id in `project.pbxproj` and the Mac user path in `src/dev/devSamplePhotos.ts`.
- Licences: the only third-party recipe text is `ReapEat/src/dev/data/wikibooks-test-batch.json` (27 Wikibooks recipes, CC BY-SA 4.0). Every entry carries authors (history link), revision, licence and URL, and the changes made; no photos. Provenance is written in `ReapEat/src/dev/data/README.md`. It is Debug and test data only and absent from the production bundle. The other catalogs (`localPilotCatalog.ts`, `testSupport/localTestCatalog.ts`, Shopping Call `demoData.ts`, Cooking Line `tomatoGarlicToast.ts`) are original text written for the project.
- Raw dumps and builds: no build output, derived data, bundle or database is in the candidate list.

## 4. Left on this Mac, not committed

- `.kiro/reports/data-05-pilot-evidence-2026-12-06/`: 11 simulator screenshots (some show TheMealDB recipe photos, whose licence for redistribution is not recorded) and raw network logs (`netstat` samples, server IPs). The report `data-05-simulator-pilot-2026-12-06.md` is committed and names these files; they stay local.
- `.kiro/local-only/redaction-originals-2026-12-13/`: the five files before redaction.
- Outside the repo: the research folder `reapeat-catalog-research` (no git), the build products in `/tmp`.

## 5. Clean export of the staged files

The 134 staged files were exported with `git checkout-index -a` into an empty folder (only `node_modules` linked), so nothing unstaged could help the checks.
- `npx tsc --noEmit -p .`: exit 0. `npx eslint .`: 0 errors, 6 warnings.
- `npx jest`: 89 suites passed, 3 skipped, 1514 tests passed, 6 skipped. The 3 extra skipped tests are `src/dev/__tests__/cookingLineSync.test.ts`, which compares the Cooking Line copies with the sibling repo `reapeat-cooking-line` and skips when that folder is absent, as in any fresh clone.
- A first run with `--no-cache` had two timeouts (`CookScan` and `ScanPhotoLifecycle`, the first test of each, 5 s limit, cold transform). Both suites passed on the rerun (41 tests), and the full run above passed. Recorded as a timing flake on a cold cache, not fixed here.
- `git diff --cached --check`: clean.
