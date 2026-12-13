# SEC-01: first defensive audit of ReapEat (local, read-only on product code)

Date: 2026-12-11. Scope: `ReapEat/` in the main repository. Method: reading code and plist files, local `grep`, local Jest from earlier work in this session. Reference: OWASP MASVS v2 (used as a guide, no compliance claim). No product code was changed. New files: `.kiro/skills/reap-eat-security/SKILL.md`, `.kiro/steering/security.md`, this report; the plan `roadmap-stages-2-5-plan.md` got section 8.

Result words: **Pass** (seen in code or output), **Finding** (confirmed problem), **Assumption** (not seen, stated as such), **Device** (needs a physical iPhone), **N/A**, **Not checked**.
No secret value was found or printed in this audit.

## 1. Findings (confirmed in code)

| ID | Severity | MASVS | Where | What happens | Fix |
| --- | --- | --- | --- | --- | --- |
| S1 | Medium | STORAGE, PRIVACY | `ReapEat/src/components/ScanCameraView.tsx:56-57` | `takePhoto` returns a file written by the camera library; its path goes on as `file://…` to OCR and the draft. A search of `src` found no `unlink`, `deleteFile`, `RNFS` or file-system call, so the app never deletes the photo. A photo of a label or fridge can show people or other private items. | Delete the file after recognition, on Back, on cancel and on error. Smallest route: a native method `removeTemporaryFile(uri)` in `TextRecognizerModule` that only deletes files inside the app's temporary directory. Test: Jest with the recognizer fake asserts the remove call in all four paths; device check below. |
| S2 | Low | NETWORK, PLATFORM | `ReapEat/src/domain/recipeDetailText.ts:140-141`; `ReapEat/src/integrations/recipes/TheMealDBAdapter.ts:73,87`; `ReapEat/src/screens/RecipeDetailScreen.tsx:253,258` | Source and YouTube links come from provider data and are accepted with `http://` as well as `https://`, then opened with `Linking.openURL`. A cleartext third-party page can open from the app. ATS does not apply to the system browser. | Accept `https://` only (or rewrite `http` to `https` and hide the link if that fails). Update `isWebURL`, the two adapter regexes and their tests. |
| S3 | Low | PRIVACY, PLATFORM | `ReapEat/ios/ReapEat/Info.plist:38-39, 42-43` and `:40-41` | Microphone and speech-recognition texts ("Debug builds only: …") were added for the Cooking Line demo and ship in every build, Release included, although Release has no code for them. `NSLocationWhenInUseUsageDescription` is an empty string left from the template and the app uses no location (already noted in `.kiro/steering/tech.md:47`). Unused purpose strings invite a review question. | Remove the empty location key. Keep the microphone and speech keys out of Release: a Debug-only plist overlay, or remove them together with the Debug demo before a store build. Check the plist inside a Release archive. |
| S4 | Low | NETWORK | `ReapEat/ios/ReapEat/Info.plist:33-34` | `NSAllowsLocalNetworking` is `true` for all configurations. It is needed only for Metro in Debug. `NSAllowsArbitraryLoads` is `false` (lines 31-32), which is correct. | Apply the local-networking exception to Debug only, or record it as an accepted risk. Device check on a Release build. |
| S5 | Info | STORAGE | `ReapEat/src/screens/FeasibilityVisionScreen.tsx:99,101` | `console.log` prints the whole photo capture result (path and metadata). This is a Debug-only screen, loaded by a `require` inside `__DEV__`. The Release bundle search from earlier today found no trace of it (0 hits for `dev-vision-test`). These are the only two `console.*` calls in `src`. | Optional: print only the success or failure, not the object. |
| S6 | Info | PRIVACY | `ReapEat/ios/ReapEat/PrivacyInfo.xcprivacy:32-33` | `NSPrivacyCollectedDataTypes` is an empty list while product names are sent to `themealdb.com` (section 3). Whether that counts as "collected data" for the store's privacy answers is the owner's call. | Owner decision before any store release, with the written data list in section 3. Not a code defect. |
| S7 | Info | CODE | `ReapEat/android/app/debug.keystore` (tracked file) | A keystore file is tracked in git. It is most likely the React Native template debug keystore (assumption: the file was not opened and `android/app/build.gradle` was not read because that check was cancelled). | If Android is never shipped, mark N/A. Otherwise confirm that no release build is signed with it. |
| S8 | Info | CODE | `ReapEat/package.json` (scripts), `ReapEat/package-lock.json:4` | The lockfile exists (`lockfileVersion` 3). `package.json` has no audit script and no dependency tooling is configured. I did not analyse the lockfile entries (https sources, integrity hashes, git dependencies): the command I proposed was declined. `npm audit` was not run because it contacts the registry. Two template packages stay installed and unused (`tech.md:20`). | Run a local lockfile check (command in section 5) and, with approval, one `npm audit`. Remove the unused packages in a separate step. |

