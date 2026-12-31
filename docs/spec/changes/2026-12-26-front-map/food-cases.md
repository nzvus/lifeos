# What happens when a food thing is changed (W-286 (1))

The table is `food-cases.tsv`: 123 cases, a row each, for the pasto, the ricetta, the rough pasto, the ingrediente, the marca and the confezione.
Every case is judged first against one rule: **a day already eaten never changes its numbers** (MOD-11).
How it was known: the code was opened for all 123; 52 were also run, in a throwaway test kept out of the repo. Nothing was tried on the user's
own data (no export found on this computer) nor on a screen.

The counts are as first read, before any mend: the table's own rows say what is mended.

| Kind | Cases | Right | Differs | Missing | Makes no sense |
|---|---|---|---|---|---|
| pasto | 37 | 20 | 13 | 2 | 2 |
| ricetta | 18 | 5 | 3 | 8 | 2 |
| rough pasto | 14 | 11 | 3 | 0 | 0 |
| ingrediente | 25 | 11 | 11 | 1 | 2 |
| marca | 16 | 4 | 5 | 4 | 3 |
| confezione | 13 | 6 | 2 | 2 | 3 |
| **all** | **123** | **57** | **37** | **17** | **12** |

72 cases have a test today, 51 have none. Size of the mends: 69 none, 36 small, 18 medium.

## The faults, worst first

**Past days change, or data is lost** (IDs of the table)
1. *(mended 31 Dec)* **Two ingredienti joined** (IN-01, IN-02): kcal and the label's numbers stay, but vitamins, kinds, caffeine and water of past days become the other food's. Vitamin C of a day went from 50 to 10.
2. *(mended 31 Dec)* **«È una marca di»** (IN-17): the same, and the new marca is born with 9 numbers only; its vitamins, water, dose and price stay behind on a hidden food. There is no «Annulla».
3. **Past days move by themselves** (IN-23, MA-05, IN-22): a line with no marca reads the mean of today's marche. Adding, eating or archiving a marca moved one past day's vitamin C 5, 10, 50, 70, 10.
4. *(mended 31 Dec)* **An archived ingrediente falls out of its pasti** (IN-09): the pasto shows less, and a tap logs it without that food, unsaid.
5. *(mended 31 Dec)* **«Unisci» on a pasto's own page** (PA-09, PA-10): a pasto joined to one that holds it takes its foods away from it; one with ricette loses its first ricetta. No «Annulla». The Elenco's join does the first right and has «Annulla».
6. *(mended 31 Dec)* **Two marche of two different ingredienti** can be joined (MA-02): a past line then says one food with the other's marca. No «Annulla».
7. *(mended 31 Dec)* **A join drops a choice** (PA-02): two pasti with the same foods but another marca or stato become one, while the box shows two ricette.

**Then, what nobody is told or cannot take back**
8. No way back for an archived ricetta, marca or confezione once the toast is gone (RI-08, RI-09, MA-07, CO-06); a marca given back left its confezioni hidden (MA-08, mended 31 Dec).
9. A join cannot be undone later: no ricetta becomes its own pasto again, no marca its own ingrediente (PA-22, RI-10, MA-09). «Possibili doppioni» had no «Annulla» (IN-05, mended 31 Dec).
10. The plan: an archived pasto stops its repeat in silence (PA-15); its ricetta stays on the calendar but is never written (PA-16); another ricetta eaten does not tick the planned one (PA-31).

## What points at each kind

15 columns and 5 places inside stored text. A join must treat each one. **Bold: not treated today.**

| Kind | Pointed at by |
|---|---|
| any of them | `catalog_items.parent_id`, `based_on_id`; `catalog_values.item_id`, `ref_item_id` (joined into; what a repeat is of); `entry_values.ref_item_id` |
| pasto, ricetta, rough pasto | `entries.item_id`; `catalog_parts.item_id` (its own lines: **left behind**, faults 5), `part_item_id` (held by another, or by a repeat); `cycle_step_items.item_id`; **the numbers set aside on a day** (PA-36) |
| ingrediente | `entry_lines.item_id`; `catalog_parts.part_item_id`; `entries.item_id`; **the dock's pins** (IN-07); **the «not twins» answers** |
| marca | `entry_lines.product_id`; a pasto's line (`defaults.preferredProduct`); **`money_lines.product_id`**, **`receipt_aliases.product_id`** (IN-06; nothing reads these two yet) |
| confezione | `entry_lines.format_id`; `price_observations.format_id`; a pasto's line (`defaults.preferredFormat`) |

