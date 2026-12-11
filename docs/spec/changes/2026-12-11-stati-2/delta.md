# Delta — 2026-12-11-stati-2

## MODIFIED
- **PAT-113** (patterns.md §3; Z3) **A stato tile, one look everywhere** — the same tile in
  **two** places, under marche · confezioni (PlanBox's `stati` slot, PAT-108): on a riga a pick,
  one per group, a tap saves with no toast and a second tap undoes it; on a cibo's box in the
  Elenco a lens, one stato at a time, the micro columns and macros then shown after it, a factor
  or his own resistant share held to type it. **A pasto has no stato of its own:** WHEN a pasto
  is kept or warmed THEN it is picked on each riga's own row (conservazione once that riga is
  cooked, riscaldamento once it is kept: FD-96's chain), on Oggi and in the Elenco; the pasto's
  box draws no stati row. The rest of PAT-113 (the three marks, `tileTouches`, the gallery
  compare) unchanged. [his W-102, 6 Dec: «non ha senso che i pasti abbiano degli stati
  generali… possiamo togliere quelli generali dai pasti»; replaces the third place of 4 Dec —
  W-88 (3), W-94, Q-343 (a), Q-412 (a)] Today: built (`features/box/stati-row.ts`; test
  `stati-row.test.ts` «keeping and warming are a riga's»).
- **MOD-23** (model.md §3; Z2) **Kinship of pasti** — its WHEN of letting go gains the archive:
  «WHEN a child's food is set under what a stored parent brings, or taken out, or the parent
  pasto is deleted **or archived** THEN that parent is let go: its line leaves the child and its
  foods × k become the child's own, in the parent's place and order, the totals unchanged.» And:
  WHEN a stored parent was archived before this rule THEN it is let go at the first change of
  one of its righe in the child (a quantity, a marca, a stato, taking it out), in the same
  write; a refused change writes nothing. «Ripristina» brings the pasto back, not the link (the
  «Genitori» row offers it again, Q-193 (a)). [Q-447 (a), his «yc» of 11 Dec; his W-141, 6 Dec:
  «i fiocchi d'avena non riesco a selezionare lessati… non riesco proprio a eliminarlo»] Today:
  built (`core/catalog/family.ts` `letGo`, `core/food/recipes.ts` `ownLines`, `core/verbs`
  `archive`; tests `preset.db.test.ts`, `verbs.db.test.ts`).

## REMOVED
- PAT-113's third place, «on a pasto's box the keeping row» (`keepingAll`, `keepingKeys`,
  `keepingOn`, `keepingNext`, `keepTakes` in `core/food/states.ts`; `keepingTiles`, `keepingTap`,
  `useStatiRows().keeping`; `keepingVoti`, `keepVotiOf`; `pastoKeepVoti`; `keepLines`; kit
  `MealBox` `stati`; the words `first`, `onLines`; the gallery's two samples).
