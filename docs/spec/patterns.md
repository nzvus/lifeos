# lifeos — patterns (every common verb and shape, once)

Status: **approved 2026-11-06** (PROD-44, ADR-0061). Replaces, as truth,
`docs/archive/spec-v2/interaction.md`, `find.md`, `content.md` §3–4, `kit.md`, `shapes.md`,
`design-register.md` and ADR-0058's pattern list. IDs: `PAT-nn`, written WHEN / THEN.
«Kit» = the piece in `packages/kit` that realises it: ✓ exists · ✗ to build. Each piece has its
entry in the `/kit` gallery (`/kit/oggetto` for the ObjectPage), photographed by PAT-94.
A screen is only a composition of these pieces (PRD-18).

## 1. The page shell
- **PAT-01** One `(app)/layout.tsx` holds the NavBar on every page; pages never mount it: Library ·
  Piano · **Today** · Progress · Goals, Today the middle item and the start page (ADR-0063). **No
  ⊕** and no Aggiungi page: everything is added where it will show (PAT-100; his 20 Nov, proposal
  §112–§113). WHEN a sticky «Salva» is on the page (PAT-14, PAT-61) THEN it sits just above the
  bar. One exception: a running session (Gym) is full screen, left with «Finisci» or «‹ Oggi».
  On desktop the bar is a side rail, same five, same order. Kit: `NavBar` ✓ (five places, no ⊕
  since Q-58 (a), 27 Nov; the old Aggiungi page `/aggiungi` deleted 3 Dec, S6b; its forms left wait
  for step 6, Q-275, Q-285).
- **PAT-02** Every sub-page header: «‹ parent» naming the parent, title, one-line meta.
  One prop name (`back`). Kit: `PageHeader` ✓ (4 prop names today).