## 2. Checks and results

| Area | Check | Result |
| --- | --- | --- |
| Camera to storage | Photo goes from `ScanCameraView.tsx:56-57` to OCR and the draft (`useScanFlow.ts:134-135`; `types/index.ts:256`; `recognizedDraft.ts:108`). `src/storage` and `src/state` contain no use of the photo path outside the draft | **Pass**: the photo path is held in memory only and is not written to SQLite or AsyncStorage |
| Camera to network | OCR is Apple Vision on the device (`TextRecognizerModule.swift`, `RecognitionAdapter.ts:68-73`). Only one HTTP client exists (`TheMealDBAdapter.ts:7,94,103`). No `fetch`, `XMLHttpRequest` or `WebSocket` in `src` outside tests and `src/dev` | **Pass**: no photo and no OCR text reaches the network from app code |
| Temporary files | See S1 | **Finding S1**. Whether iOS purges the camera's temp files by itself is an assumption: **Device** |
| Native OCR module | `TextRecognizerModule.swift` beyond line 38 was not read (read was cancelled) | **Not checked** (file deletion, logging inside the module) |
| Logs | `console.*`, `NSLog`, `print(`, `os_log` searched in `src`, `App.tsx`, `index.js`, `ios/ReapEat` | **Pass** except S5 (Debug screen only) |
| Camera permission | Text at `Info.plist:36-37` states the real use. Denial flow is covered by earlier Jest and simulator work | **Pass** for the text; the permission prompt and the "denied" path on the phone: **Device** |
| Microphone and speech permission | Only Debug code uses them (`ios/ReapEat/CookingLineVoice.swift`, wrapped in `#if DEBUG`; checked earlier today: the simulator Release binary had 0 hits for `CookingLineVoice`) | **Finding S3** for the plist text; prompts: **Device** |
| HTTPS | `THEMEALDB_BASE_URL` is `https://…` (`TheMealDBAdapter.ts:18`) | **Pass** |
| ATS | Arbitrary loads off; local networking on | **Pass** with **S4**; Release behaviour: **Device** |
| Provider links | See S2 | **Finding S2** |
| API keys in the client | Keyword search (`api key`, `secret`, `bearer`, `authorization`, `password`, case-insensitive) in `src`, `App.tsx`, `index.js`, `app.json` | **Pass**: no hits. Limits: keywords only, not a scanner; `scripts/`, `docs/` and `ios/` were not searched because the wider command was declined |
| Tracked sensitive files | `git ls-files` filtered for `.env`, `.pem`, `.p12`, `.mobileprovision`, credentials, keystore | **Pass** except S7 (`debug.keystore`) |
| Debug exclusion (JS) | Release bundle built with `--dev false` earlier today: 0 hits for "Shopping Call", "Simulated call", "Cooking Line", "Cheese omelette", "dev-vision-test"; "Cook with this" present (control). The owner reports that the 61 existing camera, adapter and Release-guard tests pass; I did not rerun them in this audit | **Pass** (earlier evidence, not rerun now) |
| Debug exclusion (native) | `#if DEBUG` around `CookingLineVoice.swift` and `.m`; Release simulator build had 0 hits | **Pass** (earlier evidence). Release archive on a phone: **Device** |
| Demo data | Sample photos with Mac paths exist only in `src/dev` (guard check (c)); demo recipes only in `src/dev` | **Pass** (guard test, owner-reported) |
| Local storage content | SQLite inventory (names, quantities, dates), AsyncStorage preferences incl. allergy filter, saved recipes | **Assumption**: stored unencrypted in the app sandbox (default); no secrets in them. Backup and file-protection class not checked: **Device** / **Not checked** |
| Dependencies | See S8 | **Not checked** (entries), **Finding S8** (no tooling) |
| Accounts, purchases, voice, Twilio | Not in the product yet | **N/A**; planned in section 8 of the roadmap plan |
| Cook with this path | No product file was edited in SEC-01 | **Pass**: path unchanged (earlier simulator result as reported by the owner) |

