# Delta — 2026-12-18-moves

His pick, 18 Dec, after the trial on his S22: Q-579 (B) — the scale by job for a thing that opens.

## ADDED

## MODIFIED

WHEN a box is opened or shut by hand, or a sheet or a toast comes or goes, THEN it moves as table C
says, 240 ms to come and 180 ms to go; WHEN the system asks for reduced motion, THEN every
animation ends at once and a closing thing leaves in the same frame (Z3):

- **VIS-90** (Z3) One timing `--t-box` ≈ 0.5 s on `--ease` for every change in place (bars grow, accordions open, the rail widens,
  drawings turn in once), nothing on its own clock but a rolling line (VIS-10). **A thing that opens** moves by what it is, on
  the scale by job (his Q-579 (B), 18 Dec, picked by hand on his S22; fleet P-104 table C): a box grows downward from its own
  top edge, its content fading in — only after a hand opened or shut it; a sheet and a toast come from the edge they live on
  and go back to it; to come `--t-move` 240 ms, to go `--t-base` 180 ms, and a closing thing stays for that time (`--t-leave`).
  Motion explains; `prefers-reduced-motion`: every animation ends at once and nothing waits. [UI-28, UI-50, S17] — Today:
  built (`kit.css` «the moves of a thing that opens», `leave.ts`; `calm.test.ts`, `leave.test.ts`); the other rows of table C
  (a state in place, siblings, tiles making room, a press) not yet tried.

## REMOVED
