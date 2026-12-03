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
  and never wraps — the filters first, a thin line, then the sort keys, the one on saying its way
  (↓ ↑) · the rows, each the type's own closed box (PAT-30), 10 then «+10» (PAT-40) · «nothing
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
  then the name (MOD-51's replay). Kit: `Find` becomes `Collection` (PAT-110).
- **PAT-42** (Z3) Sort is the type's declared keys as chips on the collection's one band (PAT-110),
  after its filter chips, never a drop-down, no «Ordina per» tile; a tap on the key that is on turns
  its way (↓ ↑); a row with no value for the key is last. Every listed type has «Uso», every judged
  type «Voto», every type he logs «Adesso», every collection «Preferiti» when he has any.
- **PAT-109** (Z3) `AddTile` shut is a «+» tile at the head of what it adds to; tapped, it opens in
  place into the `Collection` (PAT-110) preset «Adesso», its types as filter chips.

- **VIS-85** (visual.md; Z3) «…a choice that can grow (a list he extends: steps, groups,
  categories) is always a drop-down, never a row of chips that breaks the layout» → «…is always a
  drop-down — **the kit's own (PAT-111), never the system's `<select>`** — never a row of chips
  that breaks the layout». The rest of VIS-85 unchanged. [his 15 Nov and 3 Dec]

## REMOVED

- `core/food/usual.ts` `usualAt`, `readUsualMeals` (no caller outside its tests); `find.ts`
  `usesAtHour` (no caller fills `hours`); `Find`'s `filters` (no caller); the Elenco's own matcher
  (`listRows`'s `includes`), `searchRecipes`, the `FoodSearch` and `LinePicks` brand matchers —
  each by PAT-41.
