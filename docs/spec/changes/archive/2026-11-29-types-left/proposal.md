# The types left — proposal

**Zoom:** Z4 (objects: the rows of `orca/attributes` each box line stands on) → Z3 (one
sentence added to PAT-108: what a voce's box is when its type gives no plan). No Z2: the
model is «one model»'s (MOD-62, MOD-64). No new look: every piece named below exists.
**ORCA cells:** 11 new rows proposed (ATT-146…156), 3 changed (ATT-114, ATT-118, ATT-120),
1 re-keyed (ATT-28); the table is §3. Written into `orca/` only after his word (stop A).
**Premises checked:** §6.

## Why (the user's words)
- **29 Nov (verbatim, a new chat, nothing asked before it):** «yc». **Read as:** no question
  was open (Q-59 (a) is taken; the inbox is empty; PR #410 is his to merge), so it is «go on
  with the next step»: BACKLOG «Ready» 3, up to stop A. The handoff of 28 Nov keeps stop A
  his: «his word, not "yc" alone: a new type on the box is a sight he has not seen».
- **29 Nov, later (verbatim, a new chat, Q-77…Q-80 open with Claude's pick first):** «yc».
  **Read as:** (a) on all four — his rule: «`yc` = take every recommendation, do the work, and
  log each decision with its reason and how to undo it». What it does **not** give: the
  sights. Q-79 (a) and Q-80 (a) are built on the branch and shown at stop B as photos; nothing
  he has not seen is called approved (design.md 3). See «Stop A answered» below.
- **29 Nov, a third time (verbatim, a new chat, round 2 parked half built, no question
  open):** «yc». **Read as:** go on with the next step by Claude's pick — finish round 2 up
  to stop B. Not covered by it (his rule: «never covers… a remote resource»): deleting the
  remote branch `q30-rail-fold` — still his word.
- **29 Nov, on round 2's report and its five weak points (verbatim):** «si, quei weak point
  dovresti risolverli, come? sono sintomo di qualcosa di piu grande? il punto comunque è,
  spero che tutte queste aggiunte, tutti questi tipi, non vadano ancora avanti con le vecchie
  pagine di aggiunta, come anche la modifica dei valori settati. e il loro utilizzo? nelle
  statistiche e negli aggregati di contesto? tutti questi ragionamenti li hai fatti? i
  ragionamenti sulle attività, i tragitti, i consumi, i "segnali" o come li avevamo chiamati.
  elimina quei branches comunque. per il resto yc».
- **27 Nov (five-places §354):** «ti ricordi il nostro obiettivo principale qual era? abbiamo
  costruito un framework sull'astrazione» — an attribute with no ORCA row has no instrument,
  so it falls back to a sentence.
- **24 Nov (§249):** «uniform the tiles' design and behaviour to every type and to the pages
  — abstract, starting from what was built for pasti and ingredienti.» Not type by type.
- **24 Nov (§251):** «niente più testo libero, la parola chiave è TILEIFICATION».
- **27 Nov (§369):** «prendi gli stili che usiamo tuttora per le tile che ti ho confermato e
  copia da lì».
- **27 Nov (§372):** «È fondamentale guardare più a fondo le tabelle che ti ho già confermato
  e iniziare da quelle.»
- **27 Nov (W-13, 17 photos):** «le cose più evidenti che sono deprecate… non sono conformi
  agli standard funzionali e di design (come la tileification) imposti».

## Plan (29 Nov) — the reading list, what it rests on, the stop

**Read whole:** global and root `CLAUDE.md`; `.claude/rules/spec.md`, `kit.md`, `design.md`,
`features.md`; the `change` skill; `archive/2026-11-14-five-places/distill.md` (549 lines);
BACKLOG «Needs your answer», «Ready» 1–6, the map T1–T5, W-12, W-13, W-14, W-16, W-17, W-18,
Q-59; `patterns.md` PAT-101…108; `visual.md` VIS-100…103, VIS-111; `model.md` §1, MOD-50…64;
`orca/README.md`, `objects.md` (79 rows), `attributes.md` (138 rows);
`features/box/plan.ts`, `box-baseline.json`, `core/engines/view/box.ts`,
`features/day/EntryRow.tsx`, `details.ts`; `archive/2026-11-28-kit-shell/proposal.md` §2,
«Q-75», «Q-75 built», «Not in this change»; his export `lifeos-2026-11-27.json` (09:00).
**Read in part:** `exercise-box.tsx` (l. 40–90, 240–290), `domains/training.md` §1,
`domains/body.md` (headings, BD-40…44, BD-70), `oggi/day-page.tsx` (l. 388–425),
kit `Andamento.tsx` (its data shape). **Not read:** `domains/plan.md`, `Library.tsx`'s scheda
and percorso rows, the gym's screens — read before the round that touches them (§5).

**The lines it rests on:**
- distill «What stands» rule 1: «Abstract first… Never one card, one page or one type first»;
  rule 7: «One anatomy for every Box; a thing's box is the same in every place»; rule 10:
  «Copy the look of the approved pieces».
- distill §273–§280: «the dose's grammar for a voce's box — shut, one line: drawing · name ·
  a value tile that *is* the instrument; open, the same line and the fill grown below as its
  Andamento, nothing repeated, one tight actions row. Built so for assunzione, acqua, pesata,
  sonno.»
- distill §251, §254 (Q-35): «voto for ingrediente and pasto · andamento for assunzione,
  acqua, passi · both for sessione, esercizio, pesata, sonno.»
- distill §307: «a history reference shows his usual range only from four data points».
- distill §311: «every tile that shows a stored value is edited where it is; computed values
  are never edited».
- PAT-108: «WHEN a line of that list is not a level-1 row of the type drawn with its
  instrument THEN it is in `box-baseline.json`, which only shrinks»; «two holes still take a
  drawing… the day's third box… waits for group 3».
- `box.ts` head: «A type with no rows in the table (no data of his yet, PRD-02) has an empty
  plan: icon and name closed, its fields as rows when open (PAT-30, PAT-13)».
- design.md: «PRD-02: a domain without data gets no new structure».
- kit-shell §2: «The 11 "scale · flag · note" rows have none [approved piece]: they stay as
  they are drawn today (a `FactRow` tile with its word)».

## 1. What is there today (counted 29 Nov)

**His voci, 775** (top level, not deleted): pasto 362 · acqua 100 · assunzione 95 · passi 50
· sessione 49 · sonno 47 · pesata 38 · come stai 19 · tragitto 7 · cucinato 4 · diario 2 ·
uscita/entrata 2. **Through the door (`planBox`): 691 (89,2 %)** — pasto, acqua, assunzione,
sessione, sonno, pesata. **The day's third box (old `Box` + `EntryDetails`): 84 (10,8 %)** —
passi 50, come stai 19, tragitto 7, cucinato 4, diario 2, uscita/entrata 2.

**What the third box draws that the rules forbid:** `EntryDetails`' `foot` is one free
sentence («da una scheda · stima (affidabilità 80 %) · previsto · nota»): OBJ-79's five rows
(ATT-140…144) as text, against VIS-111; its `lines` write «Orario 07:10–07:40» though the
rail says the time (rule 3); a tap on its name leaves the day for `/voce/<id>`, an old page
(rule 5; Q-59's deletes wait for exactly this).

**The 41 baseline lines** are not 41 questions. Sorted by cause they are nine (§2).

**Fields his data never filled** (0 of 775 voci): sessione `intensity`, `kcalEstimate`,
`muscleGroups`, `rpe`; sonno `bedAt`, `wakeAt`; pesata `bodyFatPct`, `hipCm`, `neckCm`,
`abdomenCm`. Ten baseline lines come from these alone. «misure» alone (OBJ-11): 0 voci.

**Catalog objects with a box on the door:** ingrediente 148, marca 92, esercizio 70, pasto
salvato 27, scheda 9. **Without:** percorso 5, ciclo 6 (5 archived), ritmo 3; obiettivo 9
(a reference, on an obsolete page).

## 2. The 41 lines by cause — nine rules, not 41 rows

| # | Rule (one for every type) | Lines | Leaves the baseline |
|---|---|---|---|
| R1 | A stored field his data never filled gets no row (PRD-02); filled one day, it is a `FactRow` tile edited in place (PAT-13, `box.ts`'s own rule). | 10: sessione ×4, sonno ×2, pesata ×4 | by rule, no pixel |
| R2 | A value whose tile **grows** (the dose's grammar, §273) is drawn open by its `Andamento` panel: the same row over time, not a second row. | 3: `weigh_in.weightKg`, `sleep.hours`, `intake.compound` | by rule, no pixel |
| R3 | A row that names several fields covers each of them. ATT-28 «condizioni (a digiuno · dopo il bagno · dopo l'allenamento)» is three fields, keyed on one. | 2: `weigh_in.afterToilet`, `afterTraining` | re-keyed, no pixel |
| R4 | **Members are things** (§361): a row of member tiles — a pick, the kin, drinks, packs, a cube — draws a composition row. Five rows are missing (ATT-146…150); ATT-111's cells are the esercizio's sessions row. | 8: `exercise.uses`, `exercise.cube`, `recipe.kin`, `water.drinks`, `food.packs`, `product.pack`, `packprice`, `packvalue` | new rows, no pixel |
| R5 | An action is not an attribute: a band that acts (the barcode) is checked against `orca/actions.md`. | 1: `food.code` | by rule, no pixel |
| R6 | The same idea has the same row on the sibling type (MOD-58: «the same idea asks the same question»). Five rows are missing (ATT-151…155). | 5: `product.group`, `product.usual`, `recipe.servings`, `recipe.context`, `intake.cost` | new rows, no pixel |
| R7 | A stored level-0 value is edited on its tile in the open box; shut it is its icon (§332), so nothing shows twice. | 1: `food.group` | by rule, no pixel |
| R8 | Where a row's instrument disagrees with his own words, his words win and the row changes: «€/kg a plain field» (§221) → ATT-118, ATT-120 a number; a record is a fact, its reach is the cube's notch (PAT-106) → ATT-114 a number. | 3: `food.price`, `product.price`, `exercise.record` | rows changed, no pixel |
| R9 | The row is right and the drawing is not: these need a **sight** and stay in the baseline until stop B. Zuccheri · saturi · sale per 100 as misure cells with their fascia (new row ATT-156, as ATT-07); the vita as a cut of the pesata's panel (ATT-29); the esercizio's andamento on the cube's «Nel tempo» (ATT-43). | 8: `food` ×3, `product` ×3, `weigh_in.waistCm`, `exercise.e1rm` | after photos |

10 + 3 + 2 + 8 + 1 + 5 + 1 + 3 + 8 = **41**. **33 leave with no pixel changed** (proved as
in kit-shell: every box byte-equal before and after); **8 wait for a sight**.

## 3. The ORCA rows proposed (written after his word)

| ID | Object | Attribute | Reading → question → instrument | Level | Why |
|---|---|---|---|---|---|
| ATT-146 | OBJ-27 esercizio | serie della sessione scelta | composition → composition → parts | 1 | R4; the cube (PAT-106), 37 sessions on one esercizio in the app |
| ATT-147 | OBJ-25 pasto salvato | genitori · figli | composition → composition → parts | 1 | R4; MOD-23, PAT-103 |
| ATT-148 | OBJ-03 acqua | bevute del giorno | composition → composition → parts | 1 | R4; §273–§280 «each drink a tile»; 100 |
| ATT-149 | OBJ-22 ingrediente | confezioni (della marca scelta) | composition → composition → parts | 1 | R4; §317; 91 formati |
| ATT-150 | OBJ-23 marca | confezioni | composition → composition → parts | 1 | R4; as ATT-149 |
| ATT-151 | OBJ-23 marca | gruppo | presence → name → word | 0 | R6; as ATT-37 |
| ATT-152 | OBJ-23 marca | di solito | amount → name → word | 1 | R6; as ATT-117 |
| ATT-153 | OBJ-25 pasto salvato | porzioni | amount → name → word | 1 | R6; as ATT-08 |
| ATT-154 | OBJ-25 pasto salvato | ruolo · piatto · nota | category → name → word | 1 | R6; 19 · 12 · 1 of 27 |
| ATT-155 | OBJ-02 assunzione | costo | amount → name → word | 1 | R6; FD-80; a number, as R8 reads a price |
| ATT-156 | OBJ-22, OBJ-23 | limiti per 100 (zuccheri · saturi · sale) | amount → reach → bar, fascia | 1 | R9; as ATT-07; his §217–§221 |

Changed: **ATT-118**, **ATT-120** (prezzo €/kg) reach · bar → name · word; **ATT-114**
(record) reach · bar → name · word, reference «record» kept. Re-keyed: **ATT-28** on the
three condition fields. No row removed.

## 4. The day's third box — every voce through the door (one rule, no type code)

**Proposed sentence for PAT-108:** a voce whose type hands no list of its own gets the dose's
grammar from its rows: **shut** — drawing · name · its level-0 value tile; **open** — the
same line; that value's `Andamento` panel **when his data has four or more of it** (§307),
the panel picked by the row's question (reach by day → `strip`, as water's week; trend →
`ground`, as peso); its other stored fields as `FactRow` tiles, edited in place; OBJ-79's
five as tiles (stato = the tick in the actions row; nota = `InfoTile`; stima · origine ·
contesto = a tile each, shown only when it says something); one actions row. No `foot`
sentence, no «Orario» line, no link to `/voce/<id>`.

What that gives on his data, with no code per type:

| Voce | His data | Shut | Open (pieces that exist) |
|---|---|---|---|
| passi | 50 days, one reading a day, 44 untimed; a goal «at least» | passi tile | `strip`: the week against his goal (as ATT-108 for water) · livello 28, minuti a piedi 8, in piedi 1 as tiles |
| come stai | 19, three scales each | umore tile | `ground`: umore over his own 28-day band (ATT-34); energia · stress as tiles; momento 1 |
| tragitto | 7, all from a percorso | km tile | no panel (7 on 5 percorsi: none has four); modo · a piedi as tiles; its percorso a link tile (PAT-104) |
| cucinato | 4 | porzioni tile | its righe as the members' table, read only; no panel |
| diario | 2 | — | its nota as `InfoTile` |
| uscita/entrata | 2 | — | its fields as tiles (product.md §4: money «not now») |

New rows this needs: one, for passi's week (as ATT-108) — numbered at stop A if (a) is taken.
The branch `<Box>` + `<EntryDetails>` of `EntryRow.tsx` and the kit's `EntryDetails` are then
deleted (git undoes it; logged). It **is** a new sight for 84 voci → stop B: photos of the
whole box, before | after, at 320 (`verify` step 6).

## 5. What this change is, and what comes after it (Q-77)

BACKLOG «Ready» 3 names five things. Only the first two are «the box»:
1. the 41 lines (§2, §3) — **this change, round 1**;
2. the day's third box (§4), then the same for the Elenco's percorso · ciclo · ritmo and the
   members of a sessione and a scheda as link tiles (Q-76's rest) — **this change, round 2**;
3. the gym mode rebuilt from the cube (§287) — a place (OBJ-77), redone whole: **its own
   change**, next;
4. passi in increments on the rail and the lanes (§296 (b), MOD-63, T4 «after T1») — a
   model change (today: one reading a day, BD-40): **its own change**;
5. assunzioni → pasti salvati (OBJ-26 ✗) — a data migration: **its own change and PR**.

## 6. Premises checked (29 Nov)
- **«41 lines»**: `box-baseline.json` counted, 41; each read against `BOX_PLAN` and `HANDS`.
- **«the third box holds passi, come stai, tragitto, cucinato…»**: `EntryRow.tsx` l. 393–406
  — reached when a voce has no `l0`, `grown` or `cube`; `day-page.tsx` l. 388–392 builds
  `grown` only for assunzione, pesata, sonno, sessione (water has its own row).
- **Counts**: on `lifeos-2026-11-27.json` (exported 09:00 — the newest; the «(1)» file is
  06:01 and 10 voci shorter), by `LIFEOS/review/2026-11-29/types-left/count.py`, top-level and not deleted. `orca/objects`' Data
  column (pasto 315, sessione 45) is older than both: refreshed with the rows.
- **«ten fields never filled»**: 0 `entry_values` for each of the ten on the same export.
- **The pieces exist**: kit `Andamento` panels `strip` · `ground` · `tank` · `glasses` ·
  `threads` · `facts`; `FactRow`; `InfoTile`; `PlanBox` takes `facts` with no instrument
  (the esercizio's box does it today).
- **Not built already**: no `grown` builder for passi or come stai (`grep Grown src`: water,
  weigh, sleep, session, the dose). No text or multi-choice tile in the kit (R-311).
- **New words**: none — every word above is in `product.md` §3 or an ORCA row.

## 7. Conflicts between his older and newer words
1. **The order by type** (§199–§201: «sonno, pesata, acqua → sessione, esercizio → the
   rest») against **«not type by type»** (§249) and rule 1. Taken: the newer — the lines are
   settled by cause (§2); an order exists only among the sights of stop B.
2. **ATT-118 «prezzo: reach, a bar»** (Claude's sweep of 27 Nov, taken by «yc») against his
   own **«€/kg a plain field»** (§221). Taken: his words (R8).
3. **«Every type as a box»** (H5: ciclo, ritmo, obiettivo, misure) against **PRD-02**.
   Taken: the rule of §4 gives each a box from its rows; no type gets work of its own
   without data (misure 0, diario 2, uscita 2).
4. **«scale · flag · note have no approved piece»** (kit-shell §2) against **VIS-111**.
   Q-80.
5. **«Passi and tragitti unified as pesate and misure», steps in increments** (§296)
   against **BD-40** (one reading a day; his 50 days hold one each). Not here: change 4 of §5.

## Questions for stop A (each: Claude's pick first)

- **Q-77 — what this change holds.** (a) **recommended**: rounds 1 and 2 of §5 — the box of
  every type on the one door; the gym mode, steps on the rail and the assunzione migration
  are three changes after it, in that order. (b) all five in one change: one PR open for
  weeks. (c) the gym mode first (49 sessioni, what he uses most), the boxes after.
- **Q-78 — the nine rules and the rows of §3.** (a) **recommended**: all as written; 33
  lines leave the baseline with every box byte-equal. (b) R1–R7 only: no row of the 27 Nov
  sweep changes, the two prices and the record stay in the baseline. (c) row by row with him.
- **Q-79 — the day's third box.** (a) **recommended**: §4's one rule, shown at stop B as
  whole boxes before | after. (b) the same without the panels: plumbing only, passi and come
  stai get no andamento. (c) a design per type.
- **Q-80 — scale · flag · note.** (a) **recommended**: no new mark — a scale is a `FactRow`
  number tile («4/5»), a flag a tile shown only when true, a note the `InfoTile`; held, each
  is edited in place; the kit gains a text field and a many-choice drop-down in `FactRow`
  (R-311: Muscoli, Guida, his 48 esercizio notes), in the gallery first. (b) leave them as
  drawn until the gym change.

## Stop A answered (29 Nov, his «yc») and round 1 built

- **Q-77 (a):** this change is rounds 1 and 2; the gym mode, steps on the rail and the
  assunzione migration are three changes after it, in that order. Undo: reopen Q-77.
- **Q-78 (a):** the nine rules and the rows as written. Undo: revert the round-1 commit.
- **Q-79 (a), Q-80 (a):** built next (tasks 4–6), shown at stop B before they count.

**Round 1, what was built** (`features/box/plan.ts` `odd`, `DRAWS`, `ACTS`, `UNDER`;
`core/engines/view/box.ts`; `orca/attributes.md`):
- The baseline went **41 → 8**; the eight are R9's (limiti per 100 ×6, the vita, the e1RM),
  pinned by name in `plan.test.ts`. Each rule has a test that also says what it does not cover.
- **Decided by Claude while building** (each: the screen unchanged; undo = the same commit):
  1. **ATT-156 is two rows**, ATT-156 (ingrediente) and **ATT-157** (marca): the table holds
     one object per row (`box.test.ts` reads it so). §3 said one row for two objects.
  2. **ATT-28 names its three fields in the Field cell**, with `, ` (README: «several with
     `, `»); the two tests that read the table split it. Not a map in code: the table says it.
  3. **A marca's `pack` · `packprice` · `packvalue` are one member tile of ATT-150**
     («confezioni: grandezza · prezzo · valore»), by a small map in `plan.ts` (`UNDER`); the
     box's code is not touched.
  4. **R5: the cibo's barcode is ACT-30** («log» a marca «inside its ingrediente's card»): it
     is what the band does (`brand.fromCode`). No new action row.
  5. **R1 in code is «a voce's stored field with no row, drawn as a tile»**. The code cannot
     know his data is empty; the day one of the ten holds data it gets its ORCA row (Define).
  6. **ATT-151 (the marca's gruppo) has no field**: it is saved on the ingrediente (Q-51 (a)).
     R7 in code is «a level-0 word drawn as a tile in the open box».
  7. `orca/objects`: counts refreshed on his 27 Nov export (pasto 362, serie 1.125 of voci
     not deleted — the old 1013 was an older export).
- **Proof that no pixel moved:** `planBox` gives back what it is handed; the plan only orders
  the doors, and the one type whose doors gained rows (the Elenco's pasto: porzioni, then
  ruolo · piatto · nota) is handed them in that order (`box/meal.ts`). Checked on the screen
  with kit-shell's `door.mjs` (`LIFEOS/review/2026-11-29/types-left/door-run.sh`): 24 open
  boxes at 320 — Oggi of 28 and 30 Oct, 10 and 12 Nov, the Elenco's cibo, marca, pasto,
  esercizio, scheda — **byte-equal** before and after. Not on the screen: a pesata's and a
  night's box (none in the local data); their slot tag alone changed, and `planBox` drops it.

## Round 2 — plan (29 Nov, after stop A)

**Read whole:** `features/day/EntryRow.tsx`, `details.ts`, `present.ts` (`meta`),
`session-grown.ts`; kit `Andamento.tsx` (the panels' data), `FactRow.tsx`, `InfoTile.tsx`,
`PlanBox.tsx` (`PlanBand`, `PlanInstrument`, `PlanAction`); `.claude/rules/kit.md`,
`features.md`, `design.md`; distill §273–§280, §296, §307, §311. **In part:**
`oggi/day-page.tsx` l. 165–440 (what it loads, `row`), `score.ts` l. 112–125, 494–652
(`waterGrown`, `weighGrown`).

**The lines it rests on:** §273–§280 «shut, one line: drawing · name · a value tile that *is*
the instrument; open, the same line and the fill grown below as its Andamento, nothing
repeated, one tight actions row»; §307 «only from four data points»; §311 «every tile that
shows a stored value is edited where it is»; VIS-111 «every fact a kit tile»; rule 3 «a channel
never repeats another»; rule 7 «one anatomy for every Box».

**What was found:** `EntryRow`'s second branch (the assunzione's) is already §4's box — an
instrument when there is one, the fields as `FactRow` tiles, one actions row with the tick.
So round 2 is **one branch less**, not a new one:
1. Every voce that is not a pasto goes through that branch; `<Box>` + `<EntryDetails>` go.
2. `hands` gives every voce its fields as tiles and what every voce has (OBJ-79): `note` an
   `InfoTile` band, `estimate` · `origin` tiles shown only when they say something. `details`
   hands these three apart, not as one sentence; the «Orario» line goes (the rail says it).
   A type the registry does not hold (his own tracker) is checked as the bare voce.
3. Two grown builders, the only code that knows a type (as `weighGrown`, `sleepGrown`):
   passi — the last 28 days as a `strip`, a day green at his goal and amber under it, no
   threshold invented; come stai — umore as a `ground` over 28 days, his own mean the band
   (ATT-34 «mean»). Each only from four readings in those 28 days; tragitto, cucinato, diario,
   uscita get no panel (7 · 4 · 2 · 2: PRD-02).
4. ~~New row for passi's 28 days~~ — not needed: the strip is ATT-25 grown (R2, «the same
   row over time, not a second row»). **ATT-158** is the cucinato's costo (OBJ-04, as
   ATT-155): the one tile on the door that had no row.

**Weighed:** (a) the above; (b) the same with **one** builder for every type and no type named: the voce's first
level-0 row that names a stored number is its value; the row's question picks the panel
(reach → the 28 days against the goal whose source is the type; trend → the line over his
own mean); a reach with no goal, or under four readings, gives none. On his data that is
exactly §4's table (passi a strip, come stai a line, tragitto none: no goal on km). (c) a
design per type — against rule 1. **Taken: (b)** — rule 1 «one engine, never one type
first», and `features.md` «no comparison with a type key». Point 3 above is then one
builder, not two.

## Round 2 built (29 Nov, his third «yc») — what stop B shows

**Built** (`features/day/EntryRow.tsx`, `details.ts`, `voce-grown.ts`, `features/box/plan.ts`
`hands` · `rowGrown` · `voceType`, `oggi/day-page.tsx` `row`): every voce of the day goes
through `planBox`; the old `<Box>` + `<EntryDetails>` branch and the kit's `EntryDetails` are
deleted (undo: revert the round-2 commit). No voce leaves the day for `/voce/<id>` any more.

**Checked on his data** (the local copy of his export: passi 50, come stai 19, tragitto 7,
cucinato 4, diario 2, uscita 2 — every type opened on 26 Nov, 25 Oct, 5 Nov, 6 Oct, 7 Oct,
4 Oct; `LIFEOS/review/2026-11-29/types-left/third/`, sheets `pair-<type>.png`, before | after
at 320): no page error, the layout and conformity checks green at 390 and 320.

| Voce | Before | After |
|---|---|---|
| passi | a tap left the day; open: «Livello», «importato», ≈ kcal | the value tile filled to his goal; open: 28 days lit by goal, media, «14 su 16 giorni feriali all’obiettivo» |
| come stai | a sentence and three tiles saying the same, «importato» | «5/5» on the head; open: the 28 days' line over his mean, «+1,7», energia · stress |
| tragitto | «Mode mixed», «Distance km», «Walking m», «Orario» | «Modo misto», «A piedi 750 m» |
| cucinato | «Portions», every riga as a line | «Porzioni», costo, its righe behind «Ingredienti» |
| diario · uscita | the nota twice, «importato» | the nota once |

**Decided by Claude while building** (each: undo = the same commit):
1. **A weekday goal judges its own days only.** His passi goal is «almeno 8.000, nei giorni
   feriali»: a Saturday is never amber and is not counted («11 su 17 giorni feriali»), as
   Andamento already does (`progress/steps.ts`). On a Saturday the panel says «Obiettivo
   8.000 · nei giorni feriali», not «Ne mancano».
2. ~~The grown value is never also a tile~~ — changed the same day (round 2b below): open,
   the head's own number is also its tile, because that is where he changes it. Found on the
   screen first: a come stai crashed the day («hands mood as tile»); the door now admits it.
3. **A come stai's head says «5/5»**, its panel how far from his mean: nothing twice.
4. **«importato» is no longer shown** (51 of his 84 old third-box voci; `details.ts`
   `ORIGIN_SAYS`): it says how v1's data arrived, nothing about the voce. Origins that say
   something («dal timer», «da una scheda», «calcolato»…) are a tile.
5. **The baseline went 8 → 11**: `steps.onFeetH`, `steps.walkingMin`, `trip.walkingM` are
   «reach» rows drawn as plain tiles. They were drawn so before; the old third box was never
   measured, so they are seen now, not made now (as a new place seeded in the conformity
   baseline). They leave with a sight, as R9's eight.
6. **Words** `Modo`, `A piedi`, `Porzioni` for three tiles that read in English
   (`day/words.ts`; the modes from `movement-words.ts`, the Elenco's).
7. **The red `kit-shots` on #411 was a flake, not round 1**: a row's tiles slide in for up to
   660 ms and the test measured at 700 ms; on a slow runner a tile read as «cut» (main failed
   the same way). `e2e/layout.spec.ts` now waits for the animations that end.

**Weaknesses seen on the photos (critic pass), not fixed — his word at stop B:**
1. Passi's «≈ 250 kcal» is a pill under the actions row, where it was: it wants a tile
   (ATT-98) or a place in the panel.
2. A tragitto says «misto» twice (its line and its «Modo» tile).
3. The come stai's line label «media 3,3» sits on the line's end at 320.
4. An uscita still shows «Tags book»: an English label and a raw value (money is «not now»).
5. Under four readings (his first days) passi and come stai have no panel: tiles alone.

## Round 2b — his questions of 29 Nov, checked in the code (not answered from memory)

**«Sono sintomo di qualcosa di più grande?» — yes, one thing.** Two layers say what a
voce's box shows: `features/day/present.ts` (older than the method: a switch per type that
writes the title, the value, a **sentence** `meta` and **pills**) and the ORCA plan
(`planBox`). Round 2 put the plan's tiles under the old layer's sentence and pills:
- weak 1, the «≈ 250 kcal» pill: `present`'s pill; the burn has a row (ATT-98) and no slot
  handed to the box;
- weak 2, «misto» twice: `present`'s sentence beside the plan's tile (free text, VIS-111);
- weak 4, «Tags book»: a field with no word and no row, shown raw;
- weak 3, «media 3,3» on the line's end: the kit's `ground` panel at 320 — the pesata's too;
- weak 5 is the rule (his §307), not a fault.
**The fix is one, not five (rule 1): `present`'s sentence and pills go; every fact of a voce
comes from its rows, as a tile or in its panel.** That is task 8 below, not a patch per type.

**«La modifica dei valori settati»** — found: round 2 removed the only link to the old edit
page (`/voce/<id>`) and gave nothing back; a passi's number could not be changed from the
day. A hole Claude made and did not name. **Fixed now** (his §311 «every tile that shows a
stored value is edited where it is»; PAT-13): every stored number and scale of a voce is
changed on its tile — held, as in the Elenco (kit `FactRow` `edit`, `MisuraNumber`) — with
«Salvato · Annulla». The head's own number (passi, peso, umore, km) is a tile too when the
box is open (R7). `core/entries` `setEntryNum` takes a scale (1…top); action `setVoceNum`;
tests in `entries.test.ts`, `details.test.ts`. Seen on the screen: passi of 26 Nov 12.000 →
12.500, the mean and the kcal recomputed, put back (`third/edit.mjs`).
**Not yet in place:** a choice (Livello, Modo), a yes/no (a digiuno), the nota, the time span
— task 6 (Q-80 (a): the kit's text field and many-choice drop-down; `FactRow` `choose`
exists for one choice).

**«Le vecchie pagine di aggiunta»** — yes, still: `/aggiungi/<kind>` (the generic form),
`/aggiungi/tragitto`, `/attivita`, `/assunzione`, `/pasto`, `/spesa`. His W-16: «va rivista
non appena finiamo il lavoro su tutti i tipi». Not in this change (Q-77 (a)); the change
right after it. `/voce/<id>` is still linked from 11 places outside the day (Andamento's
`tracker.ts` × 4, `quality.ts` × 3, the money page, `WaterRow`, ⊕'s previsti): Q-59's
deletes wait for those.

**«Il loro utilizzo, nelle statistiche e negli aggregati di contesto»** — as the code is:
| Voce | Read by | Not read by |
|---|---|---|
| passi | the day's burn and the week's (`core/energy/day.ts`, `week.ts`, `read.ts`), the day's targets, his goal (Obiettivi), Andamento | — |
| in piedi (ore) | the burn (`energy/feet.ts`), Andamento | — |
| come stai | the night's voto («come stai» criterion), Andamento · Legami | the day's voto, any context line |
| tragitto | the Elenco's percorso, ⊕ | **the burn, the stats, any aggregate**: its metres on foot are written and never read (`walkingM`: no reader in `core/energy`) |
| cucinato | its costo | the pasti made from it |
| diario · uscita | the money page (uscita) | — |

**«I segnali»**: `core/kinds/signals.ts` declares five (caffeina rimasta, scorte di creatina,
**movimento** from passi + tragitto + sessione, meteo, luce) — and **nothing reads the
registry**: no lane is drawn, «movimento» is a line of text. The reasoning on attività ·
tragitti · consumi (§296: «passi and tragitti unified», steps in increments, MOD-63) was
**not** done in round 2; it was placed after this change (§5, 4). Round 2 was the boxes only.

**Decided by Claude (his «per il resto yc»; undo = this section's commit, or the line):**
1. The edit hole is closed now, in this change (above).
2. **Task 8 added:** `present`'s sentence and pills replaced by rows (weak 1, 2, 4), for
   every type at once; a sight, shown with stop B.
3. **The order after this change, changed:** Q-77 (a) said gym mode → steps on the rail →
   assunzione migration. Now: **(1) movimento** — passi, tragitti, in piedi, sessioni as one
   signal read by the burn, with its lane (§296, MOD-63; a tragitto's metres counted once);
   **(2) the add in place for every type** (W-16), which deletes `/aggiungi/*` and
   `/voce/<id>`; (3) the gym mode; (4) the assunzione migration. Why: he asked for use and
   add before more boxes; a model change (how steps and trips are stored) is his word —
   **Q-81**, with the reading list, opens that change. Undo: Q-77 (a)'s order.
4. The branches `q30-rail-fold` (c9fb0f8d) and `types-left-round2-wip` (83c1c382) deleted
   on his word, remote and local.

## Not in this change
- The gym mode, steps in increments, the lanes, the assunzione migration (§5, 3–5).
- The day's card and the band on top (W-17, group 4); the pages (group 5); MOD-64's other
  budgets (1b). Any new look: a piece not in the kit is first a gallery entry (PAT-94).

## Stop
- **Stop A:** answered 29 Nov by his «yc» ((a) × 4, above).
- **Closed 29 Nov** (his «yc» on Q-82 (a), the whole review): rounds 1, 2 and 2b built
  (#411, #412); stop B was never held — his answer to round 2 was Q-81, W-20 and the review.
  Round 2's boxes are built, not approved; tasks 5–8 are carried by name into the review's
  steps (BACKLOG «Ready», the head).
- **Stop B (as it stood, 29 Nov):** round 2's boxes are built and photographed (above); R9's three
  sights (task 5) are not. His word on the photos before they count as approved.
- **Stop B, as planned:** the sights only — R9's three and §4's boxes — as whole boxes before | after at
  320 on his data. Round 1's 33 lines have no stop: equal bytes are their proof.
