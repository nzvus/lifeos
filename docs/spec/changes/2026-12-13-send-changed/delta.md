# Delta — 2026-12-13-send-changed

## ADDED

- **DT-62** (domains/data.md, Z5; ADR-0066) **A page sends the phone only what it lacks.** WHEN a
  page hands the phone a list it may already hold THEN the list travels as its mark and, only
  for the pieces the phone lacks, the pieces; WHEN the request is a page load THEN the answer is
  whole, whatever the phone says it holds; the phone keeps what came in the page's memory only,
  never on the device (DT-60), and a phone that lacks a piece loads the page again. [his W-185,
  12 Dec: «dimostrarmi che la velocità… è veramente quella minima… su tutte le aggiunte, su tutte
  le modifiche»; Q-497 (b)] Today: the add's things and an entry's foods on Today (slice 1: a tap
  749 → 221 KB on his 12 Dec); the day's entries, the card, the week, the Library and the gym not yet.
- **DT-63** (domains/data.md, Z5; ADR-0066's «next cut») **A piece is not computed again when
  nothing it read was written.** WHEN a computation's inputs are its named arguments and what it
  reads from the database THEN its value is kept with the md5 of each answer it read, and given
  again while every one of those md5s is the same; WHEN it writes, opens a transaction or has an
  argument that cannot be told apart by value THEN it is never kept; a kept value is per user.
  In `core` (`core/db/kept.ts`), so the same for the web app and a local one (W-187). [his W-185;
  Q-501 (a)] Today: on Today the add's list (its foods' rows and the gym's kept apart from the
  uses), the day's brands, a session's views, the value's reference and the week's boxes
  (slices 5a, 5b: a repeat load's compute 256 → 62 ms on his 12 Dec, a water tap's 375 → 190);
  the rows, the day's own scores and the card not yet.
