# One model — proposal

**Zoom:** Z2 → Z4 → Z5 and back (the measures layer of `model.md`, the ORCA tables, the rules
of `domains/`). No Z3: nothing is drawn in this change.
**ORCA cells:** `orca/attributes` — the References of every measured row (ranges for every
object, as the day's); `orca/relationships` — «derived from» between voci (a sessione ↔ a
pasto ↔ the day); the context rows (OBJ-79's contesto, MOD-63's signals). The exact rows are
named at stop A.

## Why (the user's words)
- **27 Nov (five-places §369):** «perché non mettere anche una barra per le calorie con i
  consumi e anche gli stessi range per il pasto? Sarebbe utile fare la stessa cosa anche per la
  giornata… Anche per i pasti puoi mettere i range che poi determinano i voti, mettendo range
  decenti per quella porzione».
- **27 Nov, on Q-67 (§371):** «un misto tra uno e due. Dipende anche molto dal tipo di
  contesto… I range devono essere un riflesso per i pasti dei loro voti. I voti devono contare
  molto del contesto: di quello che hai assunto, di quello che hai consumato nella giornata, di
  quello che hai fatto prima, se hai fatto palestra, se hai fatto altre attività, se hai
  mangiato prima qualcos'altro… se hai sbagliato con un pasto prima, il pasto dopo che aggiusta
  le macro non deve essere valutato di nuovo male… andrebbe applicato a molte più altre cose».
- **27 Nov (§372):** «stai di nuovo… andando nello specifico… Io ti ho detto questa cosa come
  contesto per riformalizzare meglio tutto e non andare a caso… anche i macros dovrebbero avere
  il loro range anche per i pasti… così… possiamo fare identica la scheda del giorno addensando
  e sovrapponendo anche più dati di consumo… Certe informazioni devono essere separate. Una
  tile nella timeline della palestra e una del pasto devono mostrare cose diverse, però molto
  correlate e dipendenti, che si influenzano a vicenda, indipendentemente dalla temporalità. La
  giornata deve riflettere tutto questo e anche di più. Ovviamente vale anche questo per i
  micronutrienti. È fondamentale guardare più a fondo le tabelle che ti ho già confermato e
  iniziare da quelle.»
- **28 Nov:** «i want you to guide me… try to understand what it would really mean for the big
  picture». The whole of what came before: `archive/2026-11-14-five-places/distill.md`
  («What stands»: his twelve rules, the approved pieces, the open work); his exact words at
  the § it cites in that folder's `proposal.md`.

## What
- One tables round (ADR-0064), from the ORCA rows he confirmed: for every measured thing —
  what it is judged against at each frame (own · day · session · period), so a pasto, a
  sessione and the day carry ranges for kcal, macros and micros the same way; which voci move
  each other's ranges and voti, whatever their order in time; what the context adds; what is
  shared by every object and what stays its own.
- Claude's proposal «judge the move, not the plate» (five-places §371) is one input, not
  decided: it is weighed against the tables.
- Each claim counted on his export.

## Plan (28 Nov) — reading list, what it rests on, the stop
**Read whole:** `archive/2026-11-14-five-places/distill.md`; that proposal's §369–§372;
`model.md`; `orca/` objects, attributes, relationships, README; `domains/food.md`;
`voti-study.md`, `activity-study.md`, `standards-study.md`, `andamento.md`; `core/food/score.ts`,
`core/engines/judgements/registry.ts`, `core/engines/targets/{ranges,slots}.ts`,
`features/day/day-score.ts`. **Read at the lines cited:** `domains/body.md` BD-02, BD-03,
BD-30…32, BD-53; `domains/training.md` TR-32, TR-33, TR-50; `features/day/score.ts`
(`mealWhen`, `mealScore`, `foodScore`); `product.md` PRD-20…25. **Not read this round:**
`patterns.md`, `visual.md`, `bars-study.md` §21–§22 (nothing is drawn here), `plan.md`,
`data.md`. His export of 27 Nov, counted by two scripts (`LIFEOS/review/2026-11-28/one-model/`).

