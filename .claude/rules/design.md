---
paths:
  - "shells/web/src/app/**"
  - "shells/web/src/features/**"
  - "packages/kit/**"
  - "e2e/**"
---

# What v2 already decided — read before any design, drawing or UI change

Loads when a screen, a kit piece or a photo check is touched (his «yc» on Q-47 (a), 25 Nov:
«keep it as short as you can», Boris Cherny); a design talk with no file open yet reads it first
by hand. It cites, it never decides: the truth is the ID's
home (`docs/spec/visual.md` VIS, `patterns.md` PAT, `product.md` PRD, `model.md` MOD). Draft by
Claude, 14 Nov 2026; the user corrects it. A line he changes is changed in the spec too.
Why it exists (his words, 14 Nov): «ogni volta succede che ignori tutte le discussioni precedenti…
il modo in cui stiamo lavorando è sbagliato». The same on 30 Oct: «molte scelte… ogni volta te le
dimentichi».

## Since 20 Nov: the method (ADR-0064) holds the truth this file used to gather
Every thing, its relationships, actions and attributes: `docs/spec/orca/`. The layers: PRD-04; the
instruments and their channels: `visual.md` §13; one grammar, three spots, no ⊕: PAT-60, PAT-100.
Where a line below disagrees with them, they win (the lines below are 14–20 Nov history).

## How we design (his «yc», 14 Nov; undo: delete this section)
0. **Priority decides place (VIS-110, his 16 and 21 Nov):** check every design for what comes
   first, how big, how far apart; **no action ever at the end of a list** — at its head, or on the thing.
1. **No separate drawings.** A proposal is the real app changed on a branch, built from
   `packages/kit`, shown as photos of the real screen at 390/360/320, dark, with his data
   (`verify` skill; memory local-signed-in-screenshots). No artifact with its own CSS or rows.
   A piece that does not exist yet is first a kit piece in the `/kit` gallery (PAT-94); the
   gallery is for CI. He sees it only inside the box it goes in, on his data, whole, before |
   after (`verify` step 6); a gallery crop is never shown to him (28 and 30 Nov).
   **Before any picture, name the existing kit piece it reuses and every other place that piece
   appears in; a look for one place only is not shown** (the user, 22 Dec, W-214: «soprattutto
   non è uniforme a come viene fatto altrove»), and read what the backlog already banned there.
2. **One screen at a time.** Show one, stop for his word, then the next.
3. **«yc» and «ap» never cover a design he has not seen.** Dropping, replacing or redrawing
   anything below is a question to him, with options built from the real pieces (PRD-51). Once a
   screen is shown as photos with a recommendation, «yc» approves it: «ap yc significa che approvo
   tutto quello che mi hai detto e consigliato» (his words, 14 Nov). It covers only the parts
   drawn in those photos: each part a question names but no photo drew is drawn first as its own
   round (2 Dec: the band built under a bare «yc», refused on sight). A refusal at a stop goes
   back to the study with options, never straight to a build (29 Nov, the gym); «stupiscimi»
   after a refusal is still one (W-31, 1 Dec). Once the study is done and he has given his
   direction, the next round is drawn at once — never «wait for another day» («perché continui
   a dire di aspettare che passi la giornata… non c'è motivo», 2 Dec). The item gets
   `**Refused D Mon**` in BACKLOG; the SessionStart note prints the day's refusals.
   A refused round counts: at the second refused round of one element the next reply is a
   study of the whole: one sheet of 6–8 different families, each named after its source (a kit
   piece, a known chart type, a reference he gave), never one more guess; a look he cannot name
   is asked as a reference (a screenshot) (W-41, 30 Nov; W-46, five refused 2 Dec). A hook
   repeats it on each of his messages while an item refused today has ≥ 2 refusals
   (`guard.py prompt`).
   An option touching a shared kit piece is drawn in ≥ 3 of its places, at the kit's own
   sizes — never shrunk by a CSS transform (W-40, 30 Nov).
   Open choices that land on one piece (a bar, a tile, a row) are one question: each option is
   a whole look with every choice drawn together on that piece, never one Q-nn a part (W-161,
   10 Dec: Q-430 and Q-431 on one bar, refused). Unlike things stay one question each (Q-308, 4 Dec).
4. **Say what a change keeps.** Every proposal lists the IDs below it follows and the ones it
   asks to change. An ID it would break is named, never silently dropped. When he names an
   existing piece as the model («gli stessi criteri delle macro», 19 Nov; «dovrebbe riutilizzare
   i tipi», 29 Nov), or a past one («quello di prima», «era meglio prima»: its photo opened,
   only what he named changed, a new look only as one option beside it; W-110, 5 Dec), the change reuses that piece's own component **with all its marks** (fill,
   voto, border, height, icon) on every option, never a lookalike and never a bare copy; the
   proposal says which piece, and the round's photos are compared with its `/kit` gallery entry
   by `round-lib` (`piecesOff`: «one piece, two looks», never «known»; 4 Dec twice, W-94).
   A piece to reuse is first looked up in `scripts/replaced.json` (the pieces a newer one
   replaced; `scripts/replaced.mjs` in `npm run lint` fails on a new importer of one), and a
   round that replaces a piece adds it there in the same commit (W-117, W-122, 5 Dec).
   «A better style» with no piece named = the look every box shares (`--vt`/`--vs`), named in
   the reply; a remark on one part never changes a part he did not name (W-46 round 2b, 2 Dec).
