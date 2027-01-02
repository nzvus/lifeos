# The map's rounds (6): a need found while building

The user, 26 Dec: «se nel development uscirà fuori qualcos'altro, qualche altra necessità, dovremmo rivalutare di nuovo tutto lo studio da capo».

**The rule.** A page, an act that writes or a drawing file that the map does not hold stops its slice. It is not patched in: the map is read again whole and a round is
written here, before its code goes on. A round says, each by its name: **Need:** what came out, in the user's words where there are some ·
**Kinds:** which of the six holds it, or why the six change · **Touches:** what the law gives it, or what the law changes for every tile ·
**Calendar:** what it does to `calendar.md` · **Order:** which steps move. «Nothing» is an answer, written. A round that changes the six kinds or the law goes to the
user, on the page, before any build.

**What holds it.** `node scripts/front-map.mjs --check` compares the code with `screens.tsv`, `acts.tsv` and `pieces.tsv`. It fails on anything not there, on a kind
that is none of the six, and on a row of a later round that this file does not name. Until the user's yes it only warns (`state.json`, `approved`), so that the
mends of today are not stopped. **What it does not see:** a new touch or a new state inside a file already there; that is `touches.tsv`, read again at each step's end.

## Round 1, 26 Dec 2026
The study.

## Round 2, 26 Dec 2026
**Need:** a plain form or a tap whose save gets no answer said nothing, and the form lost what was typed (W-279, a fault that loses data; #769): `packages/kit/src/SavedForm.tsx`, with
`useTapSave`, in the kit. **Kinds:** Key: it is the key's own sending, drawn by `Key does` and `Group send` in place of their bare form; the six stand. **Touches:**
nothing: the same tap, the words of the refusal under it. **Calendar:** nothing. **Order:** nothing moves; it joins Key's one piece with `Press.tsx`.

## Round 3, 26 Dec 2026
A scheda made and filled in its own box (W-42, #759): asked the same day as the study and built beside it, so the study did not hold it.

**Need:** «Un'unica via di visualizzazione, mostri quella già completa, semplicemente vuota e aggiungi semplicemente la possibilità di aggiungere esercizi». Its acts:
`app/(app)/[area]/[type]/[id]/routine-actions.ts#newRoutine` · `app/(app)/[area]/[type]/[id]/routine-view.ts#routineOffers` · `app/(app)/[area]/[type]/[id]/routine-actions.ts#routineExercise`. Its files: `shells/web/src/features/library/RoutineExercises.tsx` · `shells/web/src/features/library/RoutineShelf.tsx` · `shells/web/src/features/library/own-shelves.tsx` · `shells/web/src/features/library/use-shelf.tsx`.
**Kinds:** the six hold it, none changes. The scheda is a Thing, its «Esercizi» the Thing's own lines as a pasto's ingredients (`IngredientTable`); «+» and the
search are Add, as the percorsi's and a pasto's.
**Touches:** nothing new in the law: a tap opens, a place is typed as a number is, a swipe takes a line off, a tap on a session done goes to its page.
**Calendar:** nothing: the row of a scheda's sessions stays as it is till the calendar takes its place (W-267).
**Order:** nothing moves. The four files join with the percorsi's list (`RouteShelf.tsx`) and the pasto's lines (`MealIngredients.tsx`), in the same step as those;
the scheda's old composer can go then, its job is done here.

## Round 4, 26 Dec 2026
**Need:** the end of a pausa makes no sound with the screen off in the phone app (W-281, DT-67): `shells/web/src/features/ring/Ring.tsx`, which draws nothing and asks the
phone to ring. **Kinds:** the frame, as `BandStart` and `AppTimer`: it stands around every signed-in page; the six stand. **Touches:** nothing: no tile, no touch of its own.
**Calendar:** nothing. **Order:** nothing moves.

## Round 5, 26 Dec 2026
The grown tile built as the user picked it (1b), on what was built before the study (2026-12-25-one-food, S6).

**Need:** «Etichetta tabella e stima sono valori che devono poter essere modificabili», «mi sta bene che venga unito tutta l'area», «non mi piace nemmeno il testo
libero». Its act: `app/(app)/[area]/[type]/[id]/food-actions.ts#sourceSet`. Its files: `packages/kit/src/GrownPart.tsx`, `packages/kit/src/TilePart.tsx` (27 Dec, W-273 (3): what a marca, a confezione and a stato grow into),
`packages/kit/src/OwnNutrients.tsx` (the numbers of a thing whose source can be picked), `packages/kit/src/MicroLabel.tsx` (taken out of `MicroSky`).
**Kinds:** the six hold it, none changes. `GrownPart` is what a grown Fact shows, and a Choice inside it is `ChoiceList`; the act is that Choice's, written on the number's own row.
**Touches:** as the law: a tap grows the same tile, again shuts it, a tap outside or Esc too; a tap on a choice picks, saves and shuts. Gone: the row of choices beside a pinned tile and the text under a row.
**Calendar:** nothing.
**Order:** the first step (a Fact grown) is begun: a fact's tile, a micro, a kind. Left of it: a macro's ring, which still opens «Nutrienti» (W-273), the voto's criteria.

## Round 6, 27 Dec 2026
The calendar takes its first place, a scheda's box (W-219, W-267; `calendar.md`, `days.tsv`).

**Need:** «dovremmo averlo anche qui e in tutti gli altri tipi di elenchi», «evitare di creare conflitti tra le azioni». Its acts:
`app/(app)/[area]/[type]/[id]/thing-days.ts#thingDays` · `app/(app)/[area]/[type]/[id]/thing-days.ts#thingDayAct`. Its files:
`shells/web/src/features/library/ThingDays.tsx` (the days read, the opened one) · `shells/web/src/features/library/DayKeys.tsx` (its keys) ·
`shells/web/src/features/library/days-place.tsx` (their place, one for the six boxes) ·
`packages/kit/src/HourTile.tsx` (the hour of a use, drawn as its day's cell).
**Kinds:** the six hold it, none changes: Time, with a Thing's keys in its opened day.
**Touches:** as `days.tsv`: looking never writes, only a key does, once, with «Annulla».
**Calendar:** this is it; which keys a day has is one pure function of core (`plans/day-keys.ts`), the next things take a line there.
**Order:** nothing moves: a scheda first, then esercizio, pasto, cibo, assunzione and percorso.

**Need:** a coming day that only a repeat fills had no way out on Oggi (W-283): «si possono eliminare nella timeline con lo scorrimento come tutte le altre cose?». Its act:
`app/(app)/oggi/[[...day]]/repeat-actions.ts#skipRepeat`. **Kinds:** the row is a Thing; the six stand. **Touches:** the law's own: a swipe to the left takes an entry out, with «Annulla»; that day alone.
**Calendar:** nothing: the same act as «Togli» on such a day in a thing's box. **Order:** nothing moves.

## Round 7, 31 Dec 2026
**Need:** an answer on «Possibili doppioni» had no way back (W-286 (2), IN-05). Its file: `shells/web/src/features/library/twin-answers.tsx`, the page's own keys with their
answer told by the shell's toast and «Annulla». **Kinds:** Key; the six stand. **Touches:** nothing new: the same tap. **Calendar:** nothing.
**Order:** nothing moves: the file goes with its page, which goes in the thing.

## Round 8, 1 Jan 2027
A sign says itself where it is touched (PAT-115, W-284 (5); `four-signs.md`).

**Need:** «usiamo una tile informativa al tocco, magari con variabili dinamiche che prendono le cifre del contesto e spiegano tutto». Its file:
`packages/kit/src/SignPart.tsx` (the part with the one info tile, for every sign of the app);
`packages/kit/src/SaidTile.tsx` (the same sentence in what a tap already opened);
`packages/kit/src/Flag.tsx` (whose a target's line is: a full flag, or an empty one). **Kinds:** a Fact; the six stand.
**Touches:** the law's own: the tile touched grows; a tap that already did something still does it in the same touch. It writes nothing.
**Calendar:** nothing of it changes; its days' signs take the same part when W-219 comes.
**Order:** the day's card first, then the owners in `four-signs.md`'s order.

**Need:** a dish cooked once, weighed in other pasti, could not be an ingrediente (W-286 (2b), Q-693 (a), `cooked.md`). Its acts: `app/(app)/[area]/[type]/[id]/cook-actions.ts#dishPot` ·
`app/(app)/[area]/[type]/[id]/cook-actions.ts#dishCook` · `app/(app)/[area]/[type]/[id]/cook-actions.ts#dishWeigh`. Its files: `shells/web/src/features/library/CookedBox.tsx` · `shells/web/src/features/library/cook.tsx`.
**Kinds:** Key, as «Unisci»: the box redrawn before the yes; the six stand. **Touches:** nothing new: a tap, a number typed. **Calendar:** nothing. **Order:** nothing moves.

## Round 9, 2 Jan 2027
**Need:** the day sent to lifeos's app on the band, off until the user turns it on, with one switch that stops it all («Lo facciamo su questa band», W-233 (7)):
`shells/web/src/features/band/WristSwitch.tsx`. **Kinds:** none of the six changes: a setting of this phone, a row with one tile and one key, as «Smartband» under it (not the kit's `Field`: its words
stand in no tile, VIS-111). **Touches:** nothing new: a tap on the key turns it. **Calendar:** nothing. **Order:** nothing moves.

**Need:** the day's water by the hour, done and planned, «e magari facciamo che si puo nascondere» (W-269 (1), Q-698): `packages/kit/src/day-rows.tsx`, the rows
under the day's hours in a file that comes late. **Kinds:** Time, the hours' own rows; the six stand. **Touches:** a tap on a row's icon shuts or opens it; it writes nothing.
**Calendar:** nothing. **Order:** nothing moves.
