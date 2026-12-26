# The kinds of tile and the one law of touch (2026-12-26-front-map, 2)

A **kind** is what a tile is *for*. What it draws (a ring, a bar, a line, words, an icon) is a drawing inside it, and a drawing has no
touch of its own. Six kinds; a bar, a page's head, a toast, a sheet are the frame, not tiles.

| Kind | In the code | On the user's page | What it is | Examples today |
|---|---|---|---|---|
| **Thing** | `Thing` | Cosa | a thing with a name, that holds the others | pasto, cibo, marca, ricetta, scheda, esercizio, sessione, sonno, a goal; a line of a pasto |
| **Fact** | `Fact` | Dato | one thing known about it: a number, words, a drawing | kcal, a macro, a micro, voto, price, «Origine», a note, a «cos'è», an advice, the weather |
| **Choice** | `Choice` | Scelta | one or more out of a few words | raw · cooked, a sort key, a filter, an area, yes · no |
| **Key** | `Key` | Tasto | it does one thing | delete, done, join, start, scan, save |
| **Add** | `Add` | Più | the place of a thing not there yet | «+» at a list's head, in an empty hour, in a pasto's lines |
| **Time** | `Time` | Tempo | days, and what stands on them | the week strip, the month, a scheda's sessions, «Ripeti», an entry's hour |

## The law
One purpose, one touch, in every kind. A dash: the kind has no such touch, and nothing happens.

| Kind | Tap | Hold | Swipe | Grown, it shows |
|---|---|---|---|---|
| Thing | **the same tile grows**; its head shuts it | it is changed itself: its name typed where it stands, its bin and its place beside | an entry or a line only, and not in a day opened in a calendar: right done · left taken out, with «Annulla» | its facts, its things, its keys, its time |
| Fact | **the same tile grows**; again, it shuts | the value under the finger is typed where it stands | — | the whole text; where it comes from; the choices or − + that change it |
| Choice | chosen, at once | every option in view, each with its words | — | the same, by a tap when they do not fit |
| Key | it does it, with «Annulla» | — | — | only what it still must ask |
| Add | **the same tile grows** into the search | — | — | what can come, the most likely first |
| Time | on its title: **it grows**; on a day: that day opens in place, **and nothing is written** | the same as a tap | the days before and after | row → month (Oggi: week → month); in the opened day, its keys |

1. **A tap never opens a tile beside, never asks a second tap to see.** What opens is the tile itself, pushing down what is below
   (the user, 26 Dec: «la stessa si estende, non è che se ne apre un'altra a fianco»).
2. **A grown fact can be changed there.** So a tap and a hold reach the same end: the tap by way of the explanation, the hold at once.
   A fact with nothing more to say grows into its own field: that is why a tap on the grams types them today.
3. **A choice between things is not a Choice.** A marca, a ricetta, a session are Things, small, in a row: the tap that picks one grows it
   (PAT-103, Q-646 (a)).
4. **A fact is written one way:** its name in bold, then what it says, on the same line, going to a second only when it is full (the
   user, 26 Dec, on «vitamina E» and «grassi»). With a drawing: the drawing, the number; the name when grown. It changes §218 (name above the value): fewer facts stand in view before the row scrolls; the page says so.
5. **To make a thing is the thing itself, empty,** each part of it an Add (the user, 26 Dec, on the schede's «+»).
6. **A tap outside shuts what is grown, and saves a value being typed**; only Esc drops it (PAT-13, as today). One exception: a day opened in a calendar stays, or a choice not saved would go out of sight ([calendar.md](calendar.md)).
7. **The innermost tile owns the finger.** A hold on a value is the Fact's, on the rest of the row the Thing's. A calendar grown in a box moves its days, never
   the box nor the page (`OWN_FINGER`, `swipe-axis.ts`).
8. **Two cases of PAT-103:** a row of small Things keeps its height, and the one tapped grows in width (kept); a pasto held as a line grows where it stands and no longer
   sends the list to that pasto (changed: its name, tapped once grown, goes there).
9. **How a small tile grows** (drawn 26 Dec): it stays where it is and its own ground runs down into a part as wide as the row, as a folder's tab does. Its
   neighbours do not move sideways. A ring, a micro, «Origine»: the same. **Inside, all is tiles** (the user, 26 Dec, way B): every text in its own, a dark one is read, a light one is touched, the chosen one is ink.
10. **Looking never writes** (26 Dec, second study: the user, «creare cose per sbaglio»): a tap that opens, a swipe that moves, a title, «+N» and back write nothing. What writes is a Key, with its words and its «Annulla»; a value typed; or an entry's swipe.
11. A swipe, a hold and a right click have each their key on a computer (PAT-13).

## The states, the same for all six
shut · grown · being changed (one 2 px edge) · planned (hatched) · unknown (dashed, same size) · chosen (ink) · waiting (its own shape,
at its own height) · refused (the old value back, why in the toast). A state changes the line and the fill, never the size or place.

## Time, whole (4)
[calendar.md](calendar.md).

## What fits no kind, named
Of 447 touches on the pages in use, 424 fall in the six kinds, 21 in the frame, 2 in none.
| Case | Where it goes |
|---|---|
| a search field (`Find`, the search in `ChoiceList`) | the grown Add, or the grown Choice; never a tile alone |
| the camera of a code | the grown Add of a cibo or a marca |
| join two things, a Key that needs a second thing | the Key grows into an Add's search (built so for ricette, `way-of.tsx`); the sheet goes |
| the live session: a serie, the rest that runs | a Thing (the serie) whose Facts are grown from the start, − and + in view; the running rest is a Fact. Lead 01c6cc72's ground now: read again when it lands |
| a held chip in the gym that turns the row into its verbs | the Thing's hold, as above; the look is that lead's |
| the dock | a row of Keys that log; its count is a Fact |
| a slider (the voto's weights) | the grown Fact's own field |
| a link out (a percorso's map) | a Key |
| two measures compared, Soldi's month | not decided: the user's word (`2026-12-24-one-app` §2) |