5. A handoff or a pasted summary is not context: this file and the spec file touched are.
6. **A critic pass before showing** (his «yc» on Q-47 (b), 25 Nov; his slide «The Ruthless
   Critic»): every design report lists the 5 biggest weaknesses of what it shows, each checked
   on the photos at 320 (text cut or spilling, free text outside a tile, repeated info, a mark
   without its word, what breaks an ID above, `ui-check`'s off-scale spaces, left edges and
   siblings (tiles touching, uneven gaps, two looks in a row, heights in a row, a column's
   edges, a tile mostly empty, empty space beside a piece that grew — W-169; a round's photos taken with `scripts/round-lib.mjs` `open` + `shoot`, which measure each state after its taps and print only what the page did not already have — `ui-check --pages` cannot reach a state behind a tap, 4 Dec, Q-319) for that screen, every weakness he named in an earlier answer — his open remarks on the files touched, printed
   by `round-lib` `done`, each met or named; a piece the gallery has nowhere is printed as «not in
   the gallery», RULES_LOG 5 Dec), **fixed** before he sees it; each weakness the report still lists carries its resolution: «fixed: how», or its options with Claude's pick as a Q-nn — never a bare list (his 3 Dec: «quando mostri i punti critici, non proponi mai delle soluzioni… che fai alla fine tu? Ignori semplicemente?»); only what cannot
   be fixed without his pick is named (30 Nov: a band shown against its own priority table).
   A build of a design he approved is first measured against the approved round's photo, not
   against the spec lines that summarise it: both at the same width side by side, every
   piece's box from the DOM against the round's edges; each difference fixed, or named with
   the later answer of his that decided it (1 Dec, twice: «hai buttato le cose dei round?»,
   «cose disallineate e senza tile… una differenza vera e propria»). What the build must reach
   and what it removes is its `Places:` line first (`change` skill, Apply; 2 Dec, W-47).
   A count of what a screen shows (rows, keys, doors, pieces) is made on the screen: each
   type's box opened in each state with `round-lib`, its rows diffed; a grep of the code (one
   prop's callers, the links) is a second list, and the two are compared (W-139, W-122, 5 Dec).

## What lifeos is
- One person's app to log and understand the day; everything is a voce in time, judged against
  his goals (PRD-01). The core is what he uses: meals, coffee and creatine, gym, weight, sleep,
  steps, water; a domain without data gets no new structure (PRD-02).
- Rich, not minimal: «semplice da usare ma contenente tutto» → everything one tap away, never
  everything in view (PRD-19). Density is fixed with levels, never by cutting features.
- Fewer numbers, each with its «Perché?» (PRD-20, PAT-51); context beside the fact, never inside
  the number (PRD-21); never invent data (PRD-22); «non so» below coverage (PRD-23, PAT-55).
- Not now (product.md §4): goals with no data, receipts, a pantry that plans, cross-rule plan
  layers, correlations, themes beyond dark. Each returns only as a change.
- Words: product.md §3 (voce, previsto · fatto · saltato, scheda, sessione, blocco, ciclo, voto,
  fascia, stima). «Parti da», never «Duplica». UI in Italian, 24 h, «tu».

## The look he picked, piece by piece (visual.md)
- **Dark first**, one theme, judged in dark (VIS-01). Barlow + Barlow Condensed, the type and
  space tokens; a page picks a level, never a size (VIS-02, VIS-10). Numbers through `F`: decimal
  comma, unit, never a number without its word (VIS-11).
- **Colour separates**: a section is tinted 7 % by its area, no frame; surfaces L0…L6, no card in
  a card; padding between cards («ricordati del padding tra le schedine») (VIS-04).
- **Icons everywhere** («le icone le voglio»): `Glyph` resolves from data, a page never names an
  icon; ingredient by food group, meal by dish, exercise by movement; the four meal roles drawn
  apart (VIS-30…33).
- **One Box for every item**: icon · title · value or score chip · at most one short action; one
  line closed, details on open (VIS-40). **Silhouettes** by type (pranzo double rim, colazione
  cup, spuntino bite, cena three rims, sonno moon bite), never where they break the row (VIS-41).
  The **box drawing** in the free corner, growing on open (VIS-42).
- **Score chip**: closed = skyline coloured by band + the number, no word; open = one ruler per
  criterion; at ≤ 360 px the skyline smaller, never gone (VIS-43; his «skyline… una combinazione»). The mark
  for a voto: filled dot / half dot / ring (VIS-21). Never colour alone (VIS-20).
- **One nutrient bar** everywhere («tutte le barre dei macro… un unico tipo»): `Nutrients` levels
  L0 four thin bars → L1 every nutrient → L2 foods × kinds; macros split by kind in fixed shades,
  planned hatched, target a moving tick (VIS-50).
- **Zones ruler** under the bar («nella stessa barra… attaccata e sottile»): every zone with the
  grams at each change, the tip in its zone's colour; his «C + D» of 25 Oct (VIS-52).
- **Previsto · fatto · saltato is the box's shape**: outline + hatch, solid, struck (VIS-22).
  Provenance pills «stima», «da confermare», at most one (VIS-23).
- **The day**: the **time rail**, a thin coloured column with vertical times, 20 px, 64 expanded
  (VIS-60, his); **parts of the day** as full-width sky bands with sun and moon (VIS-61); **empty
  time** as a thin dashed grey bar that can be filled (VIS-62).
- **Week strip**: no arrows on touch, swipe, title opens the month, levels 0 · 1 thin bars per
  area · 2 each day's 24-hour column («com'è attualmente in v2 è il migliore») (VIS-63).
