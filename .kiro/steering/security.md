---
inclusion: always
---
# Security — Reap & Eat

Short rules for every task. The full procedure is the skill `reap-eat-security` (`.kiro/skills/reap-eat-security/SKILL.md`). OWASP MASVS is the reference. Existing rules stay in force: Debug code and demo data stay out of Release (`releaseBundleGuard.test.ts`, `#if DEBUG`), saved lots only feed recipe matching, sample data is never saved, and no text claims a food or recipe is safe (see `recipe-rules.md`).

- Secrets: never put an API key, token, password or certificate in the app, tests, scripts or reports. Mask any value you must mention (first 4 characters at most, or `<masked>`). Paid or private keys belong on a server.
- Photos and OCR: recognition runs on the device. A photo, its path and its text do not go to the network, logs or storage unless a task says so and the owner approved it. Delete temporary photo files when done.
- Network: HTTPS only, ATS stays on. A new host, a new field sent, or any account, sync, purchase or call feature needs a written data list first (what is sent, to whom, why).
- Personal data: no pantry contents, photos, voice or phone numbers in logs, analytics, fixtures or reports. Use isolated demo data.
- Release: Debug screens, demo recipes, sample photos, local paths and Debug permission texts must not ship. Check the production bundle and the native build, not only the source.
- Dependencies: add a package only when a task needs it, keep the lockfile committed and consistent, record the version and why. Running an audit tool that contacts a registry needs the owner's approval.
- Reviews: a review pass changes only skill, steering, plans and reports. Fixes to app code are a separate step. Separate findings (seen, with path and line) from assumptions. Say what needs a physical iPhone.
- No external scanning, no signing changes, no publishing, no purchases and no real calls without the owner's explicit approval of that action.
