# Delta — the kit shell

From stop A: his picks of 28 Nov took (a) on Q-66 and Q-72 (proposal «His word on stop A»).
Each row cites its zoom; no ORCA row changes.

## ADDED

- **PAT-108** (patterns.md §3, Z3) **The shell: a slot is its instrument's approved piece**
  (his §369 «prendere gli stili che usiamo tuttora… copiare da lì»; Q-66 (a), 28 Nov). A Box's
  slot is handed to `PlanBox` as data in the shape of its instrument (VIS-102), and `PlanBox`
  draws it with the one piece he approved for that instrument, unchanged, in the zone PAT-102
  and PAT-105 give it: bar → the misure cell, for kcal the `Nutrients` kcal row; skyline →
  the head's chip and `CriteriaTiles`; parts → the bars cut by member with the members' table,
  an activity's `Cube`, the kin rows; cells · line · fan · band · tank → the `Andamento`
  panel of that name; rail → the Box's rail and its clock; ghost → the balance on the kcal
  row, the cube's last time; rows → the members' table; a word that is a choice or a number →
  a `FactRow` tile. A thing's own bands above its actions are data too, each one kit piece's
  props: its kin (`KinRows`), a barcode asked (`BarcodeBand`), values stepped one by one (an
  `ActionRow` of steppers), a note (`InfoTile`); their state (a camera, a timer, a server
  call) stays in the feature. A type or a place gives only data: no caller places a drawing
  in a Box.
  A type's box hands all of it through one door, `planBox`, by slot key (Q-75 (a), 28 Nov).
  WHEN a piece is handed under a key, or in a shape, that the type's list does not hold THEN
  `planBox` refuses it; WHEN a line of that list is not a level-1 row of the type drawn with
  its instrument THEN it is in `box-baseline.json`, which only shrinks (PRD-31); WHEN a
  piece moves under the shell THEN its boxes are photographed before and after and must be
  equal pixel by pixel. A new look is never part of it (PRD-30).

## MODIFIED

- **FD-55** (domains/food.md §6, Z5) — adds (Q-73 (a), 28 Nov): a ruolo's pasti are one part
  on the screen too — the chevrons of a pasto's macros are its ruolo's, as «porzione» is; its
  kcal tile has no verdict until the band on top says whose it is (W-17; his «yc», 28 Nov). Changes (Q-74 (a)): the centre is kept within **0,75**–1,5 × u × T (was 0,5). «Today»:
  the ranges and the ruolo in the chevrons built; a pasto's kcal on its ranges and against
  its share of the spend (Q-72 (a)) is not drawn in its box (rejected 28 Nov): it waits for
  the band on top, with the day's card (W-17).
- **VIS-111** (visual.md §13, Z3) — adds: its check (`measureConformity`: text outside a
  tile, a tile row narrower than its parent) also runs on the `/kit` gallery at 390 and 320,
  with its own baseline that only shrinks (W-12).

## REMOVED
