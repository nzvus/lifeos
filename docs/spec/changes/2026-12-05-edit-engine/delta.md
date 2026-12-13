# Delta — 2026-12-05-edit-engine

The rules of every edit (step 3; his W-134, W-126, W-128, W-124, W-123, 5 Dec). The look, the
gesture and the clock are written here after his pick on the sheets (step 4); the hours model too.

## MODIFIED

- **PAT-13** (patterns.md, Z2; ACT «modifica» on every stored ATT) adds — **every edit in a tile**:
  WHEN a value is changed where it is THEN (R1) its tile, its box and the page keep their place and
  size — the field is the value's own place; (R2) no word appears that was not there; (R3) «being
  changed» has one look everywhere, the tile's own, never a glow; (R7) leaving or Enter saves, Esc
  puts back, one toast «… salvato · Annulla» (PAT-21). Only a thing opened *to write or to choose*
  (a nota, a list of more than four, the clock) may take room: as a tile of its row's own grid,
  pushing nothing above it, scrolling nothing by itself. [his W-134: «si rompe tutto lo spazio e il
  design e il padding e questa cosa non va mai bene quando si interagisce… regola ferrea… quel
  glow… regola di uniformità e conformità»] Today: R1 and R2 measured in CI on the gallery's
  editors (`e2e/edit.spec.ts`), one offender in its baseline (a name +2 px; the drop-down's
  +5 px gone with slice 1, the nota's +50 px with slice 2); R7 not built (three wordings: proposal, step 1).

- **PAT-13** (patterns.md, Z2 and Z3; ACT «modifica» on every stored ATT) also adds, after his pick on the families' sheet (Q-391 (B), Q-392 (a), Q-393 (a); his «yc»
  5 Dec; photos `LIFEOS/review/2026-12-05/families/`) — **one way to change a value**: WHEN a tile shows
  a value he can change THEN (R4) its mark is a small corner in the tile's own colour, top right, and
  nothing else — no dashed line, no word, no icon; (R6) a **tap** on the tile changes it, never a hold;
  (R3) while it is changed the tile's own edge is drawn 2 px inside in that colour, the field has no rim
  of its own. (R5) A choice of more than four is not a drop-down: WHEN it is tapped THEN its row becomes
  the choices as tiles, its own tile pinned at the row's left, the one on with the changing edge; a tap
  picks and the row comes back. (R9) **A voce's nota** is a key in the actions row beside «?» and the
  bin, faint while empty, showing its words once written (cut by its width, rolling, VIS-10); WHEN it
  is tapped THEN the actions row itself is the field, the row's own height. Changes: PAT-13's «held to
  the drop-down» and «a hold types» (§241 (e)); VIS-85 «else drop-down» and `Field` `grows`; PAT-108
  «its nota a band». Today: R4, R6 and R3 built on a fact's tile (step 5 slice 1, 5 Dec: `FactRow`
  `.k-editable` — the corner, a tap on the whole tile, the tile's 2 px edge; a number, a yes/no, a
  long choice; its «cos'è» on the hold, W-124), seen beside the sheet at
  `LIFEOS/review/2026-12-05/cella/`; R5 built on a fact's tile (slice 3, 5 Dec: `FactRow` `Choices`,
  `.k-facts.choosing` — the row as the choices, its tile pinned, back where it was; no `<select>` left in
  `FactRow`; seen at `…/choices/`); a riga's marca · confezione is one row of the Elenco's tiles under the riga, opened by
  the tap on its name (Q-409 (c), his W-145 «preferisco sotto»: the one edit that moves what is below, by one
  row; `ChoiceList` `row`, `IngredientTable`; on Oggi and in the Elenco's pasti; seen at `…/marca/`); not yet in
  `Field`, `Recurrence`, `LinePicks`; R9 built (slice 2, 5 Dec: `ActionRow` `note` — the key, the row as the field;
  its words cut with «…» at the key's end, so they roll (`RollText`, VIS-10); the
  band `InfoTile` `edit` and `InPlace` `rest` removed); the other pieces (a misura's cell, a ring, the micros, an
  ingredient's amount and marca, the dock, a stepper) still hold and keep the dashed line; a cell's and a ring's
  field has the tile's 2 px edge since 12 Dec (R3, kit.css `.editable`); a riga's amount has the corner and the
  edge (R3, R4, `IngredientTable`).

- **PAT-13** (patterns.md, Z2 and Z3; ACT «modifica» on every stored ATT) also adds, after the second
  sheet (Q-394 (c), his W-136; Q-395 (a); his «your call» 5 Dec; photos `LIFEOS/review/2026-12-05/families2/`):
  (R8) WHEN a tile shows a value he set where the app has an advised one THEN a «↺» sits in the tile's
  lower left corner, at rest, the tile's size unchanged, and a tap on it puts the advised value back
  with the toast's «Annulla» [his «il coso per il reset in basso a sinistra nella tile, senza
  aumentarla di dimensione»]; its target on a narrow tile is under 44 px, a named exception of PRD-12
  [his «un po' difficile toccarlo, però vabbè»]. (R6) A **name** is the one value still changed on a
  hold — a head's tap opens and closes its box (PAT-12) — its field with the tile's own edge; no key
  for it [his «non mi va di usare la pencil… fuorviante»]. WHEN an open box on the day shows its icon
  THEN a tap on the icon goes to the thing in the Elenco (PAT-104 gains the icon). The dock's passi:
  the chip adds, a count tile with the corner types the total (W-123; built with PAT-99's redo).
  Changes VIS-86's «herb dot + ↺». Today: not built; drawn only.

- **PAT-13, addition — the rows under a riga are the riga's own** (Q-411 A «Cornice», his «yc», 5 Dec night; his «un'espansione…
  tramite il bordo», «sembra infilato a caso»). WHEN a riga's marca · confezione is open THEN the changing edge (R3)
  goes around the riga and the rows under it (its choices, its stati), 2 px in the riga's colour, in the rows' own gap —
  the name's tile keeps no edge of its own; the rows have one height (28 px) and one left edge; the row stays open
  after a pick, and shuts on a tap on the riga's name. **Changes PAT-111:** no voto beside a choice under a riga — the
  riga's own voto, above, changes with the pick [his «è ripetitivo perché sta sopra»]; the row's order is € a kg from
  the lowest. **Changes PAT-113:** a stato's tile keeps its fill and its border in the voto's colour, the voto's number
  goes (said to a screen reader), in every place. Today: built (`.k-iriga`, `ChoiceList` `row`, `StatoTiles`).

- **FD-96, addition — a preset on a saved pasto's riga** (domains/food.md; Q-410 (a), his «yc per il resto», 5 Dec
  night; his W-146 «anche nei pasti nell'elenco, dovrei poter presettare i loro stati, le catene di stati»). A saved
  pasto's own riga keeps a pick of stati beside its marca and confezione (`catalog_parts.defaults.stati`: no column),
  set by the chain's own rule; a genitore's food is set in the genitore (MOD-23). WHEN the pasto is put on a day — a
  tap or the Piano, one way — THEN each riga starts as eaten after its preset, each stato a number of the riga, on
  the pack it names, else his usual marca · confezione (Q-302 (a)); a day's riga changed after is its own, and a
  pasto changed after leaves the days as they are (ADR-0007). WHEN the pick is the one a riga has by itself (its
  parte edibile only) THEN nothing is kept; WHEN the chain no longer allows a preset on its cibo THEN the riga is
  written as weighed. The pasto's values, voto and each riga's voto in the Elenco read after them (totals = parts).
  Shown by PAT-113: the day's own row under the riga, in the Elenco, read when the righe open. Today: built
  (`core/food/preset.ts`, `meal.ts` `recipeLines`, `usual-brand.ts` `onUsualBrand`, `choices.ts` `presetChoices`,
  `MealIngredients`, `pasto-stati.ts`).

- **PAT-113, changed — the stati as squares (his W-147, W-148; Q-413 (A), Q-414, Q-415 N1):** WHEN a row holds more
  than three stati THEN each is a square with its drawing alone (its fill and its voto's border kept), the squares
  share the row and it never scrolls; the one last tapped is open: its name on the tile, its «cos'è» under the row.
  WHEN a square that is off is tapped THEN it is set and opened; WHEN one that is on and not open is tapped THEN it
  only opens; WHEN the open one is tapped THEN it is cleared (was: «a tap saves… a second tap undoes it»). A stato
  that is off is faint (42 %), one that is on whole — never in a lens. A riga's stati on are drawn first in its
  second line, open or shut; a line too long rolls (the standing rule). The riga being changed has its name lit in
  the frame's colour (PAT-13's addition, Q-411 A). A saved pasto in the Elenco has the keeping row of a day's pasto
  (Q-412 (a)). Today: built (kit `StatoTiles`, `IngredientTable`, kit.css `.k-statorow.sq`, `.k-metadraw`;
  `PastoBox`, `pasto-stati.ts` `pastoKeepVoti`).

- **PAT-13, addition — an open piece says whose it is** (Q-461 (A) «Cornice», his «yc», 11 Dec; his W-148 «deve
  essere chiaro cosa si riferisce a cosa, cosa si apre con cosa, la gerarchia… non delle dimensioni, ma magari del
  glow… il bordo è una di queste»; the sheet `LIFEOS/review/2026-12-11/inplace/sheet/`). WHEN a key opens a piece in
  place THEN the key carries the changing edge (R3: 2 px inside, its own colour) and its piece is framed in that
  colour — one frame around both where they touch, as a riga and its rows (Q-411 A); a piece opened from inside it
  (second level) has the same marks at 1 px; the values the pick changed glow in that colour (text; a drawing by its
  label); no size, place or ground changes for it (R1). WHEN a piece opens THEN it starts right under its key's row
  (the rows' own gap) or in the key's place, and is brought whole into view inside a panel that scrolls. WHEN its
  container grows for it THEN what stands beside it fills the new height or width — never an empty space (his
  W-169, 11 Dec: «la colonna a sinistra dei tasti che si riadatta allo spazio… deve valere sempre»). R3's «never
  a glow» stays for a field being typed. Today: built on a riga (`.k-iriga`, the name's glow) and on a serie in a
  sessione's box (Q-468 (U): `LiveCard` `steps`, the steppers 6 px under the bars' row, the bar's edge and their
  frame in the box's colour; the live gym keeps its own, not counted) and on a pasto's cost tile (Q-469 (S):
  `SmallFacts` `own`, each ingrediente's cost as a fact tile 4 px under the tile, the dearest first, one frame in
  the price's colour; with the half «Ingredienti» open the tap lights its rows and opens no row) and on a
  criterion of an open voto (Q-470 (V): `VotoAsk`, its «cos'è» a row of the criteria's grid 3 px under its row,
  framed in its colour; the panel grows by it and the view keys beside it fill the height, W-169). The three far
  kinds counted are built.

- **PAT-13, addition — a tile at rest says what a touch does** (Q-462 (A) «Angoli», his «yc», 11 Dec; his W-149 «va
  capito al volo cosa fanno se le tocco, cioè va intuito anche solo al vederle»; the sheet
  `LIFEOS/review/2026-12-11/inplace/sheet2/`). The corner (R4) is one language: top right, a tap changes this value
  (built); **bottom right, a tap opens a piece under it**; **top left, a hold does more**. A pick has no mark (it fills
  when on); an action is its icon alone, in the actions row (W-156); the box's halves are tabs and carry none. WHEN
  every tile of a row opens THEN the mark goes once, on the row's first tile. (R6, widened) A hold means one thing
  everywhere: it changes the thing itself — its name, its own number, its delete — never a second pick, never its «cos'è»
  (Q-506 (a), his «yc» 13 Dec, his W-177 (1)): WHEN a choice he changes has words THEN its tap opens its row of choices,
  whatever its count, and every choice carries its own «cos'è» in two lines under its name, read before it is picked
  (Q-507 (C); 170 px a choice, the next one in view). Built 13 Dec: kit `FactRow` `choose.of`, `useAboutFamily`,
  kit.css `.choosing.worded`, `.k-choicewhat` (a cibo's gruppo, an esercizio's movimento, attrezzo, lati). Today: built 11 Dec, only CSS
  (kit.css, after `.k-editable`): «opens» on a cibo's lens of stati, the micro bars, the voto, the price's tile, the
  barcode's camera, a session's serie, its legend and its chart's lines; «hold» on a marca, a confezione, a macro's
  ring. Not marked yet: the «cos'è» pieces (W-150, W-131), a number in a line, the views' dots, the live gym, the dock.

- **PAT-13, addition — a marca and a confezione changed and deleted by the hold** (Q-463 (M1), his «yc», 11 Dec; his
  W-163 «tab prolungato e si aprono i chip lateralmente»). WHEN a marca's tile is held THEN its name is the field and
  its bin stands beside it, one frame in its colour (Q-461 A); WHEN a confezione's tile is held THEN its grams are
  typed in its place, its price beside, its bin. The bin follows MOD-20: never on a riga and never priced, deleted;
  else archived — out of every choice, the days and prices keep it; one toast with «Annulla». A marca takes its
  confezioni with it. WHEN a riga of a day names a marca or a
  confezione archived since THEN that riga still reads its name («800 g · Lidl»), in no colour, and no other riga is
  offered it; a saved pasto that preferred it reads its cibo with no marca until it is put back. The price's tile in a
  held confezione's frame opens the price's own field; the grams typed say «Salvato · Annulla». Today: built 11 Dec
  (`core/food/remove.ts`, kit `VariantRow` `.k-held`, `day-brands.ts`), in the Elenco's cibo box; not on his phone yet.

- **PAT-13, addition — a change shown before it is written** (Q-464 (P1), his «yc», 11 Dec; his W-163 (10) «una preview
  di come apparirebbero tutti i dati cambiati… toccare la tile fa toggle… un tasto conferma»). WHEN a source brings
  values to a cibo (a barcode first) THEN the box shows itself as it would be: what is not written yet has the
  «previsto» shape (dashed, VIS-22), each tile that would change is yellowed (`--warn`), a tap on it keeps his value
  (a thin edge), a tile that would go stays as «—»; «Conferma» writes, the close key leaves all as it was. Nothing is
  written before «Conferma». Today: built 12 Dec (kit `Preview`, `core/db/dry-run.ts`, `offerFromCode`): the box read as
  the code would leave it in a transaction rolled back; in a cibo's box in the Elenco; not on his phone yet.

- **PAT-51, change — a «cos'è» tile** (Q-471 (A), his «yc», 12 Dec; his W-131 «il design dei consigli è rotto», W-150
  «il tasto del punto interrogativo… è completamente inutile»). An explained fact's tile (InfoTile `explain`: a gruppo's, a
  stato's, a criterion's, the gym's advice) shows its title and two lines of its text; a tap shows the whole text and its
  source in place, a tap again folds it. It has no «?» (its words are the explanation; «Come valutiamo» keeps its own
  door). Where a tap shows more it carries the corner «a tap opens» (Q-462 (A)) in its own colour; where it shows all
  already, none. «Come valutiamo» draws it whole (`open`), unchanged. Today: built 12 Dec (kit `InfoTile`).
  WHEN a «cos'è» tile was opened by a tap or a hold (Q-472 (b), his «yc», 12 Dec; his W-131 «scomparire al tocco di
  altro… solo alcune permanenti») AND a tap lands outside it THEN it shuts; a tap on its own row is the row's (its key
  shuts it, a sibling shows its own); a stato stays picked, only its words go. The tiles nobody opened stay (the gym's
  advice, «Come valutiamo»). Today: built 12 Dec (kit `shut-outside.ts`).
  Its words draw the app's own words with their kit look (Q-473 (C), his «yc» then «do c, i prefer with icons too», 12
  Dec; his W-131 «usa i loro kit, quindi colori e stili del carattere? O icone? E colori come misura di bonta»): a
  nutrient in its colour, bold, its kit icon in front, the two on one line; a criterion's name, as the texts quote it, in
  the criteria's condensed type; a criterion's judged number with its VIS-21 mark and colour. A rule's percentage stays
  plain (colouring it would judge a rule). The app gives the words once (`AboutWords` `terms`, `i18n/about.ts`
  `ABOUT_TERMS`). Today: built 12 Dec (kit `terms.tsx`); not on his phone yet.

- **MOD-20, addition — the archived are reached, and can go** (Q-465 (D1), Q-466 (a), his «yc», 11 Dec; his W-163 (6)
  «irraggiungibili e non posso nemmeno eliminarli», W-149 (1) «Uniamo le stesse cose»). The Elenco's chip «Disusati»
  shows what he hardly uses and what he archived, the archived with the bin in the star's place; an archived thing's
  open box has two actions, «Ripristina» and «Elimina». «Elimina» there hides it from every list, its row kept
  (`deleted_at`): the days that used it keep its name and numbers (ADR-0007), the export keeps it. Changes MOD-20's
  «elimina (only if unused, else archive)»: the first bin on a used thing still archives; the second, from the
  archive, deletes. A cibo's marche and confezioni go with it (they are its own, PAT-30), and come back with its
  «Annulla»; a pasto or a ciclo holding it still refuses, the pasto named. A thing merged into another is not
  in the archive's list: it lives on in the one kept. Today: built 12 Dec (`core/catalog/archived.ts`,
  `removeArchived`); not on his phone yet. Open, an archived thing shows its name, its uses and the two keys only (Q-474 (a)). The test first is built 12 Dec (`core/food/deleted-day.db.test.ts`): a day
  reads the same with its cibo deleted — its riga, the name, the drawing, the values read on view (`readDay`,
  `readFoodEstimates` do not drop a deleted cibo).
