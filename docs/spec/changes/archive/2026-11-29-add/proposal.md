# Adding, redone whole (step 5: cibo's add and «what is next») — proposal

**Zoom:** Z2 for what an assunzione is (`model.md` MOD-01's class intake; `domains/food.md`
FD-64) and the levels ingrediente › marca › confezione; Z3 for the add and the dock
(`patterns.md` PAT-10, PAT-60, PAT-99, PAT-100, PAT-42); Z4 for their rows; Z5 for FD-64,
FD-81, FD-92.
**ORCA cells:** OBJ-01, OBJ-02, OBJ-03, OBJ-08, OBJ-22, OBJ-23, OBJ-24, OBJ-25, OBJ-26,
OBJ-29; ACT-01, ACT-02, ACT-03, ACT-08, ACT-09, ACT-18, ACT-24, ACT-30, ACT-31; a new ATT
«dose» and «preferito» only if Q-132 (a) and Q-135 (a).
**Premises checked:** §3.

## Why (the user's words)
- 29 Nov, a new chat after the gym, the whole message: «419 is in auto merge, procede».
  #419 checked: merged 29 Nov 22:09, every check green. Read as: go on with the order's
  next step — step 5 of BACKLOG «Ready».
- 29 Nov (W-26, whole in BACKLOG «Done»): «Le cose di aggiunta vanno cambiate
  completamente, l'aggiunta in place delle cose va cambiata. Quando si apre la barra di
  ricerca non va bene così per niente… Ogni tile di comparsa dovrebbe indicare in qualche
  modo col suo design la macrocategoria a cui appartiene, il tipo… Dovrebbe riutilizzare i
  tipi, essere uniformato… Nemmeno quella roba tutti i tipi, è orribile, l'ho sempre odiata…
  E poi il dock sotto, no, non ci siamo. Per ogni cosa devi essere in grado di poter
  modificare la quantità che apporta quel bottone… Immagino ci debba essere una ricerca
  anche lì e un'aggiunta anche lì… va pensato coerentemente con tutto il resto».
- 29 Nov (W-27): «non sono mai stato sicuro sinceramente delle assunzioni, come funzionano,
  come sono registrate. Acqua, caffè, creatina sono tutte assunzioni, spero non siano pasti
  registrati… nell'elenco non puoi vedere le assunzioni, o sbaglio?… Io credo vada
  ripensato da capo, a priori, nel loro contesto, come si generalizza».
- 27 Nov (W-16): «l'aggiunta in place che hai fatto non mi piace per nulla, hai solo fatto
  un copia e incolla» · «quando clicchi aggiungi in oggi ti rimanda comunque ad un'altra
  pagina e non è veramente in place».
- 29 Nov (W-23): «strano come funziona, dovremmo ripensarlo meglio, sia a livello di dati,
  gerarchicamente, che di organizzazione… se tutto dipende dalla marca, quella a livello
  visivo dovrebbe avere la priorità come selezione no? con i suoi tipi di confezioni».
- 29 Nov (W-24): «mettendo nei preferiti alcuni elementi… come potremmo utilizzare poi le
  info sui preferiti?».
- 29 Nov night (gym §27): «dobbiamo prima pensare alle pianificazioni e ai ritmi».
- With it, carried: W-28 (Q-117), W-29 (Q-118), W-33 (the run, Q-128 (a)), W-30.

