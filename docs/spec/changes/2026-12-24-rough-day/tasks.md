# Tasks — 2026-12-24-rough-day

1. [x] The range and the filter (`core/engines/body/rough.ts`, `filter.ts`). Tests citing BD-46.
   Places: `core/energy/week.ts`, the one caller of the filter.
2. [x] The fact, its verb and its reads (`core/day/rough.ts`; migration 0020). Undo and cross-user tests.
   Places: `verbs/all.ts`, `verbs/table.ts`, `energy/read.ts`, `day/targets.ts`.
3. [x] The voto and the means leave its food out (`features/day/day-score.ts`).
   Places: Oggi, Andamento.
4. [x] The first control, four levels in words: refused by the user, out.
5. [x] The day's own bar, the drawing the user approved (kit `DayTotal`, `features/day/SayDay.tsx`);
   `DayClose`, `DayRough` and the four levels out. Places: `oggi/day-drawn.tsx`, for the server's page and the device's; the act is
   `sayDay` in `oggi/day-acts.ts`, run by both; the gallery.
6. [x] The migration's undo, tried on a local copy (`undo-0020.sql`).
7. [x] The critic's findings (25 Dec): score, card, band, Andamento, the range that holds while changed,
   the kept pull, the low end, the waiting tick. Places: proposal § «Who reads a day's eaten total».
8. [x] The second critic's findings (25 Dec): the tick's own press, no throw left behind, one command asked
   again, the empty day, an end held, the balance's words. Places: proposal 15 to 21.
9. [x] «migrate» (run 51746966433, 25 Dec), then the merge.
