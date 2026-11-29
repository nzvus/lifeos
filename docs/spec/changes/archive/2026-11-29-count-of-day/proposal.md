# The count of the day — proposal

**Zoom:** Z2 (`model.md`: what a signal is and how its level comes from its parts), then
down to Z5 for movement's inputs (`domains/body.md` BD-40, BD-43). No screen, no code.
**ORCA cells:** OBJ-09, OBJ-48 (what they are); new OBJ-80 (kcal mangiate), OBJ-81 (acqua
del giorno), OBJ-82 (bilancio); REL-73…80 with the new relation word «details»; ACT-19;
ATT-25, ATT-80, new ATT-159, ATT-160. All in `delta.md`, none written in `orca/` before his
word.
**Premises checked:** §3.

## Why (the user's words)
- 29 Nov, W-20 (BACKLOG, whole): «È normale pensare che durante la giornata i passi e le
  attività in generale, i consumi, siano incrementali, quindi ci deve essere un modo per
  aggiungerli incrementalmente e anche mostrarli come incrementi… utilizziamo le informazioni
  della frequenza durante la giornata, della distribuzione di questi durante la giornata per
  fare qualcosa, per indurre qualche tipo di informazione, anche dei voti… E i tragitti
  semplicemente magari aggiungono informazioni in più su come quei determinati passi sono
  stati compiuti, determinate parti di quei passi intendo… E poi anche poi le sessioni, la
  palestra, come si inseriscono, quindi è tutta una catena di cose che deve essere ben
  coerente».
- 29 Nov, Q-81: «e il loro utilizzo? nelle statistiche e negli aggregati di contesto?… i
  ragionamenti sulle attività, i tragitti, i consumi, i "segnali" o come li avevamo chiamati.»
- 29 Nov, his «yc» on the review's questions (BACKLOG «Done», Q-82…Q-87): **Q-83 (a)** «a
  count of the day in the model, as tables before any screen, its Italian word his to pick
  then»; **Q-84 (a)** «passi is a reading at an hour (the last is the total, never summed;
  BD-40 holds, no migration), a tragitto and a sessione are spans».
- 29 Nov, a new chat, the whole message: «413 is in auto merge. yc». No question was open:
  read as «go on with the next step of the order» (step 2), Claude's picks taken where a
  pick is cheap; the model itself is his at stop A (rule 1).

