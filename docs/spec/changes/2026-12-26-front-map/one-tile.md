# One way for every tile (the study of 27 Dec 2026; W-273, W-214, W-216)

**Status:** the user picked on 27 Dec: way A, with laws 2, 3, 7 and 9 changed as written below, «per ilr resto yc». Nothing is built; the steps start after Thu 31 Dec, 15:00. The page (`from-lifeos/one-tile/index.html`) shows the pick before that change and is not drawn again. It adds to `kinds.md` what that law does not say: the icon, what shows during a hold, the tile with a job of its own.

## The user's words
27 Dec, whole: «mi è venuto in mente, ti ricordi quella cosa che ti dissi che tutte le tile, anche tutte quelle testuali, tendenzialmente le preferirei con icone o disegni, quello che è, tutte quante, e poi quando le tocchi si estendono sul posto, fanno le loro azioni, quello che è, ma si estendono anche, certo, ci sono un po' di problemi di conflitti. Avevamo fatto tutto questo già per le chip degli stati, degli alimenti, dei cibi. Quello è un buon esempio perché tutte quante hanno tante azioni di cui abbiamo gestito per bene i conflitti, anche i ritardi, le cose. E questa cosa va unificata in tutto il codice di tutte le tile. Così come anche il design di determinate azioni, perché sebbene ti dissi di unificarlo, non è tuttora fatto. Per esempio mi viene in mente che nelle marche degli alimenti, anzi delle confezioni, puoi modificare prezzo e peso, però la modifica avviene diversamente, cioè uno tieni premuto e si vede l'animazione della barra che si carica e fai. Nell'altro semplicemente il contorno, insomma è un po' strano. Mi rendo conto che forse per tile piccole si dovrebbe fare una cosa diversa, non lo so, però boh, non so, va pensata questa roba, però per ora va bene.»

Before it: «dovrebbero avere type di icona, non di testo» (9 Dec) · «va capito al volo cosa fanno se le tocco» (5 Dec) · «alle volte […] il contorno si illumina, altre volte no» (23 Dec) · «tocchi, la stessa si estende, non è che se ne apre un'altra a fianco» (26 Dec) · on the hold's sign, 24 Nov: «una animazione di "riempimento a barra" della tile […] mentre si tiene premuto. però carine e con uno stile coerente, non un flash bianco», then «deve seguire la forma della tile, non essere un rettangolo». **So the sign is already the user's: the bar that fills, in the tile's shape. A white outline is refused.**