## 1. The reading list (29 Nov) — what was read
**Whole:** both `CLAUDE.md`, the handoff, `design.md`, `kit.md`, `features.md`, `spec.md`,
the `change` skill; `product.md`; `patterns.md`; `orca/actions.md`; BACKLOG lines 1–135
(Q-117, Q-118, Q-124, W-33, W-31, W-32, W-30, the order, W-26, W-28, W-29, W-27, W-23,
W-24, W-25, W-22, W-21) and W-16; ROADMAP «Now»; the review's §1, §4, §5, §7, §8, §9;
movimento's proposal §6–§8, §11, §12; `features/add/AddHere.tsx`, `rank.ts`;
`aggiungi/add-data.ts`, `kinds.ts`, `rank-actions.ts`, `add-acts.ts`, `add-view.ts`;
`core/account/dock-row.ts`. **In part:** `model.md` (MOD-01, MOD-15, MOD-20…22, MOD-51);
`domains/food.md` (FD-60…65, FD-72, FD-73, FD-80…84, FD-90…93); `plan.md` PL-50;
`orca/objects.md` (OBJ-01…09, OBJ-22…29); `DayDock.tsx` (its head); `core/food/intake.ts`,
`usual.ts` (their heads). Photos opened: the kit's `elenco` and `dock`, movimento's
`trip-doors-390`, `elenco-shut-390`. **Not read yet (before round 2's build):**
`visual.md`, `kit Dock.tsx`, `DayView.tsx`, `Timeline.tsx`, `features/library/*`,
`features/box/plan.ts`, `aggiungi/pasto/*`, `core/movement/routes.ts`, the gym proposal
§26–§29 (its result is W-32, W-33), `orca/attributes.md`, `relationships.md`.

## 2. The study, counted (his 29 Nov export, the 28 days 2–29 Nov)
Scripts and the page: `LIFEOS/review/2026-11-29/add/` (`count.py`, `replay.py`,
`index.html`).
- **What he adds:** 149 pasti, 96 acqua, 48 assunzioni, 22 passi, 18 sonno, 14 pesate, 13
  sessioni, 7 tragitti (on 2 days); 13 voci a day (median), 6 of them pasti. The pasto is
  the most added and the only one of the core that still leaves the page (`/aggiungi/pasto`:
  3 taps, 2 page loads).
- **A pasto is picked, then changed:** 110 of 149 are from a pasto salvato — 39 exactly as
  saved, 5 × porzioni, 13 other grams, 53 other ingredienti (66 of 110 changed); 29 are one
  ingrediente alone (Noci 7, Savoiardi 4, Gallette 4), 10 two or three.
- **The guess, replayed day by day on the 28 days before each pasto:** the saved pasto he
  picked, ranked by the hour (± 90 min) then use: first 34 of 110 (31 %), in the first 3
  56 (51 %), first 5 74 (67 %), first 8 85 (77 %), first 10 89 (81 %); by use alone 19 %,
  44 %, 57 %, 67 %, 76 %. An assunzione by the hour: first 3 31 of 45 (69 %).
- **He plans by hand:** 53 of 149 pasti were written more than 10 min before their hour —
  283 min before (median), 33 more than 3 h, 9 the day before, on 21 of 27 days.
- **Assunzioni:** 99 in all, each one riga. 52 point to a pasto salvato («CAFFÉ» 28,
  «CREATINA» 24: 51 in October, 1 in November), 47 to none (the ingrediente on the riga).
  5 pasti hold only an assunzione's ingrediente. No `intake` value is stored on his
  account: `intakeOf` guesses (kcal ≤ 4 or a compound) and names seven ingredienti —
  Capsula Caffè, Caffè macinato (archived), Creatina, and Acqua, Coca-Cola Zero, Sale,
  Gran Brodo.
- **A pack split in two:** Macinato di suino › Lidl has «confezione» (barcode 20849054,
  no size) and «750 g» (5,00 € on 29 Nov, no barcode); Doppio concentrato › Campo Largo the
  same («confezione» with the barcode, «200 g» with the price).

## 3. Premises checked
- *«Every row of the add is a link to an old page»* (W-16): read in `AddHere.tsx` and
  `add-data.ts` — true but for a previsto's tick, the water, a scheda's start, a percorso.
- *The review §7.1, «the app knows your next voce before you do… 10 pasti cover 89 %»:*
  **not held by the replay** — the first guess is right 31 %; eight tiles 77 %.
- *The review §4, «you repeat, you do not plan»:* true for ritmi (0 voci from one), **false
  for pasti** (36 % written ahead).
- *W-27, «spero non siano pasti registrati»:* 5 are; and two stored shapes of an
  assunzione live side by side (pasto salvato, ingrediente).
- *FD-64 «Today: built on the flag»:* on his account no flag is stored; the rule alone
  decides, and over-reaches (Sale, Gran Brodo).
- *W-23's nine sizeless packs* were counted on the 27 Nov export; on 29 Nov two of them
  have a twin with the size and the price (above). To count again before the script.
- *New words:* «dose» is in FD-64 and `intake.ts` (no new word); «preferito» is not in
  `product.md` §3 — a new word, his (Q-135). «Adesso» as a sort's name: PAT-60 used
  «adesso» for the spot; no clash found in §3.
- *A known day against the app, before the replay:* not needed — the replay counts voci
  and their righe, no kcal.

## 4. Conflicts between his older and newer words
1. **FD-64** (his «yc» q2, 20 Nov; Q-30, 24 Nov: «an assunzione refers to a pasto
   salvato», the flag goes) **against W-27** (29 Nov: «spero non siano pasti registrati…
   ripensato da capo»). Q-132.
2. **PAT-100** («three spots… two named shortcuts») and Q-58 (a) (the «+» tile in the
   day's head) **against W-26** («una ricerca anche lì e un'aggiunta anche lì» in the
   dock): two doors to one add for «now». Q-131.
3. **PL-50 / MOD-51 and the review §7.1** (the next voce proposed by itself) **against the
   replay** (31 %) and against what he does (he writes his own previsti). Q-133.
4. **PAT-14 / PRD-11** («Salva only while composing») **against PAT-60** («one tap logs
   with Annulla») for a pasto, which he changes 6 times in 10. Q-129.
5. **His §27** («prima pensare alle pianificazioni e ai ritmi») **against the order**
   (step 8 after 5). Q-136.

## 5. The plan (Claude's pick; each block is a question of §6)
One idea: **a thing looks and acts the same in the Elenco, in the add and on the day**
(PAT-30; his «dovrebbe riutilizzare i tipi»). Weighed against PRD-29, PRD-30, rules 01–05,
PAT-13, PAT-60, PAT-99, PAT-100, PAT-105, PAT-107, PAT-108, VIS-110, MOD-15, MOD-51.
- **A. One way to add:** pick → the voce is on the rail at the spot's hour (MOD-15 makes
  it fatto or previsto) → its own box open there, changed in place (ACT-03, PAT-13);
  «Annulla» in the toast. No form, no composer, no page.
- **B. What he picks from is the Elenco's list**, opened in place: `ListHead` (search, «+»
  beside it), the type chips in place of «Tutti i tipi», the sort band with one key more,
  «Adesso» (the hour, then use), each row the type's own closed box.
- **C. The dock and the «+» are one piece at two levels** (VIS-70): shut, the strip — the
  first things of B's list for now, each chip with its amount, changed by a hold (PAT-13,
  PAT-107: it sets his «Di solito»); open, B's whole list. Anything can be pinned.
- **D. An assunzione is an ingrediente with a dose**; the Elenco lists them; water keeps
  its type (FD-73).
