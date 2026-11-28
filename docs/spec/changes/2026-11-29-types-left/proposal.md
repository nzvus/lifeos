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

## Not in this change
- The gym mode, steps in increments, the lanes, the assunzione migration (§5, 3–5).
- The day's card and the band on top (W-17, group 4); the pages (group 5); MOD-64's other
  budgets (1b). Any new look: a piece not in the kit is first a gallery entry (PAT-94).

## Stop
- **Stop A (now):** his word on Q-77…Q-80. Nothing is built before it.
- **Stop B:** the sights only — R9's three and §4's boxes — as whole boxes before | after at
  320 on his data. Round 1's 33 lines have no stop: equal bytes are their proof.