- **Levels of expansion**: a tap goes to the next level, three dots, remembered per piece
  (VIS-70; «più gradi di espandibilità… ricordata»). As many levels as the
  data has, at most two in view (PRD-19).
- **Weather**: 0 a line in the date row · 1 the card with the animated drawing · 2 hours, air, sun
  arc («b con a in espansione») (VIS-75). **Backdrop**: the domain glyph behind the header (VIS-80).
- **Controls**: one filled primary per screen; every button squared, never a pill, and a row
  filled (VIS-109); segmented ≤ 4; a list he
  extends is always a drop-down, never chips (`Field` `grows`, his 15 Nov); chips ink
  when on (VIS-85). Fields 44 high, label above, edited = herb dot + «↺» (VIS-86). Targets never
  under 44 px except the named ones (PRD-12, VIS-05). One motion timing in place; a box, a sheet
  and a toast open on the scale by job, 240 ms to come, 180 to go (VIS-90, Q-579 (B), 18 Dec).

## The pieces that exist (packages/kit) — a screen is only a composition of these (PRD-18)
- Shell: `NavBar`, `PageHeader` («‹ parent»), `Sheet`, `Toast`, `Banner`, `Confirm`, `EmptyState`.
- Items: `Box`, `List` (8 rows then «Mostra altri», PAT-40), `Library` (the Elenco), `ObjectPage` (one page for
  every catalog type, PAT-30), `ObjectActions` («Altro»: parti da, unisci, archivia; «variante» gone, R-333),
  `EntryHeader` + the voce sheet with two levels (PAT-31, PAT-32), `ContextLine` (PAT-33).
