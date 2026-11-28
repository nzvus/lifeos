# Distill — what the five-places proposal decided, as it stands now

Working file (28 Nov, his «go»): the 372 entries of `proposal.md` read whole, in order, and
sorted. It feeds the short spec; when that is merged this file and the proposal are archived.
Marks: **LIVE** holds today · **OPEN** decided or asked, not built or not in the spec ·
**GONE** replaced (by what) · *hist* = built history, nothing left to carry.
«In spec» = already a row of `docs/spec/` or `delta.md` (ID given).

## Pass 1 — §1–§72 (13–19 Nov)

### Places and the day
- LIVE §1–2: five places, Oggi in the middle (PAT-01, PAT-03, ADR-0063).
- LIVE §10: Oggi filters by kind with its own chips; area chips on the other places (PAT-95).
- GONE §3, §17 (a future day opens in Piano) → §38–§43: **Oggi holds every day** (past · today ·
  future, by the time), Piano holds no days (PAT-97); then reframe §14: Piano = the rail after now.
- GONE §8–§10 «⊕ and the one Capture stay» → §112–§113, Q-58: no ⊕, adding in place (PAT-100).
- LIVE §10–§13: the dock «Al volo» with his pins, a strip above the bar (PAT-99).
- LIVE §16, §64: parts of the day close, saying count and kcal; four bands, «Pomeriggio» holds
  lunch and snack (VIS-61). GONE §14–§15 doors «one at a time» → the box of tiles (PAT-105).
- LIVE §18, §21, §40: one gap (12 px) between cards, no frames, heads on one line; measured by
  `e2e/layout.spec.ts` on every PR, never fixed per screen. «Allenati» is off Oggi.
- LIVE §22: a number with planned says «done → with planned / target», never «+ n».
- LIVE §24: no judgement word beside a number or bar; no «è costata di più»; where targets come
  from is said once, in Obiettivi; the kcal bar is coloured by its zones (VIS-43, VIS-52, FD-31).
- LIVE §26: «Qualità dei dati» is a section of «Come valutiamo»; Legami hidden under 21 days.
- LIVE §41: the time decides the state (MOD-15). LIVE §27: «Fatto» takes the tick's time, the
  toast offers «tieni le hh:mm» (PAT-74).
- OPEN §19, §23 Q2, §27: the time mode at planning, «fissa · quando capita», per previsto.

### Planning
- LIVE §28–§34: a giornata tipo is a ciclo's step, its lines are righe; the word «blocco» is off
  the screens; what repeats is a **ritmo**, shown as a tag on its line (MOD-30…36, product §3).
- LIVE (his vision, §19, §32, §49, §56 (6)): planning is a day of Oggi in the future; anything can
  be planned (cibi, sessioni, assunzioni, pesate, sveglia, misure, passi); a ritmo is named,
  configurable, may hold several things together and depend on other ritmi; on the timeline it
  is only a tag, opened to see and change.
- OPEN §32–§36: the tag's own sheet (rule, name, the things in it), «Ripeti…» on a voce with no
  ritmo, reorder a ciclo's steps by dragging. Built: «cambia passo», «salta», «sposta» this time.
- OPEN §52, §57 (his «yc», spec only, **not in the spec yet**): «planned» has three shapes
  declared per type — a voce due · a time to hit (sveglia) · an amount to reach (passi, acqua,
  an assunzione); an amount «al giorno» lives in the ritmo and Obiettivi reads it; pesata and
  misure proposed as ritmi by the app.
- OPEN §38–§39, §45: every assunzione is treated alike, water included; any of them may have a
  daily goal. Built: one tap logs, no «Ancora +500?», amounts changed after.
- GONE §37 «Questa volta» as hand-made chips → LIVE: a list he extends is always a drop-down
  (VIS-85, `Field`).

### One piece per thing
- LIVE §46–§47: row = box = page, one piece at three levels, opened in place in the Elenco;
  marche and formati nested under their ingrediente (PAT-30, PAT-43). *hist* B1, B2, B4.
- LIVE §64: the whole Box is the target, no «›», no flash; seeing and editing are one page, and
  it holds more options, never fewer (PAT-13, PAT-30).
- GONE §53–§54 (icon centred when shut) → LIVE §65: a Box's icon never moves when it opens (VIS-40).
- LIVE §66: a fix goes in the piece, so every place that draws it changes («remember all
  visualizations occurrences»).
- LIVE §35: on a narrow phone a drawing shrinks, never hides (his phone is ≤ 360 px).
- LIVE §39: short labels («Salta»), buttons centred, no long «Annulla».

### Voto, bars, lists
- GONE §64 one-line criteria, §67 proposals A · B → §68 C «punti» → later the voto as tiles
  (VIS-43, `CriteriaTiles`, §189–§193).
- LIVE §68: micros take a colour per group, each a shade (as a macro's kinds); a long list is
  condensed yet all reachable (PAT-40; its «Mostra altri» later became «+10», §239).
- LIVE §67, §69, §72 (his rule for every bar): the bar first and full length, tight rows, few
  numbers; words neither on the bar (too thick) nor beside it (takes its length) → the bars
  study (§71: one base element for nutrients, limits, voti and whatever needs it).

### The gym (his notes of 16 Nov, §56, §64)
- *hist* §60, §63: TR-30/31 progression fixed; strength estimate without RIR; records listed.
- LIVE §62: an esercizio's facts are registry fields (movimento, attrezzo, lati, muscoli, salto
  di carico, recupero, riscaldamento).
