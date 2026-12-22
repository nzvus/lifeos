# The band feeds lifeos: the route (study, 22 Dec; W-233)

Nothing built. No value of his is here; counts only. His page and the scripts:
`LIFEOS/review/2026-12-22/band/` (`index.html`, `week.py`, `counts.py`, `export_counts.py`).

## The answer
The band's data enters lifeos from **the file Gadgetbridge auto-exports** (a SQLite database
carried by Syncthing), read on the device by one reader in `core`, written through the write
door as entries with `source = 'device'`. Health Connect is not the band's route; it stays a
second adapter for a later source. An app on the band is not the way to show lifeos there:
a notification with the app's name and icon is.

## What was counted (a copy of the file of 22 Dec 09:14, read-only)
- 190 tables, 9 with rows; the band's own: per-minute samples 10 rows, day summary 1, battery
  31, raw files 4; the two sleep tables 0; workouts 0; manual samples 0.
- The three `HEALTH_CONNECT_*` tables: 0 rows (its sync is off on his phone).
- The file was written on time, but its newest per-minute row was 1.138 minutes older and it
  held no night: the export ran, the fetch from the band did not. **The fetch, not the export,
  sets how fresh the file is.** Asked of him: «Auto fetch activity data» on, battery
  «Unrestricted».
- His export (21 Dec): steps 95 entries (70 typed, 23 import, 2 derived), 50 with an hour, 50
  in the last 30 days; days with ≥ 3 readings: 7 of 70. Sleep 70 entries, all a span, 69 days,
  68 in one piece; quality on 66. Nap 0. Check-in 0 in 30 days.

## The routes (sources: gadgetbridge.org and its code on codeberg, master, opened 22 Dec)
| Route | Series | Fresh | Needs | Breaks |
|---|---|---|---|---|
| (a) the file | every table: per-minute steps, heart rate, stress, SpO2, distance, active kcal; day summary; nights and stages; workouts; battery | export every N whole hours, min 1 (`util/PeriodicExporter.kt`); or on demand by intent | Gadgetbridge connected and fetching, Syncthing | a half-written file (the export streams into the target, not atomic: inferred); a schema change (`user_version` 160 today); the key lost |
| (b) Health Connect | steps, distance, active kcal, heart rate, resting, sleep sessions with stages, SpO2, VO2max, workouts; **no** stress, vitality, standing, training load, battery; no HRV for Xiaomi (no provider) | ~10 s after a device sync, if «Sync after device sync» is on (off by default) | a native Android reader with permissions; Android only, no web API | permissions revoked; rate limits (no numbers published); first read 30 days back |
| (c) both | as (a) | as (b) | both | one fact from two doors |

