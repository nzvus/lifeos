# Tasks — 2026-12-23-band-day

1. [x] The band's day in one row: `core/band/{said,read,plan}.ts`. Tests citing BD-40, BD-44.
   Places: `core/band` alone; no screen, no page or action added.
2. [x] The reads by `core/band/which.ts` and `items.ts`, days with no row of the band's equal.
   Places: every reader of steps or nights (the list in pull request #658); no look changed.
3. [x] The write door: `putBand` (`core/band/write.ts`), the correction beside
   (`core/entries/beside.ts`). Undo and cross-user tests (PAT-24, PAT-21).
   Places: `verbs/all.ts`, `verbs/table.ts`; the number typed on a row, its sheet, its hour.
4. [x] The names and «cos'è» (Q-658 (a)); the spec's lines.
   Places: `features/day/words.ts`, `i18n/about.ts`; the fields on no screen.
5. [x] The user looked at the copy, `LIFEOS/review/2026-12-23/band/copy.html`, and said yes (23 Dec,
   «App ok band yes», through fleet's master).
6. [ ] What marks on screen a night whose two readings differ: `sleepRowsOf(…).differ` gives it; the
   look is a round of its own.
7. [x] Who calls `putBand`: `app/(app)/band-actions.ts` (change 2026-12-23-phone-app, task 4), on since 5.
