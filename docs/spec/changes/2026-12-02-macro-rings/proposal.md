# The macro rings — W-46's build (2 Dec)

**Zoom:** Z4 (a piece: the four macros at a glance) in Z3 places (the day's card level 0, the
band at the top; next the food boxes).
**ORCA cells:** ATT-04 (macro · amount · reach · bar · fascia) — its drawing at level 0 becomes the
ring tile; no new attribute, action or object.
**Premises checked:** below, §2.

## Why (the user's words)
Q-208, his 2 Dec (whole in BACKLOG W-46): «gli anelli in fila non sono male, però vorrei una tile
per ognuno… quattro tile quadrate e poi sotto a ognuna tile più sottili per i range… questa deve
avere anche le feature di selezione… la versione più minimal che appare quando si va in basso nella
timeline della scheda del giorno deve essere una semplice bar con tutte e quattro le macro, ognuna
partizionata e i loro range proporzionati al loro contributo sulle calorie… una bella animazione di
trasformazione sia estensione che minimizzazione da questi quattro anelli alle quattro barre».
Q-209, his 2 Dec: the icon large and translucent behind the number, the kit's number, the parts
clearer — round 5b; then his «yc» on Q-209 (a): «as drawn — then the build in a new chat».
A bare «yc» opened this chat: the handoff's next step, the build (memory yc-with-no-question-open).

## 1. Reading list (read)
Handoff `## Next step` 1; BACKLOG W-46 whole (Q-196…Q-209); `w46r5/scratch2.diff` (`RingTiles`,
the approved code) and `rings-crop2.png`; `.claude/rules/design.md` (3, 6), `kit.md`; VIS-50,
VIS-52, VIS-90; kit `Nutrients.tsx` (`NutrientsL0`, the box's inline cells), `nutrient-rows.ts`
(`nutrientsL1` segs, `KINDS`, `shade`, `heatLevel`, `KCAL_PER_G`), `PartsBand.tsx`, `DayHero.tsx`;
`day-page.tsx` (level 0 `macros`, the band's `dayByMeal`); `e2e/kit.spec.ts`.

## 2. Premises checked
- The day's level 0 draws `NutrientsL0` (`day-page.tsx` `macros:`), the gallery's DayHero
  sample too; nothing else does (grep) — so the rings replace it whole, and it is deleted.
- The band (`PartsBand.tsx`) drew `Nutrients inline` with `dayByMeal`'s foods = the pasti and
  lit the pasto nearest the top (`data-part`): the pasti are already the day's selection.
- The food boxes draw the macros as `Nutrients inline` cells with the kcal, «micro» and «sale»
  cells beside them, picked and edited on a hold (`Nutrients.tsx` `MisuraCell`): the rings in a
  box sit among cells no round has drawn.

## 3. Plan (Claude's pick)
1. Kit `MacroRings` from round 5b's `RingTiles`, the geometry pure in `macro-rings.ts` (tested,
   VIS-50, VIS-52); one change from the scratch: the number's colour is its zone's (`heatLevel`,
   VIS-52 «the tip in its zone's colour»), where the scratch painted every miss «fair».
2. The day's card level 0: `MacroRings` (kinds), in place of `NutrientsL0`.
3. The band: `MacroBar` — the four joined, each slot its kcal wide (grams × kcal/g, one px = the
   same kcal everywhere), the pasti its parts, the one in view lit, the ranges under it on the same
   scale, the numbers under in four equal columns (a slot can be 6 px: fibre); the kcal stays
   in the lead (`DayHeroLead`), said once (rule 03). It unrolls from four rings as the band comes
   and rolls back as it goes, 0,5 s (VIS-90), at once under reduced motion.
4. **Stop:** the boxes. Where the four rings sit beside a box's kcal, micro and sale cells, and
   how a hold edits a number in a ring, was never drawn: a photo of a box first (design.md 3).

## Decided by Claude (cheap; undo by writing the other under the line)
- Numbers under the band's bar in equal columns, not under each slot (fibre's slot is ~6 px at 360).
- The planned grams a lighter part after the eaten ones (the ring's hatch, VIS-50).
- *«ap yc», 2 Dec:* the band refused → round 6 drawn as scratch (A, B, C), Q-210 with B as the pick;
  nothing built on it. The rings' range row dropped where no macro has a range (an empty tile, rule 04;
  undo: revert the `ranged` lines in `MacroRings.tsx`). Gallery photos «banda» taken from CI's run.
- *Build of rounds 7b and 9, 2 Dec:* `MacroBar` its own file, `useMisuraHold` shared by a cell and
  a ring (the copy jscpd found); `DayHeroLead` derives the kcal tile from `NutrientsData` (the day
  page stays at 800 lines); the gallery's band shows its head (frame 84 px). The bar's parts are
  HTML pieces over the rings' SVG morph, which fades out over its last third (undo: the old
  SVG-only `MacroBar` in git).