**It rests on:** MOD-61 «a whole's voto from its parts» (its mirror is the proposal); MOD-43
«each part declares what it is judged against… context» (so context is a named reference,
never inside the number: PRD-21); MOD-51 «the median of his last 8 uses in the same context»
(the usual share); MOD-56's frames own · day · session · period (the constant voto and the
day's one); FD-35 «a meal gets fasce only where evidence is per meal»; BD-31 «targets do not
follow the day» (Q-71).

**The tables and their conflicts:** `tables.md`. **Stop A:** his picks on Q-69, Q-70, Q-71
(BACKLOG); then the delta (task 4).

## His word on stop A (28 Nov)
- **28 Nov, on Q-69, Q-70, Q-71 (verbatim):** «yc». So (a) on the three: one rule for every
  measure, a part judged on its share of its whole's range, «porzione» 14 % in a pasto's voto;
  the day's judgement reads the whole day, before and after, fatto and previsto, live; the kcal
  target stays the week's (BD-31), a sessione moves protein and carbs. The numbers of the rule
  (0,5–1,5 × the usual share, ±15 % and ±40 %, the fallback) are Claude's, logged in BACKLOG
  «Decided by Claude» with their undo. The rule: `delta.md` (MOD-64, FD-55).

## The effect on his data (28 Nov, task 5)
The new criterion replayed on his export of 27 Nov with the app's own readers (his export
loaded in a test database; script and rows in `LIFEOS/review/2026-11-28/one-model/`:
`replay.local.test.ts.txt`, `replay.json`, `replay-read.py`). «Before» = the same voto without
«porzione» (on Oggi «adatto al piano» never counted; «momento» counted on a few pasti and is
not in «before»); «valore» left out on both sides.
- 360 pasti fatti on 57 days; 323 on a day with a target, all with a porzione (303 from his
  learnt share, 20 from an equal part); 86 have no voto at all (too few nutrients known).
- The 274 with a voto: mean 53,4 → 54,0; half change by −3…+4 points, the extremes −10 and
  +14; 95 move 5 points or more (58 up, 37 down). Bands: 39 go from ≥ 70 to 40–69, 13 from
  40–69 to ≥ 70, 4 under 40, 3 out of it.
- «Porzione» itself, on 169 ruolo groups: median 51 (quartiles 40–67); 38 at ≥ 70, 109 at
  40–69, 22 under 40. The range was moved by the day's other pasti in 167, by the protein
  floor in 54, by the hour of bed in 14, by a sessione after in 7 and before in 4.
- **What to know:** in 75 of the 161 groups with a learnt share the centre sits at the floor
  (half his usual share): his days end over the kcal target (`tables.md` §4.4), so the later
  pasti read as large. The criterion says what the day's bar already says; its 14 % keeps it
  from deciding a voto alone. If it reads too hard on Oggi: the floor (0,5) is one number in
  `core/food/portion.ts`.
- Not changed: the kcal bar of a pasto (it still ends at the day's target; drawing its zones is
  the kit shell's, BACKLOG group 2). The macro chevrons of a pasto on Oggi now read FD-55's
  ranges, the same the voto uses.

## Closed (28 Nov)
- **28 Nov, on the report of task 5 (verbatim):** «yc». Read as: the word «porzione» stays
  (his §369; «quota» was the other), the floor stays 0,5, the change closes. Task 6 done: the
  delta merged, this folder archived. Open work it leaves: BACKLOG «Ready» 1b (the other
  budgets) and group 2 (the kcal zones on a pasto's bar).

## Not in this change
- Any tile, box or page (the kit shell and the types are the backlog's groups 2–5).
- Deleting the obsolete pages (Q-59).

## Stop
- **Stop A:** the tables and their conflicts, his word, before any rule is written in the delta.
- No stop B: nothing is drawn here.
