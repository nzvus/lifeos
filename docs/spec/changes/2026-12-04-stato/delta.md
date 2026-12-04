# Delta — 2026-12-04-stato (written after his answers to Q-303, Q-304)

Nothing yet: the requirements (a new FD for the stato, FD-09 and FD-95 modified, a PAT for the info
tiles) are written once he has answered.

## ADDED (Q-304 (a), Q-316 (a); his «yc», 4 Dec)
- **PAT (info texts)** Every thing the code declares — a tipo, a voce, a gruppo, a nutrient, a stato, an
  esercizio value, a choice, a field — has one «cos'è · cosa tocca» text, said once in `i18n/about.ts`
  (the voto criteria in `judgements.ts`), sourced; `touches` names only what the code reads. A test lists
  every declared thing; one with no text stands in a baseline that only shrinks. Its tile: W-51's round.

## ADDED (Q-303 (a), Q-328 (a), Q-332 (a); built 4 Dec, proposal §20–§21)
- **FD-96** (domains/food.md; Z2; MOD-12, FD-09, ADR-0007) **A riga's stati, «come comprato → come
  mangiato».** A stato belongs to one group, in his order: preparazione (the parte edibile, FD-09's
  share) → cottura (lessato, al vapore, al forno, in padella, fritto, alla griglia) → conservazione
  (in frigo, in freezer) → riscaldamento (scaldato); one per group. WHEN a pick has a cottura on a
  cibo bought cooked, a conservazione with no cooked food, or scaldato after a cottura with no
  conservazione THEN it is refused. A cottura keeps each micro by USDA R6's median for the cibo's
  gruppo, or the cibo's own factor («stato.<key>.<micro>», sourced) when it has one; its water by
  CREA Tabella C. A conservazione moves a share of the starch (carbs − sugars; none without sugars)
  to the fibre, −2 kcal a gram (EU 1169/2011 Annex XIV): tubers 4.3 % in frigo; grains_refined
  5.0 % in frigo, 7.9 % in freezer; scaldato after it keeps 35 % of the gain on tubers. WHEN he picks
  stati on a riga THEN its snapshot is its values as eaten after them, and each stato is a number of
  the riga («stato.<key>» = 1; the parte edibile its share, 100 when off); what is read from its cibo
  (micros) applies the same stati. A riga with none was logged before them: the share applies.
  [W-70, W-86, W-90, Q-332 (a)]

## MODIFIED
- **FD-95** (one-collection delta line 37; Z2) **folded into FD-96** (Q-331 (a), his W-90): no cooked
  copy of a confezione, no `cooked.*` values; a cibo's measured cooked values became its own
  factors for its cottura (stato proposal §18, migration 0014).
