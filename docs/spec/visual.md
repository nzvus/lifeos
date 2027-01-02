# lifeos — visual (how things look, once)

Status: **approved structure (ADR-0061); visual rules decided as cited.** Folds October's visual language
(`v2/shapes.md`, `icons.md`, `kit.md`, `design-register.md`, `dossiers/visual.md` §2–§4, `content.md` §1,
§3, ADR-0058). IDs `VIS-nn`; behaviour is `patterns.md`, only cited. «Today» = code on 6 Nov. His words
are quoted where a rule is his pick; «agent» = a choice he delegated («le scelte falle tu», 30 Oct).
Criteria: `dossiers/visual.md` §2 (contrast 4.5:1 / 3:1, read in 3 s, one hierarchy, decoration only
with meaning, one datum one form, kit only). Fold table: `audit-2026-11/fold-ui-prod.md`.

## 1. Tokens and theme
- **VIS-01** Dark first, one theme: `packages/kit/styles/tokens.css` holds `[data-theme="dark"]` (the
  reference: every screen drawn, photographed and judged in dark) and `[data-theme="light"]` (kept, not
  judged); the device picks, `localStorage.theme` overrides; no new themes, slots or density for now.
  [UI-74 «poi i vari temi possiamo vederli dopo, uso quello scuro io e basta», PRD-28, x14] — Today: built.
- **VIS-02** A page picks a level, never a size (PAT-80). `kit.css :root`: space `--sp-1…6` =
  4·8·12·16·24·32; corners `--r-mark` 4 · `--r-control` 8 · `--r-row` 12 · `--r-card` 16 · `--r-sheet` 20
  · `--r-pill`; concentric = outer − padding, ≥ 4; rules 1/1/2, `--ring` 2; `--shadow-1` only on sheets
  and menus. [UI-19, UI-25, S1, L1–L3] — Today: built in the kit; inline sizes in pages (partial).
- **VIS-03** One colour per meaning: status `--herb · --warn · --tomato` (VIS-20); area hue `--fam` via
  one class `fam-*`; `--macro-*`, `--moment-*`, `--muscle-*`, `--heat-*` (VIS-52), `--air-1…6`. A kind's
  shade fixed by kind, never by position; numbers in `--ink`, colour says state. `contrast.test.ts`:
  text 4.5:1 on paper, sheet, every 7 % tint; an area hue 3:1, only on large titles and icons.
  [UI-27, UI-50, UI-59, S2, T4] — Today: built.
- **VIS-04** Surfaces: L0 page (no frame, 16 px gutter) · L1 sheet (top corners 20, the only shadow,
  grabber, dims the page) · L1′ sub-page («‹ parent») · L2 section = **colour separates**: tinted 7 % by
  its area, no frame or rule, title 19 in the area hue, padding 12, 8 px between sections · L3 card (16,
  1 px outline, 12/16) · L4 row (12, 8/12) · L5 control (8, 44) · L6 mark. No card in a card. [UI-18,
  UI-78 «il 3 è più bello chiaramente», «ricordati del padding tra le schedine», CONTRA-01] — Today: built.
- **VIS-05** Target sizes (rule: PRD-12): `--touch` 44 is what a finger hits; a button or chip drawn
  smaller (`--ctl-h` 40, `--ctl-dense` 32, VIS-105) keeps a strip that tops it up to 44 (`::before`,
  counted by `ui-check`); `--touch-dense` 36 only inside a 44 px row; calendar cells ≥ 36 × 46 at 320 px; rail 20 wide. Every box fits at
  390/360/320 and at 360 px with 120 % text. [UI-19, UI-59, UI-84, UI-89 agent, V7] — Today: built
  (10 targets under 44 at 390). Open: PRD-12 says never under 44.
- **VIS-06** No scrollbar, on touch or with a mouse (his 5 Dec, W-135, over the thin one of 20 Nov): every
  sideways row (doors, chips, the dock, tabs, the day's filters, the find bar) fades at the edge where more
  waits. With a mouse **the wheel moves the sideways row the turn starts on** (his W-15, 27 Nov: «su pc non si
  puo scorrere lateralmente»; kit `SidewaysWheel`, mounted once by the page shell); a turn already scrolling the
  page goes on scrolling it, a row at its end lets the page go on, a touchpad's sideways scroll stays the
  browser's. PAT-54: an overflowing row keeps its own swipe, so a swipe on it never changes the day.
  — Today: built (`kit.css` «scrollbars»; test «scrollbars (VIS-06)»).

## 2. Type and numbers
- **VIS-10** Barlow for text, Barlow Condensed for titles and numbers; `--fs-d1…d4` 30/24/19/16,
  `--fs-b1…b3` 16/14/12, `--fs-hero` 40; 14 meta, 12 help/marks/axes, nothing under 12; a title gives
  way, never under 4 em; a line too long for its tile rolls in a loop, never «…» (W-114, W-117: it rests 1,5 s, slides
  to its end at 30 px/s and back; kit `RollText`, mounted once; under reduced motion the «…» stays), a
  small chip's name cut at 11 letters too (PAT-103). [UI-19, S3, L4, UI-84, UI-89] — Today: built in tokens; partial
  in pages.
- **VIS-11** A number's look (all through `F`, PAT-50): decimal comma, thousands dot, «−»; decimals by
  unit (kg 1, g 1 under 100 else 0, kcal 0, € 2); non-breaking space before the unit; «103 / 159 g»; +
  only for a change; ≈; «7–9 h»; timers «1:35», else «6 h 02», «55 min»; sleep h:mm; litres «L», never a lone «l» (his 2 Dec: it reads as a bar); dates from ISO
  («Gio 29»); 24 h only (PRD-17); periods «7 giorni · 30 giorni · 90 giorni · Mese · Scegli». No icon
  before a number, no number without its word and unit. [UI-44, UI-11, UI-89, V1] — Today: built.

## 3. Status tones and judgement marks
- **VIS-20** `--herb` good or primary · `--warn` attention · `--tomato` error or destructive. A page
  passes a state (`good · warn · bad · danger · info · muted`), `F.tone` colours it; never colour alone:
  also a mark, word or shape. [UI-47, UI-59] — Today: built.
- **VIS-21** One mark for the score scale (MOD-43): ≥ 70 filled dot, herb, «raggiunto» · ≥ 40 half dot,
  warn, «in parte» · < 40 ring, tomato, «non raggiunto» · none: no mark. `F.cap` (over max bad, > 85 %
  warn), `F.reach`; only `F.judge` compares with 70/40. [UI-47, S10] — Today: built.
- **VIS-22** Planned · done · skipped is the box's shape, never an icon: planned, in a shut row, no colour of
  its own, the icon hatched and the name soft (VIS-40); open a fainter light (VIS-41) + hatch; done solid; skipped a diagonal (PAT-115). [UI-15, UI-20, UI-59, S5] — Today: planned built; the diagonal in the gym alone.
- **VIS-23** Provenance pills (12 px): «stima», «da confermare» (from a label, or an assumed value of
  MOD-12 — agent), «modificato» (the herb dot, VIS-86), the source; at most one, the strongest.
  [UI-48, UI-15] — Today: partial (3 places).

## 4. Icons and Glyph
- **VIS-30** A page never names an icon: it passes data and `Glyph` resolves — control role / nutrient /
  section → his choice → tag → item data → subcategory or kind → domain → place. Tabler 3.19 (24 grid,
  2 px, round caps) + lifeos drawings, one `icons.json` → `icons.generated.ts`; hue always the domain's;
  one drawing, one meaning (`glyph.test.ts`). [UI-13, UI-27, S9] — Today: built.
  *Since the five-places change —* adds: a Box's head shows its icon only where it tells things apart (a day's
  timeline, a mixed list); in a list of one type (Library · Foods, Saved meals, exercises) it has
  none (his §178; `Box lead`). Undo: drop `lead={false}` in `features/library`.
