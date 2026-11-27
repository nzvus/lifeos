# Delta — five places by action (ADR-0063)

> **Merged into the spec 20 Nov (round 1, Deliver ①; proposal §123)**, each row with an honest «Today:» (built, or which Deliver step builds it). Corrected while merging: PAT-01 and PAT-95 lose ⊕ (his §113); PAT-97's «Piano holds no days» became «the Piano is the rail after now» (reframe §14). New: PRD-04, MOD-58, VIS-64, VIS-100…105, PAT-60 (adding in place), PAT-100. Kept until the change archives.

## MODIFIED
- **PRD-16** (product.md §2) One map: two spaces — Il tempo (one timeline: window and position
  are actions) and Le cose (the catalog) — and the bar's five places by action (ADR-0063) as their
  presets; the area is a filter | P7, ADR-0063, reframe §3 (his «yc per ora», 20 Nov)
- **PRD-03** (product.md §1) … a new kind of thing is a registry entry, and a new kind of view an
  engine entry (MOD-56), never a new page or a page's drawing | reframe §7
- **PRD-19** (product.md §2) Everything one tap away, never everything in view; as many levels as
  the data has (drill), at most two in view at once | his §99, reframe §7
- **PRD-20** (product.md §2) Fewer written numbers, more information in channels (condense as much
  as possible without losing comprehensibility or beauty, his §100); each number with its
  «Perché?» | reframe §7
- **MOD-15** (model.md §2) The time decides the state: after now (beyond the slack) a voce is
  previsto, at now or before it is fatto, whatever was tapped; no control asks it (PAT-60's
  «Adesso · Previsto · Prima» and the composer's «Mangiato · Previsto» go); a voce with no time is
  previsto until done (no exceptions for now). The slack is a setting, 20 minutes by default; a
  past previsto never done follows a setting: saltato (default) · da confermare · confermato. In a
  folded part of the day a previsto's icon is drawn dashed | his 15 and 20 Nov, reframe §11 —
  Today: built (`core/entries/timing.ts`, `core/account/timing.ts`, `readDays`; proposal §111)
- **product.md §4** «Not now» loses «step windows and a vertical movement layer» (movement
  refactored, reframe §12) | his «yc», 20 Nov
- **PAT-01** (patterns.md §1) One `(app)/layout.tsx` holds NavBar (Elenco · Piano · Oggi ·
  Andamento · Obiettivi, Oggi the middle item and the start page) on every page; pages never mount
  it. ⊕ floats above the bar's corner on every page and opens the one Capture (PAT-10, PAT-60;
  his «yc», 14 Nov). WHEN a sticky «Salva» is on the page (PAT-14, PAT-61) THEN it sits just above the bar.
  One exception: a running gym session is full screen, left with «Finisci» or «‹ Oggi». On desktop
  the bar is a side rail, same five, same order. Kit: `NavBar` ✗ (today: the five areas, ⊕ in the
  layout). [ADR-0063]
- **PAT-03** (patterns.md §1) A place = one page that answers one question over every type:
  Elenco «Cosa ho?», Piano «Cosa farò?», Oggi «Cosa sto facendo?», Andamento «Come sta andando?»,
  Obiettivi «Dove vado?». Each is a registry-driven view; WHEN a type has nothing in a place THEN it
  has no line there (no empty page, no empty tab). The four tabs are gone. Kit: `AreaTabs` removed
  ✗. [ADR-0063]
- **VIS-40** (visual.md §5) One Box for every item. Head = icon · title · value or score chip ·
  at most one short action; more, or a long one, on their own line bottom right. A Box that opens
  has levels («Oggi a livelli», his «ap yc», 14 Nov): closed = the head and one thin strip (a
  meal: where its energy comes from, each macro in its colour, as long as its share of the day's
  kcal) and the line's actions; open = what it says (the costliest part, the sub line, the pills,
  the four thin bars) and a row of doors, «Voto» first, then «Nutrienti», «Cibi n», «Costo» —
  WHEN he taps a door THEN its panel opens below and any other closes; a door with nothing behind
  it is a plain chip. `card` (L3) or `row` (L4). The icon is centred on the head and its meta line
  while the box is shut, and sits on the title's line when open (his 16 Nov «centrare le icone
  ogni volta invece di metterle in alto»; proposal §53–§54, waiting for his word on the
  photos). Kit: `Box` (`doors`) ✓.