- Gadgetbridge writes Health Connect since **0.89.0** (CHANGELOG «Add support for Health
  Connect»; docs: «As of pull request #5346»); it only writes, never reads; device-agnostic
  (each coordinator's sample providers); Band 10 supported since 0.87.0, «mostly supported».
- `HEALTH_CONNECT_SYNC_STATE` (device, data type → last synced time) and
  `HEALTH_CONNECT_SLEEP_SESSION` (device, client record id, start, end: a night keeps one id,
  so a partial one is replaced) are its bookkeeping; `HEALTH_CONNECT_WORKOUT_SYNC_FAILURE`
  lists failed workouts (`GBDaoGenerator.java`, read by the research helper).
- Intents another Android app can send (each opt-in in Gadgetbridge:
  `externalevents/IntentApiReceiver.java`): `command.ACTIVITY_SYNC`,
  `command.TRIGGER_DATABASE_EXPORT`, `command.SET_ALARM` (hour, minute, days, title),
  `command.DEBUG_SEND_NOTIFICATION`; broadcasts back `action.ACTIVITY_SYNC_FINISH`,
  `action.DATABASE_EXPORT_SUCCESS`. So a phone shell gets a fresh file when it opens, which
  removes (b)'s only gain for the band.
- Also there: ZIP export, GPX/FIT per workout. Not there: live samples for other apps
  (a local broadcast only), a content provider, a web hook, the INTERNET permission.
- Mi Fitness → Health Connect: a third-party page only; it cannot run beside Gadgetbridge.

## The series against lifeos
| Band | lifeos today | Decision |
|---|---|---|
| steps per minute, day total | `steps` entries typed, BD-40 (readings, last = total) | **replaces typing**: one device reading per hour that moved; a day reads one counter (device readings present → typed ones of that day kept, not read). BD-40's «the phone's count» becomes «the device's count» |
| steps by the hour | BD-45, MOD-65 «by reading»; needs ≥ 3 placed readings | filled every day, no change to the engine |
| night: bed, wake | `sleep` entry span, typed; `engines/sleep` duration, regularity | **replaces typing**; `quality` stays his tap |
| minutes awake | `sleepParts.awakeMin`, null for a one-piece night | fills `continuity`; passed as given, not rebuilt from pieces |
| deep, light, REM | none | new fields on `sleep` (registry only; `entry_values` is key/value: no migration) |
| resting heart rate, day mean/max/min | none | new entry type, one a day |
| heart rate per minute | none | not copied; a read over a session's span (mean, max) at import |
| stress, SpO2 | check-in `stress` 1–5 (another thing) | day level only, same new entry type |
| active kcal, distance | MOD-54: expenditure learnt, steps an input | **not taken** |
| standing | `onFeetH` (another thing) | not taken; its unit not seen |
| vitality, training load, recovery, workouts, VO2max | none | wait: empty columns until workouts run on the band |
| battery | — | not lifeos (dotfiles `band`) |

## On the band (each not tried on his)
| Thing | Verdict | Source |
|---|---|---|
| notification with app label, title, text and the app's icon | possible | `XiaomiNotificationService.java` (icon query → upload) |
| the pausa's end on the wrist (W-132) | possible: Q-555 (a)'s push, or step 11's local notification, forwarded by Gadgetbridge | same; needs the app in Gadgetbridge's allowed list |
| vibration | per notification kind, not per app | `MiBand10Coordinator.supportsCustomVibrationPatterns` |
| alarm with a title | possible, minute precision | docs «Alarms» intent page |
| watch face with own images, 212 × 520, the band's own live fields | possible, a try | Mi Create, a Band 10 toolkit (helper's read); Gadgetbridge «Flashing (watchface…)» |
| lifeos's own numbers on a face | no route seen | faces read built-in fields only |
| an app on the band (.rpk) | not proven; reports say global firmware removed it | community repos (helper's read) |
| live heart rate to lifeos | not through Gadgetbridge («3rd party realtime heart rate access is not support») | docs «Xiaomi protobuf» |

## The steps, on the path
1. **Step 6:** the reader (`core`, pure: SQLite bytes → verbs) and a deterministic id per fact
   (device + series + timestamp) so a re-read is a no-op; `source 'device'` already passes
   `entries_source_ck`; the new fields and the heart type are registry entries. Reader opens
   the file immutable and checks it whole before use (non-atomic export).
2. **Step 7:** on the PC the app reads the folder; steps and the night land in today's tiles.
   No new look, no new pattern.
3. **Step 10:** no route, no server action for the band: 0 new rows in `floors.json` on the
   server side; the import's local write gets its row.
4. **Step 11:** the same reader in the shell on the phone's copy; at open,
   `ACTIVITY_SYNC` then `TRIGGER_DATABASE_EXPORT`, wait for `DATABASE_EXPORT_SUCCESS`; the
   pausa as a local notification. Then, his word each: the icon check on the band, the face.
   A Health Connect adapter only when a second source exists.

## Floors (argued from premises; nothing measured, nothing built)
| Case | Bound | Before | Planned | Gap |
|---|---|---|---|---|
| taps, a day's steps and night | 0 + 1 (P1 the band counts unasked, P2 the file reaches the device unasked, P3 `quality` only he knows) | typed | 0 + 1 | open until seen |
| server reads to import | 0 (P1 the file is on the device) | — | 0 | open until measured |
| bytes to the server | each kept fact once (P1 «logged data is never lost» needs it in the server's dump, P2 the server cannot derive it) | — | ≤ 24 steps readings + 1 night + 1 heart entry a day | open: write an hour only when it moved |

## Left
- 29 Dec, the counts (C1–C9 of `week.py`): rows per day, holes, summary against minutes,
  nights and stages, the lag of each series, file size, band against typed.
- Q for him: the route ((a) the file, picked); the logo (icon first, face as a later try).
- At build: BD-40, BD-44, MOD-54 reworded; ADR-0031's tripwire met; the path's step 11 row
  and ADR-0069's «a week of sleep from Health Connect» trial read as «from the file».
- Not seen: a night, stages, a workout; his Gadgetbridge version and switches; a browser on
  the phone reading the folder; the size of a SQLite reader in the app; anything on the band.
