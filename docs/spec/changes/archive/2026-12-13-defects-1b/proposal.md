# Change 2026-12-13-defects-1b — the open defects of today's pieces (the path's step 1b)

**Status:** done 13 Dec (the path's step 1b, his «yc» 13 Dec after step 1).
**Zoom:** Z4 (kit pieces and their presenters); no new look, no word, no pattern.
**ORCA cells:** none.
**Premises checked:** each item reproduced on the screen first (memory reproduce-defect-on-screen),
on his export `(5)` loaded in a local PGlite (`LIFEOS/review/2026-12-13/pglite-1b`), a dev server,
360 × 649 (his phone in Chrome) or 360 × 844 and 320; scripts and photos under
`LIFEOS/review/2026-12-13/1b/`.
**Why:** the rethink's proposal «A defects slot, step 1b»: «the open defects of pieces he uses today,
each inside a kit piece or a presenter, so nothing is lost when the places move … Each one measured
on the screen first; none is a new look.»
**Reading list:** BACKLOG W-131, W-153, W-130, W-149, W-11, W-173 (whole, 13 Dec); PAT-51, PAT-74;
kit `InfoTile`, `About`, `Toast`, `Sheet`; `features/add/pending.tsx`, `features/day/DayView.tsx`;
memories reproduce-defect-on-screen, page-overlay-portal, kit-css-change-checklist.

## Each item, measured
| Item | On the screen, 13 Dec | Outcome |
|---|---|---|
| W-11 «Senza orario» | his 29 Nov at 360: the row 304 px from x 28, the section's whole inner width, as «Chiudi la giornata»; a box on the rail starts at 56 (`1b/w11/`) | seen — closes |
| W-131 the «cos'è» tile | its fixes are in main since 12 Dec (Q-471 (A), Q-472 (b), Q-473 (C)); measured in every tile the card opens: 15 pieces, 8 tiles at 360 and at 320, 0 cut without its corner, 0 «?», 0 spilling, 0 still cut when whole (`1b/about/crawl.mjs`); the pasti's stati on his 11 and 12 Dec: 7 tiles, 0 findings (`1b/about/stati.mjs`) | 0 findings (the card's 8 tiles, the stati's 7) — closes |
| W-173 (3) the card's «cos'è» rows | the same crawl: each piece of the card opened, each row inside tapped | 0 findings — closes |
| W-153 (2) a voce on its way | the server held 8 s: the voce is on the rail 94 ms after the pick, its box the saved one's (same class, same markup, 0 pixels apart at the answer); then it opens (Q-277 (a)) (`1b/pending/`) | not reproduced — closes |
| W-130 the toasts | **reproduced:** a pick's toast is a child of `main.k-page.has-bd`, whose rule gives every child `position: relative` — it scrolled with the page (712 → 1.075 px on a 649 px screen) and two toasts showed at once (`1b/toast/`) | **fixed:** kit `ToastSlot` |
| W-149 (5) the price tile | built and live since #517 (Q-437 (a)); his word on its look never heard | his «yc» 13 Dec: stays — closes |

## Decided by Claude (cheap; undo = revert the commit)
- **Every toast on `<body>`, in one slot, the newest only** (kit `ToastSlot`): the pattern the sheet,
  PageSwipe and the festa sky already follow (memory page-overlay-portal); PAT-74's «one at a time»
  held by one CSS line. The toast's place above the dock or a «Salva» foot is read from the page
  beside it (`body:has(> .k-shell …)`); the rule that lifted a toast's section over its siblings
  (`.k-page.has-bd > *:has(.k-toastbar)`) can no longer match and goes.
