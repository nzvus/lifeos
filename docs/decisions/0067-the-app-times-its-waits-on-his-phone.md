# ADR-0067: The app times its own waits on his phone, in a table of its own

**Status:** accepted (the user, 13 Dec: «yc» on Q-502 (a))
**Date:** 2026-12-13

## Context
Q-306 (a) (5 Dec) put «measure each page's wait on his phone» before any bigger speed choice, and
change `2026-12-13-send-changed` ends on it (task 7). Every number so far is Chromium on the
desktop at 360 × 705 on his export (`LIFEOS/review/2026-12-13/speed/`): never his phone, its
network or its processor. The floors' rule (`.claude/rules/floors.md`) asks every page and action
its measured row, and the next big choice (Q-497 (c), W-187's local app) rests on those times.

## Options considered
### A. The app times itself, rows in a table
- Pros: every load, move and tap he really makes, over days; the rows come in his export, so
  each page and action gets a median from his own use; no service, no setting.
- Cons: a migration; a few KB a day of writes (Neon's transfer, W-182: small, to be watched).
### B. Times kept in the page's memory, a tile to screenshot
- Pros: no table, no migration.
- Cons: one sitting only, lost at a page load; read by hand from a photo.
### C. Vercel Speed Insights
- Pros: standard web numbers, no code of ours.
- Cons: a new service and setting; per page, not per action; its data outside his export.

## Decision
A. The phone keeps the times in memory only (DT-60) and sends them by beacon to `/api/tempi` as
the page hides; the route writes them for the session's owner (`core/measures/timings.ts`). A
load is timed from the page asked to the app's first draw; a move by the app's script from the
tap to its answer read and drawn; a tap from the action's request to its answer read and drawn,
each with the bytes that came. Tripwire: Neon's transfer climbs with these rows, or he finds the
writes on his data's usage: a sample (one in N) or B.

## Consequences
- A table `timings` (`drizzle/0017_timings.sql`), in his export; the export loader skips it.
- The PR waits for «migrate v2»; merged first, the route only logs «[tempi] not written».
- A move's end is its answer read whole (Next changes the address before the answer comes).
- Task 7 is read from his export after some days of use: a median per page and action, by
  device, into `scripts/floors.json`.

## What I learned
<to be written by the user>
