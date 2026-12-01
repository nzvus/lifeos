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
