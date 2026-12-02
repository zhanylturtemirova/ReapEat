# Verification matrix

| Capability | Jest | Simulator | Physical iPhone |
| --- | --- | --- | --- |
| Types, lint | yes (`tsc`, `eslint`) | n/a | n/a |
| Pure domain logic (matching, scaling, filters) | yes | n/a | n/a |
| SQLite SQL correctness | no (database is mocked) | yes, after navigation or a dev screen exists | yes |
| AsyncStorage preferences | partly (mock) | yes | yes |
| Layout, themes, Dynamic Type | no | yes | yes (final check) |
| VoiceOver, Reduce Motion | no | partly | yes |
| Camera, permission prompts | no | camera is absent | yes |
| Text recognition quality | no | no | yes |
| Network failure handling | with mocks | yes (airplane mode on the Mac network) | yes |
| Signing, install, 7-day expiry | no | no | yes |

A cell that says "no" cannot be used as evidence for that capability.

## Device install checklist

Follow `ReapEat/docs/FIRST_BUILD.md`. Before reporting a device result, record: device model and iOS version, Xcode version, build date, and the exact behaviour seen. Write it into `ReapEat/docs/feasibility/build-log.md`.