- **PAT-42, change — the band of sort keys is thin** (Q-489 (A) «Sottile», his «yc, ricordati che vengono usate
  anche altrove», 12 Dec; his W-145 «le tile di ordinamento sono quasi sempre troppo grosse»): every band of sort keys,
  and the filter chips that share it, is drawn at the one height of a riga's rows (28 px, Q-411 A), words 12 px, 4 px
  apart, the band no taller than its keys, still framed tiles, each touched over 44 px (PRD-12's strip). One class for
  every place (`.k-sortband`: kit `Collection` — the Elenco's lists, the add on Oggi, a pasto's add of righe —,
  `SortChips`, `ChoiceList`). Changes VIS-105's «32 (a pill, a chip, a door)» for these keys only; the area chips
  (PAT-95) and the Elenco's shelves are navigation, not this band, and stay 32. Today: built 12 Dec (`kit.css`).
- **PAT-13, change — a micro's amount is a cell** (Q-490 (A) «La cella», his «yc», 13 Dec; his W-126 «la linea
  tratteggiata sotto… è orribile… rompe tutti i design»): in a cibo's box each micro row whose amount he can change is a
  `.k-editable` tile — the fact tiles' corner, top right, in the box's colour; no dashed line; a tap on the amount types
  it (R6; a hold before), a tap on the rest of the row says what it is (Q-304 (a)); typed, the row's own edge 2 px
  inside, the field with no rim. A lit stato's factor in the same row is typed by a tap too, under the same corner.
  Today: built 13 Dec (kit `MicroSky`, `kit.css` `.k-msky-row.k-editable`).