- **PAT-03** A place is a **preset** of the two spaces (PRD-16) answering one question over every
  type: Library «Cosa ho?» = things · Piano «Cosa farò?» = time after now · Today «Cosa sto
  facendo?» = time, a day · Progress «Come sta andando?» = time, a week or more ·
  Goals «Dove vado?» = time with the goals as channels and as Boxes. A place draws
  nothing of its own; WHEN a type has nothing in a place THEN it has no line there. The four tabs
  are gone. **13 Dec (Q-527 (a), W-195):** Piano, Today and Progress are one page of time (day ·
  week · month) opened at another zoom and place; Goals = time with the goals as bounds on
  its reads (W-154) — Today: not built (steps 7–8 of the rethink's path). Kit: `AreaTabs` removed ✗.
  [ADR-0063, reframe §3, his «yc per ora» 20 Nov; Q-527 (a)]
- **PAT-95** The area filter: one row of chips under the header of every place but Today, which
  filters by kind with its own chips (his «yc», 14 Nov). WHEN he taps a chip THEN the place
  shows only that area's types; WHEN he changes place THEN the chip stays. An area is never a
  page. WHEN an area has no type to show in a place (PAT-03), or only types put away (MOD-01)
  THEN it has no chip: the Library «Cibo · Corpo» (no «Tutto», PAT-43); Piano and Progress
  «Tutto · Cibo · Corpo · Mente»; Money none (Q-85 (a), 29 Nov). Kit: `AreaFilter` ✓ (a chip
  per link given; `features/area-chips.ts` reads the registry).
- **PAT-97** Today holds every day, and what it shows follows the time: a past day what happened,
  today done before now and planned after it, a day to come only what is planned — a
  planned put by hand says nothing of where it comes from (his 1 Dec «scritta fantasma», Q-180 (a); one a
  block wrote will say it when the first block writes, Q-402 (a): `from-tag.ts` reads it, no box draws it), every part shown, an
  empty one as a gap that offers what is missing («+ Pranzo»). The Piano is the same rail after now
  (reframe §14), and the blocks and cycles it holds, as the kit `Elenco`. [his 15 Nov «tanto vale
  unirle», proposal §38, §42–§43; his 20 Nov] Kit: `DateNav` ✓, `Elenco` ✓, the Piano as the rail's
  future ✗ (today `PianoList` only).
- **PAT-04** Object addresses: `/{area}/{type}/{id}`; one route per family
  (`[area]/[type]/[id]`), not one per type: the type is found by its word (`typeAtSlug`), a
  wrong area redirects to the type's own, the page is the generic ObjectPage
  (`features/objects/ObjectView`), its `nuovo` the type's create form; a type's own sections
  come from one map by type key (`extras.tsx`, `new-forms.tsx`). WHEN a type has lines THEN
  `/{area}/{type}/{id}/componi` is its Composer (PAT-62), from the same map (`COMPOSERS`).
  Kit: route ✓ (`shells/web/src/app/(app)/[area]/[type]/[id]`, mounted again as `oggi/[type]/[id]`
  because the `oggi` folder wins over `[area]`). Moved: the tracker (`/oggi/tracker/<id>`,
  change 2026-11-06-tracker; `/profilo/tipi` gone); ingredient, brand and meal (change
  2026-11-07-food-meal; the `cibo/` and `pasto/` folders gone); exercise and routine (change
  2026-11-07-exercise-scheda; the `esercizio/` folder gone, the routine's `/componi`); blocco and cycle (change
  2026-11-07-piano: `/oggi/blocco/<id>`, `/oggi/ciclo/<id>`; `[area]/ciclo/[id]` redirects there,
  `componi` mounted under `oggi` too, `compose-route.tsx`). The other per-type folders leave as
  their types move (phase 4).

## 2. The verbs (one form each; the registry says which apply)
| ID | Verb | WHEN he… | THEN | Kit |
|---|---|---|---|---|
| PAT-10 | Aggiungi | taps where the thing will show (PAT-100): an empty time on the rail, the head of a list or of a box's lines, the dock | the add tile opens there (PAT-109), «Adesso» first (PAT-42); a tap on a result puts it there (PAT-60) | `AddTile` ✓ (web `AddThings`, `LineAdd`); a result a tap cannot log (no value yet, a sleep) opens its form |
| PAT-11 | Aggiungi qui | taps the last row «+ Nuovo …» of a list | the type's form opens prefilled (MOD-51); a type with plain declared fields gets the generated form (`NewObjectForm`, `objectCreate` through `core/verbs`; cycle, blocco) | `List` ✓ |
| PAT-12 | Apri | taps a row or box anywhere on it | its object page or entry sheet | `List`, `Box` ✓ |
| PAT-13 | Modifica | holds a value (the name too): a finger, the mouse's left button, 400 ms; a right click; Enter on it | it is typed where it stands; leaving or Enter saves, Esc puts it back; toast «Salvato · Annulla». No `/modifica` pages. **Nothing moves** (W-251, the user's 22 Dec: «dovrebbero essere in place e non spostare la cosa da modificare»): the field takes the text's own box, type and alignment, over the text, and no piece of the box moves, on opening, typing, saving or refusing; a longer text scrolls inside. In a tile of several parts the part under the finger is typed (a ring's arc its limit; a micro's bar that micro). WHEN it is tapped THEN the tile does what it says; only a tile whose tap says nothing opens the field too (a line's grams, a price, a fact's number, the dock's count, a night's hours, a macro kind's number). WHEN he leaves it or presses Enter THEN the new value is drawn at once; a refusal puts the old one back and says why in the toast. A marca, a ricetta and a confezione are not typed while shut: a tap picks and grows the tile, a hold is the same door (a name's field open at once), and name, weight, price and bin stand in its part (W-273 (3)). WHEN what is held is a sum (a pasto, the day) or a value seen after a prep THEN it says so: a micro in its tile's head line, a macro in the toast. A choice of up to four states (a yes/no; «—» counts): a tap goes to the next and saves, no drop-down; more than four, held, or a choice with words: **the same tile grows** (the user's 26 Dec, below); a line's name grows the same way to hold its marche and its stati (Q-409 (c), Q-652 (a), Q-697 (a)). **One long press for the whole app** (Q-582 (a), his W-216): one clock of 400 ms, ours (Android's own time, Q-584 (a); the tile's fill runs in the same 400) — a phone's own long press is only silenced; once a hold has acted, the finger's lift does nothing wherever it lands, and the field it opened keeps the focus until the lift | `useValueEdit` ✓ (`value-edit.tsx`, the one engine; its place `value-place.ts`; a choice shown at once `useChosen`, `chosen.ts`), `useHold` ✓ (`hold.ts`; `useHoldAway` the same press with a key), `MeasureNumber` ✓ (a number, on the engine), `FactRow` `ChoiceHold` `cycles` ✓, a tile that grows `useGrown` ✓ (`grown.ts`, the one motion, focus and way out), a fact's tile `.k-editable` (the corner, a tap, its edge) ✓ (Q-391 (B)), a marca's, a confezione's and a stato's part `VariantPart`, `ReadPart`, `PrepPart` ✓ (`TilePart.tsx`, W-273 (3); Q-437 (a)'s own price tile gone), an entry's note a key of `ActionRow` (`note`) ✓ (Q-392 (a)), a night's bed and wake (`ChartHead` `parts`, `setEntryEnd`) ✓ (Q-387 (a)); `InPlace` only on the old object page. Checked in the gallery: `e2e/edit.spec.ts`, 0,75 px, no baseline |
| PAT-14 | Salva | is composing (meal, set, new object) | one sticky primary at the bottom; «Annulla» beside it | `Composer` ✓, `ObjectForm` ✓ |
| PAT-15 | Fatto / Inizia | taps the ring on a planned's rail (VIS-60), or slides its box to the right | a tick: done, time = now (MOD-13), toast with «Annulla» (PAT-74); a play: the session starts or goes on in the gym. **A box's size never depends on its state** (his 5 Dec «tile fantasma», Q-396…Q-406 (a)): no row of keys on a planned, no tick in its band or its open row; a key that waits stays in place, dimmed. No «Salta»: not doing it is deleting it (PAT-20); a session is done only through the gym | the rail's ring ✓ (`railKey`; an entry the Piano proposes too, Q-439 (a)) |
| PAT-16 | Parti da… | opens «Altro» on an object whose type's form can start from one | a new object based on it, its form prefilled (`nuovo?da=<id>`) | `ObjectActions` ✓ |
| PAT-17 | Variante | — gone (his 27 Nov §333, R-333): no type has it; a pasto's ricette (MOD-21) and a pasto held as a line (MOD-23) instead. Gone from `core/verbs`, the registry schema and the kit's `ObjectActions` (R-333's last slice, 27 Nov); an old call is refused (`verbs.db.test.ts`) | — | — |
| PAT-18 | Unisci | opens «Altro» or a «doppioni» hint | pick the other, preview what moves, confirm; toast with «Annulla» (PAT-21); two pasti by the Elenco's one join (MOD-21) | `MergeSheet` ✓ |
| PAT-19 | Archivia / Ripristina | opens «Altro» | archived at once + toast Annulla; in the Library the archived stand under «Disusati», the bin in the star's place; open, «Ripristina» and «Elimina» alone (Q-465 (D1), Q-474 (a)); an archived marca, confezione or ricetta the same, under a «Disusati» key in the box of what it hangs from (W-286) | `ObjectActions` ✓, `Elenco` filter ✓ |
| PAT-20 | Elimina | opens «Altro» | an entry: trash + toast Annulla; an object: unused, deleted; used, archived; from the archive, deleted for good from every list (MOD-20) | `ObjectActions` ✓ |
| PAT-21 | Annulla | taps the toast's action within 5 s | the last change is reverted exactly (the verb's undo, PAT-24) | `Toast` ✓ (4 copies to replace) |
| PAT-22 | Salva come … | opens «Altro» on an entry | MOD-14 | `ObjectActions` ✓ |
| PAT-23 | Altro | taps «⋯» on a row or page | a sheet with the rare verbs, destructive last, in tomato | `Sheet` ✓ |
- **PAT-24** Every write of `core` is a verb run by the one door, `run(db, owner, verb, input,
  { id })` in `core/verbs/door.ts`: its input parsed by the verb's schema (refused `invalid`; an
  object's fields from its registry declaration), one transaction, the rows written only through
  the door's `Writer` (scoped by `ownedBy`, ADR-0057), the answer carrying its value, its command
  (`{ verb, input, id }`, the outbox's row from step 6) and the rows it changed, before and after.
  `act(db, owner, verb, type, id, payload)` — create, startFrom, variant, edit, merge, archive,
  restore, trash, delete, saveAs — is one verb of the door. «Annulla» is one undo for every verb
  (Q-544 (a)): `revert` puts those rows back, last change first, refused when one changed since or
  when a later write put a row under one it would delete (Q-572 (a));
  no inverse per verb, merge included (still confirmed first, PAT-73); a screen gets them sealed
  (`verbs/undo.ts`, one «Annulla» action). No per-feature archive/delete/merge actions. WHEN a
  function of `core` writes a row THEN it does so as a verb through the door, the export loader
  apart (`account/load-file.ts`: it replaces the whole account, its undo the dump, ADR-0003). The
  phone's timings (OBJ-87, DT-64) are a verb too (Q-552 (a)): their beacon's 4 statements against
  its bound of 2 are his choice (`floors.json` `route:/api/tempi`). **The door knows each type's
  actions:** `core/verbs/table.ts` holds each type of the registry (and each keyless ORCA object) ×
  each action — log, confirm, unconfirm, skip, change, startFrom, saveAs, toLibrary, merge,
  archive, restore, delete — with the door verbs that do it, read from the registry's
  declarations; WHEN a place draws a type's actions THEN it reads them there (steps 7–9); WHEN a
  verb is added THEN its row is (`table.test.ts`). **13 Dec (ADR-0070):** each verb also writes its
  command to the outbox the sync route replays. [n03, audit README §2; ADR-0070; change
  `2026-12-15-write-door`] — Today: built (`core/verbs`: `door.ts`, `writer.ts`, `table.ts`; 80
  verbs; `condense.py` «writes in core outside the door» 22 on 15 Dec, the old Piano's `plans/`,
  deleted whole in the path's step 8); the outbox: step 6 of the rethink's path.
- **PAT-114** **One read door.** WHEN code of `core` or of a
  place reads his voci as a measure THEN it asks the door in `packages/core/src/read/` with a request
  naming the types (registry keys), the fields, the frame (from…to, a day, a week, a session), how it
  is cut (per day · week · month · the whole frame · per thing · per hour), the aggregate (the E2
  engine's: sum, mean, min, max, first, last, count, regularity, time spread, share) and the parts
  (voce · riga · esercizio · pasto); THEN the answer carries the value with the done and the previsti
  apart (VIS-22), each part's share where the measure adds up (a score criterion's
  share is made by `score()` from rows already read, MOD-61: no read of its own), and the coverage (MOD-41: below its need «non so», PAT-55). The rows are read in one
  statement per request, scoped by `ownedBy` (DT-30), through the conditional layer (W-183) and the
  kept pieces (DT-63) as every read today. WHEN the parts of an additive measure are summed THEN they
  equal the whole exactly (DT-10, MOD-61). [MOD-56, MOD-61, Q-601, Q-602; the rethink's row 5] —
  Today (22 Dec, change 2026-12-19-read-door and W-238): the door built (`core/read/door.ts` `ask`, `request.ts`, `rows.ts` `entryRows`, `whole.ts`); `ask` asked only by the backlog's reads (`read/measures.ts`, `read/micros.ts`, drawn nowhere until step 8); its rows taken by 12 files of `core` (the old reads, slices 3–5, `readIntakeDays`); of the 22 F reads current pages reach (`node scripts/reads.mjs`), 9 through the door's rows and 13 still hand-made, each with its gap in the change's floors table (Q-606 (a), Q-607 (a), Q-602 (a), Q-612). Reads that hang from one another go in one statement by `core/db/together.ts`, the door's rows as a part of it (`entryAsk`): a thing's days (27 Dec). Not read yet, each in `door.ts`' head: a meal left out of the plan, yes / no fields and a choice field as a measure in `ask`, relation tags.
- PAT-13, since 23 Dec (W-251, W-258): **a press** is followed on the page, not on the piece: within
  12 px (a mouse 8) it is a hold, off a small piece too; past it a swipe or a scroll, never both, and
  held there past the 400 ms it does nothing; a hold that acted slides no row and turns no page (W-216); while held one sign, the same on every
  tile: from 120 ms the bar fills it, whole at 400, then a 2 px edge inside, kept while the value is typed
  (`press-mark.ts`, one block of `kit.css`, no piece draws its own; `e2e/holds.spec.ts`); a right click is a hold on every held piece; a hold with
  nothing to change does nothing, nor its tap's job. No line rolls while a value is typed. A voce whose
  hour changes opens the part it lands in. **Being changed** has one look, the tile's own 2 px edge inside in its colour,
  the field with no rim and no glow; no word appears that was not there (Q-391 (B), W-134). **Keys**, on what has the focus, never in a field: F2 = the
  hold, Del = «Togli», Alt ↑ ↓ = «Su» and «Giù», Ctrl+Z = the page's last «Annulla», its toast gone or
  not; an act with no «Annulla» empties the list; a delete for good has no key (kit `keys.ts`).
- PAT-13, since 24 Dec: **what a tap outside shuts, shuts after that tap has had
  its click**: a step open that shut as the finger landed moved its row, and the click fell on
  «Elimina». **A word that must outlive the piece that says it is the page's** (25 Dec): one toast by
  the shell (`sayPage`), so a clock shut by the tap that left a bad hour still says why. **A tick acts only on a press begun
  on it** (25 Dec): a short drag begun beside it that lifts over it presses nothing. Today:
  built (kit `away.ts`, `Toast.tsx` `PageSaid`, `own-press.ts`; tests `away.test.ts`, `finger.test.tsx`).
- PAT-13, since 1 Jan 2027 (W-279): **no answer is not a refusal**: the old value is back and the toast says it is not known
  whether the new one is stored; the field opened again holds what was typed, and Enter sends it. A refusal, Esc or a value
  changed since drops it. What is being typed when the day ends, or when a row lands above it, is saved, never lost. — Today: built
  (`useValueEdit`, `ActionRow`, `saveTyped`).
- PAT-13, since 27 Dec (W-219, the user's «difetto grafico come vedi, probabilmente starà anche altrove»): **a small
  tile and the part under it are one ground** wherever its row is slid: the part's top corner is as round as the
  room the tile leaves it, never under the tile's edge. Today: built (kit `join.ts`, for the opened day, a fact, a
  micro, a kind; `scripts/ui-joins.mjs` in `ui-check.mjs` and `e2e/layout.spec.ts`).
- PAT-13, since 25 Nov (his §311, 25 Nov: «si deve poter cambiare qualsiasi tile che apporta un
  dato», «come per i titoli»): every tile that shows a stored value of the object is edited
  where it is, as the name (the row above: one gesture, one engine, W-251). A learnt or computed tile edits the value it comes from (a «Di solito»
  tile sets his own quantity, PAT-107), else it is no door to edit.
- PAT-13, *since the edit engine's change (archive/2026-12-05-edit-engine):*
  **At rest a tile says what a touch does** (Q-462 (A) «Angoli», his W-149 «va capito al volo cosa fanno se le tocco»): a
  small corner in the tile's colour — top right, this value is changed here; bottom right, a tap opens a piece under
  it; top left, a hold does more. A row where every tile opens has the mark once, on its first tile. The corner says what the tap does, the thin edge that there is one: every tile that opens has both (W-289). No corner on a pick
  (the accent when on), an action (its icon), the box's halves (an edge each), a box's title, a prep's hold, the views' dots, the live
  gym's steppers, the dock's chips that add. No dashed line under a number (W-126): a micro's row, the dock's count, a night's two
  ends are each a cell with the corner (Q-490 (A), Q-491 (B), Q-494 (B)).
  **A hold means one thing**: it changes the thing itself — its name, its number, its bin — never a second pick, never its
  «cos'è» (Q-506 (a)). WHEN a choice has words THEN its tap grows its tile, whatever their count; the one
  on says its «cos'è» (over Q-507 (C)'s words on every choice; the user's 26 Dec, way B).
  **The same tile grows** (the user's 26 Dec: «tocchi, la stessa si estende, non è che se ne apre un'altra a fianco», «ci
  devono essere pochi tipi di tile»; over Q-393 (a)'s row of choices, Q-653 (a)'s rolling line and, here only, «no piece
  moves»). WHEN a marca, a confezione, a ricetta, a stato, a fact's tile with choices or with words, a macro's ring, the kcal's bar, a micro's line, a kind's row, a voto's criterion, a day's small fact or a meal's cost is tapped THEN that tile stays
  where it is, at its size, and its ground runs down into a part as wide as its row (`useGrown`, `GrownPart`): one area.
  Its neighbours do not move sideways nor change order; what is below makes room; in a row of several lines the part is
  under its tile's own one. A chart's tile says its name alone as long as it is grown, its part the number. **Inside, all is tiles** (`kinds.md` 9:
  «mi sta bene che venga unito tutta l'area», «non mi piace nemmeno il testo libero»): a dark one is read, its name in bold
  and what it says on the same line («**serve a** vista, pelle, difese»); a light one is touched and has the thin edge; the chosen one stands on the accent (VIS-85, W-289).
  Two short ones share a line, a line is always full. WHEN a choice inside is on THEN the head does not say it too
  (rule 03); a word none of them says («tuo», «CIQUAL») stays on the head. One tap picks, saves and shuts it; a tap on the
  tile or outside, or Esc, shuts it unchanged; a refusal leaves the tile red at its edge, why in its title and in the toast.
  A choice longer than ten is PAT-111's list, the one on in view. A number typed where it stands never grows.
  A day opened in a calendar (W-219) is a thin line a use, with no hole: its hour takes the room its keys leave, then «Ripeti» and the bin. The day's own keys (one more, where it
  leads) share the line of its one use, after them, where it leads always at the right edge; with two or more they have the last line. «Ripeti» has the week's dots, lit where the thing repeats; open, it takes the hour's place, on its panel's six columns. Only a key writes, once, with «Annulla».
  **An open piece says whose it is** (Q-461 (A) «Cornice»; his W-148): the key has the 2 px edge, its piece a frame in the
  same colour, one frame around both where they touch; a piece opened inside it the same at 1 px; what the pick changed
  glows in that colour. It opens right under its key's row or in the key's place, whole in view inside a panel that
  scrolls, and what stands beside a container that grows fills the new room (his W-169 «deve valere sempre»). A line is
  the exception since 1 Jan: no edge, its name's tile grows to hold its rows (Q-697 (a)), one height, open after a pick. A set's steppers under its bar
  (Q-468 (U)). A meal's costs are in its cost tile, grown (Q-469 (S)), and light the box's prices as long as it is.
  **A brand's or a pack's bin** follows MOD-20: never on a line and never priced, deleted; else archived, out of every
  choice, its days kept: the day's own line still reads its name, a saved meal that preferred it reads its food with no
  brand; a brand takes its packs with it, one «Annulla» (Q-463 (M1)).
  **A change shown before it is written** (Q-464 (P1), W-163): WHEN a source brings values to a food (a barcode) THEN its box
  shows itself as it would be: what is new hatched, each tile that would change yellowed (`--warn`), a tap keeps his
  value (a thin edge); «Conferma» writes, the close key leaves all as it was.
  **The advised value back** (Q-394 (c), W-136): a «↺» in the tile's lower left corner where he set a value the app has an
  advice for.
  Today: all but «↺» (not built) and one toast wording for every save (more than one today) — kit `FactRow`, `ScoreAsk`,
  `SmallFacts`, `LiveCard` `steps`, `Preview`; `core/food/remove.ts`, `core/db/dry-run.ts`.
- **PAT-115** **A sign is explained by a tap, never by words that always stand there** (the user's 1 Jan: «usiamo una
  tile informativa al tocco, magari con variabili dinamiche che prendono le cifre del contesto e spiegano tutto»; Q-696 (a)).
  No legend row, no word on a key. WHEN a sign (a fill, an edge, a flag, a band, an icon that stands alone) is tapped
  THEN one `InfoTile` (PAT-51) where it stands says each sign that is there with that place's own
  numbers, and none that is not; what is not known is said so. WHEN the tap already does something THEN it still does it
  in the same touch, and the sentence goes in what it opens. The sentence is made in one place (`sign-says.ts`) from the
  values the drawing was given. Held by `scripts/signs.mjs`: a sign with no sentence, and a legend, can only go.
  Each look means one thing, in every place (Q-696 (a), held by `sign-look.test.ts`): solid, done; hatch, planned (in a row
  shut, on its icon alone, its name soft and its ground with no colour: the user's yes of 1 Jan to fleet's round 2027-01); a dashed
  edge, expected; a diagonal, skipped; a fade, how sure; a band, a norm; dots, the user's usual.
  The unit is said once, in its name; the sentence goes where the tap opened something. A box opened holds it only WHEN the tap was on
  its icon tile, where the star, the bin or the hatch is; opened elsewhere it holds none (the user's «se lo tocchi»),
  and a planned with its hour to come never: its hour's clock says it. A target's line has a flag: full WHEN the user set it,
  empty WHEN the app worked it out, none WHEN that is not known, and the tap says which (W-271). [Q-696, W-273, W-284] — Today: the key that takes a variant's
  pick off; the day's card (balance, bars, hours, rings, micros), its rows and its whole food; the charts over time;
  the voto's lines and a macro's kinds; the gym's cube; the live session, where a bar's tap picks its set and says it in
  the same touch, the strip over it how far all is and what the time left is made of, and a block of small marks is one key: the mark nearest the finger speaks; a day's
  hours and its count in the day a tap opens; the small facts, in what their tile opens.

## 3. Object page and entry
- **PAT-30** One piece per type at three levels (his «ap yc», 15 Nov; his «riusare le schede che si
  usano in oggi»): 0 the row = the `Box` closed (icon · name · one value · score chip), in every
  list, search, «Usato in», a meal's ingredients, Brands, Pantry; 1 the same Box open in place, its
  doors one at a time, a value edited where it stands (PAT-13); 2 the page = the same open Box alone, plus
  «Altro» (PAT-23). A saved meal in Library and a meal on the day are one Box: the day adds
  quanto, quando and the state (PAT-31, VIS-22). A type has one renderer and one editor; a second
  fails the guard (PAT-90). An ingredient's label values sit behind the door «Etichetta», closed at first.
  A `ref` field is a row, a choice of his live objects of its catalog (`readRefs`); a field marked
  `internal` is stored, never a row. Kit: `ObjectPage` ✓; the shared Box from the registry ◐
  (Deliver ③): the plan `core/engines/view/box.ts` ✓, `ThingBox` ✓ (`MealBox` is it with a
  meal's doors), an ingredient in Library ✓; a session, a routine and an exercise share the gym's pieces (PAT-106); goals not yet.
- **PAT-31** **Entry header**, the same for every type: quanto (× servings / quantity) · quando
  (time, previsto/fatto/saltato) · ↺ only when its catalog object changed after it · «⋯».
  The body below edits in place. Kit ✓ `EntryHeader`. [n02, FOOD-38, FOOD-47]
- **PAT-32** An entry opens as a sheet with two levels: closed = one row with its key number;
  open = header + body + context line (MOD-53). Kit: `EntrySheet` ✓ (13 types) → all types.
- **PAT-33** The context line under an open entry is generic (MOD-53): its parts in words, one
  line beside it, never inside the number. Kit ✓ `ContextLine`.

- **PAT-102** **One anatomy for every Box** (his §139, «yc» §141): the same zones in
  the same order for every type, so what is common is always in one place — (1) the **head**: icon ·
  name · value · score chip (VIS-40, VIS-43); (2) the type's **one bar** (VIS-106); (3) the **score
  bar** (VIS-107); (4) **one sideways row** for the bar's mode, a choice (a food's brand: one chip
  that opens its list, never its own row) and the actions (PAT-101); (5) the open **panel** of the
  zone touched. A zone with nothing to say is left out, never kept empty; shut, a Box shows (1)
  and a thin (2). Editing happens on the zone that shows the value (PAT-13): the parts' amounts in
  (2)'s parts mode, with (3) recomputed as he types. WHEN a type's Box is drawn THEN its zones are
  these, in this order, from `PlanBox` (§132), never placed by the type. [his 21 Nov, §139–§141]
  **A whole's band at the top** (Q-481 (a), 12 Dec, over Q-257; W-142): once its card has scrolled away, one row of 41
  px stays at the top, on the app's ground: the whole's score, then its eaten bar with the balance at its end,
  the meal in view lit. — Today: built (`PartsBand`; `parts-band.test.tsx`).

- **PAT-101** **The box's actions row** (his §135, «yc» 20 Nov): open, every Box draws
  the actions of its object that `orca/actions.md` places «on its card» as one sideways row (the
  `ChipRow` look, never wrapping, VIS-06), above the choices row (a food's brands) and the doors;
  the head keeps at most its one short act (VIS-40). A value he steps (portions) is drawn **once**,
  as the kit's `StepEnds` in that row (its number typed, W-48) where the place can step it, else as the «× n» pill. A danger
  verb is an icon at the row's end (Elimina = the trash icon, its word the aria-label), never a
  word button. A **entry's** actions touch only that entry (a snapshot, ADR-0007: portions, lines,
  ora, salta, elimina, «salva come pasto», «ripeti…»); a **catalog object's** are its life (MOD-20:
  rinomina, collega, unisci, parte da, archivia), the same row in its Library card —
  `ObjectActions`' «Altro» becomes this row. The same for every type: a type gives its rows in
  `actions.md`, never a hand-made button (PAT-81). WHEN a Box opens THEN its actions row comes
  from `actions.md`, and no value shows twice. WHEN a part of the box is an entry of its own (a
  drink in the water's box) and its tile is open THEN its time tapped opens the entry's clock under
  its row (no «Senza orario»: a drink keeps its time) and its 🗑 ends the box's actions row
  while it is open, «Annulla» in the toast (Q-511 (a)). Today: `WaterRow.tsx` `useDrinkSteps`;
  kit `StepAction` `onOpen`, `prefixTap`, `opened`, a 🗑's `keepsStep`. [his 20 Nov, proposal §135]

- **PAT-103** **A pasto held as a line** (Q-630 (a), W-159; the two rows of kin of §157 and
  their keys are gone: his 7 and 22 Dec «li avremmo banditi»): open, a meal's «Ingredienti» lists
  first each meal it holds — the Library's own shut row (PAT-110, `ShutBox`), its name on the whole
  first line, its kcal and voto under it beside «× k», typed in place as a food's grams (PAT-13) —
  then its own foods. A tap on the row goes to that meal, open in
  the list; where it is made in more ways (MOD-21, Q-695 (a)) the tap opens and shuts its ricette
  under it, open right after it is put in: another one takes the line, its place and × k kept, and
  the one on, tapped again, goes to its page; a swipe takes the line out, its foods with it, with «Annulla» (PAT-21). A meal is put in
  from the lines' one search, among the foods, a chip «Pasti salvati» narrowing to them; never
  itself, one it holds, or one that holds it. The list's search finds, by a held meal's name, every
  meal that holds it. Kit: `IngredientTable` `held`; web `features/library/MealIngredients.tsx`.
  **A row of things is one chip, small, touched it opens** (Q-646 (a), W-214): small, its name cut at
  11 letters, its kcal, its voto, its strip; the tap that chooses it opens it — the name whole, its
  price too — so the chosen one is the open one; the hold still edits (PAT-13). An esercizio small is
  its symbol with its tool's mark, or its name where another of the row has the same. The row's height
  never changes and the row slides to keep the chip whole and under the finger. A row of ricette with no «+» fills its
  box: two share it, more slide (Q-695 (a)). Where: a food's marche,
  a line's marca · confezione, a session's and a scheda's esercizi, a pasto's ricette. Confezioni and
  sessioni have nothing more to open. Kit: `VariantChip` (`VariantRow`, `ChoiceList` `row`, `LiveChips`).
  **A pasto's ricette** (MOD-21, Q-565 (b), W-159) are that row in its box, as a food's marche: never a
  list down (refused 22 Dec). «+» first («Nuova ricetta», wide while there is one way only): its name
  typed in the row makes it, its lines copied from the most used, and it is on at once. Shut, the pasto
  is the mean of its ricette (FD-02); open, the most used is on and the whole box is that ricetta's:
  numbers, voto, price, «Ingredienti», edited there. A tap on another redraws the box and grows that chip:
  its name typed, a key to the mean, which has no «Ingredienti», and its bin (W-273 (3)). «Registra» logs the one on, or the most used. The bin (unused it is deleted, used it is archived, one «Annulla»); the first
  way has none: it goes with the pasto. The Elenco lists pasti, found by a ricetta's name too; the add
  has one row a pasto, a tap on it logging the most used, and another ricetta its own row («Pasto ·
  ricetta») only when searched. Web: `features/library/ways.tsx` `MealWays`; kit `MealBox` `variants`.
  **Two more doors to a ricetta** (R1, the user's 25 Dec; W-159). In a pasto's box the join icon opens the
  search over the other pasti in place; a tap draws the dish as it will be, its two ricette as chips, the one
  that comes in hatched, then a tick or a cross under them: nothing is written before the tick, one «Annulla»
  puts all back. «Nell'Elenco» on a voce asks nothing: its foods decide (MOD-21), the toast says which
  ricetta. A ricetta with no name of its own is called by the food the others do not have, never by a number.
  Web: `features/library/way-of.tsx`; kit `PickInPlace`.
  **A number not known yet keeps its drawing** (the user's 25 Dec, W-56): unknown, planned or known change only
  the line and the fill of one drawing, never its shape, size or place. Asked for, the kcal bar, the
  macros' rings and the price are the same pieces, their line faint, their fill gone, «+» and the unit for
  the number; a tap types it there (PAT-13). Only its micros, none known, are one line «+ micro» that opens (Q-688,
  waits for the user). Kit: `asks`, `.k-missing`; `e2e/kit.spec.ts` compares the
  boxes of the two states.

- **PAT-104** **An entry's name is the door to its object** (his «yc», §156, §158):
  open, the line naming the catalog object an entry came from («Gnocchi alla sorrentina») links to
  that object's Box in the Library; an entry from no object has no such line. Its icon, tapped in an open box, is to be the same
  door (Q-395 (a)). Kit: ✗.

- **PAT-105** **The box as a grid** (his §169, §172): open, a Box is horizontal bands —
  head (icon | title | value, + the mini score shut) · bars and score · the row of chips (PAT-103) · actions ·
  the two halves «Nutrienti | Ingredienti» and the band one opens — each line the contour's own,
  edge to edge; inside, cells as rounded tiles on a faint ground of the box's colour, one small
  gap, no lines (his pick C, §176); colour only on icons and grounds; everything centred in its
  cell; the kcal, the macros and «Micro» as six tiles in rows of three (kcal · protein · carbo /
  fat · fibre · micro; his §178), text above and parts below; the kcal picked shows where they
  come from, by macro and by ingredient; open, the head keeps only the title when the kcal has its
  tile; the title's tile darker (his pick B, §180). Shut: the strip split by kinds with the mini
  score over it (§180). Every row of cells, the two halves and the actions too, is tiles; whatever appears in the
  box (a band, a search) is capped and scrolls inside (220 px a search, 320 a band). No «›» to the
  thing's page: everything is in the box (his §130, §178; changes PAT-101). The bars and the two halves are one state: a macro
  picked shows its kinds (bars and «Nutrienti»), none picked the ingredients. Kit: every `Box`
  (`PlanBox` fills it), `IngredientTable`. Changes PAT-102's zone order (the row of chips above the actions, his §161).
  *Since the five-places change —* adds **the filter between measures and score** (his §181, F1 + F3): a measure picked
  lights the criteria it feeds (FD-51; `MISURA_FEEDS` in `features/food/lines-score.ts`) and dims
  the rest, the 100-point bar too; a criterion picked lights the measures that feed it. Its piece of
  each criterion (F2) waits for MOD-61 by nutrient. A picked measure's tile in its own colour.
  «Micro»'s band starts with a «limiti» section (sugars free, fat saturi, sale against the
  day's, FD-33; `mealLimits`).
  *Since the five-places change —* adds (his §195, A4): a picked tile brings a row under it, in its colour, with what
  «Come valutiamo» says of it (a criterion: its «why»; a measure: the criteria it counts in). A
  touched or edited ingredient lights its pieces in every bar of the box, the rest dims (VIS-104
  highlight; kit `part-light`).

- **PAT-106** *(Z3; OBJ-05, OBJ-06)* **An activity's cube** (his §284 «olap», Q-43 (a)): one tile whose
  surface is the instrument, cut by pivot chips over its measures (volume · reps · load · e1RM ·
  RIR · rest · time) × dimensions (set · exercise · muscolo · time in the activity · activities
  over time): **Le serie** (each set a bar on the activity's clock — length = load × reps, the last
  time dots, the record a line, the rest the gap, warm-up shaded, planned hatched),
  **Per esercizio** (or, by its second tap, per muscolo, against 10–20 sets a week, TR-25), **Nel tempo**.
  Its rows (Q-175): the bars in their tile, the run in its own; no key (PAT-115): a run touched is lit in every chart
  and says itself against the other two. «Nel tempo» is not drawn where the time chart is (VIS-115;
  rule 03); one cut left, no chips. A tap on a set, an exercise or a muscle lights it in every cut (A4);
  the chip opens on the cut that says most today. Replaces §283's columns. [Q-45 (a)] Kit ✓ `Cube`.
  **A session not done with no working set yet** (put ahead, or begun and left) shows every set still to do
  (W-139, Q-407 (a)): each set the gym proposes for today hatched, the last time behind, the record above, no voto;
  its head says the expected minutes («≈ 53 min»), its time chart has no point for today until a working set is
  done. — Today: built (`session-score.ts` `drawnAsRoutine`; `session-score.test.ts`).
  **A session and an exercise are drawn by the gym's pieces** (Q-422 (a), Q-435 (a), 10 Dec, over the cube there; his «andrebbe
  tutto conformato sia nella sessione live, sia nella timeline, sia nell elenco»): on the day, done or going, in a routine's
  box and in an exercise's own, WHEN it is open THEN it is PAT-63's chips and card, from the one reader of a session.
  On the day only a done session's sets are changed there, their step tiles under the bars, times kept (Q-468 (U)); one going
  is read, the gym changes it. A routine's box starts its row of sessions with «La prossima», what it will ask next time, every
  set to do. The cube stays for a session whose sets cannot be read. — Today: built (`ground.ts`, `routine-next.ts`,
  `library/routine-box.tsx`; tests cite Q-435).

- **PAT-107** **«Di solito»** (Q-50 (a)): an object that has standards shows
  them as the first tiles of its own value row (FactRow), no new frame: «Di solito» (or
  «Di solito · tuo» when he set it), then a tile per context only where it differs from it
  (Breakfast 10 g · Dinner 30 g); held, a tile becomes a field (PAT-13, his §241 (e)) and sets his
  own value, which wins in every context. No tile without a use or a set value. Today: built for
  ingredients and brands in the Library's boxes (`features/library/boxes.tsx` `usualFacts`,
  `library.ts` `usualOf`; his own = the food's `dose`); exercises, measures, trips not yet.

- **PAT-108** **The shell: a slot is its instrument's approved piece** (his §369 «prendere gli
  stili che usiamo tuttora… copiare da lì»; Q-66 (a), 28 Nov). A Box's slot is handed to
  `PlanBox` as data in the shape of its instrument (VIS-102), and `PlanBox` draws it with the
  one piece he approved for that instrument, unchanged, in the zone PAT-102 and PAT-105 give
  it: bar → the measures cell, for kcal the `Nutrients` kcal row; skyline → the head's chip and
  `CriteriaTiles`; parts → the bars cut by member with the members' table, an activity's
  `Cube`; cells · line · fan · band · tank → the `Andamento` panel of that
  name; rail → the Box's rail and its clock; ghost → the balance on the kcal row, the cube's
  last time; rows → the members' table; a word that is a choice or a number → a `FactRow`
  tile. A thing's own bands above its actions are data too, each one kit piece's props: its
  barcode asked (`BarcodeBand`), values stepped one by one (an `ActionRow`
  of steppers), a note (`InfoTile`); their state (a camera, a timer, a server call) stays in
  the feature. A type or a place gives only data: no caller places a drawing in a Box. A
  type's box hands all of it through one door, `planBox`, by slot key (Q-75 (a), 28 Nov).
  WHEN a piece is handed under a key, or in a shape, that the type's list does not hold THEN
  `planBox` refuses it; WHEN a line of that list is not a level-1 row of the type drawn with
  its instrument THEN it is in `box-baseline.json`, which only shrinks (PRD-31); WHEN a piece
  moves under the shell THEN its boxes are photographed before and after and must be equal
  pixel by pixel. WHEN a line of a type's list is a stored field his data never filled, a
  grown value's panel, a row of member tiles on a composition row, or an action in
  `orca/actions.md` THEN it is as planned (types-left R1, R2, R4, R5, R7; Q-78 (a), 29 Nov).
  WHEN an entry's type hands no list of its own THEN its box is the dose's grammar from its
  rows: its level-0 value tile shut; open, that value's `Andamento` panel from four data
  points, its stored fields as `FactRow` tiles, what every entry has (OBJ-79) as tiles, one
  actions row — no sentence, no page (Q-79 (a), 29 Nov). A new look is never part of it
  (PRD-30). — Today: built for 12 types
  (`features/box/plan.ts` `planBox`, `HANDS`; kit `PlanBox` `misure` · `instruments` ·
  `facts` · `bands`; the route: `features/library/route-box.tsx`, `HANDS.route`); 8
  baseline lines; two holes still take a drawing (`halves.panel`, `MealBox`'s
  `ingredients`); every entry of the day is on it (`day/voce-grown.ts`), and no entry shows a pill (the meal
  too since his crop of 1 Dec; a meal keeps only its dish's sentence) — a planned's origin
  alone (ATT-143) — by one rule at the door (`features/day/voce-face.ts`): its context, estimate
  and origine are tiles, its note a band (ATT-144; the meal through `MealBox` `facts`), the steps'
  burn a fact of their panel (ATT-98), every field a box shows has its word (`day/words.ts`);
  its photos had his word at movimento's stop B (his «yc», 29 Nov); an entry's numbers are
  changed on their tiles (#412), its yes/no and choices on their tile (`FactRow`
  `choose`, PAT-13: a tap up to four states, W-124; Q-386 (a) slice 1); every field it asks is a tile, an empty one «—»
  set where it is (Q-387 (a)), a field's drawing faint behind its tile in its family's colour (`Fact` `drawn`, kit
  `fields` icons; W-125 A — every tile with a drawing: the W-127 study); its note and sleep's times are not yet (Q-387 (a), BACKLOG «Ready»,
  step 5).
- **PAT-113** **A prep tile: one look, each kind of prep one home** (his W-94, 4 Dec; Q-340 (a);
  his W-102, 6 Dec; W-167, 11 Dec «va ripensato… qui in sola visualizzazione o editing per quanto
  riguarda i valori fissi… nella composizione dei pasti… sarà diverso»; Q-452 (a), Q-456 (a),
  Q-457 (a), Q-458 (b)). Every prep (FD-96) is one `StatoTiles` tile with three marks, from one
  mapping (`tileTouches`): its fill, what is kept of the thing it changes most, in that thing's
  colour; its border, the score of the thing after it (no number: Q-411 (A)). It sits under brands ·
  packs (PlanBox's `stati` slot, PAT-108); a tap saves with no toast and moves nothing: the
  tile takes its name; a tap on one that is on grows it into its words, the next one shuts it, «Togli» in it undoes it (W-273 (3), 27 Dec), and
  with one grown another prep's words take their place (Q-659 (a), 23 Dec). In a lens the first tap opens them.
  **A meal has no prep of its own**: no preps row on a meal's box.
  **The homes.** *The food's box in the Library*: what it is when bought is set — the row's lock,
  tapped or held, grows into its words and three keys (Dry · Frozen · Già cooked: drawing
  and name), a tap sets one on or off, more can be on; each one on
  is a locked tile, on a line too; bought raw shows a small lock, there only; its cookings,
  keeping and warming are a lens — one lit at a time, the micro columns and macros shown after
  it, a factor or his own resistant share held to type it; a prep held is off for that food
  (dimmed there, not offered on a line); a food with no group shows «Senza gruppo». *A saved
  meal's line (the ricetta)*: the parte edibile and the cookings alone, every cottura in view —
  one tap changes it; a keeping or a warming saved before stays lit until taken off; past seven
  squares the row folds as on a day. *A line on a day*: it arrives as its meal says, and the row
  is the chain's next step — WHEN a cottura, a keeping or a warming is on THEN the other cookings
  are not drawn and undoing it brings them back; keeping, then warming, are offered after it.
  **The marks.** WHEN a food is not bought raw THEN how it is bought is the row's first tile, on,
  filled whole, a small lock in its corner, never saved on a line, never «Crudo». WHEN no source
  has a number for a prep on the food's group THEN its tile has no fill and a faint border and
  its «cos'è» says «Nessun dato: non cambia nulla.» WHEN any other prep tile is drawn with no
  fill or no score THEN the gallery compare (`round-lib` `piecesOff`) names it; the gallery holds a
  `locked`, a `nodata` and a `chips` sample.
  [`archive/2026-12-04-stato` §26–§32; `archive/2026-12-11-stati-2`] — Today: built
  (`features/box/stati-row.ts` `statiTiles`, `RICETTA`, `UNFOLDED`; kit `StatoTiles`; tests
  `stati-row.test.ts`, kit `stato-tiles.test.tsx`).
  **More than three are squares** (Q-413 (A), Q-415 N1, W-147): the drawing alone, sharing the row, which never scrolls; the
  one last tapped wears its name. Off 42 %, on whole; a lens dims none. The preps on are drawn first in the line's second
  row, open or shut, and the line being changed has its name lit in the frame's colour (Q-414 (a)).

## 4. Lists and search
- **PAT-40** Every list is `List` (his §239 «scorrere ad oltranza cliccando una tile che dice +10»): its first
  10 rows, then a **«+10»** tile at its end, as wide as the list (his W-09, 27 Nov; W-12), fewer when fewer are
  left («+4»); each tap adds the next ten to the page, until the list is whole. The rows are already on
  the page, so a tap asks the server nothing. VIS-110's one exception: the next rows continue the list,
  they do not act on it (his pick, 21 Nov). Inside a piece the rows are what matters, worst first, and the rest is
  one condensed thing: a score's grid scrolls past 5 (VIS-113), the micros are their skyline (VIS-50).
  A macro's «da dove» shows its first 5 foods, then «+N» with all the others: one tap, in place (W-207 (2)).
  A sideways row of his things was to show 6 tiles, then «+n», and a window that scrolls down to hold a capped
  list (W-58, Q-267 (a)): the engine counts it (`capOf` «side»), no row uses it yet. What is no column of rows takes the same «+N» (`useNext`):
  chips (the missing days) wrap, it is the last of them (`ChipRow` `more`); a block of the gym's (its card, full at
  360 × 649, and the sheet that ends a session) has it beside its head (W-207 (2), W-113). Kit ✓ `List`, `list.ts`.
  [UI-41, UI-100]
- **PAT-41** Every search is the kit's one matcher (`find.ts`: accent-folding, aliases, one typo forgiven from
  four letters on), the best match first: the name that starts with it, then every word matched, then a match by
  another word of it. With nothing typed it shows the collection in its place's order. Every search on a current page is
  `AddTile`'s or a `Collection`'s (PAT-109, PAT-110); `Find`'s own rows live only on the obsolete pages (PRD-55:
  the composers, the object page's `MergeSheet`) and go with each. Kit ✓. [find.md, needs §3; W-117; change
  2026-11-06-kit-patterns]
- **PAT-42** Sort is a chip row of the type's declared sort keys, never a drop-down. Kit ✓
  `SortChips`.
  *Since the five-places change —* adds (his §239, «"ordina per" e la tendina dovrebbero essere tiles sulla stessa
  fascia»; §240 «puoi togliere "ordina per"»): the keys are one band of tiles, no label tile,
  one row that scrolls sideways, never wraps; the Library's drop-down goes.
  *Since the clean-up —* adds (his W-08, 27 Nov: «l'ordinamento per uso e voto dovrebbero sempre
  esserci»; W-21, 29 Nov: «sia in modo crescente che decrescente per ognuno di loro»): every
  list of the Library reads its keys from its type's `list.sort` (MOD-01); every type has
  **use**, every judged type **score** (ingredient, meal, exercise; a routine and a route
  have no score to sort by). WHEN he taps the key that is on THEN its way turns round, and the
  tile says the way (↓ from the highest, ↑ from the lowest; a name ↑ from A). Whatever the way,
  a row with no value for the key is last. Kit ✓ `SortChips` (`way`).
  *Since the add's change (archive/2026-11-29-add) —* adds (Q-130 (a), Q-290 (a)): a list opened to add
  has one key more, first, **Adesso** — what he put in the dock (MOD-67), then what he logs at this hour (± 90
  min, MOD-51), then use; it has no way to turn. Kit ✓ `Collection` (`collection.ts` `NOW`).
  *Since the edit engine's change (archive/2026-12-05-edit-engine) —* changes (Q-489 (A) «Sottile», his W-145 «quasi sempre
  troppo grosse»): the band is thin: keys and the filter chips that share it 28 px high, words 12 px, 4 px apart, the band no
  taller than its keys, each touched over 44; the keys first, a line, then the filters (Q-290 (a)). The areas (PAT-95) and
  the Library's shelves are navigation, not this band.
- **PAT-110** *(Z3)* **Collection: one piece for every list of his things** (W-59 «tipizzare, astrarre e uniformare
  tutto», §239, Q-286 (a)). The head (`ListHead`: the search, «+», the place's own tile) · **one band** of chips
  that scrolls sideways and never wraps, the sort keys first, the one on saying its way, a thin line, then the
  filters (Q-290 (a)) · the rows, 10 then «+10» (PAT-40) · «nothing found» a tile. A place is a preset of it: which
  types, which chips on, which key first — a Library list its type's first key, the add «Adesso».
  **The rows** (Q-291 (a)): each its type's shut row in the Library — icon · name · the number of the key on
  («Adesso»: what a tap logs) · score; inside a meal's lines the same facts in the line's own cells, never a box in a
  box (Q-272 (a)). **A chip may set its rows apart** (Q-300 (a)): WHEN it is off THEN its rows are out of the list
  unless the search matches their name; WHEN it is on THEN only they are shown; «Disusati» is the one today
  (MOD-20), last on the band, only where a list has one. **A row says what the thing is in his use, taking no
  room** (W-78, W-79, Q-314 (a)): a preferito a star on its icon tile's free corner, a disusato's row dimmed with its
  voto in colour, an archived one's dimmed with a bin in the star's place (Q-465); each said in words to a screen
  reader (VIS-20). WHEN he picks a key or a chip THEN it holds until the page is left; keeping it per
  place in his settings (Q-288 (a), `lists.<place>`) is not built. — Today: built (kit `Collection`; tests
  `collection-piece.test.tsx`, `thing-box.test.tsx`).
- **PAT-111** *(Z3)* **No system drop-down: a choice is the app's own** (his 3 Dec «nello stile dell'app, non
  renderizzati a caso con librerie standard»). WHEN a value is chosen among options THEN they open in place, right
  under the field, as the app's tiles: the current one marked, 10 then «+10», a search at the head past 10; a tap saves
  (PAT-13) and shuts it, Esc or a tap outside shuts it unchanged. A short fixed choice (≤ 4) stays segmented (VIS-85).
  **A line's marca** (Q-292 (a), Q-409 (c)) is chosen with its confezione, one sideways row under the line: each
  tile a marca · confezione with its price and its marca's voto, the row by €/kg first; a bare marca is never
  offered; the row stays until the line shuts. **Where a line starts** (W-65, Q-302 (a)): WHEN a new line is made —
  a food tapped in the add, a line added to a meal, a saved meal logged — and it names no marca, or no confezione,
  THEN it starts on the marca he used most (in the days uses count, then ever, then the first made) and on its
  confezione by the same rule, that confezione's label and price in its snapshot (FD-01, FD-82); what he named
  is kept; a food with no marca stays on itself; «Nessuna marca» only where he puts it. Kit `ChoiceList` ✓ (a line's
  marca; `core/food/usual-brand.ts`); four `<select>` left: `BareField`, `Field`, `Recurrence`, the money
  form ✗.
- **PAT-43** Library of an area = its types as `List` sections + «Archiviati» + «Possibili
  doppioni» hint WHEN a detector finds some: the one name detector (`core/catalog/twins.ts`:
  the same words without accents, case, punctuation, small words or order) for every type, and
  for ingredient also its proposal — «X è una marca di Y» (a brand in the name; no meal proposal
  since R-333) — never a pair he said are
  different (his «scegli tu» on Q-11, 7 Nov). The hint opens «Possibili doppioni», one pair per
  box with the proposal as its first button (Uniscili · È una marca di · Sono
  diversi); «Unisci» on an object's page is the `MergeSheet` (PAT-18). Kit ✓ `Elenco`, detector
  `core/catalog/twins.ts`, read by `features/library/twins.ts` for ingredients and exercises. WHEN he taps
  a row THEN it opens in place (PAT-30 level 1) and «Apri» goes to its page; children are nested
  under their parent (MOD-21): an ingredient's brands, each with its formats, a saved meal's
  ricette; brands, formats and ricette have no shelf of their own. The Pantry is a filter of Library (the formats in
  home; product.md §4).

## 5. Numbers
  *Since the clean-up —* adds (his W-07, 27 Nov; W-21, 29 Nov: «la pagina "Tutto" è deprecata e
  va rimossa», «l'aggiunta e la barra di selezione devono essere uniformate nel design tra
  tutte le sottopagine»): the Library is always an area's; **«Tutto» is gone** — `/oggi/elenco`
  opens the area he last had open, else Food. Every list has one head: `ListHead` (search, «+»
  beside it) and the sort band under it; WHEN a type is not made in place yet (routine)
  THEN «+» is the same tile and opens where it is made. A list whose type or
  kind is put away is not offered (Pantry).
- **PAT-50** Every number shown is a `Metric` value through `F` (format, unit, 24 h). Kit: `F` ✓.
- **PAT-51** **Perché?**: tapping a number opens one sheet generated from its metric
  declaration: formula in words, inputs with sources and confidence, coverage, source of the
  band, formula version. No page writes an explanation by hand; where the day's targets come from
  («dispendio ≈ … per il ritmo dell'obiettivo») is said once, in Goals (his 15 Nov). From a score it is
  first the criterion's «Come valutiamo» tile, in place (VIS-113). Kit ✓ `Why`. [n05, MOD-40]
  **Every information tile has one shape** (kit `InfoTile`; the user's 26 Dec, «metti in grassetto all'inizio senza andare
  a capo», in place of Q-471 (A)'s title on its own line): the name in bold, its note quieter, a colon, the text on the same
  line. The name is said once: no text of `i18n/about.ts` begins with it (`about.test.ts`); no other file draws the tile
  (`info-tile.test.tsx`).
  **A «cos'è» tile** (`InfoTile` `explain`; Q-472 (b), Q-473 (C); his W-131, W-150) has a name (but on «Come valutiamo»,
  whole under its slider, whose head says it), and two lines; a tap shows the whole text and its source in place, a tap
  again folds it; the corner «opens» only where there is more; no «?». WHEN he opened it and taps outside it THEN it shuts, and that tap does its own job; a scroll keeps it; the tiles
  nobody opened stay (the gym's advice, «Come valutiamo»). Its words wear the app's own look: a nutrient its colour and
  icon, a criterion its type, a judged number its mark (VIS-21); a rule's percentage stays plain.
- **PAT-98** A score is its number in the judgement's colour, with no word beside it; WHEN the app
  cannot score (PRD-23) THEN «–», the reason in its «Perché?». Kit: ✗.
- **PAT-52** One judgement chip (`F.judge`): mark + number, no word beside it (PAT-98); one band bar
  (the zones ruler: da evitare · pessimo · ok · ottimo, FD-30). Kit ✓ `Judge`, `Fascia` (+ `FasciaBar`, `scoreFascia`): Nutrients and a
  score's parts draw the one ruler; a score's chip is the score element's number tile (VIS-113); hand-written marks move to `Judge` type by type. [UI-102]
- **PAT-53** One `Chart` for every trend (period G/S/M/6M/A, points, trend line, band band);
  no SVG drawn in a feature. Kit: `Chart` ✓ (1 use, 5 hand-drawn today).
- **PAT-54** One period navigator (swipe, arrows with a mouse, «↩ oggi»). Kit: `DateNav`,
  `RangeNav`, `Swipe` ✓.
- **PAT-55** «Non so» when coverage is below the threshold, with what is missing: in an open box or a
  page's block. Never in a list's row, and never for a voto: no word stands where a number or a drawing
  does (the user, 22 Dec, W-241: «testo al posto della grafica? assolutamente no»): a pasto's row draws it
  as VIS-43 says. Kit ✓ `Unknown`.

## 6. Forms and capture
- **PAT-60** **Adding in place** replaces Capture: nothing covers the page; what appears pushes the
  rest down or slides sideways. **One way, for every type** (Q-129 (a)): a pick → the entry is on the
  rail at once, at the spot's hour (MOD-15: now or before done, later planned), its box open there,
  changed in place (PAT-13); the toast says it with «Annulla». No form, no composer, no «Salva», no
  «Adesso · Previsto · Prima». A saved meal comes with its lines (MOD-51), a food alone is a meal of one
  line at its «Di solito», a food with a dose is an intake (FD-64), a route its trip (BD-43), a routine
  or an exercise starts its session in the gym. On a day to come every pick is saved planned (Q-438 (a),
  Q-440 (a)); a count read now (the steps) is refused there. A line is added at the head of its box's
  lines, an object at the head of its list (PAT-109). A name nothing has becomes an estimate meal at once
  (FD-92, Q-277 (a)). [his 20 Nov «on place negli stessi posti in cui si visualizza… togliessimo
  quell'orribile bottone +», reframe §15; his W-16, W-26] Kit: `/aggiungi` (`CaptureSheet`) removed ✓
  3 Dec (S6b); its kind forms stay for sleep and a first value (Q-275 (a)); `/aggiungi/pasto`
  and `/voce/<id>` still there (Q-285 (a)) ✗; an assunzione's and a percorso's own pages gone 25 Dec (W-42).
  Today: one verb, `core/things/log.ts` `logThing`; one door, `logPick`.
- **PAT-99** **The dock («Al volo») is what is still worth a tap today** (his 29 Nov: «il dock
  va completamente ripensato e deve essere modificabile e personalizzabile… una specie di
  consiglio»): one strip stuck above the bar on Today, the add shut (Q-131 (a)): open, it
  is the add tile (PAT-109) above the strip; a chip for each thing — an intake at
  its dose, the day's steps, the water — sideways, none with a fixed place or width (the water
  leads nothing). A chip is its drawing and what a tap adds, no name (Q-385 (a), rule 03: the
  drawing says what it is; the name is said to a screen reader); the water is two chips, 250 and
  500 ml (his two glasses); one tap logs, the toast says it with «Annulla». A chip with a count
  (the steps) has two targets, never a timed gesture (W-123): the count, tapped, is a field where
  it is (PAT-13; no reading yet: «–»), the step beside it adds; held, the count is typed too (W-251).
  **A chip leaves when its thing is done for the day**: an intake taken as many times as
  he usually takes it in a day (MOD-51's standard: the median of the days he took it, from 3
  days up, else once), the water once the day's need is drunk; the steps stay — a count is
  never done. The row: what he put in, in his order; then, unless he took them out, the
  intakes taken most in 28 days (up to four in the row), the steps, the water. WHEN he
  taps the pencil (W-156: a standard action is its sign) THEN he changes what is in it, its
  order and the steps' step (100…5 000 by hundreds, 500 at first); each tap saves; all of it
  lives in his settings. The one shortcut kept (his «yc», §113). **The edit is the strip
  itself, never a sheet** (his «yc» on Q-98 (a), 29 Nov; rule 05): its chip is held at the
  strip's right edge, outside the sideways row (VIS-110), and is the check while on; every
  chip is then «‹» (one place earlier) · its name · «×» (out), and above the strip sit what is
  outside, each led by «+», and the steps' step as a tile (− n +). Kit: `Dock` ✓. — Today:
  built (`packages/kit/src/Dock.tsx`, `features/day/DayDock.tsx`, `core/account/dock-row.ts`),
  redone 12 Dec (Q-476 (a)); open: every chip's amounts his own (W-26, Q-383 «porzioni», parked
  by him), when the water's two glasses become its portions.
- **PAT-100** **One grammar, three spots** (his §112–§113; `round-1.md` D3): on the thing's card —
  change, skip, start from, merge, archive, drill, compare, why; where it will show — at a time on
  the rail, at the head of a list or of a card's parts (never at the end, VIS-110), always the add tile (PAT-109); two named shortcuts — the
  dock, which is the add shut (PAT-99; the «+» in the day's head is gone, Q-131 (a)), and Gym (PAT-63). No ⊕, no page for an action; `orca/actions` lists each action's spot and
  `check.py` refuses ⊕ there. Kit: ✗.
- **PAT-109** *(Z3; ACT-01, ACT-24, ACT-30, ACT-31)* **The add tile**: one kit piece for every add (his
  30 Nov: «un tipo generale per le tile di aggiunta… tile di + che si trasforma in tile di ricerca con
  tile di risultati»; Q-130 (a), Q-131 (a), Q-264 (a)). Shut, a «+» tile at the head of what it adds to
  (VIS-110). WHEN it is tapped THEN it turns, in place, into a collection (PAT-110): the search, «+», «×»;
  the type chips when more than one type can come (PAT-43); the results, «Adesso» first (PAT-42), each the
  type's own shut row (PAT-30, `ShutBox`). A tap on a result adds it (PAT-60); «+» with a name typed makes a
  new one: on Today a meal «stima» (FD-92), in the Library the thing itself. **A row says what its entry
  will say** (Q-270 (a)): a food and a saved meal the kcal one tap writes, an intake its dose, a kind its
  last number; no line under it. WHEN a pick is drawn before the server answers THEN its box shows the
  same glyph, time and value as the server's entry. Where: an empty time of the day, the dock open, a
  meal's lines, a scheda's exercises, the first food of a meal made in the Library, a merge in place, the gym's
  «+» and «Cambia» (W-117); a food's marche and confezioni keep the «+» at the head of their own row (PAT-103).
  — Today: built (kit `AddTile`, `MergeInPlace`; web `features/add`; tests kit `add-tile.test.tsx`,
  `core/things/things.test.ts`).
- **PAT-61** **ObjectForm**: generated from the type's fields (labels, units, help, ranges);
  numbers with − / + steppers; time and date with one native picker each (no typed
  «AAAA-MM-GG»). A type adds a custom section only through its specialisation. Kit: `Field` ✓,
  `ObjectForm` ✓ (17 bespoke forms move in phase 4). A day is `Field type="date"` (registry
  type `date`, ISO, native picker). WHEN a field says how often (a blocco's `recurrence`, PL-20)
  THEN it is «Ogni quanto»: one choice (ogni day · certi days · ogni N days · N volte a
  week · in certe date · nel ciclo) and that kind's own control (weekday chips in two rows,
  a stepper, native date pickers; «Nel ciclo» none, it says «Nel Piano quando il passo del
  ciclo che lo tiene è di turno, o con il blocco a cui è legato»), said in words under it («lun,
  mer, ven»); it posts the engine's `Recurrence` as JSON text, checked by the kit and again by
  the registry. Kit ✓ `Recurrence` (in `Field`, `type="recurrence"`; gallery `#ogni-quanto`),
  the stepper shared as `Stepper`; a tile's stepper is kit `StepEnds` — − and + the tile's own
  ends, no frame or tile inside, the number typed in place (his comma, a unit after it, «m:ss»),
  each place keeping its bounds. [Q-15 (a), Q-18 (a), Q-24 (a); W-48, Q-231 (a)] Today:
  `packages/kit/src/Stepper.tsx` `StepEnds`, `readTyped`; in `PlanBox`, `Dock`.
- **PAT-62** **Composer** for types with lines (meal, routine): search + lines + totals +
  sticky «Salva»: the lines, the search under them, the totals, the type's own fields, then
  «Annulla» + «Salva». Kit ✓ `Composer` (`readLines`; the caller's `lines`, a line's `below`,
  its own `search`, `head`, `title`). The food composer is it (change 2026-11-07-food-meal;
  its search `FoodSearch` on `Find`). WHEN a type's lines have no quantity (a routine's
  exercises) THEN its lines have no stepper and move up and down («Su» / «Giù»); the order is
  what it posts (`counted={false}`, `readOrder`; the routine's `RoutineComposer`, change
  2026-11-07-exercise-scheda: only behind its old page since 26 Dec, a scheda is filled in its box, TR-05). A session is not composed: gym mode is its own full screen of
  kit pieces (`Timer`, `Box`, `Find`; PAT-01's exception, TR-07) and follows its routine (Q-13
  «a», his «decidi tu» 7 Nov, change 2026-11-07-gym-mode-q13). A line may be `fixed`: no
  stepper, its quantity posted as it is (a blocco's type, PL-03). A cycle's steps are composed as
  ordered lines (`counted={false}`) with a fixed «+ Riposo» under the search that adds an empty
  step; the search offers his blocchi «nel ciclo» first, then his routines (a routine picked
  becomes such a blocco on save), each line said by what it is («blocco nel ciclo» · «scheda» ·
  «Riposo»). [Q-16 (a), Q-18 (a)]
- **PAT-63** **Timer** capture for interval types (set,
  rest, run, study): states, saved instants, resume after closing; without network the entries
  wait on the phone and leave by themselves when it returns, shown «da inviare». **A live
  activity takes the whole screen, in its type's own look** (his 29 Nov; his «mi piace» of 5 Dec on round K; W-107…W-117,
  Q-363…Q-365, Q-370, Q-373): fixed, the nav hidden, no page header, no box, four parts 6 px apart; every text in a tile
  (VIS-111), its controls the kit's size (VIS-05). For a session:
  **the head**, 44 high: the name in a tile at the far left, the save's own look; the score's number, its level 3 high at the tile's foot (a tap grows it under the head,
  small, PAT-13: its chart and its criteria, the number on the tile alone); the strip — a segment an exercise in its
  muscle's colour, as wide as its sets, the muscle of now and the time left; the save, an icon in the key's
  green. WHEN the name is held THEN its verb takes the head's place: «Elimina la sessione», asked first, 30 days in the
  bin, none while a set runs (Q-581 (a));
  **the exercises' row**: the add first (`AddTile`, PAT-109: only exercises), then a chip each, a mark a set: a warm-up small,
  a done set in its judged colour, one to do a ring in the muscle's. A chip stands on the plain ground till a set of it is done, then on
  9 % of its muscle's colour; the one on is the chosen look (fleet P-120). A tap goes there. WHEN a chip is held, or the one on is tapped,
  THEN it grows into its verbs under the row, the others in view (PAT-13): Cambia (not begun), Togli (its sets with it,
  «Annulla»; Q-417 (a)); nothing on a row takes more than the row;
  **the card**, two views a tap apart: the lit exercise's sets as bars (height the load, reps at the foot, solid in the
  judged colour or outline and hatch while to do, VIS-22), the pausa before each a block judged too (TR-63), **the last
  time a section at the foot of each** with its number (Q-426 (a)), a star on a set that reached his most reps at that load
  (Q-432 (a)), the exercise's time chart (VIS-115); then the session: its routine's sessions as
  stacked cells, the week's muscles against their range, each exercise's tonnage beside the last time's;
  **the foot**: one-line step tiles, − at one end, + at the other, the number large over its faint icon, no word (a tap
  on the number: its «cos'è», PAT-112, grown under its own line of tiles, PAT-13, two lines, whole at a tap, and it
  stays while − and + are pressed; a hold types it): reps and kg on 9 % of the muscle's colour, the pausa and the setup
  (TR-62) on the tile's, while no set runs how many sets and warm-ups (Q-376 (a); the sets kept on the entry,
  Q-379 (a), and the score counts against them), and what is asked — RIR, «come ti senti» — as a step tile that says «—» until
  said. Under them **one primary that is the clock**: its word is what a tap does, its number the rest left (the set's
  seconds while it runs, «+m:ss» past the rest), a line 3 high at its foot filling as the rest passes; its colour is the state: 9 % of the type's while he waits,
  green when a tap starts, the type's colour while he works. «Togli» or «Annulla» beside it only while they apply.
  **The advice of now** (Q-433 (b), MOD-52, TR-26): WHEN no set runs and there is something to say THEN one explained tile
  stands above the key: before the first set what was logged before it, the low ones first; then the criterion that lost
  most and what to do; nothing lost, what to add (TR-34). It gives its room to a number that grows, and the card gives
  the rest, a whole piece at a time: the time chart, the legend, then the bars lower; the key never moves.
  **One thing open at a time** (W-273 (4)): WHEN the voto, a number, a legend tile, a block's head, a chip or the «+» opens
  THEN whatever else is open there shuts in the same moment; − and + open nothing and shut nothing.
  **The judging**: a set against its plan, one at another load read first as its reps at the planned load (TR-21; Q-427
  (a)), as the score reads it; the next set's reps start on the forecast, the set just done less his usual drop (Q-429 (a)),
  their number in the colour the bar would get when under the plan; the plan itself never moves live.
  **The pausa's end when the app is hidden** (W-132, Q-555 (a)): the phone sends its push subscription and the wait, the
  server sends one push at the end; nothing is stored; a pausa over 290 s is told on return.
  The gym never repeats a fact (PRD-29) and a fact never has a key's look.
  — Today: built (kit `LiveRun.tsx`, `Live.tsx`; `features/training/Gym.tsx`, `GymK.tsx`, `gym-k.ts`, `gym-control.ts`, `gym-keys.ts`;
  `app/api/pausa`, `public/sw.js`). Not yet: a reorder of the exercises, the pausa in a chart of its own.
- **PAT-64** **Scanner**: one barcode reader (camera, file) for every type with a barcode. [FOOD-43]

## 7. States and feedback
- **PAT-70** Empty: the type's glyph, what is missing, one action to fill it. Never a
  placeholder page. Kit ✓ `EmptyState` (3 styles to replace).
- **PAT-71** Loading: skeleton of the level that comes; a waiting button is busy. WHEN a thing opens
  THEN what the page already holds is drawn at once and each piece still read waits in its own place at
  its own height, so nothing under it moves when it comes (W-251); a piece as high as its width has that
  height in the server's page or before its first paint, never a fallback's. Kit `k-skel` ✓, `MicroSky`
  `waiting` ✓, `PrepTilesWaiting` ✓, `GroundSlot` ✓, `useWidth` ✓ (`width.ts`), the rings' `--cell` ✓.
- **PAT-72** Error saving: banner with «Riprova», what was typed stays. Kit ✓ `Banner`.
- **PAT-73** Confirm only what cannot be undone: a sheet asking in words, «Annulla» + the
  destructive verb. Never `window.confirm`. Kit ✓ `Confirm`.
- **PAT-74** Toast: one at a time above the NavBar, 5 s, «Annulla» and at most **one other choice**
  when the act had two sensible outcomes: after «Fatto» on a planned that took the tick's time,
  «tieni le 20:00» puts the planned time back (still done); «Annulla» after it swaps again (his
  «yc» 15 Nov, proposal §23 Q2). Choices never wrap. Kit ✓ `Toast`, `useToast`, DayView's toast
  (`swapPlannedStart`, `core/entries/write.ts`); both drawn on `<body>` in one slot (kit
  `ToastSlot`): only the newest shows, and a scroll never takes it with the page (his W-130; 13 Dec,
  step 1b). WHEN a bar to pull (`OWN_FINGER`: the day's food, the clock, «Ripeti») stands in its
  place THEN it stands just over that bar, and moves only as the page does (W-266).

## 8. Layout and words
- **PAT-80** Spacing, paddings and radii from tokens only; no inline `style`, no feature CSS.
  Every box measured at 390/360/320 (no overflow). [UI-84, L section]
- **PAT-81** Words from the glossary (product.md §3); buttons say the verb; destructive verbs
  name what they destroy; «tu», no exclamation marks. Every UI string lives in one catalogue per
  area (`i18n/`), never inline; the glossary test reads the catalogue (his pick 6 Nov, DT-61). [content §2]
- **PAT-112** **One text per declared thing, «cos'è · cosa tocca»** (Q-304 (a), Q-316 (a), 4 Dec). Every
  thing the code declares — a type, an entry, a group, a nutrient, a prep, an exercise value, a choice,
  a field — has one text, said once, sourced: in `i18n/about.ts`, the score criteria in `judgements.ts`,
  a prep's in `i18n/food.ts` beside its drawing; `touches` names only what the code reads. A test
  lists every declared thing; one with no text stands in `about-baseline.json`, which only shrinks.
  It is shown in place: its tile grows into it (PAT-13, kit `AboutTiles`), or the kit `AboutTile` opens (W-51's
  `InfoTile` `explain`; a second tap gives the whole text), never a pop-up (PAT-100). [prep change §4–§6, archive] — Today: built for
  gruppi, nutrients, the macros' kinds, the preps; the exercise values, the chart's parts; the rest in the baseline.
  Each text names the criterion of «Come valutiamo» that reads it.

## 9. The checks (each fails a PR; their baselines of 6 Nov may only shrink)
- **PAT-90** A page or feature writes no class, style, colour or size: it names kit pieces (`Page`, `Section`,
  `Group`, `Say`, `Key`, `Choices`, …; `scripts/wall.mjs`, in lint, its baseline only shrinks). Lint (`eslint/fitness.mjs`) fails a screen (`app/`, `features/`) with
  `<input type="search">`, a raw `<form>`, `window.confirm`, a hand-made toast, an `<svg>`,
  inline `style`, or a comparison with a type key (`kind === "meal"`, `catalog === "food"`);
  the last also anywhere in `core/` outside `core/{food,training,money,engines,kinds}`. The
  keys are `eslint/type-keys.json`, kept equal to the registry by a test. Breaches of 6 Nov:
  `lint-baseline.json` (ESLint suppressions): a file may not grow a rule's count, a
  fixed breach must leave the list. — Today: built.
- **PAT-91** Claude Code hooks (`.claude/settings.json`, `scripts/hooks/guard.py`): after an
  Edit/Write of a `.ts`/`.tsx` in v2 or the kit, prettier and eslint run on it and errors go back
  to the agent; before the agent stops, `vitest related` then `tsc` run on the branch's changed
  files and block the stop once when they fail; an edit under `docs/spec/` (except `changes/`)
  is blocked unless a change is open. Path rules in `.claude/rules/` load with the files they
  cover. — Today: built.
- **PAT-92** Skills: `change` (propose → apply → archive), `verify` (photos 390/360/320 dark +
  ui-check), `audit` (spec against code); `adr`, `retro`, `kickoff` stay; `dossier` and
  `compress` retired 6 Nov. — Today: built.
- **PAT-93** UI strings live in `shells/web/src/i18n/<area>.ts` (with `common.ts`) and the kit's
  `packages/kit/src/words.ts`; the glossary test fails on a word of product.md §3's «Not»
  column in a catalogue, and on an inline string above the file's 6 Nov count
  (`i18n/glossary-baseline.json`). «record» as a personal best is allowed (MOD-50). — Today:
  built.
- **PAT-94** Playwright photographs the `/kit` gallery (every kit piece, each sheet open, the
  ObjectPage), dark, at 390 and 320 px, against `e2e/kit.spec.ts-snapshots/`
  (`npm run shots`; runbook `ui-audit.md`), in CI as the `kit-shots` job; more than 10 pixels
  apart fail, in a photo of any size (W-280). — Today: built.

| Check | Enforces |
|---|---|
| PAT-90 lint with baseline | PAT-21, 41, 53, 61, 73, 80, MOD-02 |
| PAT-93 glossary test | PAT-81, product §3 |
| jscpd with baseline | PRD-53 |
| requirement IDs cited by tests (`check.py`) | PRD-42 |
| PAT-94 photos of the kit gallery | PRD-18 |
| ui-check in CI: targets ≥ 44, one primary, overflow per box | PRD-12, 14, PAT-80 — not yet in CI |
| PAT-91 hooks | PRD-41 |
