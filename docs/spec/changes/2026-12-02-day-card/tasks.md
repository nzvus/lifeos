# Tasks — the day's card

0. [x] Study (2 Dec): faults of round 6 → fixes, premises checked (proposal §2–§3).
1. [x] Delta written (Q-227 (a), 2 Dec); merged into the spec at the archive — (VIS-70 for the card, the energy element, the hours, the small facts, the weather tile).
2. [x] `dayHours` tagged parts, test «tags add up» (MOD-63, MOD-65).
3. [x] Kit pieces + tests + gallery: `EnergyBars` (+ `BarPiece`, pure `energy.ts`), `DayHours` (pure
   `day-hours.ts`; the eaten as logged steps, no absorption curve — §3 fault 4), `RingBar`,
   `SmallFacts` (`SleepDial`, the fill), `WeatherTile` (2 Dec, `day-card.test.tsx`, gallery
   `#giorno-pezzi`; photos `LIFEOS/review/2026-12-02/w47k/`). Not in the card yet: task 4.
4c. [x] **Q-248 (a), Q-246 (a)** (2 Dec): planned sessions their own piece «Allenamento previsto» after
   «allenamento», hatched in the consumo bar and the hours (totals = parts); the title in its tile
   beside the weather's, «stima» a pill (CI's rule-04 check: both were free text). Q-244, Q-245, Q-247
   drawn (`LIFEOS/review/2026-12-02/w47s7/`, `scratch.diff`), waiting for his pick.
