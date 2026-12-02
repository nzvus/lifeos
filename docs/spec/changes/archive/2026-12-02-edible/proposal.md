# Proposal — the part of what he weighs that is eaten (W-49)

**His words (2 Dec, inbox, whole):** «Ho un dubbio: le macro che hai messo delle clementine riguardano
quelle sbucciate o quelle non sbucciate? Perché io ovviamente le ho pesate con la buccia, non da
sbucciate.» **His answer:** «Q-232 a» (BACKLOG W-49, Done).

## Reading list (searched 2 Dec)
BACKLOG W-49, Q-230 (withdrawn), Q-232 and its plan; `food.md` FD-01…FD-08 («Values resolve formato ›
marca › ingrediente, field by field»; FD-07 «a food line copies the resolved values»); ADR-0007
(snapshots); ORCA `attributes.md` ATT-118/120 («a number on its tile, changed where it is»); his export
of 30 Nov (Clementine, its marca Lidl, two righe); code: every `per100` read (≈ 60), `choices.ts`,
`kinds.ts` `lineEstimates`, `catalog.ts` readers, `meal.ts`, `copy.ts`, the day's actions,
`meal-box.ts`, `library-data.ts`, `value.ts`, `boxes.tsx`, `features/box/plan.ts`, `core/kinds/catalog.ts`;
USDA SR28 `FOOD_DES.txt` (NDB 09433: «Peel and seeds», 23).

## Plan, as built
1. One pure module, `core/food/edible.ts`: `asWeighed(values, share)` — every amount × share, the price
   (bought with the peel) and NOVA kept; tests «totals = parts» (140 g weighed = 107,8 g eaten).
2. Two doors, not twenty: each `FoodChoice` carries `edible` (marca over cibo, FD-01) and every place that
   multiplies grams by values reads `weighed(c)`; micros and compounds go through the one
   `lineEstimates` (its copies in `meal-box.ts` and `value.ts` removed: one merge).
3. The catalog keeps values per 100 g eaten (what labels and USDA say; what the box shows and edits):
   the cibo's box draws per 100 g eaten, its voto as weighed («valore per euro»: the price is per gram
   bought).
4. The share a field of cibo and marca (registry, ORCA ATT-161, ATT-162), a tile typed in place.
5. His data: `scripts/edible-share.ts` (`npm run edible:share`), dry run on the export, `--write` by him.

Decided by Claude (cheap, git undoes it): `per100` stays «eaten» and the share is applied at the line
(not baked into the choice), because the box and the form show and save `per100` — baked in, a typed
value would be saved scaled.
