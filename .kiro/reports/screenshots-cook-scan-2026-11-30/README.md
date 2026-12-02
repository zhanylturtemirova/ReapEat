# Cook scan (S13/S14) and ghost on the photo result: simulator screenshots (2026-11-30)

## Evidence level (read this first)
- **Simulator only** (iPhone 17 simulator, iOS 26.5, Xcode 26.6). **Not a phone. Not the camera.**
- **Real native text recognition** (the app's Swift module, Apple Vision, language correction off) on the author's **real still photos** from `ReapEat/docs/feasibility/ocr-samples/`, through the development "sample photo" source ("sample photos, not the camera").
- **Real SQLite reads** of the simulator's `reapeat.db` (the matcher saw the seeded lots below).
- **A temporary development tool drove the taps** (tapping is not available). It called the same hooks and views the Cook scan screen uses (`useScanFlow` + `ScanFlowView`, `useCookScanMatch` + `CookScanResultView`). The real Cook tab button "Scan a product", the camera permission prompt, and finger taps on the buttons were **not** exercised in the simulator (Jest only). The tool was deleted afterwards.
- Not checked: live camera, permission dialog, real camera photo quality, VoiceOver, the largest Dynamic Type sizes, a physical iPhone.

## Seeded lots (today in the simulator: 1 Dec 2026)
Vollmilch 1 l Use by 2 Dec 2026 (near); Vollmilch 0.5 l Use by 15 Dec 2026 (far); Deluxe Tomatensauce 400 g Best before 29 Oct 2028; Schmelzkäse Eckerl Mix 200 g Best before 5 Apr 2027; Joghurt Natur 2 pcs Use by 28 Nov 2026 (passed, seeded but not scanned); plus the author's Milk 1 l.

## Files (night = dark appearance, day = light appearance; day shots were opened and are really light)
| No. | Shows |
| --- | --- |
| 01 | Scan entry, step 1, with the note that the ghost appears on the photo and live tracking is not included |
| 02 | Date photo waiting for "Use this photo" (milk) |
| 03 | Milk: several lots, nothing selected, no "date matches" (the milk stamp reads as ambiguous, so the date is passed as not read) |
| 04 | Milk: the user picked a lot |
| 05 | Scan_Result for the near lot (Use by 2 Dec): costumed ghost on the photo's top-right corner, stored name and date below the photo |
| 06 | Jar: single proposal, "date matches" (29 Oct 2028 read from the date photo) |
| 07 | Scan_Result for the far lot: no ghost |
| 08 | Cheese: single proposal (stored 5 Apr 2027, photo 27 Mar 2027) |
| 09 | Date differs step: both dates, "Your saved date is kept and nothing is changed." |
| 10 | No saved product matches: reached by tapping a name chip (the misread "Serviervorschilag") after the cheese scan, which re-ran the match |

## Database check (sqlite3, before restoring)
After all scans the `ingredients` table (6 rows) was identical to the seeded values: same ids, names, quantities, units, dates and types. Scanning changed nothing.

## Cleanup
The temporary tool and its entry point were removed, `App.tsx` was restored byte-identical to its backup, the database was restored from a backup taken before the run (`.dump` diff identical; only `Milk|1.0|l|useby` remains), appearance is dark and text size is accessibility-medium.
