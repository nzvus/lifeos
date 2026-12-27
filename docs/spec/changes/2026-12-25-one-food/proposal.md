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
14. The «cos'è» texts load after the page is drawn: 8 KB less a page, and every limit is lowered by as much.
15. A rough food with no micro known shows one dashed line, the atom and «+ micro», as its «+ €»; a tap opens the chart and the label.
    One known, the chart stays. An ingrediente keeps its chart as today. The master's words, never drawn, and against PAT-103 («only the line and the fill change», its test loosened for this pair): the user
    said yes, closed until opened (Q-688 (a), 25 Dec).
16. The kinds with no number stand after the known and «senza stima», in the fixed order, only where they can be typed.
17. «per 100 g» leaves a macro's text on a meal and on the day; it stays on an ingrediente.
18. A kind typed 0 stays «0», read from its own value; before, it went back to not known.

19. (Q-689 (a), the master, 25 Dec) A kind typed by hand is grams on an ingrediente too: 2 g of pectine on 3 of fibre stay 2, the
    rest is «senza stima», or shared among the kinds a source gives. Kinds from a source stay shares. Counted first:
    no voto moves. A mean of marche is grams only when every marca's was typed.

20. (S3) A typed ricetta that lacks a number makes the dish's sum «≥»: 20 and not known are «≥ 10». The dish's row has no place
    for «≥»: it shows only what every ricetta says, so the number is out of its sort rather than too low.
21. (S3) «Unisci» of a typed pasto into one of foods leaves all its numbers on the one that goes, micros, kinds and price too.
22. (S3) An entry typed by eye that does not say its kcal makes its day «at least» for the energy balance, as a day closed in part.
    Counted first: no week moves. A food of the Elenco with no kcal is not one (creatine).
23. (S3) The day's rings and limits with a rough food that lacks a number, and the voto that reads them, wait together (Q-690): «≥» on
    the day's rings was never drawn, and past days' voti move.

24. (S4) The weight is one more number of a rough food (`grams`), never its line's quantity: typing it moves no total. It is for all the
    porzioni shown, as the kcal; 0 is refused. An entry of the old import says its quantity, which was its real grams there and only there.
25. (S4) NOVA and «Gruppo», drawn beside it, are not on a pasto: it has no such fields. They come with «Tipo» (S5), as an ingrediente's.

26. A typed pasto in no other pasto has «Nutrienti» and «Usato in» in the Elenco too, so its kinds are typed there; the second says it is in none.
27. Kinds typed by hand that are more than their macro, alone or summed, are saved and marked «da controllare» with both amounts (FD-08). A
    typed pasto and a rough food say it in the toast of the save: their box has no mark, and one that stays would be a new look.

28. (S5) «Tipo» changes the thing itself (`food/turn.ts`), never makes a second one: its name, its uses and the pasti holding it stay, one
    «Annulla» puts all back. Undo of S5: `git revert`; a thing already turned stays what it is and is turned back by hand first.
29. (S5) No day's number moves. A voce logged as the pasto becomes a line of the ingrediente at its real grams that keeps its own numbers,
    kinds and micros (`grams` on the line says so): the ingrediente typed again later never writes over it.
30. (S5) The portion's weight stays on the ingrediente: it is its «Di solito», and what lets it go back. Only one that was a pasto shows
    «Tipo»; any other ingrediente's box is as it was.
31. (S5) Refused, in a few words, where something would be lost: more than one ricetta, a marca, a preparazione, an assunzione, a value a
    pasto has no place for, a blocco or a ciclo that has it. Refused too with a macro not known: an ingrediente would say 0 g of it (PRD-22).
32. (S5) Its kcal by eye stay so: a voce of the ingrediente has the same confidence (0,6), until its kcal are typed again on it.
33. (S5) A pasto put inside another has its command's id (`sync/asked.ts`): tapped again after a lost answer it is stored once and says
    «Salvato», with its «Annulla».
34. (S5) An amount carried to a weight keeps four decimals; read back, it is the two decimals it was typed with (`totals.ts`),
    so no day moves by «Tipo» (a critic saw 11.342 become 11.341). Undo: revert `carried`.

35. (S6) The source of a day's number is a text on the number itself (`entry_line_values.source`, migration 0021), in the words of
    `catalog_values.source`. Empty: its line says it, a cibo's own value that day or a number typed by eye. No row is rewritten.
36. (S6) The food's origin needs no migration: `origin` is a value of the Elenco already (FD-94), on 117 foods of the export
    (plant, animal, mixed). A tile beside «Gruppo» and NOVA; its look, and the number's, are drawn before they are built.

