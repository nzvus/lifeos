# Change 2026-12-11-stati-2 — the stati, round 2 (macro session 3)

**Status:** slice 1 built (the pasto's keeping row gone); D1 and the study next. Branch `stati-2`.
**Zoom:** Z3 (PAT-113: a stato tile's places) now; Z2 (FD-96's model: which cibi take which
stati, the start as bought, his own stati) with the study.
**ORCA cells:** none now (a stato is a number of a riga, FD-96; no row of `orca/` names the
keeping row — grep «keeping», «stat» in `orca/`: only ATT-140, a voce's stato); the study names
its own (the start as bought as an attribute of OBJ cibo, a stato of his own).
**Premises checked:**
- «the pasto's keeping row is built on Oggi and in the Elenco» — seen 11 Dec, local copy of his
  10 Dec export, 360: «Purè e Ragù» (30 Nov) `k-zones > In frigo[dim] | Scaldato`; «Merluzzo al
  sugo» in the Elenco `k-zones > Scaldato` (`LIFEOS/review/2026-12-11/stati-2/keep-before.txt`).
- «keeping and warming are picked riga by riga, where a riga's own row already holds them»
  (W-102's «Read as») — `features/box/stati-row.ts` `statiTiles` (`offered`); seen on Patate in
  «Purè e Ragù»: at rest «Lessato · Al forno · Fritto · Alla griglia»; Lessato on → «In frigo»
  joins; In frigo on → «Scaldato» joins (`riga.mjs`, picks put back).
- **D2's premise does not hold on a riga** (W-141 (c), 6 Dec: «a dead tile… his "non mi dice che
  posso scaldarlo"», read from the code, not seen): a riga's row shows only what the pick allows
  (`statiTiles`: `on.includes(o.key) || offered(…)`), so «Scaldato» is never drawn on Fiocchi
  d'avena there. It is drawn only on the cibo's own box in the Elenco, a lens («every stato of
  its gruppo… the chain is a riga's», stato §26). Counted on his 10 Dec export with the app's
  `statiFor` and `allowed` (114 live cibi, 34 offered some stato): hiding the stati no pick can
  reach takes «Scaldato» off 23 of them (Fiocchi d'avena, Oats, Crusca; every raw veg, fruit,
  meat, fish and egg) and nothing else. His words ask the opposite — to be able to warm and cool
  the porridge. So D2 is not a defect to hide: it is M1 (Q-416 (a): a conservazione offered to
  every cooked cibo, «nessun dato» where no study has a number), which makes «Scaldato»
  reachable. Tried and undone on 11 Dec (not committed).
- «a genitore's riga in the Elenco gets no row of stati or marche» (W-141 (d)) —
  `features/library/MealIngredients.tsx` `brandChoice`: `l.parents.length > 0` returns nothing.

## Why (his words)
- W-102, his inbox 6 Dec: «non ha senso che i pasti abbiano degli stati generali. Anche gli
  stati "riscaldato" e "in frigo" devono essere singoli degli ingredienti… Quindi possiamo
  togliere quelli generali dai pasti, però quelli degli ingredienti dei pasti vanno mantenuti
  ovviamente e vanno aggiunti anche altrove.»
- W-141, 5–9 Dec (whole in BACKLOG, session 3): «i fiocchi d'avena non riesco a selezionare
  lessati… nel porridge»; «Con quale criterio vengono selezionati alimenti, cibi e pasti per cui
  mettere gli stati o no?»; «dovremmo poter anche aggiungere degli stati custom con dei fattori
  custom»; «io cucino il porridge al microonde»; «scrivere i grammi dei pasti»; «molti dei
  fattori sono configurati male… vitamina C».

## What
1. **The pasto's keeping row goes** (W-102), on Oggi and in the Elenco; its later words win over
   W-88 (3), W-94, Q-343 (a), Q-412 (a). What he gives up, named: one tap for the whole pasto
   becomes one tap per riga.
2. **D1**: a genitore's riga in the Elenco — a small look, drawn first (his word).
3. **The study** (M1–M9 of W-141): `states.ts` against sources (`deep-research` for the
   microwave, cooling and freezing, the vitamin C a boil takes), the table every cibo × gruppo ×
   start × stati × source, then its questions.

## Not in this change
Water from food in the day's water, satiety and hydration as day signals (W-72 (3)–(5): session
6); the «cos'è» tile's defect (W-131: session 12, a kit fix); a barcode's categories as the
start's source (leftover (i): session 4).

## Stop
A: his word on D1's look and on the study's questions. B: the photos of each build after it.