- OPEN §56, §62, §64: «carico per lato» in how a set is typed; a Muscoli picker (one primary,
  three secondary); warm-ups (how, when, how much); rest per esercizio, dynamic from the effort
  just made (a TR row to write); the session screen redone with a priority and spacing study;
  the Andamento of esercizi and sessioni («praticamente inesistente, persino più di v1»), reusing
  the voti; the week strip redone (VIS-63).

### How we work (his words; now in CLAUDE.md, design.md or memory)
- §6, §12, §14 Nov: build from the real app's pieces, never a separate drawing; read what v2
  decided first. §10: «ap yc» approves everything shown and recommended. §44: map first
  (`map.md`, checked in lint), then tables, then convergences, then guards. §61: never wait for
  CI, never stop under «ap». §56 (2): a layout and priority check is mandatory on every design.

## Pass 2 — §73–§142 (20–21 Nov)

### The visual system (his rules, in his order of saying them)
- LIVE §73: a measure is often an **aggregate that feeds a summary** (parts → whole), and both are
  shown, as the macros and the voti do; a common construct for categories; plan and ranges are
  part of every one; ranges are a judgement; the same pieces serve Andamento, with denser data.
- LIVE §75–§77: fewer levels of opening, each as dense as it can be yet simple and good to look
  at; prefer a channel (colour, size, pattern, shape, position) to text; a number needs a second
  number or a unit beside it, and we want little text.
- LIVE §80, §101: the scale and the ranges must be readable on the drawing; more levels are
  allowed; the actions on a view — drill down, roll up, filter, slice, pivot — are more views of
  the same thing; the instrument itself is the control wherever it can be.
- LIVE §83: a property carried by a channel is never also written; never text · bar · text on
  one line; controls small and fully readable; **the original macro bars are the base he likes**.
- LIVE §99–§100, §102 (his first rule): **condense as much information as possible without
  losing comprehensibility or beauty** — many channels at once, as the macro bar does (colour =
  category, shade = kind, hatch = planned, the zones ruler under it, the amounts over it). The
  bar is the instrument for «reach»; other questions need their own, each as dense: prediction,
  trend, yes/no, rhythm, stock, comparison, composition, source, spread, verdict (VIS-100…105,
  MOD-58). The edges' amounts are written, the range names never.
- LIVE §88: in the day's timeline show first the values that are **dynamic against today**, not
  an object's constant ones; the constant ones on request, and how the dynamic change them. In
  the gym: live judgement of each esercizio's progress and a running voto of the session; in
  Andamento the same aggregated over time; history, prediction, statistics.
- LIVE §93–§94: **one visualization engine**; everything passes through it — every assunzione,
  every misura, every activity (not only gym), movement, any tracker. Classes intake · activity ·
  state · measurement · exchange · note · context; hierarchy class › type › object › part;
  frames own · day · session · period (MOD-56, MOD-57). His rule: «più implementiamo più ci
  rendiamo conto se tornare indietro e ripensare».
- LIVE §96–§97: no dots on bars; anything may read as **yes / no** (creatina, a habit, a goal
  «n volte»): kit `Done`.
- GONE (rejected looks, never to redraw): rings and single lines (§73), the measure tree (§74),
  pieno · calmo · denso (§78), colonne · quadretti · rosa (§80), A · B · C drill (§83), the
  polygon/`Radar` (§85), the 3D solid (§84, «per ora no»), the ridge (§90–§91: the hill shape,
  too tall), meal-in-day bars (§92), the dots of `/kit#motore` (§96).
- LIVE §90: a meal carries its limits (zuccheri liberi, saturi, sale) against the day's.
- *hist* §103–§104: foundations measured and scaled (spacing, line heights, radii, fills).

### The frame (reframe.md, method.md — folded into the spec on 20 Nov, §123)
- LIVE §105–§106: **only Oggi, Come valutiamo and Elenco are current; every other page is
  obsolete.** The changes on Oggi and Elenco were examples of the unification, not the target:
  every place, current or to come, is built from the same engine.
- LIVE §107–§110: four layers (things · measures · views · places), two spaces (il tempo · le
  cose), the five places as presets (PRD-04, PRD-16); the timeline holds voci and **signals**
  (levels over time: movement, caffeine left, creatine stores, daylight, weather), each a lane
  beside the rail (VIS-64, MOD-63).
- LIVE §108–§111: the time decides the state; slack 20 min and a past previsto's fate (saltato ·
  da confermare · confermato) are settings; a previsto's icon dashed in a folded band (MOD-15).
- OPEN §109 (5), his draft: movement logged by hand as «quanti» (steps or minutes of walking)
  tapped on a line parallel to the rail, denser where there are more; activities as a whole
  (esercizi, percorsi, movement) feed the day's, week's, month's sedentariness (reframe §12).
- LIVE §112–§113: **changes and additions happen in place, where the thing is shown**; no ⊕, no
  Aggiungi page; what appears pushes or slides, never covers; «Al volo» the one shortcut
  (PAT-60, PAT-100). ⊕ out built 27 Nov (§348); the old `/aggiungi` pages still exist (Q-59).
- LIVE §114–§117: the method — detail everything, step back to unify, up a level, back to the
  detail; OOUX/ORCA tables in Double Diamond rounds, zoom Z1–Z5, stops A (tables) and B (photos)
  (ADR-0064, `docs/spec/orca/`, the `change` skill). GONE §113/§16 «one card first».
