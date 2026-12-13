---
name: reap-eat-security
description: Defensive security review of the Reap & Eat iOS app (React Native, SQLite, Apple Vision OCR). Use when reviewing or changing the camera and photos, OCR, local storage and deletion, network calls and the recipe source, Release versus Debug builds and Debug-only screens, dependencies and the lockfile, permissions and privacy manifest, future accounts and sync (Supabase), purchases (StoreKit, RevenueCat), imports of recipes or catalogs, voice (speech, microphone, Twilio calls), or when asked for a security audit, hardening, threat model or release-readiness check. Uses OWASP MASVS as the reference.
---
# Reap & Eat security

Read first: [security steering](../../steering/security.md), [tech steering](../../steering/tech.md), [QA skill](../reap-eat-qa/SKILL.md) for evidence levels, and `ReapEat/src/__tests__/releaseBundleGuard.test.ts` for the Debug exclusion rules that already exist. Reuse them; do not write a second set.

Reference: OWASP MASVS v2 groups (STORAGE, CRYPTO, AUTH, NETWORK, PLATFORM, CODE, RESILIENCE, PRIVACY). Name the group in each finding, for example "MASVS-STORAGE". MASVS is a guide here, not a certification claim. Never say the app "is secure" or "complies".

## Review pass rules
- A review pass changes only skill, steering, plans and reports. App fixes are a separate, named step.
- Local reading and local tests only. No scanning of external hosts, no registry or service calls, no paid tools, no signing changes, no publishing, unless the owner approves that exact command.
- Mask secrets: show at most the first 4 characters and the length, or `<masked>`. Never paste a key, token, password, certificate or personal data into a report, a log or a test.
- Separate **finding** (seen in code or output, with file and line) from **assumption** (not seen). Mark each check: Pass, Finding, Not applicable, Not checked, or Needs device.
- Evidence levels: Jest, simulator, physical iPhone. Camera, microphone, permission prompts, real Vision output and Release signing need a phone.

## Areas and what to check
1. **Camera, photos, OCR (STORAGE, PRIVACY, PLATFORM).** Follow a photo from `takePhoto` to its last use: file path, where it is passed, whether OCR runs on the device (Apple Vision) or leaves it, whether the file or its path is stored, logged or sent, and whether the temporary file is deleted after use, on cancel and on error. Permission texts must match real use.
2. **Local storage (STORAGE).** SQLite inventory, AsyncStorage preferences, saved recipes. What is stored, whether it holds personal or sensitive text, backup behaviour, deletion paths (remove, clear, sign-out later). No secrets in AsyncStorage.
3. **Network (NETWORK).** List every client and URL (today only the recipe provider). For each: scheme, ATS, what is sent (query values, headers, identifiers), what comes back and how it is validated, timeouts, error text shown to the user, links opened from provider data.
4. **Release and Debug (CODE, RESILIENCE).** Debug screens, demo data, sample photos and local paths must be absent from Release: `require` only inside `__DEV__ ?`, native Debug code inside `#if DEBUG`, Info.plist strings, and the production bundle search recorded in the reports. Check logging that prints user data.
5. **Dependencies (CODE).** Lockfile present and consistent, `https` sources with integrity hashes, no git or file dependencies, versions of network, camera and storage libraries, any existing audit tooling. Running `npm audit` contacts the registry: ask first.
6. **Secrets (STORAGE, CRYPTO).** No API key, token or private URL in the client bundle, `app.json`, `Info.plist`, scripts or tests. A key shipped in an app is public; paid or private keys belong on a server.
7. **Accounts and sync, future (AUTH, STORAGE, PRIVACY).** Token storage in Keychain, account switch clears local data, two accounts cannot read each other's rows (Supabase row level security tests with two users), delete-account and export paths.
8. **Purchases, future (AUTH, CODE).** Server-side receipt or RevenueCat entitlement checks, restore purchases, no entitlement decision from a client flag alone, sandbox testing.
9. **Import (CODE, PLATFORM).** Recipe or catalog files and links from outside: size limits, schema validation, text only, no executable content, safe URL schemes (https), no paths from input.
10. **Voice and calls, future (PRIVACY, NETWORK).** Microphone and speech permission texts, what audio or text leaves the device, no recordings stored, Twilio request signature check, per-number and per-day limits, spend cap, consent and call-me confirmation, keys only on a server.

## Report format
Per finding: id, severity (High, Medium, Low, Info), MASVS group, status (confirmed, assumption), path and line, what happens, why it matters, the smallest fix, and how to test it (Jest, simulator, phone). Then a table of checks with results, a list of what was not checked and why, the exact commands run, and the next priority. Keep the owner's decisions (legal wording, store answers) as open questions, not as findings.