## Why it was asked and never finished
1. The need was cut into four items by gesture and by kind (W-216 the hold, W-262 its look, W-273 Fact, W-214 Choice and Key), each waiting on another, all on version one's end (24 Dec). No item owns «one tile»: icon, tap, hold and look together.
2. The hold's **clock** was made one (`hold.ts`, 18 Dec); its **look** was left to each piece: `useHold` hands back `holding` and every piece draws it, or forgets to. Nothing fails when it does.
3. The one look was drawn on a branch (`mend-smooth`, #678, 24 Dec) and still waits for the user's eyes.
4. The map's law (26 Dec) says what a hold does, not what it shows, and never asks for an icon.

## 1. What the state chips do (`PrepTiles.tsx`, `hold.ts`; read whole)
1. Known by a drawing: more than three in a row are squares with the drawing alone; the name comes on the one last tapped. Three or fewer show drawing and name.
2. A tap on one that is off picks it and gives it its name; nothing moves. A tap on one that is on opens its words; the next tap takes it off. So one job a tap, never two.
3. A locked or dimmed one is never picked: its tap only says why.
4. A hold of 400 ms does the caller's job (off for this food; how it is bought). With nothing to do there the hold is swallowed, and its lift is no tap.
5. Once a hold has acted, the lift does nothing, wherever it lands. A drift past 8 px is a scroll, and ends the press.
6. One per group; a tap outside shuts the words, the pick stays.
7. On = whole, an ink edge; off = faint (0.42).

**Where the example itself falls short:** its words open **under the row**, in a tile of their own, not in the chip; while held it lights **an edge at once**, not the bar; its squares are 28 px wide at 320.

## The pack's weight and price
One pack, two tiles side by side, drawn by one piece (`VariantRow.tsx`, `VariantChip`), with two rules:
| | Weight | Price |
|---|---|---|
| Tap | picks the pack | types the price |
| Hold | types the weight, the «+» turns into the bin | types the price |
| While held | the bar fills (`.k-variant.k-hold.holding`, `kit.css`) | **nothing**: the class is on the number inside, and no rule draws it there |
| Being typed | a 2 px outline on the weight's tile | a 2 px edge inside the price's tile |

**The cause:** the weight's tap was taken by the pick, so it needed the hold and got its sign; the price has no pick, so it was given a tap that types (Q-437 (a), 11 Dec) and nobody drew its hold. The outline the user saw is the price already being typed, not its hold.

## 2. Every tile, counted (`tiles.tsv`)
Read in the code by four Readers, 27 Dec; nothing pressed on a screen for this table. **458 of 458** touches on the six pages in use opened: 355 are tiles, 40 the frame, 52 only hand a touch on, 10 are never drawn, 1 not known. A piece of the kit and the place that uses it are two rows, so these are places of touch, not different drawings. `touches.tsv` is brought up to date for those pages (38 gone, 29 new); the rows it lacks for old pages and the gallery are not added.
| Question | Count |
|---|---|
| Words only (or words and a number) on its face | 99 of 355; for 86 of them a Reader named an icon of the kit that could say it (a guess to be drawn), for 13 none |
| Tap, on the 140 facts and things | grows 31 · types 34 · opens beside or under 21 · goes to a page 16 · picks 14 · the rest 24 |
| Has a hold | 79 of 355 |
| Shows something while held | 25 of 79: the bar 12, a ground 11, an edge 2; **nothing 54** |
| Held as the law says (the bar) | 12 of 79: the heads of boxes, brands and packs |
| A clash named | 130 of 355, many of them the same one seen from two files |

**The clashes, by kind:** (a) on one row a tap opens on one tile and types on the next (the pack; a kind's name and its number; the gym's reps against its seconds); (b) two tiles that look alike, one writes and one grows (a choice of up to four, a found thing in a search that looks like an Elenco row and logs at once); (c) a key inside a tile that has its own tap (a pill in a shut box, a ring on the rail); (d) a hold that does not change (a serie's bar, the compact rail); (e) Enter types where a tap opens or picks (`value-edit.tsx`, `onKeyDown`); (f) a write with no way back (the weights, a merge, a set that runs).

## 3. The law
It keeps `kinds.md` (approved 26 Dec) and closes what it left open.
1. **A face is a drawing first.** Each tile has an icon, a drawing or a chart; the value beside it; the name comes when it is grown. **Words stay** only when the value is itself a name (a food, a brand, a note, a source) or when no icon says it without its name: then the tile says why in the code (`words: "<reason>"`).
2. **Tap: it grows, in place.** Never a tile beside. One case stays as the user left it (23 Dec, «per tutto il resto your call»; `kinds.md`, law 2): a bare number with nothing more to say (a line's grams, the dock's count) grows into its own field, so its tap types. A tile that is picked is picked and grown by the same tap where it is changed (a food's box); where it is only chosen (a pasto's line, the add, the gym) the first tap picks and moves nothing (Q-659 (a)), a tap on the one that is on grows it to read. The next tap on it shuts it. Unpicking, where «none» is allowed, is inside it.
3. **Hold: the value is typed, on a tile that holds one.** A shut tile with more than one value (the pack's weight and price) is not typed into: a tap grows it, a hold opens it too, and its values are changed in the grown part (the user, 27 Dec: «tanto vale lasciare la modifica li»; undo: «the value under the finger»). On a tile with one value: the same end as tap and then a touch on the number: the hold is the short way, never the only one.
4. **A tile with a job of its own:** a Key (its icon says a verb: done, delete, scan) acts on the tap, with «Annulla», and has no hold. Any other tile keeps its tap for growing, and its jobs are keys inside it. No tile has a second thing to press inside it while shut.
5. **While held, one sign: the bar.** In the tile's colour and shape, drawn by one rule of `kit.css` from one hook, never by a piece.
6. **Its delay:** nothing for the first 120 ms, then it fills until 400 ms. A tap never flashes, a scroll seldom.
7. **Big and small:** the same bar in both. No half dims and no tile needs a sign of its own, since no number is picked under the finger (law 3). Ways B (the pack in two halves) and C (a copy over the finger) fall. The cost, said to the user: one touch more to change a price.
8. **Being typed: one edge**, 2 px, inside, the tile's colour. Never an outline outside, never both.
9. **Inside a grown tile** the numbers are bare: a tap types them. The head then says only the icon and the name, never the numbers again. A choice, and a tile with more than one value, has nothing to type while shut: its hold opens it, as its tap.
10. **Nothing to hold:** no sign at all, and the lift is no tap.
11. **Who wins:** the scroll (past 12 px, a mouse 8) before the hold; the number before its tile, the tile before its row; the lift after a hold, nobody.

**The delays rest on the user's own S22** (`presses-before` and `-try2` to `-try4.jsonl`, 18 Dec, 267 presses, 228 on a piece one can press): 140 taps, half lifted by 55 ms, 9 in 10 by 105, 4 later than 120; 56 holds, all lifted after 500, and one press at 497; 30 were taken by the phone or a scroll, 18 of them before 100 ms and 22 before 120. So with the sign at 120 ms, 136 of 140 taps show nothing; today every one of them starts the bar.

## 4. The order (each a pull request; owners: 1 W-216, 2 to 4 W-273, 5 and 6 W-214)
| | What | From → to | Its check |
|---|---|---|---|
| 1 | The hold's one sign: the hook hands back the class and the bar, a piece can no longer draw it or forget it; it starts at 120 ms. Takes in #678's held states and W-216 (1) | 12 of 79 → 79 of 79 | `kit.css` holds `.holding` in one block (today four) |
| 2 | The one grown part, a piece of the kit: how each place opens today, drawings, then marca, confezione (name, weight, price, bin) and stato on it, below the row (W-273 (1) to (4)) | three pieces → one | a check that no other piece draws a grown part; the trial: tap, hold, drift, lift |
| 3 | Fact tiles (`FactRow`, `SmallFact`): the icon, the tap that grows; bare numbers stay | types 34 → only the bare numbers | a face with neither an icon nor `words: "<reason>"` does not compile |
| 4 | What opens beside: ring (#794), micro, voto, costs | 21 → 0 | no fact or thing marked `opens-below` |
| 5 | Choice and Key: the icons, one kind a pull request | 99 words only → those with a reason | the reasons listed, the list only shrinks |
| 6 | The clashes (b) to (f) | 130 → 0, or named | `tiles.tsv`, its `clash` column |

**The check that holds it whole:** a browser trial walks every tile of the six pages and the gallery at 360 and presses each: a tap grows that same element, moves no neighbour sideways and sends no write unless it is a Key, a Choice or an Add; at 260 ms every hold shows the same drawing; a drift past 12 px shows none. It starts with today's faults as its list, which only shrinks; a new tile that breaks the law fails. Together with it, a touch with no row in `tiles.tsv` fails. Its cost in CI is not measured.

**Waits on:** Thu 31 Dec, 15:00. Step 1 touches `kit.css`, which other leads hold now.

## The critic (blind, 27 Dec) and what was done
Taken: which number a hold will change was not seen (law 7); facts said twice once grown; an icon nobody guesses («Parte edibile») goes back to words; the cost of B and of C said too kindly; the page too long. Not taken: writing at the lift and not at 400 ms (Q-582 (a) and Q-583 (a), the user's: the lift does nothing once a hold has acted).

## Not done
No finger on a phone. The icons named by the Readers are not drawn, but for the tiles on the page. Two faults read in the code and not pressed: a tap on the chart inside a grown sleep tile both steps it and shuts it (`SmallFact.tsx` `Grown`, its `onClick`); the «+» of two searches does nothing (`ListHead.tsx` without `onMake`).