- Find and add: `Find` (the one search, PAT-41), `SortChips` (PAT-42), `Capture` (⊕'s sheet:
  ranked rows first, one tap logs, PAT-60), `MergeSheet`.
- Forms: `Field`, `ObjectForm` (generated from the type, PAT-61), `Stepper`, `Recurrence` («Ogni
  quanto»), `Composer` for types with lines (PAT-62), `InPlace` (tap a value to edit, leaving
  saves, toast «Salvato · Annulla», PAT-13), `Timer` (PAT-63).
- Numbers: `F` (format), `Nutrients`, `Band` / `BandBar` / `Judge` (the one ruler and chip,
  PAT-52), `Why` (the «Perché?» sheet, PAT-51), `Chart` (the one trend chart, no SVG in a
  feature, PAT-53), `DateNav` / `RangeNav` / `Swipe` (PAT-54), `DayPart`, `Glyph`, `levels`.
- **On no current page (18 Dec, `node scripts/inventory.mjs`, by imports):** in the kit and its
  gallery only — `Capture` (replaced by `AddTile`, PAT-109), `ContextLine`, `EmptyState`,
  `EntryHeader`, `SortChips`, `Timer`, `Why`; only behind an obsolete page — `Chart`, `InPlace`,
  `ObjectActions`, `ObjectPage`, `RangeNav`; reached but replaced — `Find` (by `AddTile`),
  `ObjectForm` (by a box edited in place, PAT-13). Before one of these is reused, look at what
  Oggi and the Elenco draw for the same job. `check.py` fails on a name here the kit does not export.
- Checks that fail a PR: lint fitness rules, glossary test, jscpd, IDs cited by tests, kit photos
  (PAT-90…94). Baselines only shrink.

## What the real screens hold today (his «you can infer from the screenshots», 14 Nov)
**Current, his 20 Nov (proposal §105–§106): only Oggi, Come valutiamo and Elenco «vanno bene»;
and the gym session (`/corpo/sessione`) since Q-551 (a), 15 Dec — its save page still old; every
other page is obsolete** — it holds almost nothing of what was decided (Piano = a day of
Oggi in the future, §32; one type drawn one way, target.md; W-04). Read the lines below on those
pages as history, never as a base. The visual engine (bars-study §21–§22) is built **once for
every place**, current and future; the Oggi and Elenco changes were examples, never the target.
**Before touching a screen, photograph it as it is (`verify`): everything on it stays unless he
says it goes.** The screens of 12 to 14 Nov once listed here are in git (before 23 Dec 2026).
- **Oggi**: the day on the time rail under sky bands, an empty stretch «senza niente», «Fine
  giornata», «Senza orario»; the weather with its levels; «Chiudi la giornata».
- **Come valutiamo**: «I criteri e il loro peso», each with a slider, its % and its source.
- **Oggi · Piano** (changed 15 Nov, #362, his «in piano… è inutile avere le giornate»): only what
  repeats — the cicli and the blocchi outside them as the kit `Elenco`, Attivi · Archiviati,
  «+ Nuovo ciclo»; no week, no day (every day opens in Oggi; a ritmo's page holds «Questa volta»:
  passo, salta, sposta). On the 12 Nov photo and not yet back anywhere: «+ previsto», «Copia i
  pasti di ieri» (audit of 15 Nov, 6: lost, to restore in Oggi).

## What moves, opens and judges — stills do not show it (his list, 14 Nov: «le animazioni, la
visualizzazione dei range ottimali, la linea temporale verticale, espandibile, limiti, micro»)
- **Animations** (all in `packages/kit/styles/kit.css`, all off under reduced motion; VIS-90):
  - the **box drawing** in a Box's corner turns in once on load (from −50° and 0.6×), rests tilted,
    and on open grows to 1.9× and turns into its richer cousin; each type has its own rest, «times»
    and «big» pose (VIS-42). The page **backdrop** glyph enters the same way (VIS-80).
  - the **sun and the moon** of each sky band rise once on load to their place on the day's arc
    (`k-rise`, VIS-61).
  - the **weather drawing** lives: clouds drift, the sun glows, the bolt flashes (VIS-75).
  - a **level's new content** slides in when a piece goes to its next level: the weather line,
    the week's 24-hour columns and their «now» mark (`k-lv-in`, VIS-70).
  - a change in place uses the one timing `--t-box` ≈ 0.5 s, a thing that opens comes in 240 ms and
    goes in 180: bars grow, a macro's accordion opens, the rail widens, icons in the nutrient rows grow and tilt (VIS-50, VIS-90).
  - loading is a shimmer skeleton of the level that comes; a waiting button spins (PAT-71).
