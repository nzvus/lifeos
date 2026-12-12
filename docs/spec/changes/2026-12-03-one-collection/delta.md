# Delta — one collection (his «yc» on Q-286…Q-289, 3 Dec)

## ADDED

- **MOD-66** (model.md §1; Z2; MOD-01 `list`, ACT-48) **A type's collection is declared once.**
  WHEN a type is listed, searched or added anywhere THEN its registry entry's `list` says what a
  collection of it does: `search` (the fields typed words are matched in: name, aliases, brand,
  barcode), `sort` (its keys, each both ways: «Adesso» for every type he logs, «Uso», «Voto» where
  judged, «Preferiti» when he has any, «Nome», its numbers), `filters` (the chips it offers) and
  `children` (nested under a parent, PAT-43). `core/things` gives each thing its facts (uses,
  days near now, preferito, its numbers); the kit's one engine (`collection.ts`) matches,
  filters, orders and caps them; no screen sorts, filters or matches his things itself — a lint
  rule fails it, its baseline only shrinks (PAT-90). [W-59, Q-268 (a), Q-287 (a)]
- **MOD-67** (model.md §1; Z2) **Preferiti.** WHEN he holds a thing and taps «Preferito» THEN it
  is one of his preferiti, kept in his settings (`fav`); every thing in the dock is one. WHEN he
  has any THEN they come first in «Adesso» and «Preferiti» is a sort key of every collection.
  The dock keeps its own rule (PAT-99): a preferito is not put in it. [W-24, Q-289 (a)]