- **E. «What is next» on the rail is what he wrote there**; the guesses are ranked tiles.
- **F. Ingrediente › marca › confezione**, one box, three levels (W-23's proposal).
- **G. «Preferito» = what is pinned in the dock**, first in «Adesso», a sort of the Elenco.
Options against each, and the five weakest points: the page, §3 and §4.

## 6. Questions for stop A (BACKLOG «Needs your answer»; the page's blocks A–G)
Q-129 (A) · Q-130 (B) · Q-131 (C) · Q-132 (D) · Q-133 (E) · Q-134 (F) · Q-135 (G1) ·
Q-136 (G2). Q-117 (a child under its genitore's share) and Q-124 stay open and block
nothing here; Q-118 joins Q-134's script.

## 7. His word on stop A (29 Nov, verbatim, whole)
«yc» — the whole message, in reply to the report of stop A, with the page open in his
browser (blocks A–G, each with Claude's pick first, the five weakest points) and the line
«or "ok" to take every first pick. Blocks A to E are patterns or the model, so "yc" does
not take them».

**Read as (Claude).** An answer given to the stop itself, on a page shown with a pick per
block, is his word on it — as at movimento's stop A2 (its §8) and on Q-128 (the gym's
§29: «his "yc" to that one question»), and design.md 3: «ap yc significa che approvo tutto
quello che mi hai detto e consigliato». So (a) on all eight, each with its undo. What
«yc» never covers stays asked: **every script on his data** (Q-132's, Q-134's, W-33's) is
written, run dry on his newest export, shown, and started by him. And nothing of the look
is approved by it: the add and the dock are seen at stop B, on the real app.
- **Q-129 (a)** one way to add: pick → on the rail at once → its own box open, changed in
  place; no form, no composer. Undo: (b), a «Salva» step kept in place.
- **Q-130 (a)** the add is the Elenco's list opened in place, the type chips in place of
  «Tutti i tipi», the sort «Adesso». Undo: (b), a list of its own.
- **Q-131 (a)** the dock and the «+» one piece at two levels; every chip's amount his;
  anything pinned; the «+» in the day's head goes. Undo: (b) keeps the head's «+».
- **Q-132 (a)** an assunzione is an ingrediente with a dose; its list in the Elenco;
  FD-64 rewritten. Undo: FD-64's line of 24 Nov back. His data: by his start only.
- **Q-133 (a)** the rail shows his own previsti; the guesses are ranked tiles. Undo: (c).
- **Q-134 (a)** ingrediente › marca › confezione, one box, three levels; the split packs
  joined by a script he starts, with Q-118's six products. Undo: (b), the box only.
- **Q-135 (a)** «preferito»: one mark, what is pinned in the dock, first in «Adesso», a
  sort of the Elenco; the word enters `product.md` §3. Undo: the word's row out.
- **Q-136 (a)** the order stays; ritmi, giornate tipo and Legs are step 8.

## 8. His words of 30 Nov on the add tile (inbox, at the gym; verbatim, whole)
- «[07:37, 30/11/2026] : Spero ci sia un tipo generale per le tile di aggiunta, dato che stanno ovunque e vanno generalizzate»
- «[07:37, 30/11/2026] : Con "aggiunta" intendo tile di + che si trasforma in tile di ricerca con tile di risultati ecc.»

**Read as (Claude).** One kit piece for every add: a «+» tile that becomes a search tile, with result tiles under it — the same in the Elenco's head, the dock, a pasto's ingredienti and the gym's row of esercizi (his 07:36 line, W-34). It is Q-130 (a) and Q-131 (a) said as a type: the delta gets one PAT row for it (Z3, with PAT-10, PAT-60), built in the kit gallery first in round 2; the gym uses it when its own change comes (Q-137). Q-117 (a) taken by his «yc» of 30 Nov (BACKLOG «Done»): studied on his pasti in round 1. Nothing new to ask.

## 9. Plan for FD-01's box (task 3's rest, 30 Nov night)
Rests on: delta FD-01 «one box, three levels — the ingrediente's head holds its name, gruppo,
voto, «Usato in»; the marca is a tile of the head, chips only from two up; each confezione one
tile: size · price · €/kg · its barcode. A confezione with no size asks «? g», never a word in
place of the size. A marca and a confezione get the actions of every thing, held (archivia ·
elimina, PAT-19, PAT-20). «Usato in» names the confezione only where there is more than one»;
OBJ-24 «a tile in the ingrediente's one box»; ACT-31 «the add tile at the head of the marca's
confezioni»; PAT-109 «Kit: ✗ (round 2, the gallery first)»; the page's block F (a table, no
picture: so the look is shown before it is wired, rule 1 «never … a design he has not seen»).
Today (`features/library/boxes.tsx` `facts`): a pack is three loose `Fact` tiles (size,
«Prezzo …», «Valore …»), a `Fact` holds one value; the marche are `VariantRow` (PAT-103)
even when there is one.
- **The confezione tile:** copied from `VariantRow`'s tile (rule 10: the approved look) —
  its size as the name, «price · €/kg» as its value, the barcode as a third short line; no
  size → «? g». Held: its size and price as fields in place, then archivia · elimina
  (PAT-13). The «+» at the head stays today's until PAT-109 is the kit's (round 2), then
  swapped — not built twice.
- **The marca:** one marca → a head tile; two or more → `VariantRow` as now.
- **Order:** (1) the kit piece in the gallery, its states (full, no size, no price, held)
  photographed at 360 → **his look**; (2) wired in the box, `verify`; (3) tests citing
  FD-01, OBJ-24.
- **30 Nov night: refused (Q-151), so redone as a study (W-39).** The confezione tile above is
  dropped: a pack is drawn by the marche's own row one level down, or as fact tiles
  (BACKLOG Q-152, page `LIFEOS/review/2026-11-30/w39/`); his pick decides, then (2) and (3).

## 10. Plan for W-41's build (task 5b, 1 Dec)
**Reading list (read):** delta §«W-41»; BACKLOG W-41 (Q-155…Q-175, Q-157); MOD-43, TR-21, TR-25,
PAT-106; `core/engines/judgements/{model,registry}.ts`, `core/engines/training/score.ts` and its
test, `features/training/session-score.ts`, `[id]/exercise-view.ts`; kit `Criteria.tsx`,
`CriteriaPick.tsx`, `Box.tsx`, `Cube.tsx`, `KinRows.tsx`; the export of 30 Nov (counted below).
**Lines it rests on:** MOD-43 «each a metric against its fascia… a part without coverage is left
out and said»; Q-157 (a) «graded, with ranges… sforzo "missing" when no RIR»; Q-170 (a) «costanza
(done vs planned, 4 weeks) and tenuta (reps' drop across work sets)».
**Counted on his export (30 Nov):** 545 esercizio-sessions; 494 have ≥ 2 work sets at one load
(tenuta computable on 91 %); the drop first → last at one load: p25 0 %, median 11 %, p75 20 %,
p90 25 %. RIR on 124 of 1597 work sets (sforzo mostly missing, as TR-21 says). **No scheda holds
a planned frequency** (schema and `core/training` grepped): costanza «vs planned» has no data —
its premise fails, so it is asked again (Q-176), not built.
**Slices, one PR (#425):** (1) core — progressione, sforzo, recuperi graded, tenuta added
(`score.ts`, `registry.ts` SESSION v2), tests citing MOD-43; (2) the kit piece `Voto` (VIS-113)
with the `k-kcols` grid (VIS-114) replacing `CriteriaTiles`, `CriteriaPick`, the mini skyline;
(3) the cube's three rows (PAT-106) and the time chart (VIS-115); `verify` at 360/320, shown.
**Graded, how (Claude's, cheap — the ranges are numbers in one file):** progressione — the mean
reps vs the proposal at its load (E6 already from his history): full from −1, 0 at −4;
sforzo — the last work set's RIR in the role's band, 0 two RIR outside; recuperi — each rest
within ±30 % of the planned, 0 at ±80 %; tenuta — drop ≤ 20 % full, 0 at 50 % (his p90 25 %
→ 0,83). «Against his own spread» (Q-157's words) waits: E6's proposal is his history already;
a spread per esercizio is a second step, named here.

## 11. His words of 1 Dec on the old add form (inbox; verbatim, whole)
- «comunque quando aggiungo qualcosa si apre ancora la schermata di settaggio deprecata, che sia un cibo, un peso, o altro. possiamo tranquillamente toglierla credo dato che ormai qualsiasi tipo puo essere modificato in place. poi comunque dovremo modificare e aggiornare l'aggiunta rendendola graficamente migliroe e usabile, come le altre cose della pagina Oggi ancora vecchie. però penso che per ora possiamo tranquillamente eliminarla no?»

**Read as (Claude).** The «schermata di settaggio» is the form a pick in ⊕ still opens: the
entry sheet `/aggiungi/[kind]` (`EntrySheet`, peso, acqua, attività…) and the composer
`/aggiungi/pasto` (`Composer`, a cibo or a pasto). **Placed:** it is this change's task 5
(round 3 deletes `/aggiungi/pasto`, `/aggiungi/assunzione`, `/aggiungi/attivita`, the
composer) and PAT-60 «one tap logs with Annulla», built in round 2 (task 4, PAT-109); against
«Not in this change: sonno and pesata added in place (step 6)» — the peso's form is step 6's.
**Checked in the code:** the in-place edits exist once a voce is on the day
(`oggi/[[...day]]/actions.ts`: `setLineQuantity`, `setServings`, `setTime`, `setVoceNum`,
`setDrinkMl`), but a voce is created without a form only for acqua (`addWater`), an
assunzione (`logIntake`) and a previsto (`tickPlanned`). Deleting the forms alone, today,
leaves no way to log a peso or a new pasto. So the deletion goes with the one-tap log of
every kind: Q-178.

## 12. Round 2, planned 3 Dec — one add for every type, and is a refactor due first?
**His words (3 Dec, «go add round 2», with this pasted; verbatim, whole):** «Leggi tutto nel
backlog, o meglio, leggi tutti i file a cui il backlog ti rimanda che riguardano tutti i commenti e
i feedback che ho fatto a riguardo e pensa a come dovremmo fare dati tutti i cambiamenti che abbiamo
fatto fino ad ora. Considerando che deve essere un'interfaccia universale per tutti i tipi, valuta
se dobbiamo prima, anche a livello di codice o comunque generalizzare e astrarre meglio tutti i tipi
adesso che li abbiamo fatti singolarmente e praticamente tutti, credo. Fare un kit e quindi
generalizzare di più e astrarre meglio. Vedere cosa aggiustare magari di ognuno per poter uniformare
meglio tutto se ritieni necessario e utile. Se ritieni che vada fatto qualche refactoring per
uniformare meglio anche a livello di struttura, proprio di modularità, tutto questo, in modo poi da
poter creare questa interfaccia universale che si apre per aggiungere on place. Questo deve essere
veloce, istantaneo, senza attese.»
**Read as (Claude):** before drawing the add, check whether the code has one idea of «a thing you
can add» or one per type; make it one where it is not (rule 01), as a kit piece and core pieces, so
the add is one piece in every place; and the add must answer at once (no load, no page).

**Reading list (read 3 Dec):** this proposal whole; delta (PAT-109, PAT-10, PAT-60, PAT-99,
PAT-100, PAT-42, FD-64, FD-01, ACT-01…51); tasks 3–5; BACKLOG W-16, W-23, W-26, W-27, W-28, W-42,
Q-178 (a), Q-137; `design.md` 0–6, `kit.md`, `features.md`; ARCHITECTURE.md; code
`features/add/{AddHere,view,search}`, `aggiungi/add-data.ts` (head), `oggi/[[...day]]/actions.ts`
(the log actions), `core/verbs` (exports), `core/kinds/registry.ts`, `features/box/plan.ts`
(exports), `features/library/Library.tsx`, `[area]/elenco/shelves.tsx`, `DayDock.tsx` (head); his
30 Nov export (counted below). Not read: `visual.md`, `orca/attributes.md`, kit `Dock.tsx`,
`ListHead`, `SortChips` (before the kit piece, slice 3).

**Lines it rests on:** PAT-109 «one kit piece for every add… the same piece in the Elenco's head,
the dock open, a pasto's righe, a marca's confezioni, and the gym's row»; PAT-60 «One way, for
every type: a pick → the voce is on the rail at once… its own box open there»; PAT-99 «the dock is
the add, shut»; Q-178 (a) «the old forms deleted in round 2's PR, as each kind gets its one-tap
log»; features.md «a shape used a third time becomes a kit piece… Verbs go through `core/verbs`»;
CLAUDE.md «the kit is extracted from the app, never built speculatively».

**What the code has today (counted 3 Dec, not from memory):**
1. *The box is already one:* `planBox` (PAT-108) draws every thing's box on Oggi and in the
   Elenco. Nothing to do there.
2. *«A thing you can add» is read three ways:* the Elenco (`shelves.tsx`, 8 branches by shelf,
   four readers: `Library`, `RouteShelf`, `ShelfList`, pantry), the add (`readAdd`: its own
   targets, ranks and «Tutti i tipi»), the dock (`dock-row`, its own row). Three lists of the
   same things, each with its own rank.
3. *Logging is one action per type:* `addWater`, `logIntake`, `logSteps`, `tickPlanned`,
   `tripNow`, `saveActivity`, `newIntake`, plus two forms (`saveMeal` via the composer, `saveEntry`
   via `EntrySheet`) — 9 ways,
   none in `core/verbs`, so none has the verbs' undo.
4. *Search-and-add is copied 11 times:* `AddHere`, `Library`/`ShelfList` (`ListHead` +
   `MakeInPlace`), `MealIngredients`, `EntryRow` (a line added), `FoodSearch`, `Gym`,
   `BlockComposer`, `CycleComposer`, kit `KinRows`, `MergeSheet`, `Composer`.
5. *Type-key comparisons outside core:* 75 in `features/` and `app/` (grep `(type|kind|tab|shelf)
   === "`, tests left out; 23 of them in `lint-baseline.json`).
6. *Why it waits:* the add reads its rows only when opened (`acts.view` → `readAdd`, which loads
   7 days), shows a skeleton, then most rows are links to a page. Nothing in the app is drawn
   before the server answers (no optimistic update anywhere: grepped).
7. *His things (30 Nov export, live, top level):* 121 cibi, 19 pasti salvati, 9 schede, 5
   percorsi, 68 esercizi, plus the kinds (peso, sonno, acqua, passi…): about 170 to add from
   without the esercizi — small enough to come with the page and be searched on the phone.

**Plan (Claude's pick, Q-264 and Q-265):** not a refactor of every type (the box is already one),
but the three seams the add needs, each extracted from the copies above, each tested, no look
changed until slice 4:
- **S1 one list of things** (core): `readThings(owner, day)` — every thing that can be added or
  listed, with its type, glyph, area, uses in 30 days, the hours he logs it, its «Di solito»
  amount, preferito. The add, the dock and (next) the Elenco read it; `readAdd`'s targets and the
  dock's row go. Test: on PGlite the same rows as the Elenco's lists today.
- **S2 one verb `log`** (core/verbs, PAT-24): `log(thing, at, amount?)` → a voce, with the verbs'
  undo («Annulla»); how each type becomes a voce declared once in the registry (cibo → pasto of
  one riga; pasto salvato → its righe at «Di solito»; ingrediente presa a dosi → assunzione at its
  dose; percorso → tragitto; scheda → sessione started; acqua, passi, peso, sonno → the voce at
  his last value, its box open to change). The 9 actions above become callers or go. Tests cite
  PAT-60, ACT-01, ACT-08, ACT-09.
- **S3 the kit piece `AddTile`** (PAT-109), extracted from the 11 copies: shut a «+» tile; open a
  search tile, the type chips when more than one type can come, results as each type's own closed
  box sorted «Adesso», «+ Nuovo …» last; the gallery entry and its test. No caller swapped yet.
- **S4 instant** (Q-265): the things come with the page (no fetch on open, no skeleton); the
  search runs on the phone (`Find`); a pick draws the voce on the rail at once with its box open,
  the server writes behind it; a refusal takes it back with a toast. Measured: ms from tap to the
  voce drawn, before | after, on his 30 Nov locally.
- **Stop B, the look:** `AddTile` in Oggi (the day's head, an empty time), in a pasto's righe and
  in the dock open, photos on his 30 Nov at 390 · 360 · 320, before | after, the critic pass.
  His word, then:
- **S5** every copy swapped (Oggi, the Elenco's head, a pasto's righe, the dock; the gym and the
  plan's composers when their changes come: W-34, step 8); **S6** the forms deleted (Q-178 (a):
  `EntrySheet`, `Composer`, `/aggiungi/*`), `reads-baseline` and `lint-baseline` lowered.
- *Each type's own fix found on the way:* the assunzione's box still draws four macro bars at 0 g
  and its dose not first (task 3's «left»): the dose tile first, the bars gone; the type-key
  comparisons S1–S2 make needless are removed in the file they touch (baselines only shrink).

**S1 built, 3 Dec (his «yc» on Q-264 (a), Q-265 (a)):** `core/things` — `buildThings`, `rankNow`
(«Adesso»: preferiti, days within ± 90 min, days, name), `readUses` (a voce given to its item, its
one riga's cibo, or its kind, read from the registry). Tests `things.test.ts`,
`uses.db.test.ts`. Not wired yet (S4–S5). **Replayed on his 30 Nov export** (each voce of 2–29
Nov, ranked among all his things by the 28 days before it, at its minute; script
`replay-things.ts`, scratchpad): in the first 8 — peso 13/13, sonno 17/18, acqua 87/95,
assunzioni 41/50, sessioni 8/13, passi 5/9, pasti 70/132 (75/132 among cibi and pasti only),
tragitti 0/7 (two days, none before). A pasto is the weak one: the add opens with its search,
and at stop B the replay is shown again on the built add.

**S2a built, 3 Dec:** `core/things/log.ts` `logThing(key, day, minute, amount?)` — a kind
logged by itself (its last values, the amount on its main number: acqua, peso, passi), an
assunzione at its dose, a cibo alone as a pasto of one riga at his «Di solito»; the undo is the
verbs' trash (PAT-21). `addWater` and `logIntake` now call it (the dock's taps). Test
`log.db.test.ts` (PAT-60, ACT-01, ACT-08, ACT-09). Not seen on the phone yet. **Left for S2b:** a
pasto salvato (its righe at «Di solito»), a percorso (`tripNow`'s rule), a scheda (the gym's
start), a sonno (a span: last night's hours?), `logSteps`, `tickPlanned`; then the forms' callers.

**S2b, part 1, built 3 Dec:** `logThing` logs a pasto salvato (its righe at the amounts saved
with it, the amount typed = its porzioni; a saved stima its totals at confidence 0,60, FOOD-41)
and a percorso (`tripNow`'s rule moved into core: a tragitto from the spot's minute or ending
now; a run's percorso a corsa, TRAIN-37). `tripNow` now calls it. One change in behaviour: a
percorso on a day to come is refused (`future`), as every thing (before it was logged «fatto»).
Tests in `log.db.test.ts`.
**Changed 11 Dec (Q-438 (a), Q-440 (a); MOD-15):** a day to come is no longer refused — the
add's pick is saved previsto there (a scheda or an esercizio too, the gym not started; passi
not offered); the dock's taps stay for today and days gone. Whole under BACKLOG «Done» Q-440.

**S2b, part 2, built 3 Dec:** passi through the verb — a count that runs through the day is a
reading (the amount is the count now, never repeated from the last); a second one at the same
minute replaces it and answers `was` for «Annulla» (ACT-19, BD-40). `logSteps` calls it, its
own helper deleted. One change: a count of 0 is refused, as every amount ≤ 0. **Not in the verb,
by Claude (undo: write the other here):** a sonno stays refused — «Sonno and pesata added in
place» is step 6, «Not in this change» below; a scheda stays the gym's start until its redo
(W-34, his directions Q-259); `tickPlanned` ticks a voce that exists (a status, `changeStatus`),
not a thing logged. So S2 is done: 4 of the 9 actions call `logThing` (`addWater`,
`logIntake`, `tripNow`, `logSteps`); `tickPlanned` stays a status; `saveActivity`,
`newIntake` and the two forms (`saveMeal`, `saveEntry`) go when S5–S6 swap their callers.

**S3 built, 3 Dec:** kit `AddTile` (PAT-109), extracted, no new look: shut, the list head's own
dashed «+» square (`k-listhead`); open, `ListHead` itself (the search, «+» that makes what is
typed, «×» that shuts), the type chips in the `SortChips` band when more than one type can
come, then the caller's closed boxes in the caller's order («Adesso»), the best match first
when typed (`find.ts`'s `matchScore`), ten then «+10» (`List`). Pure part `addResults`; test
`add-tile.test.tsx`; gallery `#aggiungi-tile`, photos at 390 and 320 (CI). No kit.css change.
**Decided by Claude (cheap; undo: a «+ Nuovo …» box after the results in `AddTile`):** «+
Nuovo» sits in the head, not as «the last result» as PAT-109's line says — VIS-110 and rule 05
put no action at a list's end, and every list's head already makes there (W-21). To show at
stop B.

**S4a built, 3 Dec (Q-265 (a)), not pushed — waits on Q-266:** Oggi's page brings the things
(`oggi/add-things.ts` `readAddThings`, read with the dock: «the dock is the add, shut», PAT-99):
cibi, assunzioni, pasti salvati, percorsi and the kinds logged by themselves, each with its
closed box's line and 28 days of uses; the schede stay in «Allenati». `features/add/AddThings`
draws the kit `AddTile` over them, ranked «Adesso» on the phone (`rankNow`, the dock's pins as
preferiti), at the day's head (under the header, the «+» beside the date) and in each empty
time of the rail (ranked and logged at its minute). A pick is `logPick` → `logThing`; refused
(no value yet, a sonno) it opens the kind's form as before. `logThing` now writes a spot later
today as previsto (MOD-15). Deleted: `AddPanel`, `add-view.ts`, `ADD_ACTS` (no caller).
**Seen on his 30 Nov, local, 360:** opens in 120–131 ms with no read (dev server); first 8:
Acqua, three pasti salvati, Noci, Creatina, Caffè, Sonno; «acqua» picked: the day's acqua
1,8 → 2,3 L, «Annulla» → 1,8 (photos `LIFEOS/review/2026-12-03/add/`). **For stop B:** a
kind's row has no amount (its «Di solito»: to read with the things); «acqua» finds his
ingrediente «Acqua» too (his data). **Cost, paid (his «yc» on Q-266 (b)):** the week's targets
in one read instead of one per day (14 statements → 2), so /oggi 54 → 39 reads with the add's
things; his 30 Nov and 26 Nov: Oggi's text identical before | after (`text.mjs`).

**A kind's amount on its row, built 3 Dec (PAT-107):** a kind logged by itself says what one tap
logs again — its newest main number (acqua «250 ml», pesata «77 kg» on his 30 Nov, as his export's
last voci), joined in the uses read (`readUses` now reads to today; «Adesso» still counts only the
days before), so /oggi stays at 39 reads. Passi (a reading) and the spans (sonno) say none: a tap
never repeats them. Found: «peso» does not find «Pesata» (the search reads names only) — for stop B.

**S4b built, 3 Dec (Q-265 (a), PAT-60):** a pick draws its voce on the rail in the tap's frame
(`features/add/pending.tsx` `PendingVoci`, kept by Oggi's page, read by the add and the rail), at
its minute with its time, fatto up to now and previsto later (MOD-15); the server's row takes its
place when it comes, «Annulla» or a refusal takes it away. Not drawn ahead: the acqua (it folds
into the day's one acqua box; the dock's +250 already answers at once) and a kind with no number
yet (it may be refused). **Measured on his data, local, 360, today:** tap → voce on the rail,
Noci 618–712 ms before (5 runs: 712, 618, 656, 629, 644) → 66–71 ms after; Porridge Proteico
628–686 → 74–84 ms. Checked: one box at once, still one when the server's arrives, none after
«Annulla» (`twice.mjs`, `ms.mjs` in `LIFEOS/review/2026-12-03/add/`). Test `pending.test.ts`.
**For stop B (the look, his to see):** the box drawn ahead is the add row's own (the cibo's
glyph and colour, «15 g»), then the voce's (the pasto's, «99 kcal», voto 68) about 0,6 s later —
two looks for one voce (rule 07); and «×» on the add right after a pick drops its «Annulla» (the
toast lives in the add; from S4a). Not ahead: an empty day (no rail is drawn until the server's).

**Stop B shown, 3 Dec** (`LIFEOS/review/2026-12-03/stopB/index.html`; the add at the day's head
and in an empty time, before (main) | after, 390 · 360 · 320; the voce drawn at the tap). Fixed
before showing: «×» right after a pick dropped «Annulla» — the toast is now the page's
(`PendingVoci` `say`), checked shut | «Annulla» | the voce gone. His to answer: Q-269 (what a row
says, so the drawn box is the voce's), Q-270 (the «5 su 28 giorni» line gone), Q-271 («peso»
finds «Pesata»). Not in these photos, their own round after his word (design.md 3): `AddTile`
in a pasto's righe and in the dock open (S5).

**His «yc» on Q-269 (a), Q-270 (a), Q-271 (a), built 3 Dec** (delta «Stop B»): the rows say the
voce's kcal, the drawn box is the voce's, «peso» finds the pesata. Next: S5's round (the add in a
pasto's righe and in the dock open), drawn first as photos.

**S5's round, drawn 3 Dec** (`LIFEOS/review/2026-12-03/s5/index.html`; his 30 Nov, 390 · 360 · 320,
before | after): the kit `AddTile` in a pasto's righe (under «Aggiungi un ingrediente», in place of
`Find`: search, the type chips Ingredienti · Assunzioni, the cibi ranked «Adesso», a tap adds the
riga as before) and in the dock open (kit `Dock` `add`: a dashed «+» held at the strip's head,
VIS-110, the mirror of «Modifica»; the add opens above the strip, its own scroll at 60 dvh). The
cibi come with the page (the add's own rows, `dock-data.ts`), no read. Fixed before showing: the
dock's «+» had no frame (an empty `--kin`); the pasto's «+» did nothing (now the Elenco's cibi).
His to answer: Q-272 (inside a box, a result as the riga's row, not a box in a box — both drawn),
Q-273 (the head's «+» goes, Q-131 (a)). Left for the build: the pasto's results ranked for its own
minute, not the clock's. Then S6.
**His «yc» on Q-272 (a), Q-273 (a), 3 Dec, built:** the riga's row inside a pasto (as drawn), ranked
at the pasto's minute; the «+» beside the date deleted (`AddHere.tsx`), the dock's «+» the one door.
Seen on his 30 Nov (BACKLOG, with the undo). Next: S6, the forms deleted (Q-178 (a)).
**S5's rest, the Elenco's head, read 3 Dec (his «go add S5 rest»):** opened `Library.tsx`,
`ShelfList.tsx`, `MakeInPlace.tsx` against `AddTile.tsx` — the Elenco's heads are already kit
`ListHead` and `List`, the same head the add opens to; the rest is what a list needs (always open,
the sort band, a tap opens the box, `listRows`' filter, `MakeInPlace`'s checks). A swap by name
would give `AddTile` six knobs. Two looks differ: gaps 12 | 8 px, «nothing found» a tile | a line.
Nothing built: his to answer, Q-274 (BACKLOG). **His «yc» → Q-274 (a), built:** the add in the
Elenco's look (12 px, «nothing found» its tile and words); S5 done. Next: S6.

**S6, planned 3 Dec (his «go S6»): every door into the old forms, counted.** Reading list: Q-178
(a) and §11 (his 1 Dec words); PAT-60, PAT-100, rule 05; `logThing` (its refusals); grep of
`"/aggiungi` and `"/voce/` in `src` (tests left out), each caller opened. **The premise of Q-178 (a)
— «each kind gets its one-tap log» — holds for most doors, not all:**

| Door (file) | Opens | Replaced today? |
|---|---|---|
| «Registra» on a pasto salvato (`Library.tsx`, `recipe-extra.tsx`) | `/aggiungi/pasto` (Composer) | yes: `logThing`, toast «Annulla» (PAT-60) |
| A gap in a role not eaten yet, «+ Pranzo» (`DayView.tsx`) | `/aggiungi/pasto` | yes: the add at that minute, as a gap in an eaten role |
| A gap with no add (`DayView.tsx`) | `/aggiungi` | dead: Oggi always passes the add |
| A pasto the Piano plans (`block-items.ts` `LOG_FLOW.meal`) | `/aggiungi/pasto` | **no**: its row is a link; a tap that logs is a new look — Q-278 |
| Palestra's «‹ Aggiungi», a tracker's empty «Aggiungi», the gallery sample | `/aggiungi` | yes: back to Oggi / Oggi |
| Sonno, a kind with no value yet, a Piano block of a kind (`add-things.ts`, `block-items.ts`) | `/aggiungi/<kind>` (EntrySheet) | **no**: `logThing` refuses them — Q-275 |
| A voce changed from Andamento, Qualità, Soldi, the water row, «Modifica» (11 links) | `/voce/<id>` (EntrySheet, Composer, MovementForm) | **no**: Oggi opens no box by address — Q-276 |
| «+» in the add, the name typed (`AddThings.tsx` `makeHref`) | `/aggiungi` (CaptureSheet) | **no**: «+ Nuovo» in place (FD-92) not built — Q-277 |
| Soldi's spesa, Assunzioni's «+», attività | MovementForm, IntakeForm, ActivitySheet | not Q-178's forms: they stay |

**Plan:** **S6a now** (no new look; PAT-60 and stop B's add, both his): the «yes» rows rerouted.
`/aggiungi/pasto` and the food `Composer` stay while the Piano's row and `/voce/<id>` open them;
`EntrySheet` while sonno does. **S6b after Q-275…Q-278:** the rest deleted (keep
`aggiungi/pasto/meal-input.ts`: the pasto salvato's page imports it), then `reads-baseline` and
`lint-baseline` lowered.
**S6a built, 3 Dec:** «Registra» on a pasto salvato logs it now (`logNow` → `logThing`; the
Elenco's box says «Porridge Proteico · aggiunto · Annulla», its page goes to Oggi's `?fatto` toast);
every gap opens the add at its minute, its word still the meal not eaten («+ Spuntino»); Palestra's
«‹» and a tracker's empty «Aggiungi» go to Oggi. **Seen locally, 360:** Registra → Oggi 0 → 1
Porridge Proteico; again then «Annulla» → 1 → 1; 30 Nov's «+ Spuntino» opens the add, 10 rows, no
link to `/aggiungi` left on that day. Kit: `PlanAction`'s «log» icon allowed on a button (same look).
**His «yc» on Q-275…Q-278 (a), 3 Dec.** Q-276 (a) not built: its premise failed (Q-279) — the day box
changes numbers, time, righe and delete only; `/voce/<id>` is the only place for a pesata's yes/no,
a sonno's times, a spesa's shop, a drink's delete. Q-277, Q-278: a round of photos first.
**Q-277 round, 3 Dec (his «go Q-277 round»):** drawn on the real app (`review/2026-12-03/q277/`,
code kept as `scratch.diff`): `logStima` (one riga, no cibo, confidence 0.6, at the spot's minute),
`makeStima` wired to `AddTile`'s `onMake`; the new voce's box opens (pending `open`); a stima's
kcal, proteine, carboidrati, grassi are tiles typed in place (`setStimaNum`, slot `label`), the
kcal a field at once; with all four it is the pasto's box (`stimaWaits`), misure typed in place
(MealBox `save`). Before: «+» left for `/aggiungi`, the name lost. Asked: Q-280, Q-281.
**His «yc» 3 Dec: Q-277 built as drawn** (`core/entries/stima.ts` `setStimaNum`, `logStima`,
`stimaWaits` and the head read a stima through `typedEstimate`, no type-key compare; tests in
`log.db.test.ts`, `details.test.ts`). The build's photos at 320 equal the round's (0 px differ).
Q-280 (a), Q-281 (a) taken: drawn next as one round.
**Q-280 + Q-281 round, 3 Dec (his «go Q-280 round»):** kit `NutrientsData` macros and limits take
`unknown` (a ring «—», empty, unjudged; no limit tick; sale no mark); `mealL0` sets it when no riga
carries the field; a stima's riga reads «stima», its amount not typed (`review/2026-12-03/q280/`,
`scratch.diff`). Asked: Q-282 (a misura some righe lack).
**His «yc» 3 Dec: Q-280, Q-281 built as drawn** (0 px from the round at 320; tests in `macro-rings.test.ts`,
`nutrients.test.ts`, `details.test.ts`). Q-282 (a) taken: drawn next as its own round.
**Q-282 round, 3 Dec (his «go»):** kit macros and limits take `atLeast` (a floor: «≥ n g», judged
only once it reaches its zone, a limit once over); `mealL0` sets it when some righe lack the field
(`review/2026-12-03/q282/`, `scratch.diff`). The twin in the micros' sky asked as Q-283.
**His «yc» 3 Dec: Q-282 built as drawn** (0 px from the round at 320; tests in `macro-rings.test.ts`,
`nutrient-rows.test.ts`, `nutrients.test.ts`). Q-283 (a) taken: drawn next as its own round.
**Q-283 round, 3 Dec (his «go Q-283 round»):** kit micro items take `atLeast` (the label's amount
«≥», once per row; judged on the day only once met); `mealMicros` sets it when a riga's cibo does not
carry the micro (`review/2026-12-03/q283/`, `scratch.diff`). **His «yc»: built** (0 px from the round;
62 of his 344 pasti with micros get a floor).
**Q-278 round, 3 Dec (his «go Q-278 round»): not drawn, its premise failed** (Q-284). His export
has 3 blocchi, all schede: 0 Piano pasto rows. On today a pasto blocco is already a previsto voce
with its tick (`writeDayPlan`), but a saved estimate; on a day to come a tick cannot log (`future`).
**His «yc» on Q-284 (a), built:** no tick; the row opens its pasto salvato's page, `LOG_FLOW.meal` gone. Next: S6b.
**S6b, planned 3 Dec (his «go S6b»).** Read: Q-279 (a); `kindRegistry().all` printed (each kind's
fields); `setEntryNum` (the box takes number, integer, scale only), `EntrySheet` (it also edits the
note); his export (14 of 833 voci have a note; 0 voci of his own kinds); grep of `"/aggiungi`,
`"/voce/` and the importers of each file under `aggiungi/`. **Found:** (1) Q-279 (a) moves almost
nothing: only measurements, stock_count, nap, chore, journal have no field the box cannot change,
and every voce has a note no box changes (a journal *is* its note); his data has 2 journal voci and
none of the rest — asked as Q-285, nothing built for `?apri=`. (2) The old Aggiungi page (`/aggiungi`,
`CaptureSheet`, intercepted over every page by `@capture`) has no door left but the back links of the
forms that stay and the gallery's sample: `AddThings`' fallback to it is dead (the dock always gives
`make`, `ADD_PICK`). Each thing it offers has another door: a pasto, a cibo, an assunzione, water,
a kind (the dock's add; a refused kind its `/aggiungi/<kind>`), a sessione (Palestra), a spesa
(Soldi «+ Spesa»), a new cibo or esercizio (the Elenco's «+»), a previsto (its box's tick).
**Plan, slice S6b-1 (no new look; Q-178 (a)):** delete `aggiungi/page.tsx`, its `loading.tsx`,
`add-data.ts`, `rank-actions.ts`, the `@capture` slot, `features/add` `CaptureSheet`, `view`,
`search`, `rank` and their tests; the forms' «‹» go to Oggi's day; the gallery sample to Oggi;
`ui-check` drops `/aggiungi`. Kept: `/aggiungi/<kind>` (Q-275 (a)), `/aggiungi/pasto` and the food
`Composer` (the voce page opens a meal there, Q-279), the assunzione, attività and spesa forms.
**S6b-1 built, 3 Dec:** the old page, its slot and its pieces deleted (13 files); the forms' «‹» say
«Oggi» and go to the day; `ui-check` drops `/aggiungi` and its two tasks (pasto, peso: both now the
dock's); `lint-baseline` −11 (no-type-key-compare 10, no-raw-form 1); an old `/aggiungi?giorno=` address
goes to that day (a 6-line redirect). **Seen locally, 360:** Oggi as before; `/aggiungi?giorno=2026-11-30`
→ `/oggi/2026-11-30`; assunzione, attività, spesa, pasto, sonno each go back to the day (clicked once).
Found on the push (20:07): `createEntry` judged a voce's state by the real clock, not the verb's
`now`; `log.db.test.ts` failed after 20:00 Rome. Fixed: it takes the caller's `now` (production unchanged).
**His «yc» on Q-285 (a):** no `?apri=`; `/voce/<id>`, `/aggiungi/pasto` and `/aggiungi/<kind>` wait for
step 6. S6 is done as far as this change goes. Waiting: Q-285. Then: the forms left go in step 6.

**Taps (his most added, proposal §2):** a pasto salvato today 3 taps and 2 page loads → «+», the
pasto: 2 taps, 0 loads, its box open to change (66 of 110 were changed); an assunzione and the
water stay 1 tap (dock); a peso today opens the form page → «+», «Peso», the box open on its
last value: 2 taps and the number. To count again on the build (stop B).

## Decided by Claude (cheap; undo by writing the other under the line)
- 1 Dec, slice 3b (his «hai buttato le cose dei round?»): the esercizio's box built as round 17
  and Q-160 (a) — the dashed line «di solito» (my «previsto» withdrawn), the fact tiles folded.
- 1 Dec, slice 3: Volume has no 10–20 band on the esercizio's chart — 10–20 is a muscle's
  weekly sets (TR-25), one esercizio's 3–6 would always read «low». Undo: draw the band.
- 1 Dec, slice 3: each line of the time chart is scaled on all its 90 days, not on the window
  (two points scaled alone are a full diagonal each, one hid the other). Undo: `Trend.tsx`.
- The change's name and branch: `2026-11-29-add`, `add`. Undo: rename.
- The standards (§2 of the page) are from memory, said so on the page; not searched again.
- The page shows existing photos (movimento's) for the approved pieces, no new build
  (the skill: a study first, never a build before his word).
- Three rounds after stop A (tasks.md): the model, the add and the dock, the new things
  and the deletes.

## Not in this change
Sonno and pesata added in place (step 6) · the day's instrument and the lane (step 7) ·
ritmi, giornate tipo, Legs (step 8) · W-25 (a voto in its best context, step 7) · W-31.

## Stop
- **Stop A (now):** his word on Q-129…Q-136, on the page
  `LIFEOS/review/2026-11-29/add/index.html`.
- **Stop B:** the add and the dock on the real app, photos before | after at 390 · 360 ·
  320, the critic pass; the scripts on his data as dry runs, each started by him.
