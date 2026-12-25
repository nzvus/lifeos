# One collection — W-58, W-59 (study, 3 Dec)

**Zoom:** Z2 (the system: the registry's `list` row of MOD-01 grows into a type's *collection*, read
by one engine in `core/`) then Z3 (PAT-40 list, PAT-41 search, PAT-42 sort, PAT-95 filter chips,
PAT-109 add: one kit piece). No new object.
**ORCA cells:** ACT-48 (OBJ-73 filter: area chips, each list by its type's sort keys) — from the
Elenco to every collection of things; MOD-01's `list` row (row, meta, value, sort keys, search keys)
gains filters, «Adesso» and the cap. No new object, relationship or attribute.
**Premises checked:** §3.

## Why (the user's words)
**W-59** (his 3 Dec, chat; whole in BACKLOG): «Vorrei tipizzare, astrarre e uniformare tutto, sia a
livello di design che di codice, in modo che appaia sempre più o meno uguale. Non so se questo va
fatto quando rifacciamo proprio tutte le pagine, dato che questo magari tocca anche i filtri, le
selezioni e gli ordinamenti nelle ricerche, oltre che nel cap, negli elenchi e negli scorrimenti. Che
dici tu? Cos'altro tra l'altro potrebbe toccare? Cosa non ho considerato? Come potremmo applicare
questa cosa in modo più pervasivo?»
**W-58** (his 3 Dec; whole in BACKLOG): «…ogni elenco deve essere cappato… Vale per le tile quando si
ricerca dentro le tile… deve essere abbinato allo scorrimento… ogni volta che c'è uno scorrimento
deve essere applicato un cap o una cosa simile. e viceversa.»
**Already decided:** his «yc» 3 Dec on **Q-268 (a)** (a change of its own after the add's stop B; the
registry declares each type's collection, one engine in core, one kit piece, one «at this hour», a
guard with a baseline that only shrinks; each place swapped as a pattern, photographed in ≥ 3
places) and on **Q-267 (a)** (a cap with every scroll and the other way round: sideways rows of his
things 6 then «+n»; `.k-xorpanel` stops scrolling; fixed rows stay; a test fails a piece that maps
his things into a scrolling row or window without the cap).
**Older words it must keep:** W-24 (29 Nov) «personalizzare un minimo la visualizzazione… nei
preferiti… mostrare in default i preferiti… toccherebbe tutto immagino, anche ordinamento»; W-26
(29 Nov) «Dovrebbe riutilizzare i tipi, essere uniformato»; §239 «"ordina per" e la tendina
dovrebbero essere tiles sulla stessa fascia»; W-21 «sia in modo crescente che decrescente»; W-08
«l'ordinamento per uso e voto dovrebbero sempre esserci».

## 1. Reading list (read 3 Dec)
BACKLOG W-58, W-59, Q-267, Q-268, W-24, W-26, W-50, the order's step 5 and 9; `changes/archive/2026-11-29-add/
proposal.md` §12 (the 11 copies, S1–S6); patterns.md §1 (PAT-01…03, PAT-95, PAT-97), §4 (PAT-40…43),
PAT-99, PAT-100, PAT-109; model.md MOD-01, MOD-02, MOD-51; `orca/actions.md` ACT-01, ACT-48;
`.claude/rules/design.md` headings 0–6; skill `change`. Code opened: kit `List`, `Find`, `find.ts`,
`SortChips`, `ListHead`, `AddTile`; `core/kinds/catalog.ts` (`list`), `core/things/things.ts`
(`rankNow`, `NEAR_MIN`), `core/food/usual.ts`, `core/food/choices.ts` (`searchRecipes`),
`features/library/library.ts` (`listRows`), `use-sort.ts`. Grepped: every `<List`, `<Find`,
`<SortChips`, `<ListHead`, `<AddTile`, `<AreaFilter`, `filters=`, `types=`, `hours`, `fold(`,
`matchScore`, `localeCompare`, `pins`. Not read: `visual.md`, `kit.md` (before stop B's photos).

## 2. Counted (3 Dec, on `add-round2`; grep, not memory)
| Facet (his word) | The rule today | Where it is done | Copies |
|---|---|---|---|
| **Ricerca** — the matcher | PAT-41 «Every search is `Find`: one matcher (accents, aliases, typos)» | kit `find.ts` (`Find`, `AddTile`); and own matchers, plain «contains every word», no typo, no alias: the Elenco's `listRows`, `choices.ts` ×2, `FoodSearch` (brand), `LinePicks` (brand) | **6 matchers**, 5 against PAT-41 — the Elenco's search, the most used, among them |
| **Ricerca** — what is searched | MOD-01 `list.search` keys (name, aliases, brand, barcode) declared for 9 types | read by **nobody** (grep `list.search`: 0 readers) | the declaration is dead |
| **Ordinamenti** | PAT-42 the type's `list.sort` keys as one band | `useSort` + `SortChips` in the Elenco only (`Library`, `ShelfList`, `RouteShelf`); every other list in its caller's own order | 1 place sorts by the registry; 34 files call `localeCompare` (not each a list: not sorted one by one) |
| **«Adesso»** (at this hour) | PAT-41 «di solito a quest'ora»; MOD-51 | `core/things` `rankNow` ± 90 min (the add, `EntryRow`); kit `find.ts` `usesAtHour` ± 1 h — **no caller fills `hours`**, so it never acts; `core/food/usual.ts` `usualAt` ± 90 min — **no caller** outside its tests | 1 live, 1 inert, 1 dead (the 3 Dec count said 4 ways: `features/add/rank.ts` is gone) |
| **Preferiti** | W-24 (Claude's reading: one flag read everywhere) | the dock's pins (`dock-row.ts`), read by the add's «Adesso»; the Elenco none | 1 of 3 places |
| **Filtri / selezioni** | PAT-95 area chips; PAT-43 types | `AreaFilter` (6 places), Oggi's kind chips (`DayView`), `AddTile` type chips (2 callers); `Find`'s `filters` — **no caller** but the gallery | 3 chip rows of the same look (`k-chip k-hchip`, `on`), 3 codes |
| **Testa** (search + «+») | VIS-110, W-21 | kit `ListHead`: the Elenco (`Library`, `ShelfList`, `MakeInPlace`) and `AddTile` | already one ✓ |
| **Riga** (the closed thing) | PAT-30, PAT-108 | `planBox` | already one ✓ |
| **Cap** | PAT-40 10 then «+10» | `List`: 18 files; `Find` and `AddTile` draw it | up and down ✓; sideways none (W-58 item 3) |
| **Scorrimenti** | Q-267 (a) | 16 `overflow: auto/scroll` rules in `kit.css` (W-58 item 2–3) | 1 window without its cap (`.k-xorpanel`), 3 sideways rows of his things without one |
| **Stato** (what he picked, kept?) | VIS-70 «its state kept per piece»; PAT-95 «WHEN he changes place THEN the chip stays» | the sort is React state (`useSort`): **lost on leaving the page**; the area chip kept | 1 of 2 kept |
| **Search-and-add** | PAT-109 | `AddTile` 2, `Find` 11 (7 app, 4 kit), `ListHead` 3 | 3 pieces for one job |

His things (30 Nov export, §12 item 7): 121 cibi, 19 pasti salvati, 9 schede, 5 percorsi, 68
esercizi, the kinds — small enough that every collection is filtered, sorted and capped on the
phone, with no read (PAT-40: «a tap asks the server nothing»).

## 3. Premises checked
- «Built already?» — `packages/kit/src/ListHead.tsx` and `shells/web/src/features/box/plan.ts` (`planBox`)
  are one each (opened, grepped): not rebuilt, composed.
  `List`'s cap is built; the sideways cap is not (W-58 item 3, `k-hrow` users opened).
- The 3 Dec count «at this hour computed 4 ways» is **corrected**: 1 live, 1 inert, 1 dead (row
  «Adesso» above; `usualAt`, `readUsualMeals` grepped: imported by tests only).
- `list.search` and `Find`'s `filters`: declared, read by nothing (grep above).
- New words grepped in product.md §3: «collezione» is not there and is **not** proposed as a word
  he sees — the piece has no name on screen; in code it is `Collection` (one name, GLOSSARY).
- On his data: nothing in this change writes or migrates it; the preferito flag (Q-289) would be
  a setting, like the dock's pins, no migration.

## 4. Conflicts between his older and newer words (and the spec)
1. PAT-41 «every search is `Find`» vs the Elenco's own matcher (`listRows`): the code broke the
   rule; W-59 is the rule kept. → the Elenco takes the one matcher (Q-287).
2. PAT-41 «di solito a quest'ora» (± 1 h, inert) vs MOD-51's replay (± 90 min, `rankNow`): one goes
   (Q-287: ± 90, the replayed one).
3. W-24 «visualizzazione con tendina nascosta» vs PAT-42 «never a drop-down»: settled 29 Nov
   (no drop-down); the preferiti are a sort key, not a menu (Q-289).
4. PAT-40 «no cap» (it meant: no server limit) vs Q-267 (a) «a cap with every scroll»: not a
   conflict — the delta rewrites the line so the word «cap» means one thing.
5. §239 «"ordina per" e la tendina sulla stessa fascia» vs `AddTile` drawing its type chips as a
   second band under the head: Q-286 puts filter and sort on one band.

## 5. His four questions, answered
- **«Va fatto quando rifacciamo tutte le pagine?»** No — his «yc» on Q-268 (a): before them, so
  each page redo only composes it; each redo then carries no list risk of its own.
- **«Cos'altro potrebbe toccare?»** Beyond filters, sort, cap, scroll: the **matcher** (6 today),
  **what is searched** (brand, barcode, aliases: declared, unread), **«Adesso»** (3 codes), the
  **preferiti** (W-24: today only the dock knows them), the **testa** with «+ Nuovo» (one already),
  «nothing found» and the empty list (`InfoTile` in the add; each other place its own), the
  **children** under a parent (marche under a cibo, PAT-43), «Archiviati».
- **«Cosa non ho considerato?»** (1) *Memory*: a sort he picks is lost when he leaves the page,
  the area chip is kept — the same choice should behave the same way. (2) *The search is not
  the same search*: in the Elenco «brocoli» finds nothing, in the add it finds «Broccoli» (typo
  forgiven); an alias works in one and not the other. (3) *The order is not the same order*: the
  Elenco opens on «Uso», the add on «Adesso», a composer on its own; a thing he uses at 7 is first
  in one and tenth in another. (4) *Not every list is a list of things*: the rail (time), the
  charts' series and a voto's criteria are ordered by what they are, not sorted — they stay out
  (§7 «Not in this change»), or the rule would bend them.
- **«Come applicarlo in modo più pervasivo?»** The same three-layer move already made for the box
  (`planBox`) and the voto (`Voto`): **declared once** in the registry → **one engine** in `core/`
  → **one kit piece** → a **guard** with a baseline that only shrinks, so a new copy fails CI. A
  place is then a *preset* of a type's collection (which types, which filter on, which sort
  first), as PAT-03 already says of the places themselves. Next candidates by the same move,
  counted elsewhere: the forms (Q-178: deleted as each kind gets its one-tap log), the charts'
  base (W-47 §8).

## 6. The plan (Claude's pick; each block a question of §7)
- **A — the declaration** (registry, MOD-01 `list`): per type `search` keys (read at last),
  `sort` keys (+ «Adesso» for every type he logs), `filters` (the chips it offers: its area, its
  types, its own facets — e.g. «in casa» for the Dispensa), `children` (nested under a parent).
- **B — one engine** `core/collection` (pure, on the phone): match (the kit's one matcher, over
  the declared keys) → filter (the chips on) → order («Adesso» ± 90 min, «Uso», preferiti first
  when on, then each type's keys, both ways, a row with no value last) → cap (10, «+10»; sideways
  6, «+n»). `listRows`, `searchRecipes`, the `FoodSearch` / `LinePicks` matchers, `usual.ts`,
  `usesAtHour` deleted.
- **C — one kit piece** `Collection`, composed of what exists: `ListHead` (search, «+», a
  caller's tile) → **one band**: the filter chips, then the sort keys (§239) → the rows (`List`,
  each the type's closed box) → «nothing found» as a tile. `Find`, `AddTile`'s inside, the
  Elenco's head become it; `SortChips` and the type chips become the band.
- **D — the places as presets**: the Elenco (by area: «Uso» first), the add on Oggi and in a
  pasto's righe («Adesso» first, the types as chips), the composers and the gym's add, the
  kin rows, «Unisci». Each swapped as a pattern, photographed in ≥ 3 places (stop B).
- **E — the guard**: a lint rule fails a screen that sorts or filters his things itself, or
  maps them into a scrolling row without the cap; a baseline that only shrinks.

## 7. Questions for stop A (also in BACKLOG «Needs your answer»)
- **Q-286** *(a pattern, rule 1; design he has not seen — the photos come at stop B; Rests on: §2
  «Filtri», «Ordinamenti», «Search-and-add»; `AddTile.tsx` 131, `SortChips.tsx`, §239)* The
  piece: (a) **recommended**: one kit piece `Collection` = the head (`ListHead`) · **one band**
  with the filter chips first, then the sort keys · the rows (10, «+10») — `Find`, `AddTile`'s
  inside and the Elenco's head become it · (b) the same, but filters and sort on two bands (as
  the add draws them today: clearer, one row taller) · (c) keep the pieces apart, unify only the
  engine (no look changes; the three heads stay three).
- **Q-287** *(architecture, rule 1; Rests on: §2 «Ricerca», «Adesso»; `listRows`, `find.ts`,
  `rankNow` opened)* One engine: (a) **recommended**: `core/collection` — the kit's matcher
  (typos, aliases) over each type's declared `search` keys everywhere, the Elenco's included; one
  «Adesso» (± 90 min, the one replayed on his export), a sort key of every type he logs; the
  inert and dead copies deleted · (b) the same, but the Elenco keeps its plain «contains» search
  (no typo forgiven: fewer surprises in a long list) · (c) only delete the dead code, leave the
  matchers.
- **Q-288** *(a pattern, rule 1; Rests on: §2 «Stato»; `use-sort.ts`, PAT-95)* What he picked,
  kept: (a) **recommended**: the sort and the filter chips are kept per collection in his
  settings (like the area chip and the dock), the search and the «+10» start fresh each time ·
  (b) nothing kept (as the sort today) · (c) everything kept, the search too.
- **Q-289** *(a pattern, rule 1; Rests on: W-24 counted on his 27 Nov export — the top 10 cibi
  56,7 % of his righe; `dock-row.ts` pins)* Preferiti: (a) **recommended**: one «preferito» per
  thing, the dock's pins made the same flag; first in «Adesso» and a sort key «Preferiti» in
  every collection (first when he has any), set by the hold every action uses · (b) not in this
  change (W-24 at step 9, as placed on 29 Nov) · (c) a filter chip «Preferiti» instead of a key.
**How to answer:** «Q-286 a, Q-287 a, …» or «yc» (takes every (a)).

## 9. His word on stop A (3 Dec, «yc» after «Ricapitolami… a cosa serve questo studio»)
Takes every (a): **Q-286 (a)** one kit `Collection`, one band (filters, then sort keys) — the
direction only: the look is his at stop B, photos in ≥ 3 places before any swap; **Q-287 (a)** one
engine, the kit's matcher everywhere (the Elenco too), one «Adesso» ± 90 min, the dead copies
deleted; **Q-288 (a)** sort and filter chips kept per collection in his settings, search and «+10»
fresh; **Q-289 (a)** one «preferito» per thing. Undo: write (b) or (c) under this line before the
slice that builds it; after it, `git revert` that slice.

**Decided by Claude while writing the delta (cheap; undo by writing the other here):**
- *Where the engine lives:* the kit, not `core/` — ADR-0002 lets the kit be used by every layer
  but core, and the matcher is the kit's (`find.ts`). So `packages/kit/src/collection.ts` (pure,
  knows no type: match, filter, order, cap over rows that carry their facts) and `core/` gives
  each thing its facts (uses, days near now, preferito, its numbers) — `core/things` as today.
  The proposal's «`core/collection`» (§6 B) reads «kit `collection.ts` + `core/things`».
- *Preferiti and the dock (Q-289):* the preferiti are one list in his settings' prefs (`fav`, no
  migration); every thing in the dock is a preferito, but a preferito is not put in the dock —
  the dock keeps its own rule (PAT-99: what is worth a tap today). So the dock does not grow.
- *Kept per collection (Q-288):* prefs key `lists.<place>` = { sort, way, chips }; a place that
  never had one opens on its preset.

## 10. His words, 3 Dec (chat, while the delta was written; verbatim, whole)
«Magari si può applicare lo stesso anche ai dropdown che si creano quando selezioni le marche nei
pasti. Vorrei che fossero nello stile dell'app, non renderizzati a caso con librerie standard.»
**Read as (Claude):** a choice is a small collection: no system drop-down anywhere; the options
are the app's chips, in place. **Counted (grep `<select`, 3 Dec):** 7 native drop-downs — kit
`FactRow` `ChoiceHold` (a held tile: a riga's marca in a pasto, `IngredientTable` `metaChoose` from
`EntryRow` and `MealIngredients`; an esercizio's, a percorso's and the gym's choices, a ciclo's
step), kit `Field` (every `ObjectForm` choice), kit `Recurrence`, `LinePicks` (the composer's
marca), `MovementForm`, `TrackerForm`, Profilo. Against nothing: PAT-42 «never a drop-down», rule 05
«no pop-up». **Decided by Claude** (it follows Q-286 (a), his look at stop B): PAT-111 in the delta.
**Conflict found and settled (3 Dec):** VIS-85, his 15 Nov «tendine per scelte che si possono
espandere», «never a row of chips that breaks the layout» — so not chips: the kit's own drop-down,
a column of the app's tiles opened in place under the field (10, «+10», search past 10). Both his
words kept: a drop-down (15 Nov), in the app's style (3 Dec). Undo: write «keep the system list» here.

## 11. Stop B (3 Dec, his «go»): the four places on his 30 Nov
Built on branch `one-collection-stopb` (shown, not merged): the Elenco's list, the add on Oggi and
in a pasto's righe on `Collection`; a riga's marca held opens `ChoiceList` under the riga. Photos
before | after at 390 · 360 · 320: `LIFEOS/review/2026-12-03/slice4/index.html`. Seen: «brocoli»
finds «Broccoli surgelati» (before: nothing); the add's «Adesso» order the same row for row; the
marca's tiles 44 px, the current marked. Fixed before showing: the list was inside the riga's
swipe (the «Togli» underlay would span it). Not a defect: a «saltato» pasto is faded whole, its
drop-down too. Asked: **Q-290** (BACKLOG) — with filters first the key on is off the band at 360.

**His «yc», 3 Dec, on stop B → Q-290 (a)** (the sort keys first on the band, a thin line, then the
filter chips) and the four places as drawn (head, band, drop-down under the riga). Undo: write (b)
or (c) here before slice 6; after it, `git revert` the slice. The rows' look is not in it: §12.

## 12. His words after stop B (3 Dec, chat, with his «yc»; verbatim, whole) — W-60
«Ma perché darai la possibilità di selezionare anche marche senza confezioni? Non dovremmo non farlo. Tu dici perché magari alcune marche non hanno necessariamente confezioni. Magari questo non dovremmo permetterlo, o sbaglio? Tutte le marche hanno delle confezioni, o no? E in questo caso ti direi nel database di riempire. Se non hai idea vai un po' a caso con valori standard e metti dei prezzi eccetera. Ecco, vorrei che però cioè nelle ricerche, tipo quando si ricercano esercizi nella barra del giorno, esercizi, pasti, ingredienti, sessioni, perché non far usare le stesse tile che sono nell'elenco, ovvero con icona, nome, voto? Cose così, cioè magari per i pasti anche la tile delle calorie per 100 grammi, perché no? Cioè come quando selezioni calorie dall'elenco per il filtro. Una cosa del genere. Poi sì, ovviamente ci sono Ecco, magari tipo per le altre cose tipo sonno, passi, mostri il voto dell'andamento, quello che comparirebbe del Non lo so, sempre la tile di voto che compare a destra quando le tile dei tipi sono minimizzate, no? Quello intendo. E lo stesso dovrebbe accadere penso nella ricerca all'interno delle tile delle timeline, tipo quando aggiungo degli ingredienti e li cerco. Perché non far apparire le tile allo stesso modo? Sempre con lo stesso stile, no? E lo stesso vale anche per le confezioni, le marche. Cioè ogni confezione ha un suo voto, no? Perché non far apparire la cosa del voto e anche il prezzo? Perché non far apparire quelle insieme al nome e tailificarle con lo stesso design, magari uno simile, o magari usando i colori di quella marca, di quella confezione in quel prodotto? Insomma cose così, no? Perché non si riprendono e uniformano queste cose in questo modo? Che altro? Che altro ti verrebbe in mente a proposito?»
**Read as (Claude):** (1) a thing's row is one, the Elenco's, in every search (the add on Oggi, a
pasto's righe, the gym's add): icon · name · the number of the key on (kcal per 100 g on «Kcal») ·
voto; a kind (sonno, passi, acqua) shows the voto its shut box shows on Oggi. (2) A marca is chosen
with its confezione: no bare marca in the drop-down, and each confezione a tile of the same look,
with its voto and its price. (3) Every marca gets its confezione, the missing ones filled in his
data. (4) «Che altro?»: answered in the reply and in Q-291…Q-293.
**Counted on his 30 Nov export (`lifeos-2026-11-30-2046.json`, live rows):** 102 marche, 94 with ≥ 1 confezione; the 8 without are all «Cotti» (5), «Cotte» (2), «Cotta» (1) — the cooked state of 9 cibi saved as a marca, not a brand (3 righe use one). 15 marche are named «marca non indicata». 97 confezioni: 8 with no price, 3 with no size (named «confezione»), 64 with a `shape`, 18 with a barcode. 1 764 righe have a marca; **688 have a marca and no confezione**: 626 of them a marca with exactly one confezione, 62 a marca with two or more. Rows today: the add on Oggi draws the closed `Box` (icon · name · what a tap logs), no voto; a pasto's search the riga's row (name · kcal, his Q-272 (a)); the Elenco the type's box (voto per 100 kcal, the number of the key on); `ChoiceList` a bare tile (name, price).
**His next words, 3 Dec (chat; verbatim, whole):** «Ecco, per esempio dovrebbe esserci una versione
cotta di ogni confezione di alimenti che abbiamo creato da cotti.» **Read as (Claude):** cooked is
not a marca: every confezione of those cibi comes in a cooked version too. **Counted:** each of the
8 «Cott*» marche holds the cibo's cooked values per 100 g (kcal, macros, micros) on 9 cibi
(Carote, Broccoli, Lamponi, Mirtilli, Frutti di bosco surgelati, Zucchine, Carciofi, Cipolla,
Patate); only Carote's has a confezione (800 g); no cooked/raw weight ratio is stored → Q-294.
**Conflicts:** his Q-272 (a) (3 Dec: inside a pasto a result is the riga's own row, VIS-04 no card
in a card) — kept by Q-291 (a): the same facts in the riga's own cells, not a box. His «vai un po'
a caso con valori standard» vs PRD-22 (never invent data) and his 30 Nov «complete every field,
sources named» — Q-293 (a) fills from a source, «stima» with its source when none. «I colori di quella
marca»: no brand colour is stored anywhere (PRD-22) — Q-292 (a) draws the confezione's `shape`.

## 13. His «yc ap», 4 Dec (a new chat, no other word) → Q-291, Q-292, Q-294 (a)
Taken as written in BACKLOG («Done», 4 Dec); **Q-293 stays asked** (his data: «yc» never takes it).
- **Q-291 (a)** one row for a thing in every search — the Elenco's (icon · name · the number of the
  key on · voto; a kind its shut box's voto); inside a pasto the same facts in the riga's own cells
  (Q-272 (a) kept). A look he has not seen: **drawn as a round on his 30 Nov first**, then built in
  slice 6 (delta PAT-110 «the rows»).
- **Q-292 (a)** the marca's drop-down holds only marca · confezione tiles (icon by `shape`, € a
  confezione and € a kg, the marca's voto), its own band (€/kg, voto); no bare marca. Drawn in the
  same round (delta PAT-111). **Decided by Claude** (cheap, undo: write the other here): until
  Q-293 fills them, a riga whose marca has no confezione shows its marca as the marked tile, so
  what he logged is never hidden; it is not offered to others.
- **Q-294 (a)** cooked is a state of the cibo, stored once (delta FD-95, FD-03 modified). The code
  and schema come with their slice; **moving the 8 «Cott*» marche onto their cibi is his data** — it
  goes into Q-293's migration, run by his «migrate v2», dumped first.
Undo: write (b) or (c) under this line before the slice that builds it; after, `git revert` it.

**Round W-60, drawn 4 Dec** (branch `one-collection-round` = stop B + this round; pushed, no PR; page
`LIFEOS/review/2026-12-04/w60/index.html`: stop B | the round at 390 · 360 · 320; script `w60.mjs`).
A — the add on Oggi: each row the Elenco's box with its voto: a cibo per 100 kcal, a pasto per porzione
(the same judges, `foodScore` and `mealBox`, fed what the day page already reads: no read of their own),
Pesata 54, Sonno 80, Acqua 63 (their box's voto on the day). B — adding to a pasto: the riga's own
three cells (name · what a tap adds · voto; `k-itable voted`). C — a riga's marca held: only marca ·
confezione tiles, the marca on line 1, «800 g · 1,12 € · 1,40 €/kg» on line 2, the marca's voto in the
riga's 52 px cell; its band «Voto ↓ · €/kg». Seen: «Broccoli surgelati 42 kcal 98», «Cotte · 800 g
1,12 € · 1,40 €/kg 69». Fixed before showing: «0 €/kg» (divided twice), the search rows centred in a
frame (now the riga's cells), the voto squeezing the name to 3 lines, Acqua without its voto.
**Premise failed (counted on his export):** a confezione's `shape` is a yes/no flag (60 no, 4 yes),
no container kind — no icon «by shape» can be drawn. **Decided by Claude** (cheap; undo: the line in
`EntryRow.tsx` `brandChoice`): every confezione tile takes the Elenco's confezione icon (his Zone 2
«yc», 1 Dec); the band opens on «Voto ↓», «€/kg» starts from the lowest; «Nessuna marca» has no
number, so it is last (PAT-42); € a kg written as the cibo's page does (`F.num(x, "€") + "/kg"`).
**Named, not fixed:** (1) at 320 the price line wraps once (Q-295); (2) the pasto box's «Ripristina»
covers the drop-down's last tile while it scrolls — already at stop B; (3) a pasto's voto here reads
no confezione's price («valore per euro»), the Elenco's does — one judge to share at the build;
(4) the marche's prices cost the day page one read (purchases) when a riga has a marca; (5)
«Cotte» stays a marca until Q-293's migration (Q-294 (a)); passi, percorsi and assunzioni have no voto.

**His words on round W-60, 4 Dec (chat; verbatim, whole):** «ancora...ma sono diversi, non sono come
nell'elenco... perché non usi lo stesso codice?» · «non vedi che é completamente diverso?» · «allora,
va bene B». **Refused 4 Dec:** A (the add's rows) and C (the marca's tiles) — drawn with the plain
`Box` and a lookalike tile, not the Elenco's own piece. **Approved:** B (a pasto's search in the
riga's three cells). **Read as (Claude):** the Elenco draws a cibo with `FoodPlanBox`, a pasto with
`MealBox`, both the kit's `PlanBox` shut (tiles: icon · name · the key's number · voto, the macro
bar under it); the round drew `Box` (a flat line). The cause: a lookalike built instead of the
piece he named (design.md 4: «reuses that piece's own component, never a lookalike»). Next: A
redrawn with the Elenco's own row code, shared by both places; C with the Elenco's marca and
confezione tiles.
**Round 2, drawn 4 Dec** (`one-collection-round`, page `LIFEOS/review/2026-12-04/w60/index.html` top):
A — the add's row is the Elenco's shut box: the same `Box` props `PlanBox` gives its `ThingBox`
(`bands`, `lead="shut"`, `doors`), the strip from the same functions (`energyStrip` over `linesData`,
`mealBox`); measured on Savoiardi at 360, Elenco | add: the same tiles, voto cell and strip — only the
width (the place) and the number differ (Elenco «Uso» 31 volte, the add «Adesso» 189 kcal). C — each
option the Elenco's own tile (`VariantChip`, now exported; `brandTint` moved into the kit, one truth for
both slices), its price beside the name, then B's voto cell; one 52 px voto column, nothing past the
box at 320. **Decided by Claude** (undo: the line in `brandChoice`): the size first in the label
(«800 g · Cotte»), so a name cut at 320 still tells two confezioni apart; «Nessuna marca» the same
tile in the muted ink. **For the build:** one kit export for the shut row, so the add and
`PlanBox` cannot drift (today the add repeats `PlanBox`'s four props).

**His «yc», 4 Dec, on round 2** (seen on his phone: `same-360.png`, `r2-add-360.png`, `r2-marca-360.png`,
`r2-marca-320.png`): A and C as drawn — slice 6 builds them. Undo: write (b) here before slice 6;
after, `git revert` the slice.

**Slice 6 part 1 built, 4 Dec** (branch `one-collection`): the round merged in; one kit export for the
shut row — `SHUT_ROW` (density row, no rail, icon shut) and `ShutBox` (`ThingBox.tsx`): the Elenco's
`FoodPlanBox`, `MealBox`, `ExercisePlanBox`, `RouteBox` sit at `SHUT_ROW`, the add draws `ShutBox`.
Measured: the Elenco's cibi, pasti, esercizi, percorsi and the add at 360 before | after, 0 pixels
differ (`LIFEOS/review/2026-12-04/slice6/pure-*.png`). **Q-296 (a)** built on `one-collection-q296`
(the add reads his schede and esercizi, each the Elenco's row; chip «Allenamenti»; a tap starts the
session — seen locally: «Pulley row» opened the gym, «serie 0 di 3»; photos `slice6/train-add-*.png`,
`same-scheda-360.png`, `same-esercizio-360.png`), **not merged:** /oggi's reads ceiling (39) fails at
41 on the empty account; on his data the add would read about 11 statements more (the esercizi and
their values, the schede's parts and uses, 120 days of sets for each esercizio's voto).
**Merged 4 Dec** (Claude's pick, BACKLOG Q-296): the ceiling kept; /oggi read his goal rows 3 times
(the week's targets, each day's, the weigh-in's line) — now once, shared (`readGoalRows` passed to
`ensureWeekTargets` and `readRangeTargets`): 41 → 39. Left: the rest of task 6.

## 14. Q-293 + Q-294's migration: the premise checked on his 30 Nov export (4 Dec, before any SQL)
**Reading list (read):** BACKLOG Q-293 (his «Yc anche per 293»), Q-294; §12–§13; delta FD-95, FD-03;
FD-08; memories dry-run-migration-on-export, check-premise-on-export, drizzle-drop-order,
migration-merge-order; schema `catalog_items`, `catalog_values` (field · num/text · source ·
confidence), `price_observations` (source only `receipt | manual | import`), `entry_lines`
(`product_id`, `format_id`), `entry_line_values` (each riga's numbers kept at logging, ADR-0007).
**Counted (python over `tables`, every row):**
- 688 righe with a marca and no confezione: 626 on a marca with one confezione (as §12), 62 on **2
  marche only**: «Gnocchi di patate · Nonna Mia» 40 righe — its two confezioni are two shapes,
  «gnocchi» used 24 times, «gnocchetti» 22 (a near tie, two different things); «Carote · marca non
  indicata» 22 righe — «800 g» used 7 times, «1.250 g» never.
- 8 confezioni with no price: Muffins Vale, Oats instant Prozis, Waffle Sondey, Panettone Favorina,
  Gran Brodo Star, Amido di riso, Farro Gusto Pronto, Passata Italiamo; 3 with no size (Panettone,
  Farro, Passata, named «confezione») — as §12. **Missed by §12:** «Muffins · Vale» has size **0 g**.
- **9** «Cott*» marche (§12 said 8), on 9 cibi; only «Carote · Cotte» is used: 3 righe, none with a
  confezione; it also holds a confezione «800 g» with 1 price. A riga keeps its own numbers, so
  moving the marca changes no logged kcal or price.
**What the plan lacks (no place to store it today):** (1) a riga eaten cooked (the 3 Carote righe,
and every new one) — `entry_lines` has no state; (2) «da controllare» on a riga — FD-08's mark is
computed from a value's numbers, never stored, so a guessed confezione could not be marked; (3) a
price «stima» — `price_observations.source` allows no estimate. → Q-297, Q-298 (BACKLOG); the
price's source is decided below.
**Decided by Claude** (cheap, undo: write the other here): a price found on a shop's page is stored as
`import`, its shop named, the page's address in the migration's comment; when none is found, the
price stays missing (the box shows it missing) rather than a number with no source (PRD-22); the
sizes from the label or the shop's page the same way; Muffins' 0 g counted as a missing size.

**His «yc», 4 Dec → Q-297 (a), Q-298 (a). Built: `drizzle/0012_data_repair_packs.sql`** (data only, no
schema change; branch `one-collection-packs`, on `one-collection`). **Dry-run on his 30 Nov export**
(loaded with main's code, then 0012 alone, memory dry-run-migration-on-export): righe with a marca and
no confezione 688 → 40 (the Nonna Mia gnocchi only); Carote non indicata «800 g» 7 → 29; «Cott*»
marche live 9 → 0, 171 values become «cooked.<field>» on 9 cibi, sources kept; the 3 Carote righe
marked `cooked` = 1, 37 kcal per 100 g kept; his kcal over all righe 596 497.438 before and after;
10 items marked deleted (9 marche, 1 confezione), none erased; a second run changes nothing. Test:
`data-repair.test.ts` («cooked onto its cibo…»). `lineTotals` sums every field of a riga; a riga's
pack price and size are already such fields and every reader picks its own, so `cooked` needs no
change there. **The 8 prices and 4 sizes:** no shop page or Open Prices row gives any of the 8 at an
Italian shop (searched 4 Dec: Open Food Facts by barcode, Open Prices, the web); Open Food Facts gives
Muffins Vale «92.5 oz» (≈ 2.6 kg, not a muffin pack). By the rule above they stay missing; his label
or receipt fills them. **Order:** 0012 hides the «Cott*» marche, so it joins #454 only with FD-95's
code (the «· cotto» choice reading `cooked.*`); then he runs «migrate v2» on the branch, then the merge.

**FD-95 built, 4 Dec** (`one-collection`, then `one-collection-packs` merged in): the cibo's `cooked.<field>`
and `cookedRatio` read with its other values (no new read); a riga's choice offers each tile twice
when its cibo has them — «Cotto · 800 g · marca», the cibo's cooked values, the pack's price, € a kg
over the ratio (none without it, PRD-22), the cibo's voto judged on its cooked values; the riga saves
`cooked` = 1 (`lineOnBrand(…, cooked)`, `core/food/cooked.ts`). **Decided by Claude** (undo: the
label line in `EntryRow.tsx` `tile`): «Cotto ·» first — after the name it was cut at 360 and the two
tiles looked the same (seen, `LIFEOS/review/2026-12-04/fd95/`). **Seen** on a copy of his 30 Nov with
0012 run: Carote's riga reads «Cotto · Nessuna marca»; a tap on «Cotto · 800 g · marca non indicata»
saved it, toast with «Annulla». His carote have no `cookedRatio`: their cooked € a kg is missing.
**Named, not done:** a pasto salvato's righe (`MealIngredients` `brandChoice`) have no cooked state.
**Migrated 4 Dec:** he ran «migrate v2» (run 47303373468: 0012 applied, backup kept 90 days); #454 merged, its ready run green (kit-shots included). His data after it: not seen yet (he looks at 30 Nov's Carote).

## 8. Not in this change
The rail (time), the charts' series, a voto's criteria, the forms (Q-178), the gym's screen
(W-34), Andamento and Obiettivi's pinned series (step 9; they read the preferito once built).

## Stop
- **Stop A:** his word on Q-286…Q-289 and the picture `LIFEOS/review/2026-12-03/one-collection/
  index.html` (blocks A–E). Then `delta.md` written whole and `tasks.md` cut by layer.
- **Stop B:** `Collection` in ≥ 3 places (the Elenco's cibi, the add on Oggi, a pasto's righe) on
  his 30 Nov, 390 · 360 · 320, before | after; then every place swapped.

## W-96 (his 4 Dec, inbox): how many, on the selectors; the «preferiti» filter
- **His words** (4 Dec, inbox; verbatim, whole): «Vorrei essere in grado di vedere le quantità degli oggetti negli elenchi, cioè quanti sono, per estendere. Potremmo mettere un numero nelle selezioni in alto, nelle tile di selezione in alto, che indica quanti sono. Lo stesso varrebbe poi anche per disusati e preferiti. Tra l'altro non vedo il selettore dei preferiti, ci dovrebbe essere, no? Quello che mi visualizza solo i preferiti. O dici di no? Vabbè. O questo oppure lo mettiamo in fondo quando c'è il più, però quello non c'è necessariamente, solo quando l'elenco si fa tanto lungo, il che non sarebbe nemmeno una cosa così grave, dato che probabilmente mi serve sapere solo il numero quando è grande, non lo so. Va bene.»
- **Placed:** this change (session 4): the Collection's head is where its chips live (`ShelfList`,
  `Library`, the add: `disusedFilter`, PAT-42). Joins food-data W-78 / W-80 (the «preferito» mark,
  Q-313 (a)).
- **Checked:** the chips carry no count; the only mark filter is «disusati» (`disusedFilter`,
  `core/catalog/disused.ts:108`) — a «preferiti» filter does not exist, though the mark does
  (`thingMark`, `preferredIds`). «Mostra altri (n)» (PAT-40) already says how many are left at the
  list's end, only when it is long — his second option, half there.
- **Formalized (Claude's pick, a round first: a shared kit piece, design.md 1–3):** each chip of
  the head says how many it leaves («Cibi 112», «Disusati 9», «Preferiti 14»), the number in the
  chip's own tile (rule 03: said once, where the choice is); a «Preferiti» chip beside «Disusati»
  wherever a list has a preferito (as `disusedFilter` does for disusati). Places: the Elenco's
  tabs, the add on Oggi, a pasto's righe search. Order: after slice 6's swap (one head first).
