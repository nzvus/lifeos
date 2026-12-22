# Study: a meal's variants and portions (W-159, W-119 (4)(5), Q-383) — 22 Dec

Read only; nothing built. His page, scripts (`count*.py`): `LIFEOS/review/2026-12-22/variants/`; his 21 Dec export.

## The answer

1. **The variants' study already ran** (17 Dec, W-208, change `2026-12-17-recipes`); he answered
   it on 18 Dec: Q-565 (b) a saved meal has **ricette** under one name, Q-566 (a) the word, Q-567
   (a) the voto, Q-568 (a) «Nell'Elenco» asks once, Q-569 (a) he joins his meals one at a time.
   None is asked again; the newer export confirms every premise.
2. **A variant and a ricetta are one idea**; a saved set of other amounts is a ricetta too (Q-565
   (b): nothing imposed on how far two differ). **A portion is the voce's × n** (`servings`): it
   exists; pick: save nothing more (Q1).
3. **No DDL migration** for ricette (a level is `parent_id` under a new catalog key). W-119:
   (1)(2)(3) built; (4)(5) are Q1.

## The need (his words, whole in BACKLOG)

W-119: «una porzione di un pasto è un suo multiplier già salvato… o… una sua combinazione di
quantità», then «le porzioni si possono fare dopo». W-159: «evitare di… creare tanti pasti con lo
stesso nome e poi uno, due, tre, quattro»; «come le marche». W-208: «o… tutte ricette».
**Under them:** log today's way of a dish without typing it again or keeping near copies.
**Against each other** (later wins; all but the last settled): «non versioni» (R-333) / «ricette
o varianti»; «+ figlio» / «non serve»; a parent offered (Q-193 (a)) / «togliere il tasto aggiungi
genitore»; «una variante» / «tutte ricette»; more doses / one dose (Q-145 (a)): open, Q1.

## Counts (N of M; a food by its id, brand left out)

| What | Count |
| --- | --- |
| Saved meals | 86: 21 live, 15 archived, 50 trash |
| Live pairs (210): doubles · other amounts · one food more · swapped | 0 · 0 · 7 · 7 (12 of 21 meals) |
| All 86: doubles · same foods other amounts | 8 · 5 pairs, none between two kept meals |
| Meal voci (done, not trashed) | 503 on 81 days: 343 from a saved meal (28 meals), 160 from none |
| The 343 against the meal today | same 126 · amounts 89 · one food in/out/swapped 92 · more 36 |
| … against its most logged way | same 186 · amounts 67 · one food 78 · more 12 |
| … against the time before | same 182 · amounts 57 · one food 61 · more 15 · first 28 |
| Every line × one k by hand | 0 of 343 |
| Exact ways logged 3+ times | 32 ways cover 237 of 343; 70 ways logged once |
| Meals logged with 2+ sets of foods | 14 of 28; 10 went back and forth |
| `servings` ≠ 1 | 52 of 343 (8 values); 40 of 160 other voci; 14 of 28 meals |
| (meal, × n) used 3+ times | 4 pairs, 20 voci in 84 days |
| Guess of × n over 343: always 1 · his usual · last time | right 291 · 288 · 256 |
| Assunzioni | 149 on 3 things; 146 at the thing's one amount; 0 with a stored dose |
| Never logged: live · archived · trash | 8 of 21 · 3 of 15 · 47 of 50 |
| Meal-in-meal lines · kin rules re-run on live | 16 (9 live), all × 1, depth 1 · found 0, offered 0 |
| `based_on_id` set | 18: live 10 (7 still hold the source), archived 3, trash 5 |

The saved meal's lines at logging time are not stored: three references, never one number.
## The model: five things

| Thing | Is | Lives today |
| --- | --- | --- |
| Ricetta (= variant) | one saved way of a dish, whole lines | a whole `recipe` item + `catalog_parts`; the level decided, not built |
| Inside | a meal as a line of another, × k | `catalog_parts.part_item_id`; `catalog/family.ts:89` (MOD-23) |
| Copy | a new meal started from another | `catalog_items.based_on_id`; `food/kin.ts:137` `addChildVerb` |
| Change on the day | the voce's own lines (ADR-0007) | `entry_lines`; kept only by `food/to-library.ts` (overwrites the meal) |
| Portion | × n of one voce | `entry_values.servings`, `entries/values.ts:183`, `things/log.ts:187` |