- **PAT-13, change — a value's parts he can change are cells** (Q-494 (B) «Due celle», his «yc», 13 Dec; Q-491 (B); his
  W-126 «la linea tratteggiata sotto… è orribile»): a chart head's value in parts with a tap each (a sonno's bed and wake,
  Q-387 (a)) is one tile a part, side by side and filling the row, each with the fact tiles' corner; no «–», no dashed line;
  the part whose clock is open has its own edge 2 px inside (`aria-expanded`). Parts with no tap stay one tile with «–».
  Today: built 13 Dec (kit `ChartHead` `parts[].open`, `kit.css` `.k-chead-val.ends`; `useVoceClock`).

- **VIS-86, change — the one clock is a ruler of his day** (Q-493 C3 «Sull'ora», his «yc», 13 Dec; Q-492 (C); his W-133
  «troppo grosso e il design troppo semplice… range di fasce orarie… più probabili», 13 Dec «nessun ritardo… perché
  l'hai fatto verde… stili generali… più sottile»): every typed time opens under it as one piece, kit `ClockPicker` —
  replaces «hours on two rings 0–11 · 12–23, then minutes 0–59»: a ruler of 24 hours in the look every box shares
  (`--vt`/`--vs`), ink, no hue; his hours for that thing drawn behind it as bars (the middle half lit), the ruler
  starting 12 h from his peak so a night is never split; the time a light tile riding the line, held inside the ruler,
  a tap types it («7», «0730», «7:30»); a finger dragged on the ruler moves it at once, 5 minutes a step; − and + at its
  ends move 15 minutes; arrows 5, page keys 60. Under it save · no time · cancel, drawn 36 and touched at 44; only save
  writes. 110 px high (the dial 368). His hours: a voce's own thing's when done ≥ 5 times in 90 days, else its kind's (a
  night's start or end for its two ends), read when the clock opens (`voceBand`, never with the page); the day's start
  in Profilo: the share of his nights asleep at each hour. A press on the time that moves drags; one that does not
  types. Today: built 13 Dec (kit `ClockPicker`, `core/day/hours.ts`).

- **MOD-60, change — a type's advised hours are relations on an anchor** (Q-503 (a), Q-504 (a), his «yc», 13 Dec; his
  W-133 «range di fasce orarie migliori per quella cosa... o piu probabili... un motore molto intelligenete e completo»):
  a relation also declares a type's **advised hours** — an anchor (the day's wake · its bed · a sessione's start or end),
  a gap [min, max] in minutes, its source and its strength (guideline · meta-analysis · position stand · convention ·
  stima). The anchors come from the day itself (its own night, its sessione, done or previsto), else his usual (bed and
  wake: the middle of his last 30 nights). The rules (`proposal.md` «Step 4c», A–J): bed at his usual · wake bed + 7–9 h ·
  weigh-in wake → + 60 min · a pasto session − 3 h → start, session end → + 2 h, and up to bed − 2 h · coffee up to bed −
  9 h, 13 h above 150 mg (`lastDoseAt`, Gardiner's 8,8 and 13,2 rounded) · water up to bed − 2 h · a sessione ending ≥ 2 h before bed. A pasto with ≥ 30 g protein and ≥ half its kcal from
  protein is a **protein snack** (Q-504 (a); ISSN 2017): bed − 60 → bed. Creatina and the rest: no band. A weak rule's
  band says «stima» (PRD-22). The numbers already in code move into this one declaration unchanged (`MEAL_SESSION`, the
  last coffee, water before bed). WHEN a voce's clock opens THEN the advised band is its type's rules read on that day's
  anchors, or none. The anchors are read from what the day's page already holds, no read of its own: wake = the end of
  the day's night, bed = tonight's sonno when logged else his usual (never a default hour), the sessioni with both ends;
  a sonno's end hangs on its own bed, its start draws none (its rule hangs on his usual, which the bars draw; rule 03).
  Drawn on the clock (Q-505 (A), his «yc» 13 Dec): a 4 px strip on the bars' foot, solid where the rule is sure, the
  bullet's planned hatch where it is a stima; where two overlap the sure wins; the bars and the line's dot go up over it;
  no word (the drawing says in or out). Today: built 13 Dec — the rules (`core/kinds/advised.ts`), `advisedSpans`
  (`core/engines/time/advised.ts`), the snack's line (`core/food/snack.ts`), the anchors and each voce's spans
  (`features/day/advised.ts`, on Oggi's rows), the strip (kit `ClockPicker` `advised`, `advisedRuns`).

## Still to draw
- The mark on the gym's serie (a sessione made for it, with its slice); a tile's «cos'è» where a tap
  now changes (the gym: W-131's study).