- **VIS-61** (visual.md §7) Parts of the day as sky bands, as today, and a band that holds
  something closes («Oggi a livelli» step 4, his «ap yc», 14 Nov): WHEN he taps it THEN its voci
  hide behind it and it says how many and their kcal, with their icons («6 voci · 976 kcal»; at
  ≤ 380 px the kcal only); a second tap opens it. At first only the part where now is (a day
  gone: the last one holding something) is open. Kit: `DayPart` (`onToggle`) ✓.
- **VIS-43** (visual.md §5) Score chip: closed = unframed skyline coloured by band + the number in
  its band's colour, **no word and no line under the head** (his 15 Nov: «"è costata di piu" non
  mi serve, lo posso vedere dai voti»; F1 of 13 Nov). Open: one ruler per criterion. The word
  stays in the chip's label for screen readers. Kit: `Box` ✓.
- **VIS-52** (visual.md §6) The zones ruler under every judged bar — macros, limits, kinds and now
  **kcal** — with no word beside the number: «le parole "ok", "pessimo" eccetera non le voglio…
  ci sono gia le barre grafiche e i numeri e i colori e le forme» (his 15 Nov). Kit: `Nutrients` ✓.
- **FD-31** (domains/food.md) A row for the day's kcal, the app's edges (FD-30 «*»), against the
  day's target T: pessimo < 0.9 T · ok 0.9–0.95 T · **ottimo 0.95–1.05 T** · ok 1.05–1.1 T ·
  pessimo > 1.1 T · da evitare > 1.25 T* (his 15 Nov: «la barra delle calorie dovrebbe colorarsi
  anche lei in base ai range»). `kcalRange` in `core/engines/targets/ranges.ts`.
- **PAT-51/§3** Where the day's targets come from («dispendio ≈ … per il ritmo dell'obiettivo»)
  is said once, in Obiettivi, not under «Il giorno» (his 15 Nov).
- **PAT-74** (patterns.md §7) The toast: one at a time above the bar, 5 s, «Annulla» and at most
  **one other choice** when the act had two sensible outcomes: after «Fatto» on a previsto that
  took the tick's time, «tieni le 20:00» puts the planned time back (still fatto); «Annulla»
  after it swaps again (proposal §23 Q2, his «yc» 15 Nov). Choices never wrap. Kit: DayView's
  toast ✓ (`swapPlannedStart`, `core/entries/write.ts`).
- **MOD-30…32, MOD-36** (model.md §3) Planning by **giornata tipo** (his «yc» on Q1 (a), 15 Nov;
  his 14 Nov «creare magari dei prototipi di giornata magari da mettere in ciclo… pianificare
  qualsiasi cosa»). A **giornata tipo** is a ciclo's step: its lines are its blocchi «nel ciclo»
  (Q-18 (a)), each any voce type or object (a pasto, a scheda, creatina, a pesata, a tracker)
  with its time (and, to build, its time mode «fissa» · «quando capita»); no new type, no new
  table, no migration. A **ciclo** says which giornata tipo falls on which day; one used every
  day is a ciclo of one step. `core/plans/day-type.ts` `saveDayToStep`. Words (product.md §3,
  edited with this change): «giornata tipo» and «riga» get their row; «blocco» leaves the
  screens (Elenco, Piano's header, the ciclo's editor, the scores' «adatto al piano») and is
  forbidden once the last form of a loose blocco goes. WHEN he taps
  «Salva come giornata tipo» on a day THEN its voci become the lines of a new one. The word
  «blocco» leaves the screens; a line is a «riga» of its giornata tipo. Kit: ✗.
- **PAT-30** (patterns.md §3) One piece per catalog type at three levels (his «ap yc», 15 Nov, on
  `target.md`; his «riusare le schede che si usano in oggi»): 0 the row = `Box` closed (icon ·
  name · one value · score chip), in every list, search, ⊕, «Usato in», a pasto's cibi, Marche,
  Dispensa; 1 the same Box open in place, its doors one at a time, a value edited by a tap
  (PAT-13); 2 the page = the same open box alone, plus «Altro» (PAT-23). A pasto in the Elenco and
  a meal on the day are one box: the day adds quanto, quando and status (PAT-31, VIS-22). A type
  has one renderer and one editor; a second one fails the guard (PAT-90). A cibo's label values
  sit behind the door «Etichetta», closed at first. Kit: `ObjectPage` ✓, the shared box ✗.
- **PAT-43** (patterns.md §4) In an Elenco, WHEN he taps a row THEN it opens in place (PAT-30
  level 1) and «Apri» goes to its page. Children are nested under their parent (MOD-21): a cibo's
  marche, each with its formati; a pasto's varianti. Marche and formati have no shelf of their own.

- **FD-64** (domains/food.md, Z5; OBJ-02, OBJ-25, OBJ-26) An assunzione refers to a **pasto
  salvato** (one cibo or a few, a dose): one tap logs it × 1, with no role and no voto, counted in
  nutrients, compounds and fluids; a pasto salvato is proposed as an assunzione at ≤ 4 kcal/100 or
  with caffeine/creatine. The `intake` flag on a cibo (`intake_item`) goes. WHEN a flagged cibo
  exists THEN it becomes a pasto salvato of that cibo. [his «yc» q2, 20 Nov: his 52 assunzioni
  already point to pasti salvati]
- **product.md §3, words** (Z1; OBJ-05, OBJ-10, OBJ-12, OBJ-19, OBJ-23, OBJ-29, OBJ-58) a brand
  of a cibo: **marca** (Not: prodotto) · a saved route: **percorso**, the trip on it: **tragitto**
  · money out or in: **uscita** · **entrata**, by its sign (Not: movimento, which is the body's,
  reframe §12) · on screen the spec's words **sessione**, **sonno**, **pesata** (Not: Allenamento,
  Sveglia, Peso as the voce) · **ritmo** = only what repeats; a goal's pace has no noun («vai a
  −0,3 kg/sett.»). [his «yc» q3–q6, q9, 20 Nov; W-01]