- **Optimal ranges (fasce)**: four levels, da evitare · pessimo · ok · **ottimo** (FD-30), each
  number with its own edges and source (FD-31: protein 1.6–2.2 g/kg ottimo, fat 20–35 % E, carbs,
  fibre ≥ 14 g/1 000 kcal and ≥ 25, …). Drawn as the zones ruler under the bar: every zone a
  stretch, the grams written where a zone changes, the bar's tip in its zone's colour, no word
  beside the number; «da evitare» hatched (VIS-52). A day still going is judged on eaten + planned
  («→»), and an «at least» number is not called short before the day ends (FD-34). A meal gets a
  fascia only for protein (FD-35). The source of each edge is in its «Perché?» (PAT-51).
- **Limits**: zuccheri liberi, grassi saturi, sale (also trans, caffeine ≤ 400 mg, inulin) are
  «less is better»: judged on the day and on the 7-day mean, the voto uses the mean, the bar
  shows the week's mean as a tick («media della settimana») (FD-33, FD-36). They sit as three
  small judged bars under the macros, named by their icon.
- **Micros**: «Il giorno» level 1 opens every nutrient; a macro row is an accordion into its
  kinds, where it came from and its notes; level 2 shows the foods as chips, and a tapped food
  lights up in every bar (VIS-50). Vitamins and minerals are judged against EFSA's AR · PRI · UL
  (FD-40); the line «n su m coperti · stime» today, to become «non so» below 80 % coverage
  (FD-41, not built).
- **The vertical timeline**: the rail has two modes, compact (20 px, times written vertically)
  and «Orari» (64 px, horizontal times and icons), switched by the chip or by tapping any rail;
  it gains space, never takes it (VIS-60). The sky bands cut it; a gap of two hours or more is a
  dashed bar whose height says how long, with a link that fills it (VIS-61, VIS-62).
- **Expandable, and remembered**: a tap goes to the next level, after the last back to 0, three
  dots say where; the level is kept per piece, so the page opens the way he left it (VIS-70):
  weather 0 · 1 · 2, «Il giorno» 0 · 1, the week 0 · 1 · 2, every Box closed · open.
- **Seen in the running app, 14 Nov** (a day with one meal; its photos are gone, take new ones):
  - Weather: 0 = one line «10° Coperto · 8°–10°» · 1 = the card (drawing, big temperature, the
    day's range as a slider with now on it, umidità, aria, ore di luce, city) · 2 = adds the
    temperature trace 00–23 with now, the air scale with its marker, the sun arc with its times.
  - Week: 0 = the numbers · 1 = thin bars per area under each day · 2 = a 24-hour column per day
    with a dot where a voce is; the Acqua box moves down, nothing else changes.
  - Rail: compact = a thin coloured bar with «20:33» written vertically · «Orari» = «20:33»
    horizontal with the type's icon in a ring; the chip then reads «Compatta».
- «Eccetera»: this list is his examples, not the whole. Each piece's levels and motion are to be
  photographed at every level before it is touched (`verify`), and added here when found missing.

## The model behind every screen (model.md)
- A registry declares every type once; pages, forms, lists, search, verbs and charts read it; a
  new kind is a registry entry, never a new page (MOD-01, MOD-02, PRD-03).
- Voce (MOD-10…14), catalog objects with one life (crea · parti da · unisci ·
  archivia, MOD-20; «variante» gone, R-333: genitori e figli, MOD-23), blocco and ciclo for the Piano (MOD-30…36), metrica · fascia · obiettivo ·
  voto · decision (MOD-40…44), the engines: progresso, proposta, consiglio, contesto, energia
  (MOD-50…54). Domain rules and formulas: `docs/spec/domains/`.

## Open against ADR-0063 (five places by action) — his to settle, found 14 Nov
- Obiettivi, «Come valutiamo», Qualità, Andamento per area and the Piano of a day already exist
  and are richer than the two rejected artifact pages. The five places must be a new way to reach
  what exists, never a redraw of it.
