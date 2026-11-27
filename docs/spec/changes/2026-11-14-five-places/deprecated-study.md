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
