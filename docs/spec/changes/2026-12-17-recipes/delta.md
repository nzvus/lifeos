# Delta — 2026-12-17-recipes

**Final for option (b)** (22 Dec, W-159 slice 0): Q-565 (b), Q-566 (a), Q-567 (a), Q-568 (a), Q-569 (a),
answered 18 Dec; Q-629 (a), Q-630 (a), answered 22 Dec. Merged into the spec when the change is applied,
each row with the slice that builds it (`tasks.md`). No table, no column, no migration
(`archive/2026-12-22-studies/variants.md`).

## ADDED

- **OBJ-88** (`orca/objects.md`; Z4, OBJ-25; MOD-21) | ricetta | one way of making a saved meal: its own
  name, its own whole lines | part (of OBJ-25) | intake | its own catalog key, `parent_id` = the dish | ○ |
  Q-565 (b). The dish's row keeps its lines as its **first way**; each further ricetta is a child row, so no
  row of today moves. WHEN a saved meal has one way THEN its box, its row and its log are as today. WHEN it
  has more THEN its box lists them, down (W-214, a round he sees first), and a voce's `item_id` names the
  way it came from. How far two ricette differ is never imposed (amounts, one food, or all).
- **ATT-169** (`orca/attributes.md`; OBJ-25) | ricette | its ways, the first one included | name |
  Q-565 (b); the look waits for the round.
- **`product.md` §3, a word** (Z1; Q-566 (a)): «ricetta» — «un modo di fare un pasto salvato»; the dish
  stays «pasto salvato». «Variante» and «versione» go under «Not». A pasto's list stays «Ingredienti»,
  a pasto inside it too (Q-630 (a)).
- **FD-02, a sentence** (Z5; Q-567 (a)): the voto of a saved meal with more ways is their mean, weighted by
  how often he logs each, as an ingredient reads its brands.
- **What «Nell'Elenco» does** (Z3; `food/to-library.ts`, Q-263 (a); Q-568 (a), replaces Q-547): it asks once, two
  tiles, «this ricetta» or «a new ricetta» of the same dish; a meal held inside is let go only in the one
  saved. Drawn as photos first.
- **«È una ricetta di…»** (PAT-43's move, as «È una marca di…»; Q-569 (a)): he joins his meals one at a
  time from the box; one «Annulla» puts everything back. No job writes his data.

## MODIFIED

- **MOD-21** (model.md; Z2, OBJ-25): `parentId` means one thing per type, declared in its family
  rules: levels for ingredient › brand › format and for saved meal › ricetta; no type has variants
  (R-333 stands). WHEN a ricetta is read THEN its lines are its own, whole: nothing is inherited
  from the saved meal above it.
- **MOD-01** (model.md; Z2, OBJ-25): the `variants` slot, declared only since 15 Dec, goes: the
  ricetta is a level.
- **PAT-103** (patterns.md; Z3, ATT-147): «+ figlio», its copy name and the offered near parent
  (`kinAddChild`, `kinLinkNear`, `linkNear`, `nearKin`; Q-193 (a)) go (W-159): a meal is put inside
  another from the lines' one search; the «Genitori» and «Figli» rows stay as what holds what.

## REMOVED

- None. MOD-23's kinship by lines and ADR-0065 (a meal inside a meal) are unchanged (Z2, OBJ-25).

## Not added (Q-629 (a))

- No «porzione» saved with a name: a portion is the voce's × n, other amounts are a ricetta, an
  assunzione keeps one dose. Q-383 is closed.
