# Tasks — movimento

1. [x] The reading list, searched and read, stated at the head of the plan (proposal §1).
2. [x] Round 1 — the signals' engine (`core/engines/signals`): by sum, by reading, by
   decay, by rate, the state, a level as a line. Tests citing MOD-65, BD-40, BD-43, OBJ-48,
   FD-61, VIS-64.
3. [x] Round 1 — the day's steps by BD-40 and a tragitto counted by the burn
   (`core/energy/read.ts`, `day.ts` `daySteps`, `engines/expenditure/day.ts` `walks`);
   `hours.ts` `dayHours`; «speso finora» from the engine (`features/day/burn.ts`). Tests
   citing BD-40, BD-43, BD-41, BD-15, BD-24, BD-32, MOD-65, Q-90; BD-15, BD-32, BD-41 out
   of `untested.txt`. Docs touched: the proposal (§3 the replay on his export, §4).
4. [x] Round 2 — its reading list, the plan in the proposal (§5), the picture of the chain
   on his 23 and 5 Nov (`LIFEOS/review/2026-11-29/movimento/picture.html`, blocks A–H);
   his 23 Nov on the screen (2.660 kcal) against the count (≈ 2.670). **Stop A: his word
   on Q-92…Q-95.**
5. [x] Every reader of a day's passi reads one number a day, the largest, never a sum
   (BD-40): the registry says the field is a running total (`running`), `readNumbers`
   gives one row a day for it (Legami, Obiettivi, a passi box's 28 days), `stepsDomain` and
   `stepsTracker` no longer add a day's rows. Tests with two readings in a day citing
   BD-40. No look touched (rule 12); no number of his changes (never two readings in a
   day). Left for task 6: the old generic form still replaces the day's count.
4b. [x] His word on stop A (proposal §6): Q-93 (a), Q-94 (a); Q-92 answered as «the dock
   rethought»; Q-95 read as (a). The premises counted on his export.
6. [x] Round 2 — **the dock rethought** (PAT-99 rewritten in the delta): the kit `Dock`
   (gallery, photos), `core/account/dock-row.ts`, `features/day/DayDock.tsx`; «Passi» the
   whole number held and «+ n», each a reading at its minute (ACT-19, `logSteps`,
   `readingOf`); ATT-159, ATT-160 in `orca/attributes` and `BOX_PLAN`; a period's readers
   take the last reading by hour (`totalByDay`). Tests citing PAT-99, ACT-19, ATT-159,
   ATT-160, BD-40, Q-96, Q-97. Photos before | after. **Stop A2: his word on Q-96, Q-97,
   Q-98** (proposal §7) — answered: (a) × 3 (§8).
6c. [x] «Modifica» in place (Q-98 (a), proposal §8, §9): the kit `Dock`'s edit state —
   each chip «‹» · name · «×», what is outside as «+» chips and each step as a tile above
   the strip, the edit's chip held at the strip's right edge (VIS-110); the sheet deleted;
   `dockBack`, `stepBy` pure. Tests citing PAT-99, Q-98, VIS-110, rule 05. Gallery photo
   retaken; measured at 390 and 320 (`LIFEOS/review/2026-11-29/movimento/edit/edit.mjs`).
   Shown at stop B.
6b. [x] *First half:* a tragitto logged in place from a percorso's row of the «+» panel —
   the search and «Tutti i tipi» (ACT-18, `AddActs` `trip`, `tripEnd`; proposal §10);
   `/aggiungi/tragitto` deleted. Test citing ACT-18, BD-43.
6b-2. [ ] *Second half, with task 7's «percorso on the door»:* a percorso's box with its
   values changed in place (PAT-13), then «+» in the Elenco makes one in place;
   `/percorso/nuovo` and `RouteForm` deleted. Reads first: `features/box/plan.ts` whole and
   its test, `box-baseline.json`, `exercise-box.tsx`, `boxes.tsx`, `objectEdit`.
7. [ ] Round 2 — carried from types-left: task 8 (`present.ts`'s sentence and pills
   replaced by rows; the burn ATT-98 a tile), task 7's percorso on the door, the three
   «reach» lines of the box baseline, round 2's five weaknesses.
8. [ ] Delete `/percorso/nuovo` once nothing links to it (`/aggiungi/tragitto`: deleted
   with task 6b)
   (`/aggiungi/attivita` goes with step 4, Q-95 (a)). `verify`; **stop B**.
9. [ ] The delta merged, the change archived, the handoff, the retro.