37. (S6) A number keeps its source each time its line is written again (`entries/line-sources.ts`): logged from a saved pasto, set aside and
    back, «Tipo», «Nell'Elenco», «Ripeti», the old form. A number changed by hand says none. Only a line with no food says it. No control
    writes «label» or «table» on the day yet: that is the drawing's. Seen on no screen: nothing shows it. Undo: revert its commit.

38. (S6, drawn 26 Dec, waits for the user's look; pictures `from-lifeos/one-food-5`) The origin is a tile «Origine» after «Gruppo», held to pick
    vegetale, animale or misto. A number's source is the grey word the Elenco already has beside a micro (VIS-23), on the day's foods too;
    opened, its explanation has three keys under it: etichetta, tabella, stima. Kcal and macros say it only when opened. In the same pictures,
    the schede's «+» (W-42): the name, then the first esercizio in the window, as a pasto; the box has «Esercizi», each line with its place
    in the order, held to change it.

39. (S6, the user's 26 Dec on the pictures: «tocchi, la stessa si estende, non è che se ne apre un'altra a fianco… ci devono essere
    pochi tipi di tile»; «metti in grassetto all'inizio senza andare a capo») Every information tile has one shape: its name in bold, a
    colon, its text on the same line (PAT-51). Counted: 33 of 33 places. Undo: revert its commit.
40. (S6) A tile with choices or words grows itself, in its place (PAT-13), over Q-393 (a) and Q-653 (a). One piece, `useGrown`, in every
    `FactRow`: food, esercizio, giro, gym. A yes/no or a choice of up to four with no words still turns at a tap (W-124).
41. (S6) «Origine» as point 38 says it, but opened by a tap, as «Gruppo» is. Nothing else reads it: no voto and no number moves.
42. (S6) A number's source is said and changed in the number's own tile, over point 38's three keys under the text. A micro's and a
    kind's row grows, its «cos'è» and the three choices in it; the kcal's and a macro's info tile holds them. One verb, `setSource`,
    for the Elenco and the day. Undo: revert its commit; no row is lost, the sources said until then stay.
43. (S6) Found: a kind typed by hand is grams because its source is «typed» (Q-689 (a)); another word would have made it a share, and
    moved it (2 g of pectine on 3 of fibre shown as 3). So its hand is kept in front, «typed:label». Three reads ask `isTyped`.
44. (S6) The open food's label sources are one read more, on that box alone; the list reads none.
45. (S6) Found: the three choices were written and tested, and stood on no screen. A box draws its micros in two places, its measures
    (`PlanBox` `misure`) and the half «Nutrienti»; the source was handed to the half alone. Now the numbers carry it (`withSource`), so a
    place that draws them has it. Still so: a number a marca takes from its cibo says its word there and is changed on the cibo's box.
46. (S6, the user's pick of 26 Dec, way B of `from-lifeos/time-map`; `2026-12-26-front-map/kinds.md` 9) What a grown tile holds is built: one
    area hung from the tile, all tiles inside (`GrownPart`, PAT-13), over points 40 and 42's texts in the tile's own frame. A micro's text is two,
    «serve a» and «sta in»; «conta in» and «fonte» have a tile each, as nothing the app said is dropped. A choice's words show on the one that
    is on. A fact's name and value stand on one line (`kinds.md` 4, over §218). A macro's and the kcal's area stands in «Nutrienti», not under
    the ring: W-273. Undo: revert its commits.
47. (W-273 (1), over point 46's last place; not live, it waits for the user's look) A macro's ring and the kcal's bar grow under their own row,
    one piece (`MeasurePart`): the picture's tiles first, then what the app said already. Its kinds and foods stay in «Nutrienti»; the day's
    card has no halves, so they are in the area. A tap outside shuts the area and leaves the macro picked for that half. Undo: revert its commits.

**S6 counted, 25 Dec, on the export of 20 Dec in a local copy, before it ran on production (26 Dec, 00:16):** one statement, `ADD COLUMN "source" text`. 28 tables,
49,532 rows: 0 moved, 0 bytes more on disk, 13 ms. 30,167 numbers, all empty after. An export's text grows by 422 KB (4 %).
Left: the drawing, with the tap that says «label» or «table». Undo: `DROP COLUMN "source"`, after point 37 is reverted.

**Found, not mended:** on an ingrediente «Tipo» is the last of six tiles, seen after a swipe (360 and 320); a voce's cost is
said «≈» as an ingrediente and not as a pasto; the numbers a pasto does not know, dashed on its voce, are not listed on the
ingrediente's. A first value has no «Annulla» (Q-387 (a)). A confezione's own fibre is not
compared with its marca's kinds. **Not a fault:** «+ ingrediente» of a kept pasto after a lost answer stores the food once: the line is
found by its food and marca (a test and the browser, 25 Dec; this said twice before).