- **VIS-31** Sizes xs 12 (pills) · s 16, tile 28 (parts, rail) · m 18, tile 32 (row badges) · l 28, tile
  48 (headers) · xl 64, tile 96 (empty states) · bg 320 (backdrop); stroke thins with size. A badge sits
  on the title's first line; gaps 8 and 4; sub-line indent 40; never a glyph alone (text or aria).
  [UI-16] — Today: built.
- **VIS-32** An icon on every item, before every title: bare in a row, in the domain hue; a filled tile
  only where the row is a button; header glyph size l (24 on sub-pages). [UI-79 «le icone le voglio»,
  UI-81 «questa volta mi fido del tuo consiglio», UI-83, UI-17, UI-50] — Today: built.
- **VIS-33** An ingredient by its food group (18); a meal by its dish, else its main ingredient; an
  exercise by its movement (36), equipment as the one corner mark (food: frozen, enriched, canned).
  Meal roles drawn apart: breakfast cup on saucer, lunch plate with cutlery, dinner deep plate with moon,
  spuntino bitten biscuit. Parts in a line (tiles 28, «+N» past 8). Macros: protein biceps, fat nut,
  carbs wheat, fibre leaf, water drop. [UI-14, UI-15, UI-30, UI-50, UI-81, UI-82 agent]
  — Today: built; breakfast and caffè share a cup (redraw).

## 5. The Box
- **The shut row** (the user's yes of 1 Jan, «yc for the new look and the bar's cards»; fleet P-120, round 2027-01, whose
  drawing wins on a doubt) takes the place, in every `density="row"` box shut, of VIS-41's corners and edge light, VIS-42's
  drawing, VIS-43's columns and VIS-111's liquid. One tile, 44 high: a thin edge says «press me»; what has happened stands
  on 9 % of its own colour, what is planned on the plain ground; the icon on a square of its colour; the name on two lines
  rather than cut, open too; on one where a second line follows, which takes one (a row with nothing to open keeps both
  whole, the second on a tile of its own); a number that grows through the day in a round pill; at the foot a level 3 high, its
  share, or protein, carbs and fat for a meal. The voto is its number, «?» when not known; its criteria are at the tap, in
  the open box. The numbers are tokens (`--own-ground` … `--level`, `tokens.css`). — Today: built.
- **The row open** (same yes, same drawing) takes, in every `density="row"` box, the place of VIS-41's light, VIS-42's drawing
  (gone everywhere) and VIS-22's hatch over the words. The same tile is the head, its level kept, of a group: its parts 4 apart on
  4,5 % of ink. What can be typed stands in a pill with an edge: the head's own number, beside the name, and a fact's value; any
  other value a tap changes has the edge on its tile, no corner (PAT-13). Facts two a line, 28 high; a key has an edge, the one
  on stands on the accent. VIS-115: 7 · 30 · 90 a row of pills under the chart, a lone line in its thing's colour with no row of
  its own over it, a day's count from zero, never a weight. Every other tile of a box, the Elenco's too, stands on the same plain ground,
  never its family's tint; a key has the edge; a brand keeps its stripe, the one on in the chosen strength of its colour; what a
  stato keeps is the level at its foot, not a fill, the one on stands on the accent. What asks to be looked at («da controllare»,
  FD-08; a file not read, BD-44) stands on 14 % of the warning colour, its edge at 55 %; a fact that leads elsewhere has the edge. — Today: built.
