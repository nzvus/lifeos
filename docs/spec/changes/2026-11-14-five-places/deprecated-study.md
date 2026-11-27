# What is deprecated and still in the app — a study (his 27 Nov «cos'altro?»)

Draft by Claude, 27 Nov (proposal §333). It cites, it never decides; nothing is deleted here.
Deleting is his OK (Q-59; «yc» never covers a delete). Counts read from the code on branch
`exercise-box` (`docs/spec/map.md`, grep) and his export of 27 Nov.

## 0. His words this answers
- 27 Nov (inbox, Q-59): «cosi eliminiamo anche le vecchie pagine di modifica dei cibi eccetera.
  inoltre molti riferimenti sono ancora a vecchie pagine dell'elenco, cosi come in aggiungi.
  tutte pagine deprecate. magari fai un controllo ed eliminale.»
- 27 Nov (§333): «alcuni cibi o oggetti in generale hanno legami deprecati, tipo le "versioni"
  credo esistano ancora, e devi elminarle, adesso esistono genitori e figli, non "versioni" o
  quel che è. cos'altro?»
- 15 Nov (W-04): «molte pagine hanno versioni deprecate ancora… per modificare qualcosa
  nell'elenco devi passare 3000 pagine diverse».

## 1. The inventory (what, why deprecated, what replaces it, links to it)
| # | Thing | Deprecated by | Replaced by | Links today |
|---|---|---|---|---|
| 1 | **«Variante» / varianti** — the verb on pasti, esercizi, schede (`catalog.ts` `family: variants`, verb `variant`, `recipe-actions.ts` «+ Variante», words in `food.ts`, `common.ts`, kit `words.ts`); MOD-20's «variante di (parent)» | his 21 Nov «yc» on ADR-0065 (pasti: a parent is a line × a multiplier, kinship found) and now §333 | **genitori e figli** (MOD-23, PAT-103) for every type with a family | data: **8 pasti** with a `parentId` (old variants), 2 with `basedOnId`; esercizi and schede: none |
| 2 | **⊕ and the Aggiungi pages** — `/aggiungi`, `/aggiungi/{assunzione, assunzione/nuova, attivita, [kind], pasto, spesa, tragitto}` and the `@capture` intercept | PAT-01, PAT-100 (his 20 Nov §112–§113, merged, never built) | the add **in place** where it will show (Q-58) | `"/aggiungi` in 17 files |
| 3 | **The object pages** `/[area]/[type]/[id]` and `/oggi/[type]/[id]` with their `componi` | his §130, §178 («everything is in the box»), §105 (only Oggi, Come valutiamo, Elenco current) | the Elenco's box, which opens in place (PAT-30 level 1) | `componi` in 15 files |
| 4 | **The voce page** `/voce/[id]` (the composer with a meal loaded) | PAT-100 (no page for an action), R-267 (h) | the voce's box on the day, edited in place (PAT-13) | `/voce/` in 7 files |
| 5 | **Creation pages** `/[area]/tragitto/nuovo`, `/oggi/andamento/obiettivi/nuovo`, the «Nuovo …» forms | PAT-100, VIS-110 (the «+» at a list's head opens in place) | the list's head «+» (ListHead), the form in place | 2 + 2 files |
| 6 | **«Possibili doppioni»** page `/[area]/elenco/doppioni` | W-04 (fewer pages) | «Unisci» on the box (MergeSheet), the pairs as a filter of the Elenco | 2 files |
| 7 | **The area pages** `/[area]/[[...day]]`, `/[area]/piano`, `/[area]/andamento/*`, `/oggi/piano` | §105–§106 («obsolete»), ADR-0063 (places by action, the area a filter), Q-40/Q-41 (Piano, Andamento after the types) | Oggi with the area as a filter; Andamento and Piano redone after the types | many; to list with each page |
| 8 | **The voto's list view `Criteria`** (rulers with «17 su 35», «Non contano: …» as a sentence) — exported, drawn nowhere | his §290 (every voto as tiles) | `CriteriaTiles` | 0 (checked 27 Nov). The map's 12 «no screen» kit pieces are **not** dead: 11 are used inside other kit pieces, `Toast` through `useToast` |
| 9 | **Free text and loose controls** outside tiles: «Togli i previsti (n)», «Chiudi la giornata» indented by the rail's padding, `k-help` lines | VIS-111 (tileification), his §333 «tutte le tile prendono sempre tutto lo spazio in orizzontale, o si adattano a altre tile» | a full-width row of tiles (W-11, W-12) | grep `k-help` |

## 2. How each goes (the order; each its own slice, photos where a screen changes)
1. **«Variante» out of the model** (R-333): MOD-20 loses «variante di»; the `variant` verb and the
   `variants` rule go from esercizio and scheda at once (no data has them); for pasti, the 8 old
   variants become **figli** of their base — a migration that writes, for each, the base as a
   parent line × 1 and keeps only its own differences (ADR-0065's shape), dry-run on his export
   first (memory dry-run-migration-on-export), the SQL read by him before «migrate v2» (Q-21 (a)).
   His pick in **Q-60** for the 8.
2. **⊕ and Aggiungi** with Q-58's pick; their links go to the place in Oggi.
3. **The object pages, the voce page, the creation pages, «doppioni»**: each link moved to the box
   or the head «+», then the route deleted with his OK (Q-59).
4. **The area pages** after the types (Q-41 (a)).
5. **`Criteria`** (the list view): its tests move onto `CriteriaTiles`, then it goes, with his OK.

## 3. What this does not touch
His data is never deleted: archived things stay in history; a page going away never removes a
voce. Every route removed keeps a redirect to its new place for one release (old links from his
phone's history).

## 4. His 17 photos of 27 Nov (W-13) — what each shows, the rule it breaks, where it goes
His words (inbox, 27 Nov, verbatim): «le cose piu evidenti che sono deprecate e vanno rifatte o
sono fatte male e per esempio non sono conformi agli standard funzionali e di design(come la
tileification) imposti. spero lo sapessi gia». Photos: `LIFEOS/review/2026-11-27/inbox-photos/`
(his phone and PC, after his variants:kin run). Read by Claude one by one, 27 Nov.
«Known» = already in this study or the backlog; «new» = not written anywhere before.

| Photo | What it shows | Rule it breaks | Known? | Goes to |
|---|---|---|---|---|
| image-12 | Cena previsto on Oggi: criteria row cut at the right («varietà», a 4th tile half shown); an empty tile beside the title; «previsto» as its own full-width tile + loose pill «solo questo giorno»; «Togli i previsti (1)» an outline button | W-12 (rows fill), VIS-22 (previsto is the box's shape, not a word), VIS-111, no repeats (§grow-in-place) | foot: §9; the rest **new** | T3, R-267 (d) |
| image-10, image-11 | «Possibili doppioni (8)»: the 8 were the old varianti proposed again as «Variante di» (after his run they had no base, so the detector found them) | R-333 | new, **fixed by #399** (no pasto proposal) | page: §1 row 6, Q-59 |
| image-1 | «+ Nuova scheda» at the list's end | VIS-110 (actions at the head, ListHead) | rule known, place **new** | T2, the systemic check (Q-62) |
| image-2 | Elenco head: a free sentence «gli esercizi di una sessione, in ordine»; area and type chips as big buttons on two rows | VIS-111; «many buttons scroll sideways, never wrap» (§everything-in-place); ADR-0063 (area = a filter) | **new** | T2, W-07 |
| image-3 | Week strip with ‹ › arrows; «Novembre · sett. 48» as text | VIS-63 (no arrows on touch, swipe) | R-267 (d)(e) | T3 |
| image-6 | Piano: cicli as plain rows, «+ Nuovo ciclo» at the end, area chips | §105–§106 (obsolete), VIS-110 | §1 row 7 | after the types (Q-41 (a)) |
| image-7 | ⊕ on Oggi; the quick bar with a visible scrollbar, «Modifica» a loose link, chips | PAT-01/PAT-100 (no ⊕), VIS-06 (no scrollbar on phone), VIS-111 | ⊕: §1 row 2; bar: R-267 (i); scrollbar **new** | T3, Q-58 |
| image-15 | Three water voci on the rail as narrow boxes «07:09 250 ml»; their coloured head strips look clipped at the top | overflow per box (to measure at 320) | **new, unconfirmed** (the crop may cut them) | T3, the check |
| image (schede) | Each scheda a big glowing box: title in a tile, «18 volte in 90 giorni» free text, its esercizi as chips with a visible scrollbar | §332 (one box, like the cibo's: icon left, voto right, open in place), VIS-111, VIS-06 | scheda as a type: T1 «then…»; the look **new** | T1 (scheda after esercizio) |
| image-4 | «Il giorno»: four thin macro bars **and** the big macro rows (twice); a tile row (meteo, «≈ 2.360 consumo, stima», sonno, creatina); «di cui 1.051 kcal previste», «Ricalcola la settimana», «media della settimana», the goal line and «Speso finora… tarato sulle tue pesate» as sentences; criteria row cut («pr») | no repeats, VIS-111, W-12, dense instruments (§21: one instrument per question) | R-267 (b)(c)(g), §272 | T3; energy: **W-14** |
| image-5 | Elenco «Tutto»: «I cataloghi» boxes with sentences; an «Aggiungere» section (a list of creation actions); «Tipi di tracker»; Tracker and Cicli with «+ Nuovo …» at the end; «record ed e1RM» (the e1RM wording dropped in §334) | W-07, PAT-100 (no place for an action), VIS-110, §334 | W-07; the e1RM word **new** | T2 |
| image-8 | Aggiungi (⊕'s sheet): rows with sentence metas, «Per te» repeating the day's previsti with «Fatto», «La ricerca non trova?» creation at the end, «Chiudi» at the end | PAT-01/PAT-100, VIS-110, no repeats | §1 row 2 | T3, Q-58 |
| image-9 | «Al volo» sheet: a pop-up; «Niente di fissato.»; «Fissa» per row; only assunzioni. Data: «Acqua 150 g» is a **cibo** (0 kcal, in grams) beside the water tracker in ml | everything in place (no pop-ups), R-267 (i) («non solo assunzioni»), one name per idea | sheet: R-267 (i); water twice **new** | T3; the water: his data, Q-63 |
| image-13 | Colazione done: a sentence «non è u…» spills out over the right edge; criteria row cut; loose pill «prima dell'allenamento» | overflow per box, W-12, VIS-111 | **new** (a bug: text outside its box) | T3, the check |
| image-14 | Pesata: «A digiuno sì · Dopo il bagno sì · Dopo l'allenamento no» as big tiles with a «›» arrow; the pill «a digiuno» repeats the tile; the bin alone on a full row; Sonno's voto chip clipped at the right | no repeats, VIS-111, everything in place (no arrows), W-12 | **new** | T1 (misura, the next type) |
| image-16 | Come valutiamo: help sentences everywhere, «Mancano 16 giorni: …» under each box as text, ⊕, «Salva i pesi» a dimmed primary | VIS-111, PAT-01 | the sliders vs product.md §4: design.md «Open» | T3 / with the types' voti |

**What they share (the systemic part, his W-04 «regole ferree»).** Five rules account for every
photo: (1) free text outside a tile (VIS-111); (2) an action at a list's end or on a page of its
own (VIS-110, PAT-100); (3) a tile row that does not fill its width or is cut (W-12); (4) the
same fact twice (no repeats); (5) a scrollbar or an arrow on the phone (VIS-06, VIS-63). Each is
already a rule; none has a check, so each comes back. Q-62 asks for the check.

### 4.1 The check on his data (Q-62 (a), 27 Nov, proposal §337, §340)
`measureConformity` (`e2e/layout.ts`) on his data (local, his 06:01 export, 320 px). Level 0 =
the page as it opens; opened = every closed Box open, «Il giorno» at level 1 and 2. Free text
counts a link or a box's meta line without its own surface (§340); numbers and an instrument's
own labels (week strip, month, time rail) are allowed.

| Page | text 0 · opened | out opened | The cases (each one line in the check's output) |
|---|---|---|---|
| Oggi, 26 Nov | 3 · 4 (L1) · 11 (L2) | 0 | «novembre · sett. 48» (image-3), «↩ oggi», the goal line, «Costo ≈ …», «/ n kcal»; L2: every energy piece's meta line («peso, altezza, età…», «per cadenza…») |
| Oggi, today | 5 · 6 · 10 | 0 | «ciclo PPLCR: oggi Legs…», «Giornata ▾», «Creatina · scorte…», Acqua's time |
| Piano | 0 · 0 | 0 | — |
| Elenco | 11 · 11 | 0 | each catalogue's description line («ciò che mangi», «più usati…», «record ed e1RM», image-5), «Nessun tracker tuo…» |
| Andamento | 20 · 20 | 7 | the doors as plain links, the period's title, each energy row's meta, Peso's help, Allenamento's words; out: the criteria tiles' «−n» past their tile (image-12's cut row) |
| Obiettivi | 9 · 9 | 0 | each goal's meta line, Peso's «Oggi: dispendio ≈…» help |

Not found yet, though his photos show them: «end» (image-1 «+ Nuova scheda», image-6 «+ Nuovo
ciclo» at a list's end), «row» and «scroll» (image-7's scrollbar) — 0 on every page: their
selectors do not reach the Elenco's rows, the quick bar nor the sheets. The check's next slice
fixes the selectors on those photos' places, then the Aggiungi and Al volo sheets (Q-58).

**Fixed 27 Nov (proposal §342).** «end» looked only for `ul`/`ol` lists; the kit's lists are a
stack of rows with the action as the last row (or a link after `List`). Now found on his data at
320: «+ Nuova scheda» (Corpo · Elenco · Schede, image-1), «Nuovo ciclo» (Piano and Elenco,
image-6), «Nuovo tracker» (Elenco), «+ Nuovo obiettivo» (Obiettivi); «+10» is allowed (§239).
«row» and «scroll» were not blind: Oggi's foot is already one filled row (W-11/W-12); the
criteria row that looks cut in image-12/13 scrolls sideways on purpose (3.3 tiles in view, the
4th says «more»); image-7's scrollbar is on the PC with a mouse, on the dock, which VIS-06
allows (a thin one on sideways rows). On the phone both are 0, as they should be.