## 3. What is sent to the recipe source (TheMealDB)
Every request is a `GET` to `https://www.themealdb.com/api/json/v1/1/` (`TheMealDBAdapter.ts:18,103`), with a timeout and no custom headers set in app code.
- `filter.php?i=<name>`: the product name of a selected lot, lower case with underscores (`TheMealDBAdapter.ts:138`). At most 3 names per search (`tech.md:71`).
- `lookup.php?i=<id>`: a recipe id returned by the provider, 10 for the first batch and 10 more per user tap, up to the cap in `useRecipeSearch.ts`.
- Not sent by app code: photos, OCR text other than the confirmed product name, dates, quantities, the allergy filter, preferences, saved recipes, user or device identifiers.
- Assumption (transport level, not visible in code): the provider and network see the device's IP address, the app's default HTTP user agent and the time of each request. The path segment `1` is the provider's public test key, not a secret (`tech.md:84`); a paid key must not be put in the client (see S-future in plan section 8).
- Selecting products reveals what is in the user's fridge. That is the privacy cost of the feature (owner decision in S6).

## 4. Assumptions and open questions (not findings)
1. iOS may clear camera temporary files on its own schedule. Not verified on a phone.
2. Local data is protected only by the default iOS sandbox. The data protection class of the SQLite file and iCloud backup inclusion were not checked.
3. `android/` appears to be unused template code. Not read.
4. Whether `NSAllowsLocalNetworking` and the extra plist strings matter for App Store review is the reviewer's decision.
5. Owner decisions: the store privacy answers (S6), the plist handling (S3), the Debug-only plist route.

## 5. Next priority and commands
**Next: SEC-02 (fix pass on product code):** S1 (delete temporary photos, with Jest tests and a phone check), then S2 (https-only links), then S3 and S4 (plist cleanup and Release check). Keep the Cook with this path intact: run `__tests__/CookWithThis.test.tsx` and the Release guard after each fix.

One exact command to finish S8 locally (not run; shown for approval):
`node -e "const p=require('./package-lock.json').packages;const bad=Object.entries(p).filter(([k,v])=>k&&!v.link&&v.resolved&&(!/^https:\/\//.test(v.resolved)||!v.integrity)).map(([k])=>k);console.log(bad.length,bad.slice(0,10))"` (run in `ReapEat/`; reads only the lockfile).

Commands actually run in SEC-01 (all local, read-only): `ls -la .kiro .kiro/steering .kiro/skills`; `grep -rniE "security|secret|api.?key|ATS|HTTPS|privacy|MASVS|cleartext" .kiro/steering`; `ls`/`head` of the existing skills and steering; `ls agents hooks reports`; `grep -n "^#"` and `wc -l` on `roadmap-stages-2-5-plan.md`; `git status --short .` in `.kiro`; `grep -niE` on `tech.md`; `grep -rnE` for photo, file and OCR calls in `src`; `grep -rnE` for `photoUri` and `uri` in `src/state`, `src/storage`, `src/domain`, `src/types`; `grep -rnE` for network clients and URLs in `src`; `grep -rnE` for `console.*`, `NSLog`, `print(`, `os_log` in `src` and `ios/ReapEat`; `grep -rniE "api[_-]?key|secret|bearer|authorization|password" -l` in `src`, `App.tsx`, `index.js`, `app.json` (exit 1, no hits); `git ls-files | grep -iE` for sensitive file names. File reads: `ScanCameraView.tsx`, `TheMealDBAdapter.ts`, `Info.plist`, `PrivacyInfo.xcprivacy`, `package-lock.json` (first 12 lines). Declined or cancelled and not retried: a combined key search with `scripts/` and `ios/`, a `.env` listing, the Android Gradle grep, the `.gitignore` check, the lockfile analysis script, and reading `TextRecognizerModule.swift` past line 38. Earlier in this session (other tasks): the Release JS bundle searches, the simulator Release build check and the full Jest run.