- **PAT-110** (patterns.md §4; Z3) **Collection: one piece for every list of his things.** The
  head (`ListHead`: search, «+», a caller's tile) · **one band** of chips that scrolls sideways
  and never wraps — the sort keys first, the one on saying its way (↓ ↑), a thin line, then the
  filters (Q-290 (a), his «yc» 3 Dec: the key on always in view) · the rows, each the type's own closed box (PAT-30), 10 then «+10» (PAT-40) · «nothing
  found» a tile (rule 04). A place is a preset of it (which types, which chips on, which key
  first): the Elenco «Uso», the add on Oggi and a pasto's righe «Adesso», the composers and the
  gym's add «Uso», kin rows and «Unisci» «Nome». WHEN he picks a sort or a chip THEN it is kept
  for that place in his settings (`lists.<place>`); the search and the «+10» start fresh.
  [W-59, §239, Q-286 (a), Q-288 (a)]

- **PAT-111** (patterns.md §4; Z3) **No system drop-down: a choice is the app's own.** WHEN a
  value is chosen among options (a riga's marca in a pasto, a field's choice in a form, an
  esercizio's or a percorso's choice, how often) THEN a tap or hold on the field opens, in place
  right under it, a column of the app's tiles (PAT-110's rows): the current one marked, 10 then
  «+10», the search at the head when there are more than 10; a tap saves (PAT-13's toast) and
  shuts it; Esc or a tap outside shuts it unchanged. A short fixed choice (≤ 4) stays segmented
  (VIS-85). No `<select>` in the app (a lint rule). [his 3 Dec «nello stile dell'app, non
  renderizzati a caso con librerie standard»; VIS-85's drop-down kept]

- **FD-95** *(folded into FD-96 by Q-331 (a), 4 Dec: stato delta)* (domains/food.md; Z2; MOD-22, FD-01, FD-03) **Cooked is a state of the cibo.** A cibo
  may carry its cooked values per 100 g once (each with source and confidence, MOD-12) and its
  cooked/raw weight ratio (sourced; «stima» with its source when none, PRD-22). WHEN it has them
  THEN every confezione of every marca of that cibo is offered twice in a riga's choice: «Lidl ·
  750 g» and «Lidl · 750 g · cotto»; the cooked one reads the cooked values, its price per kg
  through the ratio. A cooked state is never a marca. [his 3 Dec «una versione cotta di ogni
  confezione», Q-294 (a)]

## MODIFIED

- **PAT-40** (Z3) Every list is `List`: its first 10 rows, then a «+10» tile as wide as the list
  (fewer when fewer are left: «+4»); each tap adds the next ten, until the list is whole; the rows
  are already on the page, so a tap asks the server nothing. **The cap goes with every scroll and
  every scroll with a cap** (W-58, Q-267 (a)): a window that scrolls up and down holds a capped
  list, else it does not scroll (`.k-xorpanel` grows its box); a sideways row of his things
  (kin rows, variants, a box's word rows) shows 6 tiles, then «+n» that adds the next 6; rows fixed
  by design (sort and filter chips, tabs, the dock, live keys, a session's cube) stay whole. Inside
  a piece the condensed line stays (a voto's «Pieni» and «Non contano», micros «A posto»). A test
  fails a piece that maps his things into a scrolling row or window without the cap.
- **PAT-41** (Z3) Every search is the kit's one matcher (accent-folding, aliases, one typo
  forgiven from four letters on) over the type's declared `search` fields (MOD-66) — the Elenco's
  too. With nothing typed it shows the collection in its preset's order. «Di solito a quest'ora» is
  «Adesso»: preferiti, then the days he logged it within ± 90 minutes of now, then the days at all,
  then the name (MOD-51's replay). Kit: `Find` becomes `Collection` (PAT-110). **Sweep A (W-117 «va
  uniformato tutto», tasks 6b, 5 Dec):** every search a person sees on a current page is `AddTile`'s
  (PAT-109), its results the caller's own rows or closed boxes; `Find` stays the matcher (`find.ts`)
  and its rows live only on the obsolete pages (PRD-55: `Composer`, `FoodSearch`, `BlockComposer`,
  `CycleComposer`, the object page's `MergeSheet`), going with each when it is redone. Built:
  `LineAdd` (a pasto's righe, Oggi and the Elenco), `KinRows` (Q-380 (a)), `MergeInPlace` (Q-381 (a)).
- **PAT-42** (Z3) Sort is the type's declared keys as chips on the collection's one band (PAT-110),
  after its filter chips, never a drop-down, no «Ordina per» tile; a tap on the key that is on turns
  its way (↓ ↑); a row with no value for the key is last. Every listed type has «Uso», every judged
  type «Voto», every type he logs «Adesso», every collection «Preferiti» when he has any.
- **PAT-109** (Z3) `AddTile` shut is a «+» tile at the head of what it adds to; tapped, it opens in
  place into the `Collection` (PAT-110) preset «Adesso», its types as filter chips.

- **FD-03** (domains/food.md; Z2) «…no formats in meals (x06); a cooked version stays a marca «Cotte»
  (Q-153 (a))» → «…no formats in meals (x06); a cooked version is the cibo's state (FD-95), never a
  marca». [Q-294 (a)]
- **PAT-110, the rows** (Z3; his «yc» on Q-291 (a), 4 Dec): «the rows, each the type's own closed box»
  → «the rows, each the Elenco's row of its type: icon · name · the number of the key on («Adesso»:
  what a tap logs; «Uso»: n volte; «Kcal»: kcal per 100 g) · voto; a kind its shut box's voto (sonno,
  passi, acqua); inside a pasto the same facts in the riga's own cells, never a box in the box
  (Q-272 (a))».
- **PAT-111, a marca's options** (Z3; his «yc» on Q-292 (a), 4 Dec): a riga's marca is chosen with its
  confezione: each option a tile marca · confezione, its icon by the confezione's `shape`, its price
  (€ a confezione, € a kg) and its marca's voto; the choice's own band sorts by €/kg or voto; a bare
  marca is never offered.
- **VIS-85** (visual.md; Z3) «…a choice that can grow (a list he extends: steps, groups,
  categories) is always a drop-down, never a row of chips that breaks the layout» → «…is always a
  drop-down — **the kit's own (PAT-111), never the system's `<select>`** — never a row of chips
  that breaks the layout». The rest of VIS-85 unchanged. [his 15 Nov and 3 Dec]

## REMOVED

- `core/food/usual.ts` `usualAt`, `readUsualMeals` (no caller outside its tests); `find.ts`
  `usesAtHour` (no caller fills `hours`); `Find`'s `filters` (no caller); the Elenco's own matcher
  (`listRows`'s `includes`), `searchRecipes`, the `FoodSearch` and `LinePicks` brand matchers —
  each by PAT-41.