4b. [x] **Redone 2 Dec after the refusal** (proposal §6, Q-240…Q-243 (a)): the hours open at rest,
   the bars' tap switches «mangiato» pasti ↔ the four macros; each pasto's eating curve back (a gamma
   curve after a 10-min lag, its time constant from its kcal; «stima» on the chart until the absorption
   model, fault 4); a planned part hatched (VIS-22) in the eaten bar, the hours and the rings, the ring's
   number eaten + planned with a small «→» (FD-34); zuccheri on carbs and saturi on fat as a red arc
   outside the ring, faint to the limit, solid to what is eaten + planned (Q-226); the small facts one thin
   line each (32 px: icon · number · word, flowing to fill their rows), creatina's fill from the left;
   grown: the goal = the weigh-in's trend (`weightTrend`, shared) with the waist dashed, the cost = 14
   days' bars with the mean (`day-cost.ts`), creatina's tank 88 px. No new read (PRD-31: the week's read
   starts 13 days back, the waist in the weight's read). Photos `LIFEOS/review/2026-12-02/w47t5/`.
4. [x] The card without levels (2 Dec, his Q-236…Q-239 answer: «non hai applicato le modifiche alla
   scheda del giorno… dove sono?»): kit `DayCard` (round 6's order: head with `WeatherTile`, voto,
   `EnergyBars` → `DayHours` with «La settimana in Andamento ›» and «Ricalcola» at their head, rings →
   `RingBar`, `SmallFacts`), `features/day/day-card.ts` (pasti, lanes by family, the facts: sonno with
   his usual band and its text tile, creatina «scorte · trend», goal and cost plain, Q-233 (a)); the
   caffeine line at EFSA's 50 mg at bed (`BED_OK_MG`, dossier §4); `day-hero.ts`, `DayEnergy.tsx`,
   `day-curve.ts`, `goal-line.ts` removed (their content is in the pieces). Photos
   `LIFEOS/review/2026-12-02/w47t4/` against `w47r6`. Not yet: the band (fault 9), goal and cost
   growing (Q-233: weight chart, rows; Q-237's € fill), the goal's pace words.
5. [ ] The timeline's sonno and creatina boxes.
6. [ ] Photos 360/320 (30 Nov + a running fixture day) against round 6; `verify`.
7. [x] The micros (2 Dec, Q-236 (a) + Q-249 (a)): kit `MicroSky` (pure `micro-sky.ts`) on `ChartHead`,
   in the day card under the rings (round C's place) and in every box's «micro» tab (`Nutrients`
   focus micro and part «rest»); sale in sodium's place; tapped the label with symbols (round B's
   look), a cibo's amounts held to edit; `MicroColumns`, the limit rows and the week-mean key gone.
   Photos `LIFEOS/review/2026-12-02/w47m/` (`shot.mjs`, `vs-round-C-360.png`). At 320 the day's bars
   scroll 20 px and a food's label is one column inside the box panel's own 320 px scroll.
8. [ ] Its own change: the absorption model (sources read first).

## 4d. The chart base (Q-250 (a), his 2 Dec)
- [x] `Trend`'s head row: icon tile · value tile · line tiles (2+), or the one line's tile; 64 px; windows turned — esercizio, sessione, voce (photos `w47b10`; the sessione not seen: no session on the local days' lists)
- [x] The day card's grown creatina · peso · costo on `Trend` with their value at the head (`creatineTrend`, `weightTrend().trend`, `costTrend` now a Trend; photos `w47b10/fact-*`)
- [x] The shut tiles as A: number coloured, arrow by it, the chart in a 52×24 chip (VIS-43's size); no «costo», no «scorte · in aumento»; the goal's word the date alone («20 dic»: «entro il» was cut at 320); the word the one part that gives way (photos `w47b10/shut-*`)
- [x] The head a kit piece, `ChartHead`; `Trend` on it; `Andamento`'s words a row over its tile (icon · value · its line a tile of ≤ 2 lines, its own row when long · the level's dots); sonno's text tile dropped (its words were the head's: rule 03) (photos `w47b10/at-*`)
- [x] `DayHours` onto the same head: the kcal icon, «ritmo/saldo» a tile with its drawing and word, «stima» a tile; no value (the bars above say the ±, rule 03); the hours' line its clock icon at its left as every lane (photos `w47b10/hours-*`)
- [x] (12 Dec; proposal §25) `Chart` (PAT-53): its door in `PlanBox` removed (no feature supplied it; counted); the old piece is left only on the old tracker page and the gallery's «Grafici», and goes when that page is redone — session 11's (BACKLOG row 11, «day-card's `Chart` task»). A head's line tile never tighter than its mark and name (W-173 (4))
- [x] The React «unique key» warning in DayCard on /oggi (dev only) — gone with `hoursHead`, removed on his 2 Dec «togli questo». Studied 2 Dec: it goes with `hoursHead` (DayPage's «Ricalcola la settimana» `<form action={recomputeTargets}>` passed to the client card); `hoursHead={null}` removes it, `rest={null}` does not; a key on the form, on its `<a>`/`<button>`, or on both does not. Three tries: parked for a study (the server-action form's serialisation into a client prop; try passing the action and words as data and building the form in a client piece)
- [x] His 2 Dec on the build: a head's tiles one height (each stretches to the tallest), the icon tile its column's x and width (DayHours 28 px), Andamento's space kept for its old words gone (sonno 210 → 134 px, a pesata 212 → 156) — measured by `w47b10/align.mjs` (0 uneven rows, icon offsets 0) at 320 and 360
- [x] His 2 Dec second word: the nights' window fitted to the nights (from the 3-hour mark an hour before the earliest bed to the hour after the latest wake: 21–10 on his week), every hour at its place; «saldo» keeps its tile (a switch has no line colour); the gallery's «la linea è il consumo appreso» gone (the line says «consumo 2.220» on itself, rule 03); litres «L» in `F` (a lone «l» reads as a bar), every unit through `F.unit`; the glasses 6 px from their tile's edges; one look for every small tile (`--tile-r`, `--tile-bg`, measured by `w47b10/look.mjs`); the shut charts 35 % of their tile, one column at 320/360/390, the word giving way first and gone at 320 rather than cut; sonno shut as the others: its icon, tonight's thread on the nights' window in its chip (Claude's pick on his «che ne pensi?»)
- [x] Q-251 (a) and Q-252 (a), his «yc» 2 Dec: sonno shut as the other facts — its icon, the number in its tone, «00:28–06:44» its word, the 14 nights' hours its chip with the 7–9 h band (`nightsSpark`, the night chip gone); the facts 28 px, the chip a fixed 60 × 20, each fact as wide as it needs. Measured on his 30 Nov: 200 · 149 · 246 · 168 px, so none pair at 360 or 390 (Q-252's «two in a row» rested on an unmeasured claim, RULES_LOG); photos `w47b10/q252-own-*`, against full rows `q252-full-*`

## 4e. A previsto's key on the rail, no «tile fantasma» (W-137, W-138; his «yc» 5 Dec)
- [x] The ring and the slide (PAT-15, VIS-60). Places: (a) a previsto's keys are drawn in one place, the kit `Box` `.k-acts` fed by `entry-acts.ts` through `EntryRow` (both boxes: `MealBox`, `PlanBox` → `ThingBox` → `Box`) — built: `Box` `railKey`, `ThingBoxPlace`, `EntryRow` (`rkey`, the slide), `entry-acts.ts`; `ThisTime.tsx` and `WaterRow.tsx` use `acts` for other keys, untouched; (b) his answers after the sheets: Q-396 (b) + (c), «Sotto l'ora» refused, Q-397 (a), Q-398 (a), Q-399 (a); (c) off his screen: «Fatto», «Salta», «Inizia», «Riprendi» as words in a row (each shown gone on the sheets) and a plain previsto's ✓ key in its open row (sheet 1, «open, in every design») — «Salta» has no heir (delete), the others are the ring. Tests: `entry-acts.test.ts`, `pieces.test.tsx` «Box: a previsto's key on its rail», `swipe-axis.test.ts` (PAT-15). Seen on his 28 Nov at 360 (`LIFEOS/review/2026-12-05/tick/built.mjs`, `built-360.txt`): rows 46 · 56 · 46 px, the ring at the sheet's own place (21,1235), 175 of 380,160 px differ from the sheet (the play is Tabler's outline, the sheet's was filled); a real slide and a real tap mark fatto, «Annulla» puts each back; the hour still opens and shuts the clock.
- [x] The third sheet (Q-399 (a)): «Ripristina», the origin, «Ripeti nel Piano», the water's steps while saving, the pasto's band tick, a sessione marked fatto without the gym — drawn 5 Dec (`LIFEOS/review/2026-12-05/ghost/index.html`, proposal §14), Q-400…Q-405 open.
- [x] Q-402…Q-406 (a), his «yc» 5 Dec (PAT-15, MOD-15). Places: (a) `entry-acts.ts` (no origin row, no «Ripristina»), `EntryRow.tsx` (the band's tick and the open row's ✓ only when not previsto), `WaterRow.tsx` both boxes (steps `disabled` while `busy`), kit `Box` (`BoxBand.onTick?`, `BoxAct.disabled`) and `PlanBox` (`PlanAction.disabled`), `timing.ts` + `SettingsForm.tsx` (two choices); (b) his answers: W-139, «yc» on the third sheet; (c) off his screen: «Ripristina», the struck look of a past previsto, the setting's «Saltato», a previsto sessione's ✓, a previsto pasto's unlit band tick — each shown gone on the sheet or asked in Q-406. Seen on the local 28 Nov and 4 Dec (`LIFEOS/review/2026-12-05/ghost/built.mjs`, `built-360.txt`, `built-320.txt`): the band and the sessione's row 0 px different from the sheet's photos at 360; the water's keys 86 px, waiting, in place; Pull of 4 Dec previsto, 46 px, no keys row. Not seen: «Annulla» on the water's toast in the run (the toast had gone before the script's tap).
- [x] W-139 (2): a previsto sessione's open box as its scheda of the day — the round drawn 5 Dec, Q-407 (a) by his «407 yc», built 5 Dec (PAT-106). Places: `session-score.ts` (`drawnAsScheda`, `readSessionViews` `minutes`, `sessionTrend`), `session-grown.ts` (the head's value), `gym-control.ts` (`secondsLeft` shared); removes the bare head + bin of a begun sessione with no serie and the `members` strip of one with only warm-ups.
- [ ] The ring in the `/kit` gallery (PAT-94): `box-previsto` with a `railKey`, its photo.
- [x] Q-408 (a), his «your call» 5 Dec (FD-40): vitamin D out of the «coperti» count, a row short of an AI never pessimo. Places: `micros.ts`, `nutrients.ts` `microsOf`, `about.ts`.
- [x] (12 Dec, Q-480 (a), Q-481 (a); proposal §21 — left: «proteine distribuite» with the previsti, more micros W-143 (3)) W-142, W-143 (2)(3): the previsto in the micros and the voti, a limit's look, the legend, the card and its band — the card's study (§11, §17), drawn first.
- [x] (12 Dec; proposal §22) W-155: a caffè's facts under its curve, «ultimo caffè» warn past its hour (kit.css, `compounds.ts` + test); W-11 measured, nothing to build. Q-483 (a): the open voto's number once in the card (kit.css).
- [x] W-164 (his 11 Dec; proposal §18): «Ripeti nel Piano» removed (PAT-15: no keys row; PL-44, ACT-38 removed in the delta). Places: (a) the three doors that drew it — `entry-acts.ts` (`entryActs` gone, `EntryRow.tsx` passes no `acts`), `EntrySheet.tsx`, `Composer.tsx` + `voce/[id]/page.tsx` — and what only they reached: `block-forms.tsx` `fromVoce`, `block-actions.ts` `createBlockFromVoce`, `i18n/plan.ts` `repeat`; (b) his Q-401 word of 5 Dec («per ora lascio»), replaced by his 11 Dec; (c) off his screen: making a blocco from a logged voce in one tap — a blocco is still made from the Piano. Seen 11 Dec at 360 on the local copy of his export (`LIFEOS/review/2026-12-11/w164/`): 9 Dec's pesata shut 46 px, no «Ripeti nel Piano» on the day with its moments open; `/oggi/blocco/nuovo` opens «Nuovo blocco». Not seen on production. With it (PRD-53): the removal left two old sheets ending alike, so a form's refusal line, copied in six forms, is one kit piece, `FormError` (same markup: no screen changes); the cpd baseline 468 → 458.
- [ ] (12 Dec; proposal §23) W-25, Q-181 (a): a pasto's moment «prima di una sessione» (MOD-43, FD-51) — built: `core/food/moment.ts` + test, `score.ts` `fuel`, `judgements` `score` `scale`, `lines-score.ts` + test, Oggi's pasto, the Elenco's saved pasto (`moment-read.ts` + db test, `meal-box.ts`). Q-484 (a), Q-485 (a) by his «yc» 12 Dec. Left: a cibo's moment, the composer's «come sarà», a line on «Come valutiamo».
- [x] (12 Dec; proposal §24; Q-486 (a), Q-487 (a)) W-143 (3), W-151: more micros — vitamina E, K1, colina, zinco (FD-40); the data file of new values and replaced estimates. Places: `micros.ts`, `ranges.ts` (zinc's AR), `nutrients.ts`, `about.ts`, `off.ts`, kit `micro-sky.ts`; `make-foods-fill.py` modes «micros», «near-micros».
- [x] (12 Dec; proposal §26; Q-488 (f)) W-152: the day's close celebrated (VIS-90's exception). Places: (a) the one place a day is closed — `features/day/DayClose.tsx`, its closed row; kit `FestaTile` (new), kit.css; (b) his words: W-152, «mettere tutto quanto?», «ti avevo detto tutte no?», «yc finisci questo»; (c) off his screen: nothing — «Riapri» 80 → 59 px at 360 (named in the question); «Manca qualcosa» as before.
- [ ] `FestaTile` in the `/kit` gallery (PAT-94), its photo.
- [ ] His fill on production («fill foods», BACKLOG «Waiting for you»); then the sky's four columns checked on his day.
