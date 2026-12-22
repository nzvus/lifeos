# Delta — adding, redone whole

Written 30 Nov after stop A (his «yc» on Q-129…Q-136, proposal §7) and his words on the add
tile (§8). Each row cites its zoom and ORCA cell. «Today» lines say what is built now; the
rounds (tasks 3–5) turn them to «built» with a test citing the ID.
**The word «confezione»** (his «yc» on Q-144 (a), 30 Nov): one idea had two names — the glossary
said **format**, the screen «Confezione» (`i18n/food.ts`, 7 strings). It is **pack**
now; the spec's 84 «formato» are renamed when this delta is merged (task 6).

## ADDED

- **PAT-109** (patterns.md §6, Z3; ACT-01, ACT-24, ACT-30, ACT-31) **The add tile** — one kit
  piece for every add (his 30 Nov, §8: «un tipo generale per le tile di aggiunta… tile di +
  che si trasforma in tile di ricerca con tile di risultati»). Shut, a «+» tile at the head of
  what it adds to (never at the end, VIS-110); a tap turns it, in place, into a search tile
  with the result tiles under it — each result the type's own closed box (PAT-30), the
  type chips above them when more than one type can come (PAT-43), sorted «Adesso» first
  (PAT-42); the last result «+ Nuovo …» makes the thing in place (PAT-11). A tap on a
  result adds it (PAT-60); inside a box (a meal's lines) a result is the line's own row, name
  · kcal, not a box in a box (his «yc» on Q-272 (a), VIS-04). The same piece in the Library's head, the dock open (PAT-99), a
  meal's lines, a brand's packs, and the gym's row of exercises when its change comes
  (W-34). [his §8; Q-130 (a), Q-131 (a)] Kit: ◐ `AddTile` on Today (an empty time, the dock open,
  a meal's lines; 3 Dec); the Library's head is the same `ListHead`, the add drawn in its look (Q-274 (a)); a brand's packs and the gym still to swap.
- **ATT-167** | OBJ-22 | presa a dosi, la dose e il suo nome («1 capsula · 7,2 g», «3,4 g») |
  food.intake, food.dose, food.doseName | done, amount | yes/no, name | word | 0 | — | ◐ |
  FD-64, his «yc» on Q-132 (a) and Q-145 (a) — a tile on the ingredient's box: the mark,
  proposed on by a compound; the dose is its «Di solito» (PAT-107), one number, not two;
  a marked ingredient is listed in Intakes.
- **ATT-168** | OBJ-22, OBJ-25, OBJ-27, OBJ-28, OBJ-29 | preferito | settings.dock | done |
  yes/no | word | 0 | — | ○ | his W-24, «yc» on Q-135 (a) — one mark, set by the hold as
  every action (PAT-13); it is what is pinned in the dock (PAT-99).
- **ACT-50** | OBJ-22 | preferito | held, as every action of the thing (PAT-13): «Preferito ·
  Togli dai preferiti» | Q-135 (a) — the same on OBJ-25, OBJ-27, OBJ-28, OBJ-29.
- **ACT-51** | OBJ-02 | change | its chip in the dock, held: the dose as a field; what he
  types is his «Di solito» (PAT-107) | Q-131 (a), his W-26 «modificare la quantità che
  apporta quel bottone».
- **product.md §3** — a row: a thing marked to reach first | **preferito** | «le cose che
  usi di più, prima» | — (his W-24, Q-135 (a)).

## MODIFIED

- **PAT-10** (patterns.md §2, Z3; ACT-01, ACT-02) | Aggiungi | taps where the thing will
  show (PAT-100): a gap or «adesso» on the rail, the head of a list, the dock | the add tile
  opens there (PAT-109), ranked «Adesso»; a tap on a result puts it there (PAT-60) | Kit ✗
  `AddTile` (round 2); today `AddPanel` (features/add) on Today's head and its empty times,
  and a meal still opens its page.
- **PAT-60** (patterns.md §6, Z3; ACT-01…03, ACT-09, ACT-18) **Adding in place**: nothing
  covers the page; what appears pushes the rest down or slides sideways. **One way, for
  every type** (Q-129 (a)): a pick → the entry is on the rail at once, at the spot's hour
  (MOD-15: now or before done, later planned) → its own box open there, changed in
  place (PAT-13); the toast says it with «Annulla». No form, no composer, no page, no
  «Salva». A saved meal comes with its lines at his «Di solito» (MOD-51), its box on
  «Ingredienti»; an ingredient alone is a meal of one line; an ingredient with a dose
  is an intake (FD-64); a route is its trip (BD-43). A line is added at the head
  of its card's lines, an object at the head of its list (PAT-109). An unknown thing
  becomes an estimate object at once (FD-92). [his 20 Nov «on place negli stessi posti…»; his
  W-16, W-26; Q-129 (a)] — Today: partial — a planned's tick, the water, a routine's start
  and a route are in place; a meal and an intake still open `/aggiungi/*`.
- **PAT-99** (patterns.md §6, Z3; ACT-08, ACT-51) **The dock is the add, shut** (Q-131 (a),
  VIS-70): one strip stuck above the bar on Today. Shut, its chips are the first results
  of the add (PAT-109) for now: his preferiti (PAT-42, ATT-168) in his order, then the
  rank «Adesso»; any thing can be a chip — an intake, a meal, a route, a routine,
  the steps, the water. Every chip says its amount («Creatina 3,4 g», «Porridge × 1»,
  «Acqua 250 ml», «Passi +500»); one tap logs (PAT-60), held the amount is a field and
  what he types is his «Di solito» (PAT-107). A chip leaves when its thing is done for the
  day (MOD-51's standard, as before; the steps stay). Open — its «+» chip, held at the
  strip's right edge outside the sideways row (VIS-110) — it is the add tile whole, with
  its search and «+ Nuovo» (his W-26: «una ricerca anche lì e un'aggiunta anche lì»). The
  edit of 29 Nov (Q-98 (a): «‹ · nome · ×» in the strip) stays for the order of the
  preferiti. Kit: `Dock` ✓ (to extend). — Today: the dock of 29 Nov
  (`packages/kit/src/Dock.tsx`, `features/day/DayDock.tsx`, `core/account/dock-row.ts`);
  amounts fixed but the steps, no search.
- **PAT-100** (patterns.md §6, Z3) **One grammar, three spots**: on the thing's card —
  change, skip, start from, merge, archive, drill, compare, why, preferito; where it will
  show — at a time on the rail, at the head of a list or of a card's parts (never at the
  end, VIS-110), always the add tile (PAT-109); **one** named shortcut, the dock, which is
  the add shut (PAT-99) — the «+» in the day's head goes (Q-131 (a)) — and Gym
  (PAT-63). No ⊕, no page for an action; `orca/actions` lists each action's spot and
  `check.py` refuses ⊕ there. Kit: ✗.
- **PAT-42** (patterns.md §4, Z3) — the text stands, and adds (Q-130 (a), Q-135 (a)): a list
  opened to add, and the Library's lists, have one key more, first: **Adesso** — his
  preferiti first, then what he logs at this hour (± 90 min), then use (MOD-51; the
  replay of 29 Nov: the saved meal he picked in the first 8 77 %, proposal §2). Adesso
  has no way to turn. Kit `SortChips` ✓ (a key more).
- **FD-64** (domains/food.md §7, Z5; OBJ-02, OBJ-22, ATT-13, ATT-63, ATT-167) **An
  intake is an ingredient taken at its dose** (Q-132 (a); his W-27 «spero non siano
  pasti registrati… ripensato da capo»): one family «what you take in» — ingredients ×
  amounts at an hour; a meal has several lines, a ruolo, a score; an intake one
  ingredient at its dose, no ruolo, no score, judged by what it carries (FD-62, FD-63,
  FD-65); the water keeps its type for the ml (FD-73). An ingredient is taken by doses
  when it bears the mark «presa a dosi» (ATT-167; Q-145 (a), 30 Nov: a «Di solito» alone
  never makes one — Walnuts), proposed on when it carries a compound of FD-65, always
  editable; the kcal rule (≤ 4/100) no longer names one. Its dose is its «Di solito»
  (PAT-107), else his usual (MOD-51). One
  tap logs dose × 1; counted in nutrients, compounds and fluids; inside a meal it stays a
  line. It lacks a role, a score, the energy strip and kcal on its row; it has its
  compound's line on the day, «presa · non presa» per day and an optional daily goal
  (ATT-13, ATT-14, ATT-63, ATT-64). The Library lists them: **Intakes**, the
  ingredient's own box with the dose first. Supersedes «an assunzione refers to a pasto
  salvato» (his «yc» q2 20 Nov, Q-30 24 Nov). [FOOD-03, FOOD-05, FOOD-44; Q-132 (a), 29
  Nov] — Today: the mark and the compound's proposal built, the kcal guess gone
  (`core/food/intake.ts` `intakeOf`, its test); his data moved into one shape by
  `intake:dose` (he ran it 30 Nov); the Library's «Assunzioni» built (`shelves.tsx`), its
  box the ingredient's as it is (the dose tile first: round 2).
- **FD-01** (domains/food.md §1, Z5; OBJ-22…24) — the levels and the resolve stand; adds the
  box (Q-134 (a), his W-23 «se tutto dipende dalla marca… dovrebbe avere la priorità come
  selezione»): **one box, three levels** — the ingredient's head holds its name, group,
  score, «Usato in»; the brand is a tile of the head, chips only from two up; each pack
  one tile: size · price · €/kg · its barcode. A pack with no size asks «? g», never a
  word in place of the size. A brand and a pack get the actions of every thing, held
  (archivia · elimina, PAT-19, PAT-20). «Usato in» names the pack only where there is
  more than one. — Today: built (levels); the box is the old one (brand as a row and a pick).
- **OBJ-02** | intake | an ingredient taken at its dose: one line, no role, no score |
  entry | intake | intake | ◐ | FD-64, Q-132 (a); 99 in his data (52 → a saved meal, 47
  → the ingredient, 5 logged as meals)
- **OBJ-24** | pack | a package of a brand: size, price, €/kg, barcode — a tile in the
  ingredient's one box | object | intake | format | ✓ | FD-01, FD-03, Q-134 (a); 2 split
  in two (Macinato di suino › Lidl, Doppio concentrato › Campo Largo)
- **OBJ-26** | assunzione salvata | an ingredient marked «presa a dosi» (ATT-167); no meal
  saved stands for it | object | intake | intake_item | ◐ | FD-64, Q-132 (a), Q-145 (a)
- **ACT-01** | OBJ-01 | log | the add tile at its hour on the rail, or the dock; a pick is
  on the rail with its box open (PAT-60) | Q-129 (a)
- **ACT-08** | OBJ-02 | log | a dock chip, one tap, its dose × 1 | proposal §113, Q-131 (a)
- **ACT-09** | OBJ-02 | log | the add tile at its hour, as every entry (PAT-60) | Q-129 (a)
- **ACT-24** | OBJ-22 | log | Library: the add tile at the head of the list, «+ Nuovo» made in
  place (PAT-109) | his W-26, Q-130 (a)
- **ACT-30** | OBJ-23 | log | inside its ingredient's box, the add tile at the head of the
  brands | FD-01, Q-134 (a)
- **ACT-31** | OBJ-24 | log | inside its ingredient's box, the add tile at the head of the
  brand's packs | FD-01, Q-134 (a)

- **product.md §3** — the row «a thing you reuse» names **pack** in place of format;
  «formato» joins its «Not» (Q-144 (a); his W-23 «confezioni»; the screen's word).

## REMOVED

- **The «+» in the day's head** (Q-58 (a), 25 Nov) — replaced by the dock open (PAT-99,
  Q-131 (a)).
- **«Tutti i tipi»** — the add's own doors; the type chips of the add tile in their place
  (Q-130 (a)).
- **`/aggiungi/pasto`, `/aggiungi/assunzione`, `/aggiungi/attivita`, the composer for a
  meal, `/voce/[id]`, `/percorso/nuovo`** — deleted in round 3 once their jobs are in place
  (PAT-60, PAT-109). PAT-14 («Salva» while composing) stays for what is still composed
  elsewhere (a new object's form, PAT-61).
- **The kcal guess of `intakeOf`** — the mark decides, a compound proposes it (FD-64,
  Q-145 (a); the `intake` flag stays as the mark «presa a dosi»).

## W-41 — the score element, one for every thing

Written 1 Dec from his Q-155…Q-175 (BACKLOG W-41, verbatim there) and the page
`LIFEOS/review/2026-11-30/w41/index.html` §«Decided» (17 rounds); Q-170 (a) and Q-172 (a)
by his «yc», 1 Dec. One kit piece replaces `CriteriaTiles`, `CriteriaPick` and the box's
mini skyline (`Box.tsx` miniVoto). Kit: `Voto` (VIS-113, VIS-114) built 1 Dec, slice 2; `Trend` (VIS-115) and PAT-106's rows, slice 3.

### ADDED

- **VIS-112** (visual.md §11, Z3) **A row of tiles takes its tile's whole width** (his 1 Dec,
  Q-175: «prendi tutta la lunghezza della tile, questa deve essere una regola in
  generale»): a row of tiles or a key inside a tile is spread over the whole width, its
  items centred in equal parts; never packed to the left with an empty right. Measured by
  `ui-check` (rule 09).
- **VIS-113** (visual.md §11, Z3; ATT-05, ATT-18, ATT-36, ATT-42, ATT-56, ATT-116) **The score element** (his 30 Nov night «se riformuliamo
  l'elemento del voto, va riformulato ovunque»; Q-166…Q-175): one element for every score —
  food, meal, exercise, session, the day. **Shut**: the bars strip (width = weight,
  height = score) and the number tile. **Open**: the chart on top — the **fan** from 5
  criteria (angle = weight, reach = score), else the **bars** (Q-168, his «il fan da solo
  non è bello»); both on one zoom of the scale for every score — 0–40 the inner quarter,
  40–70 the next 30 %, 70–100 the outer 45 % (his «equalizzati», Q-173); open, the chart reaches only to the 70 when nothing (criterion or comparison) passes it, the change animated (Q-177 (a)); the shut strip keeps one scale; wedges and bars
  flat, one gradient, one shadow (0 4 8 px, 35 %); the ottimo line (70) one crisp light
  line, 2 px, over the fill, the 40 a faint dash (Q-173, Q-174); a comparison hatched only
  where higher, its edge alone where lower, said by a key under the chart (VIS-112: «meglio» ·
  «peggio», only those drawn · the other named once with its score); a brand is read against the
  best of its other brands (the W-41 study, 1 Dec), a meal against its day not yet
  (W-25); each criterion's icon inside its own sector —
  on the fill where it fits, else in the sector's empty part in its colour (Q-171, Q-174).
  **Under it**: a detached side column (fan · the number · bars) as tall as the grid
  (Q-174); the number tile filled from the bottom by a wave to its percentage, in its
  judgement colour (Q-175: «le tile dei voti non sembrano tanto tile dei voti»); at its
  right the criteria in one ground tile, built as the meal's own grid (VIS-114), by
  priority, scrolling past 5 rows. **A tap** on a row, a wedge or a bar rings it, dims the
  rest and opens its «Come valutiamo» tile in place (two lines, «?» a full-height strip at
  its right; PAT-51). **Time**: none on a food (Q-168, his «il voto nel tempo del pasto non
  abbia molto senso»); an exercise's chart is VIS-115.
- **VIS-114** (visual.md §11, Z3; ATT-05, OBJ-22) **One grid for every list of measures** (Q-171, Q-173: «guarda
  meglio i nutrienti e gli ingredienti… se son fatti male, rifalli»): the `k-kcols` grid —
  rows 28 px, name 11 px with its icon over a 3 px bar, gaps 3 px, the number column 13 px
  centred both ways («−26/35»), the side label 20 px, the list as tall as its rows. The
  same for nutrients, ingredients and criteria (VIS-113).
- **VIS-115** (visual.md §11, Z3; OBJ-27, OBJ-45, ATT-116) **An exercise's time chart** (Q-169: «quel grafico lo
  sostituisce alle barre?» → yes, Q-171…Q-175): under the cube, in place of the bars — 7 ·
  30 · 90 as a column at its left spanning its height; at its right **Strength** (e1RM, TR-21),
  **Volume** (working sets per week against 10–20, TR-25; Q-172 (a)) and **Score** together,
  each in its colour, on a background grid of weekly lines with the months named; its key
  one row spread over the width (VIS-112). 7 days shows the week's sessions as points with
  their dates. Then the criteria (VIS-113).

### MODIFIED

- **VIS-43** (Z3; ATT-05, ATT-42) — the score chip's skyline becomes VIS-113's shut state (the bars strip + the
  number tile with its wave); the open rulers per criterion become VIS-113's grid. Closed
  rows (Library, the day) keep the strip small, never gone (his 15 Nov).
- **VIS-102** (Z3) — verdict → the **score element** (VIS-113), shut the strip, open fan or bars.
- **VIS-107** (Z3; ATT-05) — the score bar's columns are VIS-113's bars (the fan from 5 criteria); the
  split by part (MOD-61) and the lit pieces stay.
- **PAT-52** (Z3) — the judgement chip of a score is VIS-113's number tile; `Judge` and `Fascia`
  stay for a single measure.
- **PAT-51** (Z3) — from a score, «Perché?» is first the criterion's «Come valutiamo» tile in
  place (VIS-113); its «?» opens the sheet.
- **PAT-106** (Z3; OBJ-05, OBJ-06) — the cube is one ground tile in three rows (Q-175): **Le set** (on a cut
  axis, the last time a dashed outline, warm-ups shaded) · the run · the key «fatto · di
  solito · ultima volta» as three tiles spread over the width (VIS-112). **Nel tempo** is
  dropped from the cube: it repeated VIS-115 (rule 03, round 17); Per exercise, Per
  muscolo, Confronta stay for the session.
- **MOD-43** (Z2; ATT-18, ATT-116) — adds (Q-157 (a), Q-170 (a)): the exercise's criteria are **graded**, with
  ranges — progressi (the e1RM change against his own spread), recuperi (minutes off the
  planned rest), volume (a fraction of the plan), sforzo («missing» without RIR, PRD-23) —
  and two more from data he logs: **costanza** (sessions of the exercise done vs planned
  in its routine, the last 4 weeks) and **tenuta** (the reps' drop from the first to the last
  work set at one load). Six criteria: the exercise draws the fan (VIS-113).
- **TR-25** (Z5; OBJ-45) — adds (Q-172 (a)): on a chart «Volume» is always the working sets per week
  against 10–20; the tonnage is never drawn as «Volume» (round 13 found it misnamed).

### REMOVED

- **The criteria tiles** (`CriteriaTiles`), the separate pick (`CriteriaPick`) and the
  box's mini skyline — VIS-113 in their place.
- **The cube's «Nel tempo» cut** — VIS-115 (PAT-106 above).

## W-45 — a planned's origin (his 1 Dec «scritta fantasma», Q-180 (a) by his «yc»)

### MODIFIED

- **PAT-97** (patterns.md §1, Z3) — «each line saying where it comes from (its ritmo as a tag,
  else «solo questo giorno»)» becomes: **a planned's block or blocco is the first tile of its
  action row**, before Done · Salta, and opens it; a planned put by hand says nothing (no
  free text, VIS-111; nothing said twice, PRD-29). Today: `features/day/from-tag.ts`, the tile
  in `EntryRow`'s acts; tested in `from-tag.test.ts`.

## W-40 — the food's and the meal's box: brand and pack, kcal and six tiles, the price by part

Written 1 Dec night from his Q-152 answer, Q-153 (a), the refused Q-154, his answer to Q-191 and
his «yc» on round 3 and Q-192 (a) (BACKLOG W-40, verbatim there); the page
`LIFEOS/review/2026-12-01/w40/index.html` (rounds 2–3, before | after at 360 and 320); the study
`w40/study.md` (what he does: adds a brand almost daily, prices packs, rarely switches).
Built on branch `w40-build` (stacked on W-28's #436).

### MODIFIED

- **PAT-103** (Z3; ATT-150) — a food's brands are the **first row under its title**, its picked
  brand's packs the row under it (size, price), «+» first in each (VIS-110); both rows
  28 px; a brand has a colour — the food's brands in the order of their ids take coral, cyan,
  violet (far from the macros' and herb's hues, VIS-105's lightness) — drawn as the chip's
  stripe and its fill when picked; its packs a lighter shade. A pack's price is
  typed holding its chip (Q-52 (a)); its tiles leave the facts row.
- **VIS-50** (Z3; ATT-07) — in a box's measures (`Nutrients` inline): the **kcal a thin whole row**
  holding its parts, as the score's total; under it six tiles — protein · carbs /
  sugars · fat / saturi · fibre · micro («n/m coperti») · sale; sugars, saturi and sale
  leave the facts row and are typed holding their tile. The kcal's parts follow the box's
  halves: «Nutrienti» on, every macro's pieces in its colours, each its share of the kcal;
  «Ingredienti», by ingredient (micros hold no kcal). The «—» is drawn only beside judged
  tiles: where nothing in the box is judged (a food, the Library's meal, FD-35) no mark.
- **FD-83** (Z5) — a meal's price shows behind «Ingredienti»: a thin whole line at the table's
  head («≈ 1,38 €»), its parts the ingredients; each row its share under its grams; in the
  Library from today's prices (FD-81), on the day from the line's snapshot (FD-82).
- **VIS-113** (Z3) — shut, each criterion's icon over its bar, see-through (his 30 Nov round 8,
  dropped by the decided summary; his 1 Dec «dove sono?»).
- **Q-184 (a)'s row score** — the Library's meal shows each ingredient's food score in its link
  tile, as the day does (his 1 Dec «conformerei»): one judge, `foodScore`.
- **The criterion → measures links** (§200, `CRITERION_SOURCES`) — «valore» reads the price: it
  lights the pack picked, the price line and «Ingredienti»; «limiti» reads sale too.
- **The barcode band** (his §226) — a row like the others: no padding of its own, its field on
  the rows' edge, one cell high (36 px), 4 px between its pieces (measured, `band.mjs`).

- **FD-01 / FD-03** (Z5) — a pack picked shows its own: its barcode in the band (FD-03),
  and, where its label differs from its brand's, its numbers and its score (FD-01's «formato ›
  marca», Q-153 (a); on his data Gnocchi › Grandma Mia › gnocchi: sale 0,8, saturi 0,1, score 46
  against gnocchetti's 44).

- **Zone 2, the icons** (his 30 Nov «un'icona leggermente diversa per il tipo di confezione… per
  tutti i kit») — the kit's `ui` set: «Marche» a tag, «Confezioni» the box; a row's «+» draws its
  row's (`VariantRow` `kind`), so every place that shows a brand or a pack row gets it.

- **FD-01, a pack's own label typed** (Q-194 (a)) — with a pack picked, a measure held
  and typed is that pack's: saved on it where it differs from the brand's, removed where
  equal (it follows the brand again; `core/food/pack-label.ts`); a tap on the picked pack
  unpicks it and the box shows, and saves, the brand's own. The `format` type declares the
  label fields.

## Stop B — his «yc» on Q-269 (a), Q-270 (a), Q-271 (a), 3 Dec

Written from the stop B page `LIFEOS/review/2026-12-03/stopB/index.html` and his «yc» (BACKLOG
W-57). Built on `add-round2` (#453).

### MODIFIED

- **MOD-01** — a type declares, beside its name, **his other words for it** (`aliases`, at most
  eight), searched with the name by the one search (PAT-41); the weigh-in: «peso» (product.md §3:
  «Peso» the measure's name). WHEN he types «peso» in the add THEN the weigh-in is among the
  results.
- **PAT-109** — a row of the add says **what its entry will say**: a food and a saved meal the
  kcal of what one tap writes (its lines, `foodTap`, the same totals the entry reads), an
  intake its dose, a kind its last number; no line under it (the order «Adesso» says why,
  Q-270 (a)). The box drawn at the tap is the entry's own (its kind's glyph, its role from the
  hour); only what the server computes (the score, the macro strip) comes after. WHEN a pick of
  Walnuts is drawn THEN its box shows the same glyph, time and «99 kcal» as the server's entry.