- **product.md §4, not now** (Z1) «adjustable score weights» leaves the list: «Come valutiamo»
  keeps a slider per criterio (his «va bene», 20 Nov). «A pantry that plans» stays; the Dispensa
  is a filter of Elenco (the formati in casa), with no planning. [his «yc» q7–q8, 20 Nov]

- **PRD-43** (product.md §5) His words still become a line at once: in the open change's
  `proposal.md`, or in `changes/BACKLOG.md` (fleet's six sections, W-nn and Q-nn kept; a moved or
  answered item goes under «Done» with the date). His loose notes go first in
  `~/Syncthing/Inbox/lifeos.md` (Open · Done), moved by `/triage` | his «yc» on Q-28, 24 Nov
  (W-06)
- **VIS-60** adds (his §244, 24 Nov: «modificabile tramite tocco dell'ora mostrata lateralmente
  nella timeline… sia in versione timeline compressa che estesa»): a tap on a voce's rail opens
  its clock under it (VIS-86), compact and «Orari» alike; the rail no longer switches the mode,
  only the «Orari» chip does (a rail without a voce's time, the water, keeps the switch).
- **VIS-86** adds (his 24 Nov, «cambia in formato 24 ore tutta l'app», and §244): every typed
  time is the 24-hour clock (`ClockPicker`) opening under it: hours on two rings 0–11 · 12–23,
  then minutes 0–59, under it three icon tiles save · no time · cancel; never the browser's
  picker. A voce's time has no tile in its actions row.
## ADDED
- **FD-08** (domains/food.md §1) A value of an ingrediente or a marca is never refused for how it
  sits with the others; a combination that cannot be is saved and marked **«da controllare»** with
  its reason, on the values it involves: zuccheri > carboidrati; saturi > grassi; proteine +
  carboidrati + grassi + fibre + sale > 100 g per 100 g; kcal more than 15 % and 15 kcal off 4·P + 4·C + 9·G +
  2·F (when that is ≥ 20 kcal; his data, 24 Nov: basil, lemon juice, capers were 6–10 kcal off); a macro's kinds summing past its total; a vitamin or mineral above
  10× its upper level (FD-40's UL) per 100 g. 0,5 g of label rounding is allowed on each sum.
  NOVA and each value's own maximum stay hard limits (`checkFood`). | his §227 (2), his pick
  §228 «Save, mark it», 21 Nov; Atwater factors (FAO 2003, fibre 2 kcal/g, Reg. 1169/2011 Annex XIV)
- **VIS-108** (visual.md) **A row that must be one line shrinks to fit** (his 21 Nov, §152): where a
  row is meant to be one line (a macro's name and numbers, a macro cell, a box's head) and its
  width cannot hold it (often at 320), every part of it — type, icons, gaps — shrinks together,
  never below 80 % of its size; only past that floor does it wrap. WHEN a one-line row overflows
  THEN it is drawn smaller as a whole, never cut and never wrapped first. [his 21 Nov]
- **PAT-102** (patterns.md) **One anatomy for every Box** (his §139, «yc» §141): the same zones in
  the same order for every type, so what is common is always in one place — (1) the **head**: icon ·
  name · value · voto chip (VIS-40, VIS-43); (2) the type's **one bar** (VIS-106); (3) the **voto
  bar** (VIS-107); (4) **one sideways row** for the bar's mode, a choice (a cibo's marca: one chip
  that opens its list, never its own row) and the actions (PAT-101); (5) the open **panel** of the
  zone touched. A zone with nothing to say is left out, never kept empty; shut, a Box shows (1)
  and a thin (2). Editing happens on the zone that shows the value (PAT-13): the parts' amounts in
  (2)'s parts mode, with (3) recomputed as he types. WHEN a type's Box is drawn THEN its zones are
  these, in this order, from `PlanBox` (§132), never placed by the type. [his 21 Nov, §139–§141]
- **VIS-106** (visual.md) **One bar for a thing made of parts** (§139): a meal's four macro bars
  become one bar like the voto's, its blocks always split by contributor; two modes — **by part**
  (a meal: «Ingredienti»; a sessione: its esercizi; a day: its voci) and **by kind** (a meal:
  «Nutrienti», the origins «Il giorno» draws today, VIS-50) — the mode a chip in zone (4). Editing
  a part puts the bar in the by-part mode; a touched part lights its blocks and dims the rest
  (VIS-50's light, now everywhere). The level-1 rows (each macro with its zones ruler, VIS-52) stay
  behind the bar's door. [his 21 Nov]
- **VIS-107** (visual.md) **The voto bar** (§139–§140): under the type's bar and drawn unlike it —
  the skyline's columns (one per criterion, as wide as its weight, as full as its score, in its
  band's colour, VIS-43) — each column split by part, a part's piece its share of that criterion's
  input (MOD-61); each part carries its own voto chip; a touched or edited part lights its pieces
  in both bars at once; while editing, the voto is recomputed live; «senza questo: 64 → 71» lives
  in the «Perché?» (PAT-51), not on the bar. A criterion that does not come from the parts (a
  meal's «momento», a price missing) is drawn whole, unsplit. [his 21 Nov]
- **MOD-61** (model.md) **A whole's voto from its parts** (§140–§141): a part and its whole are
  scored by the same model, and the whole's criterion inputs are its parts' amounts added up (a
  meal ← its righe: density, limits, quality from totals, per kcal the kcal-weighted mix — exact
  today in `core/food/score.ts`); the same for a sessione ← its esercizi (progression, volume,
  effort, rests over their sets: an esercizio gets its own voto), a day ← its voci, a period ← its
  days (Andamento). The engine gives each part's share of each criterion's input, so a view draws
  the link (VIS-107); only the last step (a cap, a ramp) is the whole's own. WHEN a whole is judged
  THEN each part's share of each criterion is known, or the criterion says it is not split.
  [his 21 Nov: «i singoli ingredienti hanno voti, quindi si dovrebbe partire da quelli»; «esercizi
  singoli… le sessioni quindi sono loro aggregati… vale anche… sull'andamento»]
- **PAT-101** (patterns.md) **The box's actions row** (his §135, «yc» 20 Nov): open, every Box draws
  the actions of its object that `orca/actions.md` places «on its card» as one sideways row (the
  `ChipRow` look, never wrapping, VIS-06), above the choices row (a cibo's marche) and the doors;
  the head keeps at most its one short act (VIS-40). A value he steps (porzioni) is drawn **once**,
  as its stepper in that row where the place can step it, else as the «× n» pill. A danger
  verb is an icon at the row's end (Elimina = the trash icon, its word the aria-label), never a
  word button. A **voce's** actions touch only that voce (a snapshot, ADR-0007: porzioni, righe,
  ora, salta, elimina, «salva come pasto», «ripeti…»); a **catalog object's** are its life (MOD-20:
  rinomina, collega, unisci, variante, parti da, archivia), the same row in its Elenco card —
  `ObjectActions`' «Altro» becomes this row. The same for every type: a type gives its rows in
  `actions.md`, never a hand-made button (PAT-81). WHEN a Box opens THEN its actions row comes
  from `actions.md`, and no value shows twice. [his 20 Nov, proposal §135]
- **MOD-56** (model.md §6) **Motore di visualizzazione**: every number drawn in the app is a
  *measure* (registry) × a *frame* (own · day · session · period, chosen by the page; «session» =
  the span of any activity) × a *level* (0 · 1 · 2); the engine reads the data, its references
  (target, fascia, goal, past self, mean, record) and the page's request (frame, grouping, level,
  drill · roll up · slice · pivot · compare), applies one set of rules (bars-study §16–§18) and gives
  a view that only kit pieces draw. WHEN a page draws a number outside it THEN the lint fails (once
  the guard is built). One hierarchy: class › type › object › part. [his 20 Nov, proposal
  §88–§94]
- **MOD-57** (model.md §1) Every type and tracker has a **class** — intake · activity · state ·
  measurement · exchange · note · context — and every field a **reading** the engine knows
  (number → amount; duration → time; scale → rating; boolean → done; choice → category; text →
  presence; lines → composition; a voto → score), each with its aggregates over a frame; a measure
  may read as **yes / no** whatever its field (a fixed-dose intake, a habit, a goal «n volte»;
  bars-study §19.1, his «yc» 20 Nov). WHEN a
  built-in type has no class THEN a test fails; a tracker takes its class from its family. [his
  20 Nov «cosa altro?», proposal §93–§94]
- **PAT-95** (patterns.md §1) The area filter: one row of chips, «Tutto» · Cibo · Corpo · Mente ·
  Soldi, under the header of every place but Oggi, which filters by kind with its own chips
  (his «yc», 14 Nov). WHEN he taps a chip THEN the place shows only that area's
  types and ⊕ offers them first; WHEN he changes place THEN the chip stays. An area is never a
  page. Kit: `AreaFilter` ✗.
- **PAT-97** (patterns.md §1) Oggi holds every day, and what it shows follows the time: a past day
  what happened, today done before now and planned after it, a day to come only what is planned —
  each line saying where it comes from (its ritmo as a tag, else «solo questo giorno»), every part
  shown, an empty one as a gap that offers what is missing («+ Pranzo»). Piano holds only what
  repeats — the ritmi as the kit `Elenco` (`PianoList`, the same page for Oggi and each area) —
  and no days. [his 15 Nov «la pagina piano non ha senso nei giorni passati, mentre quella oggi
  non ha senso per quelli futuri, quindi tanto vale unirle», «in piano a questo punto è inutile
  avere le giornate o cose simili»; proposal §38, §42–§43] Kit: `DateNav` ✓, `Elenco` ✓;
  `futureBase` no longer used.
- **PAT-98** (patterns.md §3) A voto is shown as its number in the judgement's colour, with no
  word beside it; WHEN the app cannot score (PRD-23) THEN «–», the reason in its «Perché?». Kit: ✗.
- **PAT-99** (patterns.md §6) The dock: one strip stuck above the bar on Oggi, at every scroll
  position: the water drunk with +250 and +500, then what he pinned, in his order, then the
  app's guesses up to four chips, sideways. WHEN he taps «Modifica» THEN a sheet lists the pins («Su»,
  «Togli») and the other «assunzioni» («Fissa»); each tap saves. Pins live in his settings. Kit: ✗.
- **MOD-23** (model.md §3) **Kinship of pasti** (his §157, «yc» §158; ADR-0065): a pasto's parent
  is one of its lines — another pasto × a multiplier — and a pasto may have several. Every reader
  of a pasto's foods expands parent lines (× k, depth ≤ 3, never a loop), so a change to a parent
  reaches every child. WHEN every food of P is in C at P's quantity × one common k (±2 %, same
  unit) THEN P is a parent of C with k; only the largest such P are kept; a found link is stored
  once as a parent line, the foods unchanged and logged. Kinship is never deleted by hand. A voce
  already logged never changes (ADR-0007). [his 21 Nov, §157]
- **PAT-103** (patterns.md §2) **Kinship rows** (§157): open, a pasto's Box draws «Genitori» and
  «Figli» as two sideways rows (VIS-06), each headed by its row icon and colour; a parent reads
  «× k · name», k stepped in place (PAT-13); a kin chip's name is cut by its width; a «+» ends
  each row and opens a search in place. «+ figlio» makes a copy of this pasto, named by the copy
  rule, and scrolls the Elenco to it. Kit: ✗.
- **PAT-104** (patterns.md §3) **A voce's name is the door to its object** (his «yc», §156, §158):
  open, the line naming the catalog object a voce came from («Gnocchi alla sorrentina») links to
  that object's Box in the Elenco; a voce from no object has no such line. Kit: ✗.
- **VIS-109** (visual.md) **Every button squared, every row filled** (his §166): a button — chip,
  act, door, «+», ⊕ — has the control's corner (`--r-control`), never a pill or a circle; in a row
  that is not full, its buttons grow in proportion to fill it; a full row scrolls sideways (VIS-06).
  Changes VIS-85's «act pills». [his 21 Nov, §166]
- **PAT-105** (patterns.md §2) **The box as a grid** (his §169, §172): open, a Box is horizontal bands —
  head (icon | title | value, + the mini voto shut) · bars and voto · parents and children · actions ·
  the two halves «Nutrienti | Ingredienti» and the band one opens — each line the contour's own,
  edge to edge; inside, cells as rounded tiles on a faint ground of the box's colour, one small
  gap, no lines (his pick C, §176); colour only on icons and grounds; everything centred in its
  cell; the kcal, the macros and «Micro» as six tiles in rows of three (kcal · proteine · carbo /
  grassi · fibre · micro; his §178), text above and parts below; the kcal picked shows where they
  come from, by macro and by ingredient; open, the head keeps only the title when the kcal has its
  tile; the title's tile darker (his pick B, §180). Shut: the strip split by kinds with the mini
  voto over it (§180). A parent's tile in its tone, the legend of the ingredients' grounds. Every row of cells, the two halves and the actions too, is tiles; whatever appears in the
  box (a band, a search) is capped and scrolls inside (220 px a search, 320 a band). No «›» to the
  thing's page: everything is in the box (his §130, §178; changes PAT-101). The bars and the two halves are one state: a macro
  picked shows its kinds (bars and «Nutrienti»), none picked the ingredients. Kit: `PlanBox`
  (`bands`), `IngredientTable`. Changes PAT-102's zone order (kin above the actions, his §161).
- **VIS-30** (visual.md) adds: a Box's head shows its icon only where it tells things apart (a day's
  timeline, a mixed list); in a list of one type (Elenco · Cibi, Pasti salvati, esercizi) it has
  none (his §178; `Box lead`). Undo: drop `lead={false}` in `features/library`.