- **VIS-40** One Box for every item (PAT-12: whole surface). Head = icon · title · value or score chip ·
  at most one short action; more, or a long one, on their own line bottom right. One line per row,
  details on open; `card` (L3) or `row` (L4). Taps (his 19 Nov «interagibili per intero… l'effetto
  "tocco" fa lampeggiare male»): closed, a tap anywhere opens it; open, its head closes it; no
  side arrow — a box that opens and has a page shows, only open, an icon at the right end of its
  doors' row that goes to the page (his 20 Nov «rimuovere "apri"… in basso a destra sulla stessa
  riga delle altre voci», proposal §127; the tap on the box is for its levels). Open, its doors and its
  verbs («Registra», «Cambia gli ingredienti», the day's acts) share **one row that scrolls sideways**, never
  wrapping: doors, a hairline, verbs; the › stays put at the end; the chips slide in from the right
  on open and the edge with more fades (his 20 Nov «invece di andare a capo… scorrere
  orizzontalmente… con una animazione carina», §128). Its members (an ingredient's brands, with their own
  €/kg) are a small sideways row (`ChipRow`), no written label, never a count like «1 prodotto»; a
  brand is a choice: one is always on (most used, else best score, else first made) and the box —
  value, score, doors — is that brand's (his 20 Nov, §130); the words under the
  title start at the box's edge, under the icon, `--sp-2` below the head (his 20 Nov, §129); no
  browser flash, a press
  lightens the piece. Spacing (his 19 Nov «spaziature, padding, simmetrie»): the icon sits on
  the first line and never moves when the box opens; every line under the head is `--sp-2` below
  the one above, an empty block takes no room; the head stays one line while the title keeps six
  letters; numbers end at the box's edge, on its surface, no patch; no «›» as a value. Levels (his
  «ap yc», 14 Nov): closed = the head and one thin strip; open = what it says and a row of doors
  («Voto», «Nutrienti», «Ingredienti n», «Costo»), one panel open at a time. The same Box is every entry,
  object and goal, at frame day in time and frame own in things; a part is a row inside it
  (reframe §10, `round-1.md` D1). Inside by family: Nutrients L0 (food), muscle strip
  (training), need bar (water). [UI-26, UI-29, UI-30, UI-33, UI-84 «il tasto di aggiunta dell'acqua ha
  sempre sbordato e non te ne sei mai reso conto»] — Today: built.
- **VIS-41** Silhouettes (L3/L4, from the registry) change only corners and corner bites —
  breakfast cup, spuntino bite, sleep moon bite — never padding or a side;
  none where it breaks the row. [UI-79 «certe sagome rompono un po' troppo», UI-83 agent, CONTRA-03;
  supersedes UI-20] — Today: built.
  **The edge is light** (the user's 25 Dec: «se fosse una cosa graduale, tipo di luminosità, ok, ma un contorno vero e
  proprio sborda»): every entry is lit from its edge inward in its hue, round its bite too, and nothing is drawn past the
  box; one strength by state, open 1, closed 0,62, planned 0,36 (open 0,6), away 0,3. It takes the place of the outline,
  the rims of lunch and dinner and the open box's halo (Q-366 (a)); the live gym has none: it is no box. — Today: built
  (`kit.css` `--lit`).
- **VIS-42** The box drawing (`k-art`): free bottom-right corner, only in boxes with lines under the
  head, never under words or in dense rows; turns in once on load; on open grows ≈ 1.9× into a richer
  cousin. [UI-50, UI-79 «mi piacevano anche i disegni in sfondo con animazioni… ripensa a come
  posizionarle», UI-83, S6] — Today: built.
  *Since the five-places change —* adds (his §207): in a box of tiles the drawing lies over them, see-through, in the
  lower right corner, with the same rest, turn-in and growth on open.