**Said twice** (fixed in slice 0, or named):
- «Porzione»: FD-55 (the voto's criterion), ATT-08 (× n), `batch.portions` (a type put away).
- A default amount: the computed usual (`food/choices.ts:102`), a set `dose` (1 row),
  `NEW_LINE_GRAMS`, the dock's two water sizes in code (`DayDock.tsx:293`).
- Two meals linked: a stored line, `kinship` (2 %), `nearKin` (10 %), `based_on_id`.
- BACKLOG: W-159 and W-119 «Left» still name «the variants' study before step 8» (done); Q-565's
  answer says «its tables are a migration», the proposal «no column, no table» — the proposal is
  right (`db/schema/definitions.ts:76`, the unique name per parent `:96`).
- `kinds/catalog-type.ts:71` slot `variants`, stored nowhere, goes. `family.ts:11–70, 272–333`
  (the old variant) stays only for `account/load-file.ts:97`.
- ATT-161: «parte edibile» in `orca/`, «presa a dosi» in `2026-11-29-add/delta.md:24`: renumber.

## Options for what was left (portions)

- **P0, nothing added (pick):** portion = × n typed; other amounts kept = a ricetta; one dose per
  assunzione. No table, tile or word. Against: a repeated × n is typed each time.
- **P1, read not stored:** the add offers his most used × n on that meal. No migration; a look to
  draw; serves 20 to 28 voci in 84 days. Can follow P0.
- **P2, named portions:** a table (thing, name, k or amounts): his 5 Dec idea whole. A migration,
  a tile, an icon; «amounts» says ricetta a second way; no second dose on his data.

## Decided by Claude (each with its undo)

1. Q-565…Q-569 not asked again. Undo: another letter; nothing is built.
2. **The dish row keeps its lines as its first way; each further ricetta is a child row** (own
   catalog key, `parent_id` = the dish): no row moved, a one-way dish equal to today. The other
   shape moves the lines of 36+ meals and repoints 343 voci. Undo: the proposal, before slice 2.
3. Q-383's «combination of amounts» = a ricetta (undo: Q1 (b)); no prefill of × n, worse than × 1
   on his data (undo: `count3.py` later); `nearKin`'s offer and «+ figlio» go in slice 5 (W-159).

## Order of the later build (change `2026-12-17-recipes`)

0. Docs: the stale lines; the delta final for (b) with decision 2; ORCA rows. Needs: nothing.
1. The look, shown first: ricette as a list down (W-214, fleet's job (2)), Q-568 (a)'s two tiles,
   after a usability study. Needs: his word on the round.
2. Core: type `ricetta` (`family: levels`, parent `recipe`); readers list ways under the dish; a
   voce's `item_id` names its way. No migration. Proof: the replay sample equal.
3. Verbs: new ricetta (from a voce by `toLibrary`, from the box); «È una ricetta di…» (catalog,
   parent, name; one undo). The `kin` refusal goes for «new ricetta».
4. The dish's voto = mean of its ways by use (Q-567 (a)); the Elenco lists dishes.
5. Out: `kinAddChild`, `kinLinkNear`, `linkNear`, `nearKin`; a meal goes inside from the lines'
   search (today `addParentVerb`, `food/kin.ts:92`). Needs: Q2.
6. Portions: Q1; under (a) nothing.

W-119 by part (read in code, no screen seen): (1)(2) built, Q-382 (a), #486 (`AddThings.tsx:69,128`,
`EntryRow.tsx:432`); (3) built, Q-476 (a), #523 (`Dock.tsx:90`); (4) left, Q1 (`things/log.ts:220`);
(5) × n exists, other amounts by Q-565 (b), a saved name is Q1.

## Questions (his alone)
- **Q1** Save portions as named things? (a) **recommended:** no — × n stays typed, other amounts
  are a ricetta, one dose; Q-383 closes · (b) yes — named portions for pasto and assunzione, a
  table (a migration), a tile. **Rests on:** the counts of `servings`, the guess, the assunzioni.
- **Q2** The name of a pasto's list now that it holds pasti too (W-159 (2)): (a) **recommended:**
  «Ingredienti» stays · (b) «Alimenti». «Ricetta» is taken (Q-566 (a)); «cibo» is under «Not».
  **Rests on:** 16 of 354 lines are a meal; `product.md` §3; `i18n/food.ts:184,312,317`.

## Touches the stati's study; not seen
A line's `defaults.stati` (19 of 354) belongs to its ricetta; a meal's cooked weight (Q-459 (a)),
what a weighed portion needs, comes from the stati's factors (the put-away `batch` is that idea).
Not seen: the 17 Dec picture and counts (other computer); any screen; the meal as it was at each
logging; the web (two pages opened, leads only: `index.html`).