- **product.md §3, words** (his «yc» 21 Nov, §183, §189): **misura** — the kcal, a macro, the
  micros, each a tile of a thing's box (PRD-04's measures; never «nutriente», the half's name);
  **strumento** — a view that answers one question (VIS-102; «feature» is not a word here); a
  **canale** — a fact added to a strumento (VIS-101); a **comando** — what a tap on it does
  (VIS-104); a **filtro** — what stays lit while the rest dims, possibly shared by two strumenti;
  **livello** — how deep a piece is open (VIS-70); **vista** — how its parts are split
  (ingredienti · nutrienti); **tile** — a cell of the box's grid (PAT-105).
- **VIS-43** (visual.md) changes, open (his V-A, §189): the voto as tiles, the misure's grammar —
  a low total tile (the number in its band's colour, the 100-point bar of its criteria), then a
  tile per criterion, three a row: its colour, a short name, the points lost («−29», «✓»), its
  arrows (≥ 70 ⇈, ≥ 40 ↑, under ↓); under them its points as a track as long as its weight (the
  heaviest the whole tile), filled to its score, split by ingredient (MOD-61). A criterion that
  does not count is a dim tile, «–», its reason on hover. Kit `CriteriaTiles`. Changed by his
  §191: no colour square; bars always whole (weights live in the total's bar); a neutral ground
  apart from the misure's; past six tiles two rows scroll sideways, what does not count last; a
  picked tile takes a row in its colour and widens its two most related tiles of the other
  strumento in a neutral light (`CRITERION_SOURCES`). Shut: unchanged,
  the number over its mini skyline (§185). Undo: `Criteria` in `PlanBox`.
- **PAT-105** adds **the filter between misure and voto** (his §181, F1 + F3): a misura picked
  lights the criteria it feeds (FD-51; `MISURA_FEEDS` in `features/food/lines-score.ts`) and dims
  the rest, the 100-point bar too; a criterion picked lights the misure that feed it. Its piece of
  each criterion (F2) waits for MOD-61 by nutrient. A picked misura's tile in its own colour.
  «Micro»'s band starts with a «limiti» section (zuccheri liberi, grassi saturi, sale against the
  day's, FD-33; `mealLimits`).
- **PAT-105** adds (his §195, A4): a picked tile brings a row under it, in its colour, with what
  «Come valutiamo» says of it (a criterion: its «why»; a misura: the criteria it counts in). A
  touched or edited ingredient lights its pieces in every bar of the box, the rest dims (VIS-104
  highlight; kit `part-light`).
- **VIS-61** changes (his §205): a role's meals are never grouped — each its own box, one after
  the other. **VIS-40** adds: a day's meal is the Elenco's box with a band over the head when open
  (its moment's icon and word, a tick fatto ⇄ previsto), shut the Elenco's row with the moment's
  icon first. **PAT-101** changes: a stepped value (porzioni) is a bare number that opens in place
  into − n + (as a parent's multiplier, §163).
- **VIS-42** adds (his §207): in a box of tiles the drawing lies over them, see-through, in the
  lower right corner, with the same rest, turn-in and growth on open.
- **VIS-110** (visual.md) **Priority decides place** (his 16 Nov «studio delle priorità… un controllo
  obbligatorio ogni volta che si disegna qualcosa», his 21 Nov §233): every design is checked, piece
  by piece, for what comes first, how big, how far apart; the more often used and the more
  important sit first and larger. **No action ever sits at the end of a list** (it would move with
  the list's length and fall out of reach): an action on a list sits at its head, in the list's
  own row of controls; an action on a thing sits on the thing (PAT-101). The `verify` skill asks it
  on every photo. **PAT-100** changes: «where it will show — at a time on the rail, at the head of
  a list or of a card's parts» (was «at the end»). «Mostra altri» (PAT-40) is not an action (his
  §236). **Every informational line is a tile** (his §236): a hint, a refusal, a found or not
  found, a count — never bare text between tiles.
- **PAT-40** changes (his §239, «il sostituto di "mostra altri" come anche la versione vecchia,
  fanno schifo… scorrere ad oltranza cliccando una tile che dice +10»): every `List` shows its first
  10 rows, then a **«+10»** tile at its end (fewer when fewer are left: «+4»); each tap adds the
  next ten to the page, until the list is whole. «Mostra altri (n)», «Mostra meno», the inner
  scrolling box and the list's «e altri n: A · B · …» line go. The rows are already on the page (a
  list reads them in its one request), so a tap asks the server nothing; no cap. Inside a piece
  the condensed line stays (a voto's «Pieni» and «Non contano», micros «A posto»: `Condensed`).
  **VIS-110**'s one exception: the list's next rows sit at its end (they continue it, they do not
  act on it; his pick, 21 Nov). The «+10» tile is **as wide as the list** (his W-09, 27 Nov:
  «dovrebbe prendere tutto lo schermo in larghezza»; W-12).
- **VIS-06** adds (his W-15, 27 Nov: «su pc non si puo scorrere lateralmente»; proposal §350):
  with a mouse, **the wheel moves the sideways row the turn starts on** (kit `SidewaysWheel`,
  mounted once by the page shell); a turn already scrolling the page goes on scrolling it, a
  row at its end lets the page go on, a touchpad's sideways scroll stays the browser's. The
  day's filters are a sideways row like the others (thin bar with a mouse, the faded edge), and
  **PAT-54**: an overflowing row keeps its own swipe, so a swipe on them never changes the day.
- **PAT-42** adds (his §239, «"ordina per" e la tendina dovrebbero essere tiles sulla stessa
  fascia»; §240 «puoi togliere "ordina per"»): the keys are one band of tiles, no label tile,
  one row that scrolls sideways, never wraps; the Elenco's drop-down goes.
- **FD-64** adds (his §240, «togliere… le calorie dalle assunzioni»): an assunzione's row in the
  Elenco shows no kcal.
- **FD-64** adds (his «yc» on Q-30 (1)(4), 24 Nov): proposed, never forced; any compound of FD-65
  joins the trigger. An assunzione lacks a role, a voto, the energy strip, kcal on its row and a
  composer; it has a dose with its name, one tap, its compound's line on the day, «presa · non
  presa» per day and an optional daily goal (OBJ-02's rows ATT-13, ATT-14, ATT-63, ATT-64).
- **FD-65** (domains/food.md §7, new; his «yc» on Q-30 (2)(3), 24 Nov): «Composti» beside
  Vitamine e Minerali — caffeine, creatine, taurine now, the others only when a food of his
  carries them; each judged like a limit, taurine ≤ 3 g a day (Shao & Hathcock 2008).

- **VIS-111** (visual.md) **Tileification** (his §251, 24 Nov: «niente piu testo libero, la parola
  chiave è TILEIFICATION. tutto nelle tile, ognuna personalizzata dal suo kit in base al
  contesto»): a Box holds no loose line of text — every fact is a tile of the kit (a value, a
  word, a trend, a verdict), its look set by the place (VIS-102, MOD-56). The meta lines
  («integratore · scorte ≈ 61 % · in aumento»), pills and help paragraphs become tiles, type by
  type with H3–H5. WHEN a text node sits in a Box outside a tile THEN `e2e/layout.spec.ts` fails
  (the check to build, its baseline only shrinks). [his §251]
- **MOD-62** (model.md §1) **An activity is built like the pasto** (his §284, «ap yc» Q-42 (a),
  `activity-study.md` §2): every activity type (sessione, percorso, passi, a run, a walk, chores)
  has **lines** (esercizi with their sets; tratti with distance and time; none for passi), a
  registry rule for **what the lines add up to** (lavoro: volume, sets per muscle, e1RM, time under
  effort, distance, energy — as ingredients add up to nutrienti), a **voto** by criteria, a saved
  one with varianti (scheda, percorso; «Parti da»), and its place in time as a **movement window**
  it details (reframe §12, BODY-31). The box, the instruments and the cuts are the same for every
  activity (MOD-02, PAT-30). WHEN an activity type lacks its lines' rule THEN a test fails.
- **MOD-63** (model.md §6) **Contesto drawn twice** (his §284, Q-44 (a); extends MOD-53, reframe
  §14): one engine gives, for any time, the **signals** at it — caffeine in the body, protein in
  the hours before and after, creatine stores, last night's sleep, each muscle's recovery since
  its last load, movement — measured in the past, projected from the previsti in the future. Drawn
  on the day as **lanes** beside the rail (one look for every signal), and in a voce's open box as
  one row of tiles **«al momento»**, each signal's value at the voce's time, judged by its fascia.
- **PAT-106** (patterns.md §2) **An activity's cube** (his §284 «olap», Q-43 (a)): one tile whose
  surface is the instrument, cut by pivot chips over its measures (volume · reps · load · e1RM ·
  RIR · rest · time) × dimensions (set · esercizio · muscolo · time in the activity · activities
  over time): **Le serie** (each set a bar on the activity's clock — length = load × reps, the last
  time a ghost, the record a notch, the rest the gap, warm-up shaded, planned hatched), **Per
  esercizio**, **Per muscolo** (against 10–20 sets a week, TR-25), **Nel tempo** (4 · 12 weeks),
  **Confronta** (this ↔ the last of its scheda). A tap on a set, an esercizio or a muscle lights it
  in every cut (A4); the chip opens on the cut that says most today (a record → Per esercizio; a
  muscle under its band → Per muscolo). Replaces §283's columns. Order (Q-45 (a)): the session on
  the branch with photos, then percorsi and passi, then the lanes.
- **MOD-43** adds (his «yc» on Q-49 (a), 25 Nov, proposal §297–§298; `voti-study.md`): each part
  declares what it is judged against — fixed (evidence, the same for everyone) · personal (his
  weight, need, goal) · history (his mean, trend, last times) · context (the plan, the hour, the
  training) · self (his word) · voto (another voto); two or more = a combination, the worse
  counts. «Perché?» and the open voto name it (`REFERENCE_WORDS`). Every voto, open, lets one
  criterion be picked, showing what it measures, its reference and the value against it, as the
  pasto does. Built: the field and the words (`core/engines/judgements/model.ts` `Reference`,
  `features/progress/models.ts`); the pick in every `Box`: R-298 (2).
- **MOD-43** adds (R-298 (3), proposal §307): a history reference may carry his usual range of
  the criterion's score — the middle half of his own recent scores, from four up — drawn as a
  bracket over the bar; none without the data (PRD-22). Built for the sonno's regularity
  (`usualBand`, `features/day/score.ts`).

- **MOD-51** changes (his «yc» on Q-50 (a), 25 Nov, proposal §310; `standards-study.md`): a
  voce's numbers (quantity, load, reps, rest, time, duration) start from the object's
  **standard** — his own value when he set one; else the median of his last 8 uses in the same
  context (a food by the meal's role, an esercizio by scheda and position), from 3 up; else the
  median of his last 8 in any context, from 3 up; else his last one; else the type's default,
  shown as «stima» (PRD-22). Never the last single value when 3 or more exist. One engine
  (`core/engines/standard`); every prefill reads it.
- **PAT-107** (patterns.md §3) **«Di solito»** (Q-50 (a)): an object that has standards shows
  them as the first tiles of its own value row (FactRow), no new frame: «Di solito» (or
  «Di solito · tuo» when he set it), then a tile per context only where it differs from it
  (Colazione 10 g · Cena 30 g); held, a tile becomes a field (PAT-13, his §241 (e)) and sets his
  own value, which wins in every context. No tile without a use or a set value. Today: built for
  ingredienti and marche in the Elenco's boxes (`features/library/boxes.tsx` `usualFacts`,
  `library.ts` `usualOf`; his own = the cibo's `dose`); esercizi, misure, tragitti not yet.
- **PAT-13** changes (his §311, 25 Nov: «si deve poter cambiare qualsiasi tile che apporta un
  dato», «come per i titoli»): every tile that shows a stored value of the object is edited
  where it is, on a tap, as the name — the tile becomes the kit `Field`, leaving saves, toast
  «Salvato · Annulla». A learnt or computed tile edits the value it comes from (a «Di solito»
  tile sets his own quantity, PAT-107), else it is no door to edit.
