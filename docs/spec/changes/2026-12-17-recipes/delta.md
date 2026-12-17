# Delta — 2026-12-17-recipes

**Drafts only, for option (b) of Q-565**: nothing here is merged before his pick; under (a) only
the last row stays, under (c) the rows are rewritten. New IDs take the next free number when the
delta is made final.

## ADDED

- **«new OBJ ricetta»** (`orca/objects.md`; Z4, OBJ-25): one way of making a saved meal — its own
  name, its own lines. WHEN a saved meal has one ricetta THEN its box, its row and its log are as
  today. WHEN it has more THEN its box shows them as one row of choices and a voce names the one
  it came from.
- **`product.md` §3, a word** (Z1; Q-566): «ricetta» — «un modo di fare un pasto salvato».

## MODIFIED

- **MOD-21** (model.md; Z2, OBJ-25): `parentId` means one thing per type, declared in its family
  rules: levels for ingredient › brand › format and for saved meal › ricetta; no type has variants
  (R-333 stands). WHEN a ricetta is read THEN its lines are its own, whole: nothing is inherited
  from the saved meal above it.
- **MOD-01** (model.md; Z2, OBJ-25): the `variants` slot, declared only since 15 Dec, goes: the
  ricetta is a level.
- **PAT-103** (patterns.md; Z3, ATT-147): «+ figlio» and its copy name go (W-159): a meal is put
  inside another from the lines' one search; the «Genitori» and «Figli» rows stay as what holds
  what.

## REMOVED

- None. MOD-23 and ADR-0065 (a meal inside a meal) are unchanged (Z2, OBJ-25).