## The user's questions, answered

- **Were all the cases studied?** No. Now they are listed; 51 have no test.
- **Joining pasti.** Same foods and amounts: one. Otherwise the second becomes a ricetta of the first, with its days and plans. Right, but for faults 5 and 7. Keep it, and leave one door only.
- **A ricetta inside another pasto or ricetta.** Works, × an amount, never in a circle. Keep.
- **Deleting and archiving.** The first bin deletes what was never used and archives the rest; the second hides it, and the days stay. Keep. What lacks is the way back (8) and a word when a repeat stops (10).
- **History and plans moving.** They follow a join and a turn. What does not follow is the vitamins (1 to 3). Mend: each past line keeps all it showed, as the turn of a rough pasto into an ingrediente does already.
- **Choosing the ricetta while adding.** Today a tap logs the most used one and the others are found only by typing their name. It should be chosen in the row, the most used already on, as marca and confezione are.
- **An ingrediente into a pasto.** Yes, it becomes a rough pasto, but only if it was one before. It should ask the weight of a portion instead of refusing. One with marche stays refused: their labels and prices would have no place.
- **A pasto into an ingrediente.** Only a rough one with a weight. A pasto of foods is refused, rightly: its lines would be lost.
- **Each ricetta a marca?** No. A marca is who makes a thing, with a label; a ricetta is a list of foods.
- **Same foods, same shares: packs of one marca?** No. It is one ricetta, eaten × 1 or × 2. A confezione is a weight that was bought.
- **Price per kg?** Of a ricetta it is worked out from its foods. A rough pasto turned into an ingrediente keeps its cost, per 100 g. No pack is invented.
- **Does history move with a turn?** Yes for a rough pasto and back, with no day changed (tested). A repeat blocks the turn today (RP-09); it should turn too.
- **Days shown apart by ricetta, marca, confezione.** The ricetta's days are known but never asked for (RI-17). Those of a marca or a confezione are not found, though stored (MA-15, CO-12).
- **Two uses in one day.** The mark is only fuller; the opened day lists both but does not name the marca or confezione (PA-37, IN-25).
- **What else?** An archived pack set today's price per kg (CO-04, mended 31 Dec); two joined pasti keep both repeats (PA-32); two equal rough pasti stay two (RP-01).

## Only the user can settle

- **Q1. A value of a food is corrected today. Do the days already eaten change?** (a) No, never; a value that was missing may be filled in *(pick: the day says what it said, and the food fills of W-201 still help)*. (b) Yes, for vitamins and kinds, as today. (c) No, and nothing is filled either. Joins, archives and turns never change a day, whatever the answer.
- **Q2. A pasto cooked at home, wanted as an ingrediente?** (a) A new ingrediente «cooked» made from one ricetta, its cooked weight asked, the pasto left as it is *(pick: nothing is lost)*. (b) Never; put the pasto inside the other one, as today. (c) The pasto itself turns and its foods are forgotten.
- **Q3. Plans.** A pasto is planned and another ricetta of it is eaten: is the plan done? (a) Yes, unless the plan was made on one ricetta *(pick)*. (b) No, as today.
- **Q4. A thing with a repeat is archived.** (a) The repeat stops for every kind, the toast says it, and it starts again if the thing comes back *(pick)*. (b) The repeat goes on for every kind. Today a pasto's stops and an ingrediente's goes on.
- **Looks, to be drawn before they are asked** (W-286 (3), (4)): the ricetta chosen in the add's row; two uses on one day; the calendar of one ricetta, marca or confezione.

## Found while mending, 31 Dec, still open

- «Valore per euro» takes its reference from today's foods, so a past voto can move through it; `readCreatineDoses` ignores the edible share and the marca; an entry's own page reads its vitamins with no choices, unlike the day. All three belong with Q-691 (a).
- An archived food that a pasto holds: a past line with no marca reads the mean of its marche again (read in the code, not tested): Q-691 (a) too.
- «Annulla» on «Possibili doppioni» has no test. A join's undo that moved a pin is refused if the settings changed since. The gallery's Confirm sample still says «Non si può annullare».
- A receipt's marca and the «Sono diversi» answers do not follow a join (IN-06). `mergeItems` on two pasti keeps a path of its own; no screen was found that offers it.
- Before reverting the joins' commits: «Annulla» the joins made since, the old code does not know their `est…` rows.

## Not seen

The user's own data, so how many past days each fault has already touched; any screen; «Ripeti» rotating ricette from a day; two joined repeats at one hour (tried with no hour).
