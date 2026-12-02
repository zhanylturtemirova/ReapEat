# Add product (task 34.1): simulator evidence, updated 2026-11-24

Environment: iPhone 17 simulator (41EC80DD-B134-4269-B1E7-4CB1E662746B), iOS 26.5, Debug build rebuilt with `react-native-get-random-values` 2.1.0 (`xcodebuild ... clean build`, BUILD SUCCEEDED), Metro on 8081. **No physical iPhone was used.**

The simulator could not be tapped from this session. A temporary harness in `App.tsx` called `InventoryService.createNew` and `add` (the same two calls `AddProductScreen.save` makes) for one product, Milk 1 l, Use by tomorrow. The Add form itself was not driven by this run, and no field or button was tapped by hand. The harness was removed afterwards (`App.tsx` restored from a copy; grep for `HARNESS` and `useHarness` in `App.tsx`, `src` and `index.js` finds nothing).

| File | What it shows |
| --- | --- |
| `01-night-add-empty.png` | Earlier run. Empty Add form, night, accessibility-medium. |
| `02-night-add-filled-useby-tomorrow.png` | Earlier run. Form filled: Use by, 25/11/2026. |
| `05-night-save-error-uuid-small-text.png` | Earlier run, BEFORE the fix. Save failed: `crypto.getRandomValues() not supported`. |
| `03-night-fridge-after-relaunch.png` | After the fix. Night. The app was terminated and relaunched without the harness. Milk, 1 l, "Use by 25 Nov", near-date ghost above the card. |
| `04-day-fridge.png` | Same state in the day theme (simulator appearance light; the daylight window and light surfaces confirm it). |
| `06-day-fridge-after-v1-migration.png` | Day. A hand-made v1 database after migration: Yogurt, 2 pcs, "Best before 25 Nov", ghost. |

## Results
- Save: the uuid error did not recur. The row was written by the real SQLite engine: id is a UUID v4, `expiry_date` 1795604400 (2026-11-25 11:00 UTC), `date_type` useby, `is_sample` 0.
- Persistence: after terminate and relaunch (harness already removed) the lot shows in the Fridge, and `sqlite3` on the simulator's `reapeat.db` shows the same row.
- v1 to v2 migration (real SQLite, iOS bundled engine): the v1 file (`packaging_date`, schema_version 1, one row) was opened by the app. Afterwards `expiry_date` holds the old column's value in its original position, `manufacture_date` was appended, there is no `packaging_date` column, and schema_version holds 1 and 2. The column order shows that `RENAME COLUMN` worked and the fallback did not run. The row shows with its date. The app does not log which branch ran; this is inferred from the table layout.
- Not observed: the Add form's own Save press with real taps, VoiceOver, and anything on a physical iPhone.
- The original database (`/tmp/reapeat-db-backup/`) was restored: 0 ingredients, schema_version 1 and 2. Copies of the other states are in `/tmp/reapeat-db-v2-milk/` and `/tmp/reapeat-db-v1migrated/`.