- *hist* §118–§125: method set up; round 1 stop A passed (78 objects, 62 relationships, 48
  actions, 60 attributes); words marca · percorso · uscita/entrata · sessione · sonno · pesata;
  registry questions (MOD-58); `BOX_PLAN`.

### The Box (20–21 Nov)
- LIVE §127–§128: no «Apri», no pop-up, no extra page — everything is already in the box and
  edited in place; many buttons scroll sideways on one row, never wrap; no scrollbars on touch,
  only horizontal ones with a mouse (VIS-06).
- LIVE §130: a marca is a choice that redraws the box; default the most used → best voto →
  first inserted; no label «marche». §131, §137: buttons smaller everywhere; steppers drawn 32,
  touched 44.
- LIVE §132–§133: one builder (`PlanBox`) draws a slot by its instrument, never by type; a type
  gives only data.
- LIVE §135–§136: a value shows once (the multiplier appeared three times); delete is a trash
  icon; a voce's actions touch only that voce (snapshot, ADR-0007), a catalog object's are its
  life (PAT-101).
- GONE §134–§138 layout → LIVE §139–§141: **the position of every common thing is the same in
  every Box** (one anatomy, PAT-102); actions and views are one — he edits on the view that
  shows the value and sees the voto move live; a thing made of parts has one bar split by
  contributor, by part or by kind (VIS-106); a whole's voto comes from its parts' voti, and the
  link is drawn (MOD-61, VIS-107); the same up the scale: esercizio → sessione, voce → day,
  day → period (Andamento).
- OPEN §141 (tasks A5): an esercizio's own voto, the sessione as their aggregate; the day's voto
  by voce; a period's by day.

## Pass 3 — §143–§196 (21 Nov: the pasto's box, the approved reference)

Fifteen rounds on one box. What survived is the look he approved (§150, §176, §194) and is in
`delta.md` as PAT-105, VIS-43 (tiles), VIS-108, VIS-109, PAT-103, MOD-23. The rules behind it:
- LIVE §143: never the same thing twice in a box (the macros were drawn twice); a bar in a box
  is **the day's own bar** — the same component, sizes and channels — never a new shape.
- LIVE §145, §178: no «›» and no column kept for it; the content takes the whole width.
- LIVE §146–§149: a meal's macros on one row, each bar full (its parts' proportions); beside
  each number a **chevron** verdict, five steps ⇊ ↓ – ↑ ⇈ in the heat colours, shared by the
  voti. Open (his «valutiamo»): three up and three down.
- LIVE §146, §150–§151: scrolled past, «Il giorno» becomes a thin band at the top (`PartsBand`),
  each voce a part, the meal in view lit.
- LIVE §152: a row meant to be one line shrinks as a whole (to 80 %) before it wraps (VIS-108).
- LIVE §148, §172, §174, §191, §193 (said five times): **vertical spacing** — one measured gap
  above and below a row of bars; everything centred in its band; bands and tiles thin.
- LIVE §157–§165: kinship of pasti — a parent is a pasto inside it × a multiplier, several
  allowed, found automatically, never deleted by hand; a parent's change reaches its children;
  the multiplier before the name, a bare number edited in place; names capped at 40 (MOD-23,
  PAT-103, ADR-0065). GONE «Variante», «Parti da», «Cambia i cibi» on a pasto.
- LIVE §161–§162: open, the voto is always shown in full, no «Voto» door; the mini voto only
  shut. §185: shut, its number lies see-through over its own mini skyline.
- LIVE §166: every button squared; a row not full is filled by its buttons (VIS-109).
- LIVE §167–§171: actions are coloured icon tiles at the row's end — Registra (green), Unisci
  (amber), «?» = Come valutiamo (blue), trash (red); the trash absorbs «Archivia» (a used thing
  is archived, with Annulla).
- LIVE §169–§177: the box is a grid of **tiles** (his pick C): rounded cells on a faint ground
  of the box's colour, one small gap, no lines; colour only on icons and grounds; what appears
  in a box (a band, a search) is capped and scrolls inside (PAT-105).
- LIVE §172–§173: «Nutrienti» is not the macros again — it is the kinds of the misura picked
  above; «Ingredienti» is a table, name | amount, the amount typed in place with the plain
  cursor (no − +), a row swiped left to remove; each name's ground shared among its parents'
  tones in exact proportion.
- LIVE §178–§179: kcal · proteine · carbo / grassi · fibre · micro as six tiles in two rows; the
  head keeps only the title (his pick B, a darker tile); the icon only where it tells things
  apart (the day), none in a one-type list (VIS-30).
- LIVE §183, §189: the words misura · strumento · canale · comando · filtro · livello · vista ·
  tile (product §3, in the delta).
- LIVE §184–§188: a picked misura widens on its own row at the same height (his W2), in its
  colour; never taller, never a new format. See memory widen-means-same-height.
- LIVE §189–§193: the voto as tiles (V-A): a total tile, a tile per criterion; a picked one
  takes a row in its colour and widens its two most related tiles of the other strumento in a
  neutral light; past six, two rows scroll sideways, what does not count last. A misura picked
  lights the criteria it feeds and back (F1 + F3).
- LIVE §195–§196: a picked criterion brings a row with what «Come valutiamo» says of it; a
  touched ingredient lights its pieces in every bar (A4). Every type's criteria have short names.