- 29 Nov, after the page of tables and the merge of #414 (verbatim, whole): «Mi è molto
  difficile avere il quadro completo con tutte queste informazioni e organizzazioni. Mi
  sarebbe molto più facile visualizzarlo facendomi un esempio di come organizzare il tutto
  visivamente. Quindi questo che si trasforma in questo, che significa questo, questo
  applicato a tutte le cose, o le varie varianti, eccetera. Una roba un po' più grafica,
  ovviamente tenendo conto del fatto che bisogna ancora lavorarci. Io magari ti posso dare
  indicazioni sul da farsi o dare feedback diretto su ogni singola cosa e magari come
  lavorare sulle singole cose, eccetera. Che ne pensi? O dici che è ancora difficile poter
  fare una cosa del genere, dato che magari forse... non lo so, dimmi tu. Comunque per
  quanto riguarda GitHub, avevo reso di nuovo privata la repo, però l'ho resa ripubblica e
  quindi adesso va di nuovo. Ho fatto merge della 414.» **Read as (Claude):** (1) tables
  do not give him the whole; a model is shown as a picture on his own day — this voce
  becomes this level, read by these places, the same for every quantity — each block with
  a letter for his feedback. Done: `LIFEOS/review/2026-11-29/count/picture.html` (blocks
  A–F; a drawing of the idea, said on the page not to be the app's look: design.md rule 1
  «no separate drawings» is about a screen's look, and stands). (2) Stop A is not answered
  by the merge of #414: Q-88…Q-91 stay open, now asked on the picture. (3) Standing, for
  every later model step: a picture on his data before the tables (memory
  `model-as-picture`). (4) CI stopped because the repo was private (Actions' minutes), not
  a payment: public again.

## 1. The reading list (29 Nov) — what was read
**Whole:** both `CLAUDE.md`, `.claude/rules/spec.md`, `features.md`, `design.md`; the
handoff; the review page (12 sections); `product.md`, `model.md`, `domains/body.md`;
`orca/README.md`, `objects.md`, `relationships.md`; `archive/2026-11-28-one-model/tables.md`;
five-places `activity-study.md` and `reframe.md` §12, §14; BACKLOG «Needs your answer», the
head of «Ready», «Done» Q-82…Q-87; code `core/kinds/signals.ts`, `core/energy/day.ts`,
`feet.ts`, `core/movement/routes.ts`, `core/food/portion-day.ts`, `features/day/burn.ts`.
**In part:** `visual.md` (VIS-64, VIS-102, VIS-103), `domains/food.md` (FD-55, FD-61…63,
FD-72), `orca/attributes.md` and `actions.md` (the rows of OBJ-03, 05, 08, 09, 12, 43,
46…48), the distill (§88, §107–§110, §284, §296, §365, §372), `core/energy/read.ts` (the
steps rows), `core/kinds/builtins.ts` (the passi type), `core/engines/hydration` («expected
by now»). The memories: their index lines only.
**Not read:** `core/food/portion.ts`, `portion-read.ts`; the expenditure engine's insides;
the five-places proposal (4 665 lines: its distill instead); the memories' bodies.

## 2. The plan
**The lines it rests on.**
- MOD-01: «a **signal** (caffeina rimasta, scorte, movimento, meteo, luce del giorno) is a
  row too, typed, measured or derived from voci, drawn as a lane beside the rail (VIS-64)».
- MOD-63: «one engine gives, for any time, the **signals** at it… measured in the past,
  projected from the previsti in the future».
- MOD-64: «Every amount has a **budget**: its range on the frame where evidence sets it».
- BD-40: «Readings are never summed; the most reliable wins… never a guess» (PRD-22).
- reframe §12 (his 3 Nov, BODY-31): an activity «**details** the window it sits in, never
  adds to it».
- CLAUDE.md invariant: «totals = parts, computed on read, never stored».
- The review's §5: «The signals list in the code was the first try at this and stopped at
  five names. This finishes it.»

**Options weighed.**
1. *A new thing in the model, the «count», beside the signal.* Two names for a level over
   time (rule «one name per idea»; C5); the lane would then draw two kinds of thing.
2. *Movement only* (Q-83 (b), not taken): the day's card, the band and «al momento» would
   each keep a formula of their own — the «a tentoni» the review names.
3. **Taken: the signal, finished.** One declaration per signal (parts, how it grows, frame,
   budget, projection), four ways of growing and the state; the rule for readings and spans
   is the «reading» way applied to passi. It adds no new form to ORCA, keeps BD-40's «never
   summed», needs no migration, and is the one coherent with MOD-01, MOD-63 and MOD-64 as
   they are written.

**What this change does.** It writes the model line (MOD-65), rewrites BD-40, BD-43, MOD-54
and MOD-63 to it, and adds the ORCA rows. All «Today: not built». **What it builds:
nothing.** Step 3 (movimento) builds the first reader.

## 3. Premises checked (on his 27 Nov export and in the code)
- *«Is it built already?»* `SIGNALS` (`core/kinds/signals.ts`) is read by one test only;
  no function gives a level at an hour; water's «expected by now» is its own formula
  (`core/engines/hydration`), caffeine's its own (FD-61). So: not built, twice half-built.
- *«Passi: one reading a day»* — true: 50 days, 50 readings, never two. 6 have an hour.
  The code takes the first row of the day (`rows.steps.find`): a second reading would be
  ignored today — step 3 changes the reader, with a test.
- *«A tragitto's steps lie inside the reading»* (the review's §6) — true on his two days
  (5 136 in 10 000; 5 005 in 11 000). **False for runs**: 3 of his 4 runs hold more steps
  than the day's reading. Hence R5 and Q-90.
- *«Expected by each hour, from his usual days»* (the review's §5) — **false**: no better
  than a straight line (`tables.md` §5). Dropped; Q-91.
- *«Half of the readings were typed the day after»* (the review's §2: 24) — 23 of those
  were written by the v1 load of 23 Oct, so their typing hour is unknown, not «late».
- *A riga's kcal is per 100, not the amount* — Claude's first count had it wrong (seen
  drawing his 23 Nov: «gnocchi 250 g = 1 883 kcal»); recounted the same day, `tables.md`
  §5 corrected (miss 12–15 points, a line 10–17): the conclusion stands.
- *New words*: «details» (a relation word) — `orca/README.md` has made of · contains ·
  refers to · derived from · moves: no near one; it is BODY-31's own word. «sum · reading ·
  decay · rate · state» — MOD-57 has «reading» for what a *field* means (amount, time…):
  **a clash**; the way of growing is written «by reading» in MOD-65 and the delta says so.
  No Italian word is added (Q-89).

## Not in this change
Any screen, lane, tile or kit piece (steps 3 and 7); any code or migration; the gym; the
day's card; a judgement by the hour beyond water's; Health Connect (BD-44).

## Stop
**Stop A** — his word on `tables.md` (shown as a picture on his 23 Nov,
`LIFEOS/review/2026-11-29/count/picture.html`, and as tables, `…/count/index.html`) and on four questions, Claude's pick first:
- **Q-88** The model: (a) the signal finished, as `tables.md` §1–§4; (b) movement only;
  (c) change a row (say which).
- **Q-89** Its word: (a) no new word — it is the signal the model has since 20 Nov, and on
  a screen a lane is named by its quantity (passi, acqua, kcal); (b) «conto»; (c) another.
- **Q-90** A run or walk with more steps than the day's reading (3 of his 4 runs): (a) the
  day's steps are the larger of the two — three old days change (+75, +395, +5 650); (b)
  the reading always wins; (c) they are added (the phone was not on him).
- **Q-91** Judged by the hour: (a) water only, as today; kcal and passi are drawn by the
  hour and not judged until a replay shows a rule that predicts; (b) a straight line for
  every signal; (c) his usual curve.
There is no stop B: nothing is built or drawn here.

**His word, 29 Nov** (after the picture, the whole message): «yc» — (a) on Q-88, Q-89, Q-90
and Q-91. The delta is merged as written; the change closes.

## Decided by Claude (cheap; undo by writing the other under the line)
- An old reading with no hour stays the day's total and is not placed on the lane; its
  typing hour is never used as its hour (R2; PRD-22). Undo: say «use the typing hour» —
  20 readings would then get one.
- The ORCA rows wait in `delta.md` until stop A, as the one-model change did. Undo: none
  needed.
