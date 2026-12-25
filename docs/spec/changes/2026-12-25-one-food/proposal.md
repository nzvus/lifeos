# Change 2026-12-25-one-food — a rough food is an ingrediente not kept yet

**Status:** approved by the user on 25 Dec («yc per tutto» on the drawings: Q-685 (a), Q-686 (a)); in build, a slice a pull request.
**Zoom:** Z4 (the food's box, on the day and in the Elenco: FD-92, FD-06, PAT-30, PAT-103, MOD-21, W-56, W-159).
**ORCA cells:** none changed.
**Premises checked:** the study `archive/2026-12-25-one-food.md`, whole: counts, faults F1 to F6, the design's nine points, the tests of each.

## With the user's «yc», the master's change
- The closed box stays short: the empty micros open from the atom's icon; NOVA and Gruppo only once kept in the Elenco; the weight
  stays; «Contesto» stays.
- «Le provenienze» are both: where each NUMBER comes from (label, table, by eye), where the FOOD comes from (plant, animal and the like).
- A name does not bind: a day's food named as a kept pasto stays on its day, offered as one more ricetta, never written over it.
- S1 and S2 as drawn go live when green; a later slice whose look differs goes to the user as pictures first. No migration without a word.

## Decided by Claude in the build (each undone by `git revert` of its commit)
1. The typed line set aside is one value of the entry (`aside`, a text, `entries/aside.ts`): no table changes, no reader counts it.
2. It goes aside only for a food typed by eye (`estimated`), alone on its entry. An old imported line is no estimate: a food joins it.
3. The entry loses the link to the saved meal it came from while foods stand in its place, and has it back with the numbers.
4. The last food taken out brings the rough food back by itself; a tap on the dim tile puts it beside the foods.
5. A typed line put back beside foods, then kept, is still a typed pasto the Elenco shows (as #728 made it). The study wanted it hidden:
   archived, its name would stay taken by a pasto no list shows. 1 case in 32, so it waits for a real one.
6. The dish offered shows its ricette with their kcal; a tap on them does nothing until the tick or the cross. The new one is named
   by the food it adds, else by its day («16 dic»), a number only when the day's three forms are taken.
7. A dish in the archive is not offered: refused, as before.
8. An offer goes when the entry changes under it: its tick would make another food than the one drawn.
9. Numbers put back beside a kept meal's foods, then «Nell'Elenco»: a part of the new ricetta (they were left out, and the toast
   said «è già la ricetta»), or offered as one. Their part takes the day after its name when that name is taken («Panino, 25 dic»).
10. The dim tile keeps the name the numbers were typed under when the whole is renamed: it says which numbers they are.
11. A swipe on a line that cannot be taken out does nothing; before, it took the whole entry off the day.
12. Oggi's weight limit goes from 388 to 389 KB: the offer and the dim tile add 0.9 KB, and main was at 387.3 of 388.
13. A food added on the day carries its line's id, made by the screen (ADR-0070): on a lost answer the app says «Riprova» and the
    second tap stored it twice (seen, 360 and 320). Two fast taps were one already. The search stays open until the answer comes.
    The retry's toast has no «Annulla»: it wrote nothing; the swipe takes the food out.

**Found, not mended:** the same lost answer on a kept pasto in the Elenco («+ ingrediente») can add the food twice: its lines are
rewritten as a set and carry no id. It is seen in the box, one swipe takes it out; it goes with S5, which moves those lines.