- OPEN: F2 (a misura's piece of each criterion; MOD-61 by nutrient); «Unisci» as a band in
  place; the voto bar following the view (A1); the name and nota edited on the box (B6).
- GONE (rejected looks): `PartsBar` skyline (§143), the «Nella giornata · Il pasto» two levels
  (§145–§146), arrows → chevrons (§148), bands with lines (§172), the squared grid (§174),
  lines · soft · over (§176), W1 and W3 (§187), V-B and V-C, a colour square on a voto tile.

## Pass 4 — §197–§245 (21–24 Nov: every type on the anatomy, the Elenco, words)

- LIVE §199–§201, §209: **one anatomy, every type gives only data** (`PlanBox`): head (title;
  value + mini voto shut) · misure as tiles · voto (total + criteria, linked to the misure) ·
  relations as rows of tiles (pasto: parents, children; ingrediente: marche; sessione: its
  scheda) · actions · two halves (what it is made of | its parts in place). Per-type table in
  §200. Order approved: pasto on the timeline → ingrediente → sonno, pesata, acqua → sessione,
  esercizio → the rest. Built: H1, H2, H3, G. OPEN: H4 sessione/esercizio on the anatomy, H5
  the rest (passi, come stai, ciclo, ritmo, obiettivo), K4 assunzioni, D3 faults.
- LIVE §205–§208: a day's meal **is the Elenco's box, same size**, plus a band over the head
  when open — three tiles: the moment's icon, its word, a tick (fatto ⇄ previsto) — and shut the
  Elenco's row with the moment's icon first. No group box: a role's meals one after the other.
  The see-through drawing lies over the tiles (shut lower left, open lower right). Less padding
  round every box (tiles 5 px from the contour).
- LIVE §210: open, a name tapped goes to that thing in the Elenco (PAT-104).
- LIVE §211, §241 (b): nothing moves or lights under a scrolling finger; a sideways row never
  stretches vertically (kit rule + layout check).
- LIVE §215: the servings tile reads «× 1,5» (the «×» is back; GONE §163 «no ×» for servings —
  a parent's multiplier stays a bare number).
- LIVE §197, §213–§225 (the ingrediente's box): marche in place of the kin rows, «+» first, a
  new marca starts from the most used one; each marca has its own macros, micros, NOVA, price,
  packs, all shown and typed in place; the picked misura never writes its name; kcal tile small,
  «kcal/100» as a small fraction; no «Parti da»; €/kg a plain field; a value's origin beside it
  (USDA · CREA · etichetta · stima · tuo). §197: informational rows only for the voto's tiles.
- LIVE §226–§229: the barcode band (digits with focus, camera tile → taller band, spinner, red
  not found / green found); a scan on an existing ingrediente never overwrites, it adds a marca.
  LIVE §228, FD-08: an impossible combination is saved and marked «da controllare».
- GONE §230 `NewBox` (a big box at the top), §232 «+» at the list's end → LIVE §233–§235:
  **no action ever at the end of a list**; a priority study on every design (what first, how
  big, how far) — VIS-110; «+» in the list's head row beside the search (`ListHead`).
- LIVE §234: shut, the voto preview fills its whole cell, no tile around it.
- LIVE §236–§237, §251 later: **every informational line is a tile**; a shut ingrediente shows
  the strip per 100 g. OPEN §236: «e il sale sotto» (asked, not built).
- LIVE §239–§240: sort keys are one band of tiles, no label; every `List` grows by a «+10» tile
  (VIS-110's one exception); an assunzione's row shows no kcal.
- LIVE §241 (23 Nov, his «yc»): the type is **ingrediente**, «Cibo» only the area; marca,
  scheda, sessione, sonno, pesata, uscita/entrata on screen (built #378). A long press (hold,
  the outline closing) edits a title or a value tile; a tap picks or opens. «Più usati» counts
  30 days. A pasto's values are derived, never edited. A meal «Senza orario» counts at noon.
- OPEN §241 (d): **the tile design everywhere, not only in type boxes** — the choosers, the sort
  tiles, the area tiles (Cibo, Corpo, Mente…) take the misure's themes, icons and backdrop
  drawings. (l)–(n) data: why some ingredienti have no voto; every ingrediente filled from
  public sources (see §324–§326); voti checked against common sense («pane alla nutella» below
  «insalata»). (o) built: `page-states.json` in `map.md` (5 rifinite · 2 in parte · 25 vecchie).
- LIVE §242–§244: the page runs edge to edge under the phone's bars (safe areas); 24-hour time
  everywhere; a voce's time is changed by tapping its time on the rail, which opens the
  `ClockPicker` under it (two rings, then minutes, three icon tiles) — VIS-60, VIS-86.
- LIVE §238: every handoff has `## READ FIRST`; the hook prints it.
- *hist* §243–§245: BACKLOG.md in fleet's six sections (Q-28); no merge notes in «Waiting for
  you»; migration 0011 dropped the old Piano tables (Q-25).

## Pass 5 — §246–§286 (24 Nov: assunzioni, tileification, andamento, the day's card)

- LIVE §246–§248 (Q-30, all (a)): an assunzione is **proposed, never forced** (≤ 4 kcal/100 or
  carrying a compound); it has no role, voto, energy strip, kcal or composer; it has a dose
  with its name, one tap, its compound's line on the day, «presa · non presa», an optional
  daily goal (FD-64). «Composti» beside vitamine e minerali: caffeina, creatina, taurina, each
  judged like a limit (FD-65). OPEN: Deliver ④ — the `intake` flag → pasti salvati (a data
  migration); the assunzione on the rail (Q-32 was the wrong question, §249).
- LIVE §249: **uniform the tiles' design and behaviour to every type and to the pages —
  abstract, starting from what was built for pasti and ingredienti.** Not type by type.
- LIVE §251: **TILEIFICATION** — no free text; everything in a tile, each styled by its kit for
  its context (VIS-111). The «Come valutiamo» row of a picked criterion on the timeline as in
  the Elenco (the two boxes are the same). The hold to rename fills the title's tile like a
  bar, following the tile's rounded shape (§253).
- LIVE §251, §254 (Q-35): **voto** for ingrediente and pasto · **andamento** (monitoring over
  time) for assunzione, acqua, passi · **both** for sessione, esercizio, pesata, sonno.
- LIVE §251, §252 (Q-36): the timeline shows the **dynamic values** — a thing in the day's frame
  (MOD-56); the constant ones one tap away.
- GONE §255–§256: 14 cells in a shut row, bars outside tiles. LIVE: an andamento tile must be
  «intelligent»: inside a tile and readable alone, one question, its reference a channel, it
  picks the notable, «non so» under its data, levels, the same tile in every place
  (`andamento.md`, six rules).
- LIVE §258–§263 (his «mi piace»): **kit `Andamento`, «the tile is the instrument»** — peso (the
  ground, goal band, fan), creatina (the tank), acqua (glasses), sonno (night threads); levels =
  the same measure cut another way (period, by week, by weekday, by source); the finish — light
  from the corner in the hue, glow, smooth curves, motion that grows in — applied per pattern
  in the kit. His asks, OPEN: more statistics, more levels, more aggregates inferred from his
  history; prediction («machine learning e data mining… per predire»); «stupiscimi».
- LIVE §261, §266: on the day an ingredient's grams are typed, a cibo added, a line swiped out
  — that voce only (ADR-0007). OPEN (Q-39): «stima» means two things (FD-92 a meal typed as
  totals · the pill on a computed number).
- LIVE §264: criterion tiles one height; a folded part's icons lie over its drawing; labels not
  under 11 px (gram ticks 10).
- GONE §265, §269–§271 (`DayHero` with added levels, the band on top, the weather in the sky) →
  LIVE §272, his rules for any level: **no information twice; a level grows the pieces already
  there, never adds a copy; no loose text, less padding, smaller sizes; the top band legible;
  something new, not old boxes pasted in; the weather recognisable.** And: **the types first**
  (Q-41), then the summary tiles and the day's card.
- OPEN §267–§268 (his wishes for Oggi, none final): the day's card with levels, counting both
  voti and andamenti, richer charts than a type's tiles; it stays on top when scrolled; the
  page's buttons, the week strip/calendar and its levels in the same language; the weather
  inside the card with a tile to open it; **the dock customizable with anything** (water, a
  habit, a pesata, a pasto, a scheda), not only assunzioni; «Piano» maybe renamed or replaced;
  **Andamento and Obiettivi redone whole** (Q-40: after the types). «Sono sicuro solo di Oggi e
  Elenco a livello di feature».
- LIVE §270: a sideways swipe anywhere on Oggi changes the day (`PageSwipe`; not rejected).
- LIVE §273–§280 (each approved by «ap yc»): **the dose's grammar for a voce's box** — shut, one
  line: drawing · name · a value tile that *is* the instrument (filled to what matters today);
  open, the same line and the fill grown below as its Andamento, nothing repeated, one tight
  actions row. Built so for assunzione (creatina's tank, caffè's caffeine curve), acqua (the
  week's glasses, each drink a tile), pesata (28 days, goal band, fan), sonno (night threads).
- LIVE §281–§282: criteria tiles — under 6 one row scrolling sideways, from 6 two rows scrolling
  together; the same wherever tiles would wrap with holes (VIS-43).
- GONE §283 (sessione as columns, «too simple») → LIVE §284–§286: **activities abstracted as
  the pasto was** (MOD-62: lines, what the lines add up to, a voto, a saved one, a movement
  window); the session as a **cube** with pivot chips (PAT-106, kit `Cube`: Le serie · Per
  esercizio · Per muscolo · Nel tempo · Confronta); **one context engine** (MOD-63): what he
  consumed and did acts over time on the day — caffeine and compounds, food, protein, creatine,
  sleep, recovery, past and future — drawn as lanes on the day and «al momento» tiles in a voce.
  OPEN: percorsi and passi on the same model, the lanes, the «al momento» row, a body map, the
  session on its own clock, RIR.

## Pass 6 — §287–§326 (25–26 Nov: the cube, the voti's references, standards, data)

- LIVE §287–§290 (approved by «yc ap»): an instrument draws **three layers in one tile** —
  fatto solid, previsto dashed, l'ultima volta (or the mean) faint — by line style and opacity;
  a pick **zooms** the cut on show and writes more numbers; words like «record», «pari» become
  the voto's chevrons; a vertical list is always capped in a tile; the runs' legend is a row of
  informational tiles. The cube: Le serie · Per esercizio · Nel tempo (stacked by muscle).
  OPEN §287: **the whole gym mode rebuilt from these pieces**; the same three layers on the
  day's other instruments (water has them, §290).
- LIVE §289–§290: no free sentence in a voto, no «stupid» information («ti sono mancate 1 h…»);
  every voto in the app is `CriteriaTiles`.
- LIVE §291 (his notes from the gym) → §295, §297–§299 (Q-49 (a), MOD-43): a criterion declares
  **what it is judged against** — fixed (evidence) · personal (his data) · history (his mean,
  trend) · context (the plan, the hour, the training) · self (his word) · another voto; a
  combination takes the worse. «Ogni cosa può avere voti di dati costanti o voti dati da medie
  e monitoraggi… anche loro combinazioni». Every voto, open, lets one criterion be picked and
  says what it measures and against what (`voti-study.md`).
- LIVE §300–§306 (look D, his pick): a criterion tile = name on the first row; the reference's
  mark as a tab in the corner; the bar full width with the points over it at the left and the
  chevrons at the right; his usual range a bracket over the bar; 40/70 as notches. GONE looks
  A · B · C and B's six edges.
- LIVE §307–§308: a history reference shows his usual range only from four data points; sonno's
  need stays 7–9 h (his ratings do not separate nights). No mark that draws the score twice.
- *hist* §293–§294, §297: gym fixes — a resumed session drawn as the cube; RIR 0 on the last
  set is his habit, not «too hard» (TR-32); reps after a step down; bodyweight drop; the load
  step learnt from his own loads when not set. OPEN (Q-48 (a1) taken): rest +30 s only for a
  drop larger than his usual. «In corso» has no look of its own.
- LIVE §296 (his 16 Nov notes, found late) → R-296: (a) **tragitti** saved in the Elenco as
  percorsi (one way or both, mean duration, means of transport, a voto, filled from a Maps
  link), plannable; (b) **steps added in increments on the timeline**, to read sedentary and
  active moments; (c) **the Elenco shows and lets him change each thing's standard** amounts,
  loads, times, learnt from recent history and adapted to the context. Passi and tragitti to
  be unified as pesate and misure. (c) built for ingredienti (§310); (a), (b) OPEN.
- LIVE §309–§310 (Q-50, MOD-51, PAT-107): a voce's numbers start from the object's **standard**
  — his own value > the median of his last 8 in the same context > in any context > the last >
  «stima»; «Di solito» tiles in the object's own value row. OPEN: esercizi, misure, tragitti.
- LIVE §311: **every tile that shows a stored value is edited where it is** (PAT-13); computed
  values (a pasto's macros, a voto, a total) are never edited; a held choice tile is a
  drop-down in place (§314, `FactRow choose`). Built: marca names, the ingrediente's group, the
  esercizio's facts as tiles, a pasto line's marca and confezione (§315–§319).
- LIVE §317–§319 (Q-52, Q-53): each confezione has its own price (a purchase); a marca's €/kg
  comes from its packs first; a pasto's line names marca · confezione and costs by that pack.
- LIVE §323, §325 (Q-55): each marca and confezione has its own voto; «Valore per euro» is
  computed (density per euro against his own priced ingredienti). OPEN: the day's voci do not
  read it yet.
- LIVE §321: no «da dove» on an ingrediente, in any view.
- *hist* §313, §322, §326 (data, by files he runs — `npm run fill:foods`): micros filled from
  named USDA records, never over his values; «Cotte/Cotti» marche with retention factors;
  the 12 without a voto filled as «stima»; groups; 4 Lidl prices. LIVE rule: check the catalog
  before creating (the cibi he asked for existed). OPEN: US-enriched records gave fortified
  iron and folate to bread and gallette (a correction file); prices for the rest (Q-56).
- §292 (his reading for how to work): CLAUDE.md short, nested rules on demand; a plan before
  code; a tool to check the work; the «ruthless critic» pass (now design.md rule 6).

## Pass 7 — §327–§353 (27 Nov: the esercizio's box, conformity, speed, the context rule)

- LIVE §329–§332 (the esercizio in the Elenco, built on #398): **built like the ingrediente** —
  shut: its movement icon at the left, the value, the voto chip at the right; open: the title
  alone, the voto in full below; its sessions a row of tiles, one picked (as marche), the pick
  changing the cube (zoomed on it) and the voto; halves «Guida | Usato in»; its own values
  edited here, computed ones never, a session's sets edited in the session. Its voto = the
  session's criteria counted on it alone (A5 done for the esercizio). The rule, his: **«all
  the gym's charts, voti and studies must appear here»; «copy what there is to copy from the
  pasti»; «see what is redundant»; uniform it wherever the thing appears; its view in the
  Elenco differs from elsewhere, as the cibo's.**
- LIVE §332: the icon only while shut, in every Elenco box (VIS-30 changed again: `lead="shut"`).
- LIVE §334: «i kg» of the e1RM mean nothing to him — an estimate he never lifts is not a row's
  number; real loads stay. Tiles 5 px from the contour in every family (said again).
- OPEN from §330–§332's critic lists: corpo libero has no measure in the cube (reps, TR-21);
  Muscoli and Guida not edited in place (no multi-choice or text tile in the kit); his 48
  exercise «notes» not shown; an esercizio's voto over time; the esercizio's box where it
  appears elsewhere (a sessione on Oggi, the gym, a scheda: R-332); «Di solito» for esercizi.
- LIVE §331 (his rule on the backlog): his words go in raw, are **placed** with the queued
  change they belong to, then **formalized** as a study in the whole app's context — «così non
  andiamo a caso» (the `triage` skill).
- LIVE §333 (W-12, VIS-111 grown): **a tile always fills its row or shares it with the tiles
  beside it**; never a lone tile at its own width; never the rail's indent outside the rail.
  Built on Oggi's foot only. OPEN: the rule kit-wide with its layout check.
- LIVE §333–§336 (R-333, done): no «versioni/varianti» anywhere — genitori e figli only; his 9
  variant pasti are figli (his run of 27 Nov); the verb, the rule and the words are gone.
- LIVE §337, §340, §342 (Q-62): the conformity check in CI (`measureConformity`: text outside a
  tile, an action at a list's end, a tile row not filling, scrollbars, words out of their
  tile), opened levels included, baseline only shrinks.
- LIVE §338 (rule): count a claim on his export before any data script (Q-63's «Acqua» was the
  porridge's cooking water). Q-64 (a): no data change.
- LIVE §339, §341 (W-14, Q-61; approved by «yc»): **the balance on the one kcal bar** — the
  spend's ± a light band and dashed mark, «finora» a dot, a bracket from eaten + planned to the
  spend with its number; a deficit is neutral until the day ends; the «consumo» tile and the
  sentences gone. OPEN: Andamento and a meal against its day not fed; no word on the number.
- LIVE §343, §347 (Q-65 (a)): «+ Nuovo …» at the list's head everywhere, as `ListHead`'s tile.
- LIVE §344, §349 (W-10): the Elenco reads one list, and an open box reads itself on open (cibi
  −66 %, esercizi −55 % of the page). OPEN: a production timing; «Perché?» texts on open.
- GONE §343 on Piano (a fix on an obsolete page) → LIVE §346: **no work on an obsolete page
  before it is redone whole**; the free text, padding and misalignment he sees on the current
  pages come before any other polish.
- LIVE §347: his order — (1) ⊕ out, add in place · (2) W-10 · (3) free text, padding, alignment
  on the current pages · (4) W-12 kit-wide, then W-08. (1) and (2) built; (3) built on the
  Elenco (§352) and stopped on Oggi/Obiettivi by §354; (4) OPEN.
- LIVE §348: no ⊕; «+» beside the gear on Oggi opens the search in place, ranked for the hour;
  an empty time opens the same. GONE as a look → OPEN §350 (W-16): **«non mi piace per nulla,
  hai solo fatto un copia e incolla»** — the add in place is redone after every type is
  conformed. The old `/aggiungi` pages wait for Q-59 (a delete: his word).
- LIVE §350–§351 (W-15): a sideways row scrolls under a finger without changing the day, and
  with a mouse wheel on a PC (`SidewaysWheel`).
- LIVE §352: no sentence under a shelf's title; a value is «n volte»; a «+» tile before its row.
- LIVE §353 (his rule for every topic): **a reading list searched for the topic → read all of
  it → a plan, formalized, coherent with everything → (his word when it is a design or a
  costly choice) → the effect checked on his data + the critic pass → the next reading list.**
  In CLAUDE.md.
- *hist* §327–§328: Q-56 prices from Open Prices (9), the bread's fortified values corrected,
  «—» as a choice's «not set»; old exports deleted at his word.

## Pass 8 — §354–§372 (27 Nov: ORCA again, the Tile, the model)

- LIVE §354: **the main goal is the framework built on abstraction** — ORCA → instruments → kit
  tiles → every type and place derived. A page-by-page pass makes no sense before the tile
  kinds exist. Why free text keeps coming back: an attribute with no ORCA row has no
  instrument, so it falls back to a sentence; `BOX_PLAN` drives level 1 only, `PlanBox` takes
  5 shapes of the 12 instruments; every level-0 head, level-2 page and Oggi's other rows are
  hand-drawn.
- LIVE §354–§359 (stop A closed, his «yc» and picks): `orca/attributes` has 137 rows over 34
  objects; an abstract object **«voce»** (OBJ-79) whose rows every voce inherits — stato, nota,
  stima, origine, contesto; a **consiglio is a tile** on the thing, one tap, never a sentence;
  a method («perché», «rispetto a», «come è stimato») lives in «Perché?», never under the
  tiles; a place's own sentences go; **percorso** = the object, **tragitto** = the voce; the
  signal's key is `motion`. «word» is five kinds: choice · scale · number · flag · note.
- GONE §358–§360 «one Tile, 16 kinds × 3 levels» as drawn (stop B: «alcune tile sono fatte
  male… forse stiamo sbagliando approccio»); GONE §364–§366 the grammar's own drawings («non ci
  siamo proprio»); GONE §368 («hai semplicemente rimpicciolito… son brutte»). Four rejections.
- LIVE, his rules from those rejections (§361, §365, §367, §369):
  - a long thin tile holds **at most three lines**, except the ones that must grow in height;
  - words take too much room, categorical ones most; many level 2 narrower; padding measured;
  - a composite's **members are things**: indexable (a link to their place in the Elenco, as
    its own column of tiles) and their numbers edited where they are; a tap on a member lights
    what it makes in every bar (built: `PartLight`);
  - **condense several kinds into one tile**; **overlap with transparency** — the instrument is
    the tile's whole ground, numbers and words lie over it where they read best; more colour,
    more indices per tile; two quantities on one axis are one row with different patterns
    (solid · hatched · outline · fan), never two rows;
  - a serie is not a poor tile: reps, tonnage and the rest of each, as the cube draws them;
  - **«prendi gli stili che usiamo tuttora per le tile che ti ho confermato e copia da lì»** —
    the Tile is a shell, never a look of its own: each kind is an approved piece, imported
    (the session's box and `Cube`, the pasto's misure cells, `Nutrients`' kcal row with the
    balance, `CriteriaTiles`, the `Andamento` tiles; creatina's tank «come ora»).
- LIVE §369 (kept from §368): the macros as bars each cut by the ingredienti. New asks, OPEN:
  **a kcal bar with the spend and the ranges for a pasto as for the day**; **a pasto's ranges
  for its portion, the ones its voto is judged on**; peso with its trends and goals in
  transparency; sonno better.
- OPEN §371 (Q-67, his answer; Claude's proposal «judge the move, not the plate» not confirmed):
  **«i range devono essere un riflesso, per i pasti, dei loro voti»; a voto must count the
  context** — what he ate before, what he spent, what he did before (the gym, other
  activities), a wrong pasto before that this one balances: «il pasto dopo che aggiusta le
  macro non deve essere valutato di nuovo male». The ruolo's share and the day's needs mixed.
  To be shown in «Come valutiamo». «Andrebbe applicato a molte più altre cose… gli andamenti».
- LIVE §372 (his last word, the next step): **§369–§371 are context to re-formalize the whole
  model, not a feature.** Macros and micros have ranges for a pasto too, so the day's card and
  a pasto's are one design, dense and overlaid. «Certe informazioni devono essere separate»: a
  session's tile and a pasto's show different things, yet correlated and dependent, each
  influencing the other **whatever their order in time**; the day reflects all of it and more.
  **«È fondamentale guardare più a fondo le tabelle che ti ho già confermato e iniziare da
  quelle.»** And: the next chat reads all the context, not only the last topic.

---

## What stands — the whole of it on one page

**The loop that cost the tokens** (seen about twelve times in 372 entries): he states a general
rule → Claude builds one specific thing → he rejects its look → he states the same rule again.
Bars (11 looks, §67–§92), the box (15 rounds, §134–§196), the day's card (§265–§272), the
session (§283–§290), add in place (§230–§235, §348–§350), the Tile (§360–§369). What he
approved each time was **built from pieces he had already approved**; what he rejected was
drawn new or shrunk. His rules did not change; they are few.

**His rules (each said two times or more; the § are in the passes above):**
1. Abstract first: one model, one engine, one kit; every type and place derived. Never one
   card, one page or one type first; a detail that touches the whole goes up a level.
2. Condense as much information as possible without losing comprehensibility or beauty: many
   channels at once, overlap and transparency, several kinds in one tile.
3. A channel never repeats another: no word for what a colour says, no fact twice in a box, a
   level grows what is there and never adds a copy.
4. Tileification: no free text; every fact a tile of the kit, styled by its context; a tile
   fills its row or shares it; at most three lines in a thin tile.
5. Everything in place: no pop-up, no extra page, no ⊕; add, edit and pick where the thing is
   shown; many controls scroll sideways, never wrap; nothing at the end of a list.
6. A stored value is edited on its tile (tap picks, hold edits); a computed one never.
7. One anatomy for every Box; a thing's box is the same in every place, the place adds only
   what is its own (the day: moment, state, the day's frame).
8. A whole is judged from its parts and the link is drawn (ingrediente → pasto → day → period;
   serie → esercizio → sessione); judged against a named reference (fixed · his data · his
   history · the context); the timeline shows what is dynamic today.
9. Measured, not eyeballed: padding, gaps, alignment, widths at 320 first; small controls; one
   measured gap; checks in CI.
10. Copy the look of the approved pieces; surprise him with density and ideas inside that look,
    never with a new style.
11. Context before anything: a searched reading list, all of it read, a plan, then work.
12. Only Oggi, Come valutiamo and Elenco are current; no work on an obsolete page before it is
    redone whole; the types first, then the summary tiles, then the pages.

**The approved pieces (the reference to copy):** the pasto's box and the ingrediente's box in
the Elenco (PAT-105); the day's meal = the same box + the moment band; `CriteriaTiles` look D;
the chevrons; `Andamento` tiles (peso, creatina's tank, sonno's threads, acqua's glasses); the
dose's grammar for assunzione, acqua, pesata, sonno; the session's `Cube`; the esercizio's box;
the kcal row with zones and the balance; `ListHead`; `ClockPicker`; the hold to rename;
`PageSwipe`; «+10».

**Open, in his order of dependence** (everything marked OPEN above, joined):
1. **The model (§372, Q-67)** — ranges for every object as the day's (kcal, macros, micros);
   the dependencies between voci whatever their order; context in every voto; what is shared
   and what is separate. Tables first, from the confirmed ORCA rows.
2. **The kit shell** — the approved pieces as the tile kinds; `PlanBox` drawing every
   instrument at every level; the loose-text and fill-the-row checks turned on kit-wide (W-12).
3. **The types left** — sessione and esercizio everywhere they appear, the gym mode rebuilt
   from the cube; percorso/tragitto, passi and movement («quanti» on the rail); misure; come
   stai; ciclo, ritmo, obiettivo as boxes; assunzioni → pasti salvati (data migration).
4. **The summary pieces** — the day's card (voti + andamenti, levels, on top when scrolled,
   weather), the lanes of signals and «al momento», the dock with anything, add in place redone.
5. **The pages** — Piano (planning as a future day of Oggi; ritmo's tag sheet; the three
   shapes of «planned»; time mode), Andamento and Obiettivi redone whole; Q-59's deletes.
6. **Data and small** — voti against common sense; a production timing of the Elenco; «stima»'s
   two meanings (Q-39); rest +30 s rule (Q-48); the week strip (VIS-63).
