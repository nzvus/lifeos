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
6c. [ ] «Modifica» in place (Q-98 (a), proposal §8): the strip turns into its own edit,
   the sheet deleted; kit gallery first, photos before | after. Reads first: kit `Dock`,
   `DayDock.tsx`, `Stepper`, `InPlace`; VIS-85, VIS-110, PAT-99, rule 05.
6b. [ ] A tragitto logged in place from the «+» panel (ACT-18, `AddActs` `trip`), a new
   percorso in the Elenco in place. Reads first: `Timeline.tsx`, `aggiungi/add-data.ts`,
   `shelves.tsx`.
7. [ ] Round 2 — carried from types-left: task 8 (`present.ts`'s sentence and pills
   replaced by rows; the burn ATT-98 a tile), task 7's percorso on the door, the three
   «reach» lines of the box baseline, round 2's five weaknesses.
8. [ ] Delete `/aggiungi/tragitto` and `/percorso/nuovo` once nothing links to them
   (`/aggiungi/attivita` goes with step 4, Q-95 (a)). `verify`; **stop B**.
9. [ ] The delta merged, the change archived, the handoff, the retro.
