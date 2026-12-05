# Change 2026-12-04-gym — La palestra (macro session 7)

**Status:** round 1 (the model, gym study §H step 1) proposed 4 Dec; its stop A passed on the
picture (his «yc» 4 Dec on Q-348…Q-351, with Q-140 (a), Q-141 (a) of 30 Nov). Nothing built.
Next: step 2 (the references), then the screen (step 3) after his directions and a usability study.
Branch `gym-model`.
**Zoom:** Z5 (training rules: what a serie holds, the clock) and Z4 (attributes of Serie and
Esercizio). No new object, relationship or action.
**ORCA cells:** attributes ATT-163 zavorra (OBJ-07), ATT-164 lato (OBJ-07), ATT-165 setup
(OBJ-27), ATT-166 tipo (OBJ-27).
**Premises checked:** «a serie can hold a side» — `schema/facts.ts` `training_sets.side`
(left · right), 0 of 1.236 serie set on his 4 Dec export; sides already paired on read —
`core/training/advice.ts` 164, `features/training/session-score.ts` 47, `rests.ts`
`unilateralRests`; «the setup exists» — catalog field `setupS` (3 of 70: 7, 7, 10 s), read in
`core/training/read.ts` 177, used only between sides and in the duration (`rests.ts` 74, 225,
`duration.ts` 105); «a tipo is a text value» — catalog `kind` strength 50, cardio 11,
bodyweight 9, `read.ts` 182 (`v(i.id, "kind")?.text`), so «a tempo» needs no migration;
«no added weight today» — `load_kg` null on all 126 leg-raise serie; «zavorra» grepped in
`src`, `product.md` §3, `orca/attributes.md`: 0, a new word. Counts: `LIFEOS/review/2026-12-04/model/count.py`.

## Reading list (searched 4 Dec, all read)
BACKLOG W-34, W-54, W-101, W-103, R-291, Q-140, Q-141, Q-142, Q-347, Q-348…Q-351; the gym study
`LIFEOS/review/2026-11-30/gym-study/index.html` (§A–§J); the W-103 study
`LIFEOS/review/2026-12-04/w103/`; `domains/training.md` §1–§2; `orca/objects.md` OBJ-05…07, OBJ-27;
schema `training_sets`; `core/training/read.ts`; `engines/training/rests.ts`, `warmups.ts`;
his export `v2/lifeos-2026-12-04-2207.json`.

## Why
His 30 Nov, at the gym (W-34, verbatim, the parts this round answers): «Per gli eserizi un lato
alla volta non c è nessuna opzione… O nemmeno per quelli in cui vanno contati i manubri singoli
ma si eseguono insieme / E quelli a corpo libero? / … Non c'è impostato il tempo di preparazione
di ogni esercizio e non è nemmeno modificabile quindi». His 4 Dec (W-101): «io alzerei di
priorità la palestra». His «yc» 4 Dec on the model page (`LIFEOS/review/2026-12-04/model/`).

## What (round 1, the model — the delta)
A serie of every kind, once: kilos · per dumbbell · body weight with its zavorra · seconds ·
two sides · warm-up · cardio; the setup before every serie. No migration (page block D).

## Not in this change's round 1
The references and the verdict (step 2); the screen (step 3); the alerts (step 4); W-54 (4)(5).
Open facts of his: «Cable lateral raise» one side at a time?; the Alzate laterali's «20/10 totale».

## Round 2 — the references (gym study §H step 2), 4 Dec
Done as a deep-research (his fleet inbox, 4 Dec: a web study uses the deep-research skill):
report `LIFEOS/review/2026-12-04/refs/reports/Gym training reference values.md`, drawn on his
export: `LIFEOS/review/2026-12-04/step2/index.html`. Questions Q-352…Q-356 (BACKLOG session 7).
**Conflict named:** round 1's TR-62 (setup after the pausa, his Q-140 (a)) against the studies
(the setup is inside the measured rest) → Q-355.

## Stop
Round 1: stop A passed (his «yc» on the picture, 4 Dec). Its build waits for the screen's round
(step 3), with whose stop B it is seen. Round 2 (step 2): stop A on its table.

## Round 3 — the usability study (gym study §H step 3), 5 Dec
Page `LIFEOS/review/2026-12-05/usability/index.html`: tasks counted on his 4 Dec export, taps
measured at 360 × 649, the standards (Hevy), three places for the esercizi's row as today's
pieces moved (`options-side.png`). Questions Q-363…Q-365 (BACKLOG session 7). Nothing built;
the screen's build waits for his answers, then stop A on real pieces at 360 × 705, stop B his
rehearsal. Branch `gym-screen`.

## Round 4 — his first session on round K, 5 Dec
His notes at the gym, 11:57–12:40: BACKLOG **W-129** (verbatim, whole, read one by one). It
answers round 1's open fact: the Cable lateral raise is done one side at a time, one serie a side,
alternating (12, 11, 10 at 10 kg) — Q-350 (a) is the build it waits for. Order: the defects first
(the setup, RIR, a tap that hides the clock, the bars, the sides, delete), checked on his next
export; then the serie's verbs; then the looks as rounds; the model items as questions.

