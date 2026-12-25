# Delta — 2026-12-17-recipes

**Final for option (b)** (22 Dec, W-159 slice 0): Q-565 (b), Q-566 (a), Q-567 (a), Q-568 (a), Q-569 (a),
answered 18 Dec; Q-629 (a), Q-630 (a), Q-644 (a), Q-646 (a), answered 22 Dec. **Merged into the spec 23 Dec, as built:**
OBJ-88, ATT-169, REL-81, REL-82, the word «ricetta», FD-02, MOD-21, MOD-01, MOD-23, PAT-103. **Not built, not in the
spec:** the two marked «left» below (`tasks.md` 2b, 4b). No table, no column, no migration
(`archive/2026-12-22-studies/variants.md`).

## ADDED

- **OBJ-88** (`orca/objects.md`; Z4, OBJ-25; MOD-21) | ricetta | one way of making a saved meal: its own
  name, its own whole lines | object, as a marca | intake | `recipe_way`, `parent_id` = the dish | ◐ |
  Q-565 (b). The dish's row keeps its lines as its **first way**; each further ricetta is a child row, so no
  row of today moves. WHEN a saved meal has one way THEN its box, its row and its log are as today. WHEN it
  has more THEN its box has them in the marche's own row of chips (PAT-103; a list down refused 22 Dec), and a voce's `item_id` names the
  way it came from. How far two ricette differ is never imposed (amounts, one food, or all).
- **ATT-169** (`orca/attributes.md`; OBJ-25) | ricette | its ways, the first one included | composition |
  Q-565 (b); drawn as the row of chips of Q-646 (a). It takes ATT-147's place («genitori · figli», removed).
- **`product.md` §3, a word** (Z1; Q-566 (a)): «ricetta» — «un modo di fare un pasto salvato»; the dish
  stays «pasto salvato». «Variante» goes under «Not» («versione» stays free: «Versione della formula» is
  the kit's own word). A pasto's list stays «Ingredienti»,
  a pasto inside it too (Q-630 (a)).
- **FD-02, a sentence** (Z5; Q-567 (a)): the voto of a saved meal with more ways is their mean, weighted by
  how often he logs each, as an ingredient reads its brands; its kcal, macros, micros and price the same.
- **Built 24 Dec, look not yet approved: what «Nell'Elenco» does** (Z3; `food/to-library.ts`, Q-263 (a); Q-568 (a), replaces Q-547): it asks once, two
  tiles, «this ricetta» or «a new ricetta» of the same dish; a meal held inside is let go only in the one
  saved.
- **Built 24 Dec, look not yet approved: «È una ricetta di…»** (PAT-43's move, as «È una marca di…»; Q-569 (a)): he joins his meals one at a
  time from the box; one «Annulla» puts everything back. No job writes his data.

## MODIFIED

- **MOD-21** (model.md; Z2, OBJ-25): `parentId` means one thing per type, declared in its family
  rules: levels for ingredient › brand › format and for saved meal › ricetta; no type has variants
  (R-333 stands). WHEN a ricetta is read THEN its lines are its own, whole: nothing is inherited
  from the saved meal above it.
- **MOD-01** (model.md; Z2, OBJ-25): the ricetta is a level; the `variants` slot, declared only since
  15 Dec, has no use left and goes from the code (`tasks.md` 6b).
- **PAT-103** (patterns.md; Z3, ATT-147): «+ figlio», its copy name and the offered near parent
  (`kinAddChild`, `kinLinkNear`, `linkNear`, `nearKin`; Q-193 (a)) go (W-159): a meal is put inside
  another from the lines' one search, and is one line there (Q-644 (a): to change one food of it, that meal is
  changed). The two rows of what holds what are gone too. A pasto's ricette are its row of chips, «+» first.

## REMOVED

- **ATT-147** (OBJ-25), with the two rows that drew it. In MOD-23 the kinship found from the foods and the near
  parent offered (Q-193 (a)) go too; a meal inside a meal by its line (ADR-0065) is unchanged.

## Not added (Q-629 (a))

- No «porzione» saved with a name: a portion is the voce's × n, other amounts are a ricetta, an
  assunzione keeps one dose. Q-383 is closed.