- **VIS-43** Score chip (look of PAT-52). Closed: unframed skyline coloured by band + the number in its
  band's colour, **no word and no line under the head** (his 15 Nov «"è costata di piu" non mi serve,
  lo posso vedere dai voti»); the word stays in the chip's label for screen readers. Open: one ruler per criterion
  (VIS-52), skyline small in the head (width = weight, fill = score, a thin line at 70). ≤ 360 px: the
  skyline smaller, never gone (his 15 Nov, proposal §35); the number said once. [UI-03 «graficamente fanno schifo», UI-75 «a livello informativo
  meglio 1 e 3, una combinazione?» → agent, UI-102 «non vedo bene la miniatura delle valutazioni»,
  UI-89] Open (his pick of 19 Nov, C «punti», with the macros' grammar): one bar of 100 points,
  a stretch per criterion as wide as its weight, in the criterion's own colour (`--crit-n`, the
  model's order), filled to its score, the rest faint; its zones under it, the tip in its zone's
  colour; planned hatched (VIS-22); a row only for what lost points («10 su 39 −29», costliest
  first), the full ones on one «Pieni» line; then the hint, «Non contano: criterion (why)»,
  «Come valutiamo ›». Open in the one box, the criteria as tiles (his §189): **one row that
  scrolls sideways; from 6 tiles (the missing ones counted) two rows that scroll together**, never
  a wrapped grid with holes (his §281, 24 Nov; also the Progress' fact tiles). — Today: built in `Box`;
  skyline in `features/day/score.ts`, not the kit (partial).
  *Since the five-places change —* changes, open (his V-A, §189): the score as tiles, the measures' grammar —
  a low total tile (the number in its band's colour, the 100-point bar of its criteria), then a
  tile per criterion, three a row: its colour, a short name, the points lost («−29», «✓»), its
  arrows (≥ 70 ⇈, ≥ 40 ↑, under ↓); under them its points as a track as long as its weight (the
  heaviest the whole tile), filled to its score, split by ingredient (MOD-61). A criterion that
  does not count is a dim tile, «–», its reason on hover. Kit `CriteriaTiles`. Changed by his
  §191: no colour square; bars always whole (weights live in the total's bar); a neutral ground
  apart from the measures'; past six tiles two rows scroll sideways, what does not count last; a
  picked tile takes a row in its colour and widens its two most related tiles of the other
  tool in a neutral light (`CRITERION_SOURCES`). Shut: unchanged,
  the number over its mini skyline (§185). Undo: `Criteria` in `PlanBox`.
  **A pasto's voto not known** (Q-636 (a), 22 Dec): the same tile, the known criteria at their grade, the
  unknown ones faint and empty, no number, no word; a thing that never gets a voto keeps no tile.
  — Today: built (`linesUnscored`), the Elenco's and Oggi's pasti; a cibo's row draws nothing.
  *Since the score element (archive/2026-11-29-add, W-41) —* shut and open are VIS-113's: the bars strip
  with the number tile, the fan or the bars, the criteria's grid. `CriteriaTiles` and the box's own mini
  skyline are gone; a closed row keeps the strip small, never gone.

## 6. Nutrient bar and zones ruler
- **VIS-50** *(Z4; ATT-04, ATT-07)* One `Nutrients`, one shape {eaten, planned, band, target, state}, in the
  day's card and in every food box.
  **The four macros are four ring tiles** (`MacroRings`; Q-208 E, Q-209 (a), Q-213 (a)): a square tile each,
  the ring its parts (kinds, or foods, or meals, 2,5 px apart), its range the good zone as a thin green arc
  outside, sugars and saturi their limit as a red arc on carbs and fat (Q-243 (a)), the macro's icon large
  and see-through behind, the number in its zone's colour, the ground plain (fleet P-120: no light, no glow; an edge where a
  tap picks it, the accent once picked); under each a thin tile with its range. WHEN a ring is tapped THEN its kinds open under it, with where they
  come from; WHEN it is held THEN its number is typed, from the red arc its limit (PAT-13).
  **The kcal** in a food box is one thin line right under the title; in the day's card it is VIS-116's bars.
  Where it has zones its fill is a ramp through the zones' colours, ending in its own (his 17 Nov «può cambiare
  colore in base ai range… più graduale»).
  **The micros are one skyline** (`MicroSky`; Q-236 (a), Q-249 (a)), the same in every card: one tile of thin
  vertical bars in fixed 28 px columns, a symbol under each (A, C, B12, Ca, Fe…), scrolling sideways, its head
  the time charts' (VIS-115). In a food or a meal each bar is its share of the day's need, in its own colour, no
  verdict; in the day the bar has its zone's colour, on a scale to 150 % with 100 % a faint line and the good
  zone a faint band. WHEN it is tapped THEN its ground runs down into its label (PAT-13): symbol · amount · %. **A limit reads as a
  limit** (W-143, Q-480 (a)): sale, caffeina and taurina stand first, a gap, then the things to reach; in the
  day a limit's line is solid and the track over it full red, a need's line is thin; its week's mean is
  a dot (FD-36). Sugars and saturi are the rings' arcs only (rule 03).
  **Planned** (VIS-22, FD-34): hatched in the rings, the bars and the skyline, over what is done, both in the
  colour of the day's end, its hatch alone says it is planned.
  [UI-68 «tutte le barre dei macro… un unico tipo», UI-50, UI-55, UI-31, UI-02, D5; W-46, W-142] — Today:
  built (tests kit `macro-rings.test.ts`, `micro-sky.test.tsx`).
- **VIS-51** Bars by meaning, none hand-drawn: track (`--track` 6, `--tick` 2) · segments (`--segs` 8,
  1 px gaps) · skyline · time rail (VIS-60); full width. [UI-23, UI-64] — Today: built (skyline: VIS-43).
- **VIS-52** Zones «nella stessa barra… attaccata e sottile»: fill eaten, then planned hatched; under it a
  thin ruler with every zone and the grams at each change; the tip in its zone's colour (his «C + D»,
  25 Oct): `--heat-good` · `--heat-fair` · `--heat-bad` · `--heat-danger` hatched. A limit ticks the
  week's mean; guideline kinds (free sugars, saturated, trans, ω-3/6, inulin) on their own scale; no
  word beside the number (his 15 Nov «le parole "ok", "pessimo" eccetera non le voglio… ci sono gia le
  barre grafiche e i numeri e i colori e le forme»); the zones judge eaten + planned. The kcal bar has
  its zones too (FD-31); a ring's range is its arc, read in full in its bar once picked (`RingBar`).
  [UI-32, UI-65, UI-03, D1, memory heat-strip-design] — Today: built.

## 7. The day view (Today and every Diario)
- **VIS-60** (Since 1 Jan the rail is a tile 16 wide, the hour in it, in the row's colour, the edge alone when planned;
  the ring 16 at its foot; fleet's round 2027-01.) Time rail: a thin coloured column, 20 px with vertical times, 64 px expanded with horizontal
  times and icons; bar 4 wide in the domain hue, on `--t-box`; it gains space, never takes it. [UI-50
  «una verticale colorata… con gli orari in verticale molto molto snelli», UI-77 «no, il tuo consiglio
  non mi piace», CONTRA-02, c13] — Today: built.
  *Since the five-places change —* adds (his §244, 24 Nov: «modificabile tramite tocco dell'ora mostrata lateralmente
  nella timeline… sia in versione timeline compressa che estesa»): a tap on an entry's rail opens
  its clock under it (VIS-86), compact and «Orari» alike; the rail no longer switches the mode,
  only the «Orari» chip does (a rail without an entry's time, the water, keeps the switch).
  **A planned's key** (his 5 Dec, W-137, W-138; Q-396 (b), (c), Q-397 (a)): a ring on the rail's bar under the hour,
  18 px, solid, in the entry's colour, 7 px out into the page's margin; its zone is 36 px wide, never over the
  box; with «Orari» on, the type's own ring is the key. The hour opens the clock, the ring does PAT-15.
  Both zones are under 44 px, a named exception (PRD-12): the slide is the wide way. A bare ✓ «Sotto l'ora»:
  refused 5 Dec. — Today: built (`rail-key.test.tsx`).
  WHEN an hour is typed there THEN it is the one the rail shows: a night's waking, its bed kept (24 Dec);
  any other span's start, its end moving with it (`entries/times.ts`).
- **VIS-61** Parts of the day: full-width sky bands (morning · afternoon · evening · night; lunch and snack share «pomeriggio», his 16 Nov) from his meal-role bounds (MOD-60),
  sun on the arc, moon at night, rising once; they cut the rail; drawn only when begun or holding
  something; empty passed parts merge into «niente». A band that holds something closes: WHEN he taps it THEN
  its entries hide behind it and it says how many and their kcal with their icons («6 voci · 976 kcal»;
  ≤ 380 px the kcal only), a planned's icon on the hatch (MOD-15), one always drawn where there are more than four; a second tap opens it; at first only
  the part where now is is open (his «ap yc», 14 Nov). «Fine giornata» closes; untimed things below as
  cards. A role's meals grouped only if adjacent and ≤ 60 min apart. [UI-77 «per i separé volevo delle
  barre con disegni» → agent, UI-89, UI-42] — Today: built (`DayPart`).
  *Since the five-places change —* changes (his §205): a role's meals are never grouped — each its own box, one after
  the other. VIS-40 adds: a day's meal is the Library's box with a band over the head when open
  (its moment's icon and word, a tick done ⇄ planned), shut the Library's row with the moment's
  icon first. PAT-101 changes: a stepped value (portions) is a bare number that opens in place
  into − n + (as a held pasto's «× k», §163).
- **VIS-62** Empty time ≥ 2 h passed: «una barra grigia sottile tratteggiata… se toccata può essere
  riempita», drawn since 1 Jan as a faint solid line (a dash is only what is expected, PAT-115), with one thin tile, «+ <the missing meal>» or «+ Aggiungi», which opens the add in
  place under it, ranked for that hour (PAT-10, MOD-51, Q-58 (a)). [UI-77] Today has the same tile
  always right after now, however short the time: what it puts is planned halfway to the next thing or
  the part's end, on five minutes, and its hour is changed where it lands (W-283 (4), 27 Dec).
  — Today: built (`EmptyTime`), the look of `LIFEOS/review/2026-12-27/oggi-keys/`.
- **VIS-63** Week strip (look of PAT-54): on touch no ‹ › or «Oggi» button — swipe a week, the title
  opens the month, today a ring, «↩ oggi» only when away. Levels: 0 days · 1 thin bars under each number
  (per area) · 2 each day's 24-hour column (96 px, guides 6/12/18, now red). With a mouse small ‹ › and
  ← →; month and Progress' period alike. [UI-76 «com'è attualmente in v2 è il migliore, al di là
  delle frecce…», «questo è il migliore», UI-87, UI-93, UI-98, D3] — Today: built.
- **VIS-64** **Lanes**: every signal (MOD-01) is a lane beside the rail on the same time axis, one
  look for all — a band whose density or height is the level (caffeine rimasta fading to bedtime,
  scorte, movimento's quanta, sleep as a state, daylight). A new signal gets its lane with no new
  drawing; the rail is designed with lanes from the start. [reframe §12, §14; his 20 Nov] — Today:
  built under the day's hours (VIS-116; kit `LaneRow`): sleep, movement, caffeine, water; not on the rail (Deliver ⑤).

## 8. Levels of expansion
- **VIS-70** A piece with levels 0…n (`useLevel`): a tap goes to the next, after the last back to 0;
  three dots say the level; remembered per piece (localStorage): the week, a grown progress chart. As many levels
  as the data has, at most two in view (PRD-19). **The day's card has none** (his 2 Dec «Togli i layer,
  semplicemente cosa tocchi si espande, come nelle schede del pasto»): what is tapped grows in place (VIS-116),
  the weather too (VIS-75). [UI-80 «al massimo facciamo più gradi di espandibilità… che viene
  ricordata nelle aperture delle pagine», UI-82, UI-86 agent] — Today: built.

## 9. Weather
- **VIS-75** The weather is a small tile in the first row of the day's card, tinted by the sky («7° Quasi sereno», the
  sun or the moon on its arc). WHEN it is tapped THEN it stays and its ground runs down into one compact card (PAT-13,
  W-273 (4)): the voto and the balance do not move (his W-98, W-173, 12 Dec: «mi piaceva come era compatto prima… non
  mi piaceva che si ripetessero più tile ridondanti»): one head tile (the sky, the word and the city, the range; the
  degrees now are the tile's) and one row of small tiles (humidity, air, daylight); a tap on it adds the hours' curve,
  the air on EEA's six `--air-*` and the sun's arc, one more takes them away; the tile, a tap outside and Esc shut it.
  No dots, nothing said twice, never stored (x11). [UI-80 «b con a in espansione», UI-99, D4, S15]
  — Today: built (`WeatherTile`, `Weather`; `weather-tile.test.ts`, `day-card.test.tsx`).

## 10. Backdrops
- **VIS-80** The page's domain glyph, 320 px, stroke 1, 6 %, top right, cropped, behind header and date,
  never under text; it scrolls away (UI-79 supersedes UI-17's sticky cross-fade). [UI-79, UI-17,
  CONTRA-03] — Today: built.

## 11. Controls (look only; what they do: `patterns.md` §2, §6)
- **VIS-85** Primary filled herb (one per screen, PRD-14; ⊕ counts) · secondary, a round key and «+N» on the
  tiles' plain ground with the thin edge (fleet P-120), no ink outline · link herb
  «›» in a section title, 44 px · act round 36 in a row · icon 44 with aria label; pressed 1 px down +
  10 % ink, focus ring, disabled 40 %, busy spinner. Segmented ≤ 4 short options; a
  choice of more, on a tile, grows that same tile, the choices inside it (the user's 26 Dec, PAT-13), or opens as the kit's list (PAT-111), never the system's `<select>`; chips ink when on; tabs text with a 2 px tick; ⊕ the only filled circle. [UI-21, UI-22, UI-33, UI-89, UI-90,
  S8] — Today: built as classes (no `Button`).
- **VIS-86** Fields: label 4 above, help 4 below; 44 high; error turns frame and help tomato; edited by
  him = herb dot + base value with «↺». [UI-24] — Today: built (`Field`).
  *Since the five-places change —* adds (his 24 Nov, «cambia in formato 24 ore tutta l'app», and §244): every typed
  time is the app's one 24-hour clock, opening under it, never the browser's picker. An entry's time has no tile in its
  actions row. **The clock is a ruler of his day** (Q-493 C3 «Sull'ora», 13 Dec; his W-133 «troppo grosso e il design troppo
  semplice»): 24 hours in the box's own look, ink, no hue, 110 px high; behind it, as bars, the hours he did that thing (its
  own from 5 uses in 90 days, else its kind's; the middle half lit), the ruler starting 12 h from his peak; the time a
  tile riding the line: typed by a tap («7», «0730»), moved by a drag, 5 minutes a step, by − and + 15. On the bars' foot
  **the advised hours** (MOD-60), a 4 px strip, solid where the rule is sure, faint where it is an estimate (Q-505 (A)). Under it save ·
  no time · cancel; only save writes. — Today: built (kit `ClockPicker`; `core/day/hours.ts`).
  *24 Dec —* adds: **a finger on the clock is the clock's, or the page's, never the row's.** WHEN it goes up or down
  from anywhere on the ruler THEN the page scrolls and the time stays (it jumped as the finger
  landed). WHEN it goes sideways, 4 px, THEN the time follows it, and no row slides, nothing is
  deleted, no day turns, wherever the clock stands. A tap jumps there, as it lifts; one on the time
  types it. ← → on the ruler move the time, not the day. Its right end is the day's last five
  minutes, never its start again. What is typed and is no time leaves the field open, edged as any
  refused field; left so, the old time is back and the toast says why (PAT-13), and the key pressed to
  leave it does nothing else (the lit tick stopped the repeat). A finger that lands within
  12 px of the block or the clock, on any side, is nobody's: no row slides, no day turns, even where
  the clock stands under the box (25 Dec; it deleted the meal from the gap above the clock). Today: built (kit
  `ClockPicker`, `swipe-axis.ts` `OWN_FINGER`, `nearOwn`; test `finger.test.tsx`).

## 12. Motion
- **VIS-90** One timing `--t-box` ≈ 0.5 s on `--ease` for every change in place (bars grow, accordions open, the rail widens,
  drawings turn in once), nothing on its own clock but a rolling line (VIS-10) and, once, the day closed whole (Q-488 (f): its tile fills
  with a tick, the sun sets and the moon rises in it, coriandoli fly for 1,6 s; it stays lit after; kit `HolidayTile`). **A thing that opens** moves by what it is, on
  the scale by job (his Q-579 (B), 18 Dec, picked by hand on his S22; fleet P-104 table C): a box grows downward from its own
  top edge, its content fading in — only after a hand opened or shut it; a sheet and a toast come from the edge they live on
  and go back to it; to come `--t-move` 240 ms, to go `--t-base` 180 ms, and a closing thing stays for that time (`--t-leave`).
  WHEN a box opens THEN its sideways rows slide in once, with the opening, in `--t-move`; once open (`is-settled`) what changes
  in it stands at once (W-251). Motion explains; `prefers-reduced-motion`: every animation ends at once and nothing waits. [UI-28, UI-50, S17] — Today:
  built (`kit.css` «the moves of a thing that opens», `leave.ts`; `calm.test.ts`, `leave.test.ts`); the other rows of table C
  (a state in place, siblings, tiles making room, a press) not yet tried.

## 13. Instruments (the views layer, PRD-04; from bars-study §21–§23)
- **VIS-100** His first rule (his 20 Nov, §100): **condense as much information as possible without
  losing comprehensibility or beauty.** Checked on every photo: density (facts per pixel of
  height), comprehensibility (each question answered by one glance at one channel; the number is
  the one exact value), beauty (tokens only, one hue per identity, edges aligned). [bars-study §21.0]
- **VIS-101** **Channels**: the macro bar carries nine (hue = which, shade = its kind, length = how
  much, hatch = plan, tick = target, ruler = ranges, edge amounts, tip colour = judgement, the
  numbers); free ones — thickness, transparency (certainty), position of the pieces (when), a fading
  tail (an effect over time), a ghost (last time), a notch (record), a mean tick — are added one at a
  time, each tested by VIS-100. A new fact takes a free **separable** channel (length + hue, length +
  hatch, position + shape, length + a mark), never an integral pair (width + height, two hues on one
  mark), or a new instrument. [bars-study §21.1–§21.2, Bertin, Garner]
- **VIS-102** **One instrument per question** (MOD-58): reach → the **bar** · prediction → the **fan**
  (done solid, plan hatched, a forecast dashed, its ± a fade) · trend → a **line over the range band** · yes/no →
  **cells** · rhythm → the **rail** (VIS-60) and its lanes (VIS-64) · stock → the **tank** · comparison
  → the **ghost** on any of them · composition → **parts on the whole's scale** · source → **ordered
  rows** · spread → a **band** · verdict → the **score element** (VIS-113; shut, its strip) · name → a word. Any of them
  with many members becomes **cells** (VIS-50's strip). A reference (target, band, goal, mean, past
  self, record) is never a card: it is a channel of the instrument it judges. [bars-study §21.3;
  `round-1.md` D1–D2] — Today: bar, rail, cells, skyline, rows, line built; fan in Weight; tank, lanes
  not built.
- **VIS-103** Instruments **combine** on a shared axis, each dropping the channels it no longer needs:
  the day = reach bars on the rhythm rail; a period = trend lines over one time axis with the yes/no
  cells under them; a session = its set as reach bars with the ghost, on its own rail. [§21.4]
- **VIS-104** **The instrument is the control**: drill (tap a part) · roll up (the path, or the whole)
  · filter (a legend part or the rail; again clears) · highlight (one thing lit everywhere, the rest
  dimmed) · pivot (swipe sideways: by macro ↔ by meal ↔ by part of the day) · time window (day → week →
  month) · compare (the ghost, a tap opens the gap) · sort (PAT-42) · why (PAT-51). The few controls
  left are one kit piece on the measured scale (VIS-105). [his §101, bars-study §21.7]
- **VIS-105** **Foundations**: spacing 4 · 8 · 12 · 16 · 24 · 40 (2 only for seams); six type sizes,
  each with one line height, weights 400 · 600 · 700; radii 2 · 4 · 8 · 12 · 16 · 20 · 999; controls
  drawn 40 (primary, secondary) and 32 (a pill, a chip, a door) with 14 px words, 28 with 12 px words for a line's rows and the
  band of sort keys (Q-411 (A), Q-489 (A)), a field 44, every
  one touched over 44 (an invisible strip, PRD-12; his 20 Nov «diminuire le proporzioni generali di
  tutti i bottoni», §131), filled · outlined · quiet; identity colours
  and herb · warn · tomato at one OKLCH lightness and chroma (L 0.78 · C 0.112 in dark), only the hue
  changes. [his «yc» 20 Nov, bars-study §23.3–§23.4] — Today: in `tokens.css` and the kit classes,
  no guard yet (a value off the scale should fail, as hex does); the surfaces' ladder not done; open:
  the gym's 52 px stepper.
- **VIS-108** **A row that must be one line shrinks to fit** (his 21 Nov, §152): where a
  row is meant to be one line (a macro's name and numbers, a macro cell, a box's head) and its
  width cannot hold it (often at 320), every part of it — type, icons, gaps — shrinks together,
  never below 80 % of its size; only past that floor does it wrap. WHEN a one-line row overflows
  THEN it is drawn smaller as a whole, never cut and never wrapped first. [his 21 Nov]
- **VIS-106** **One bar for a thing made of parts** (§139): a meal's four macro bars
  become one bar like the score's, its blocks always split by contributor; two modes — **by part**
  (a meal: «Ingredienti»; a session: its exercises; a day: its entries) and **by kind** (a meal:
  «Nutrienti», the origins «Il giorno» draws today, VIS-50) — the mode a chip in zone (4). Editing
  a part puts the bar in the by-part mode; a touched part lights its blocks and dims the rest
  (VIS-50's light, now everywhere). The level-1 rows (each macro with its zones ruler, VIS-52) stay
  behind the bar's door. [his 21 Nov]
- **VIS-107** **The score bar** (§139–§140): under the type's bar and drawn unlike it —
  the skyline's columns (one per criterion, as wide as its weight, as full as its score, in its
  band's colour: the score element's bars, VIS-113) — each column split by part, a part's piece its share of that criterion's
  input (MOD-61); each part carries its own score chip; a touched or edited part lights its pieces
  in both bars at once; while editing, the score is recomputed live; «senza questo: 64 → 71» lives
  in the «Perché?» (PAT-51), not on the bar. A criterion that does not come from the parts (a
  meal's «momento», a price missing; its varietà, valore and porzione, MOD-61) is drawn whole, unsplit.
  Open, each criterion's bar shows its parts side by side, largest first, a hairline between, no number of
  theirs: a pasto by riga, a session by esercizio, a day's obiettivi by nutrient, its abitudini by voce,
  its proteine by pasto (Q-637 (a), 22 Dec). [his 21 Nov; Q-635 (a)] — Today: built, the open bars.
- **VIS-109** **Every button squared, every row filled** (his §166): a button — chip,
  act, door, «+», ⊕ — has the control's corner (`--r-control`), never a pill or a circle; in a row
  that is not full, its buttons grow in proportion to fill it; a full row scrolls sideways (VIS-06).
  Changes VIS-85's «act pills». [his 21 Nov, §166]
- **VIS-110** **Priority decides place** (his 16 Nov «studio delle priorità… un controllo
  obbligatorio ogni volta che si disegna qualcosa», his 21 Nov §233): every design is checked, piece
  by piece, for what comes first, how big, how far apart; the more often used and the more
  important sit first and larger. **No action ever sits at the end of a list** (it would move with
  the list's length and fall out of reach): an action on a list sits at its head, in the list's
  own row of controls; an action on a thing sits on the thing (PAT-101). The `verify` skill asks it
  on every photo. **PAT-100** changes: «where it will show — at a time on the rail, at the head of
  a list or of a card's parts» (was «at the end»). «Mostra altri» (PAT-40) is not an action (his
  §236). **Every informational line is a tile** (his §236): a hint, a refusal, a found or not
  found, a count — never bare text between tiles.
- **VIS-111** **Tileification** (his §251, 24 Nov: «niente piu testo libero, la parola
  chiave è TILEIFICATION. tutto nelle tile, ognuna personalizzata dal suo kit in base al
  contesto»): a Box holds no loose line of text — every fact is a tile of the kit (a value, a
  word, a trend, a verdict), its look set by the place (VIS-102, MOD-56). The meta lines
  («integratore · scorte ≈ 61 % · in aumento»), pills and help paragraphs become tiles, type by
  type with H3–H5. A tile fills its row or fits the tiles beside it (W-12). Free text in a tile is two lines at most; a tile that needs more holds tiles — each further line is a tile inside it; three lines of text, never. Well spaced, legible. An exception is named where it is made. (his 29 Nov, gym proposal §14; Q-114). WHEN a text node
  sits outside a tile, or a tile row is narrower than its parent, THEN `e2e/layout.spec.ts`
  «conformity» fails (`measureConformity`, `e2e/layout.ts`): on every kind of
  page, full (a made-up account, `e2e/made-up.ts`), at 320 and 360, and on the `/kit` gallery, each
  with its baseline that only shrinks; a Box's name and value count too, and so do three lines in
  one tile, a tile in a tile of a head, words over a drawing, a head unlike its section's (W-263).
  [his §251, the user's 23 Dec] — Today: the check built; 833 cases on 73 of the app's 78 pages and 502 on the gallery's 2, frozen (860 before the rows of Impostazioni). With them, since 27 Dec, 250 of the group rule (P-129: a shape round two
  things to press is no one's tile). Rows off one grid: `ui-check`
  (`scripts/ui-grid.mjs`), 28 old lines from 7 causes in its baseline, not in CI yet; a sheet or box opened by a tap: its `--tap`.
- **VIS-112** *(Z3)* **A row of tiles takes its tile's whole width** (his 1 Dec, Q-175: «prendi tutta la
  lunghezza della tile, questa deve essere una regola in generale»): a row of tiles or a key inside a
  tile is spread over the whole width, its items centred in equal parts; never packed to the left with
  an empty right. Measured by `ui-check` (rule 09).
- **VIS-113** *(Z3; ATT-05, ATT-18, ATT-36, ATT-42, ATT-56, ATT-116)* **The score element** (his 30 Nov «se
  riformuliamo l'elemento del voto, va riformulato ovunque»; Q-166…Q-175): one element for every score —
  food, meal, exercise, session, the day. **Shut**: the bars strip (width = weight, height = score), each
  criterion's icon see-through over its bar, and the number tile on the plain ground, its percentage the level 3 high
  at its foot in its judgement colour, every fill a plain colour (fleet P-120: no wave, light or shadow). **Open**: the chart on top — the **fan** from 5 criteria (angle =
  weight, reach = score), else the **bars** (Q-168) — on one zoom of the scale for every score: 0–40 the
  inner quarter, 40–70 the next 30 %, 70–100 the outer 45 % (Q-173); it reaches only to the 70 when
  nothing passes it (Q-177 (a)). The 70 is one crisp light line over the fill, the 40 a faint line; each
  criterion's icon is inside its sector. **Under it**: a side column (fan · the number · bars) as tall as
  the grid, and the criteria as VIS-114's grid, by points lost, scrolling past 5 rows. WHEN a row, a
  wedge or a bar is tapped THEN the rest dims and the row grows, in its colour, into its «Come valutiamo»
  (PAT-51, PAT-13); the number shuts the score. **Compared** (a brand with the best of its other brands, a thing with
  itself in a moment, MOD-43): a paler stretch only where the other is higher, its edge alone where lower, a key
  under the chart («meglio» · «peggio», only those drawn · the other named once with its score). No time
  on a food's score (Q-168); an exercise's is VIS-115. — Today: built (kit `Score`; `score.test.tsx`).
- **VIS-114** *(Z3; ATT-05, OBJ-22)* **One grid for every list of measures** (Q-171, Q-173): nutrients,
  ingredients and criteria are one grid (`k-kcols`) — rows 28 px, the name 11 px with its icon over a
  3 px bar, gaps 3 px, the number column 13 px centred («−26/35»), the list as tall as its rows.
  — Today: built (`kit.css` «one grid for every list of measures»; `score.test.tsx`).
- **VIS-115** *(Z3; OBJ-27, OBJ-45, ATT-116)* **A thing's time chart** (Q-169, Q-171…Q-175): its lines over
  time together, each in its colour on its own range, on a ground of weekly lines with the months named;
  7 · 30 · 90 a column at its left spanning its height; 7 days shows points with their dates. For an
  exercise, under the cube in place of the score's fan and bars: **Forza** (e1RM, TR-21), **Volume** (work
  sets per week, TR-25) and **Voto**; then the criteria. — Today: built (kit `Trend`; `trend.test.tsx`).
  **Every time chart has this base and one head** (Q-250 (a), his 2 Dec «in alto a sinistra metti l'icona… in una
  tile piccola»; kit `ChartHead`): 64 px high, the window numbers turned in a narrow column at the left; over it one
  row of key tiles — the thing's icon in a small tile first, its value · unit · arrow in its quality's colour when no
  other head says it, a tile per line only when there are two or more (a tap keeps that line alone). No legend inside
  the chart. The old `Chart` is left on the tracker's page until it is redone (PRD-55).
- **VIS-116** *(Z3; ATT-04; PRD-23, MOD-63, MOD-65)* **The day's card** (his W-99 «uniformarci allo stile generale
  dell'app… non viene denotato bene né il voto né il deficit», W-142; Q-479 (b), 12 Dec): on the app's box ground, no
  sky behind, no title, no levels (VIS-70). Its first row is the verdict: the voto's number (tapped, the score element
  opens under it), the day's balance on its use as the large number over a small scale of the goal's zones with
  the plan's target a line with its flag, the weather small (VIS-75). Then:
  *the energy element*, two bars in one look — «mangiato» by meal in the moments' colours, by macro when tapped or
  when a ring is picked, the kcal zones under it; «consumato» by its parts in their families' colours with their
  icons, its ± under it; the balance after «mangiato» in its goal zone's colour; a planned meal or session hatched;
  *the hours*, shut to their head until tapped: the eaten above the axis, the use's pieces below it in the bar's
  own colours and order, then the lanes sleep, movement, coffee, water; the corner turns «ritmo» into «saldo» (the running
  totals); each meal's eating curve is a «stima»;
  *the water's row* (W-269 (1), Q-698 (a), Q-701): twice as high; what was had, food's water in green and drinks in blue,
  the planned hatched over it, on the band of what is due by each hour; at «now» how far it is from due, the water
  box's own numbers (`water-hours.ts`); a day to come, or no sex known: no row;
  *the water box's level* (W-269 (1d)) is that row at the day's end: food's water green, drunk blue, the planned hatched,
  on the need a session still to do is in; open, the icons of its numbers are the level's colours;
  *a row's icon is its key*: a tap shuts the row and its icon goes in one line under the rows, a tap there opens it;
  kept on this browser, for every day;
  *the rings and the skyline* (VIS-50), a micro in order dimmed;
  *the small facts* (sleep, creatine, the goal, the cost), two by two, each one thin line: icon · number · arrow ·
  word · its chart in a chip; grown where it stands (PAT-13), its name alone on the tile, its time chart (VIS-115) in the part;
  No legend (Q-696 (a), in place of Q-480 (a)'s): a tap says what is drawn (PAT-115).
  — Today: built (kit `DayCard`, `BalanceTile`, `EnergyBars`, `DayHours`, `SmallFacts`; `day-card.test.tsx`).
