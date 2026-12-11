# Audit, 10 Dec 2026 — the builds of 4–5 Dec (Q-424 (a), W-158)

Scope, his «yc» on Q-424 (a): what was built on 4 and 5 Dec (249 commits, 100 of them code) — the
stati, the marks, the add's swap to `AddTile`, the edit engine's slices, the gym's round K — opened
on his data at 360 px and read in the code, with W-149's and W-153's defects. A snapshot: it is not
kept current. The report before it: `docs/archive/audit-2026-11-README.md` (its `fold-*.md`,
ledgers and `needs.md` stay in `docs/spec/audit-2026-11/`, the spec cites them).

**How far it went, said plainly.** Opened on the screen (his 10 Dec export, local, 360 × 705 and
360 × 1500, dark): `/oggi/2026-12-09`, `/oggi/2026-12-11`, `/oggi/2026-12-12`, `/cibo/elenco` with
two cibi open, `/cibo/elenco?vista=pasti` with two pasti open, a pasto's «Ingredienti» and its add,
a confezione tapped and held, one pick in the day's add. **Not opened:** the gym's live screen
(round K was redrawn by rounds 16–20 and closed by the gym's retro on 10 Dec), a night's bed and
wake, a voce's nota, a choice of four states, a day pasto's riga with its stati (session 3 redoes
them: W-141, W-102), «Come valutiamo», Impostazioni's two numbers, 390 and 320 px. In the code:
each ID below was checked for a test that cites it; only the functions named in a row were opened.
Photos and scripts: `~/Projects/LIFEOS/review/2026-12-10/audit/` (`p1.mjs` … `p8.mjs`).

## 1. Defects seen on the screen or read in the code

| # | Where | What | Evidence | State |
|---|---|---|---|---|
| D1 | a pasto in the Elenco, «Aggiungi un ingrediente»; a new pasto's first cibo | a cibo is always saved at 100 g, never his «Di solito» (W-153 (1); MOD-51, PAT-107) | `features/library/MealIngredients.tsx:26` `ADDED = 100`, `:289`; `app/(app)/[area]/[type]/[id]/kin-actions.ts:35` `FIRST_GRAMS`, `:171`; the rule exists: `core/food/choices.ts:97` `usualQty`, read by `core/things/log.ts:171` only | read in the code; the fix is decided (Q-424 (a)) |
| D2 | the day, a voce the Piano proposes (Legs, 11 Dec 08:05) | drawn by the old kit `Box`: hatched, a «PPLCR · Legs ›» pill, no ring on its rail (W-153 (2) «ancora nel design dei tipi»; PAT-15) | `features/day/DayView.tsx:646` `ghostIds.has(r.id) ? <Box …>`; on the page its class is `k-box train`, every saved voce's is `k-box … bands`; photo `oggi-11b.png` | seen; Q-439 |
| D3 | the day, a voce just picked, before the server answers | the new box, 46 px, with no ring on its rail and no voto tile (W-153 (2), second half) | photo `pending.png`; `features/add/pending.tsx` `pendingRows` gives a `BoxEntry`, `entry-acts.ts:50` `railKey` is asked only by `EntryRow` | seen once, on a day to come (see D9): on today not seen |
| D4 | a pasto's «Ingredienti», the add open | the add's window is 228 px tall and scrolls inside itself over 460 px of rows; its rows are 30 px tall with no ground and no edge; the list is cut mid-row and the pasto's own righe follow at once (W-153 (3)); the sort chips start 126 px off the left | measured: `.k-findwin` 294 × 228, `overflow: auto`, `.k-addtile` 286 × 460; rows `background: transparent`, `border 0`; photo `pasto-ingr-add.png` | seen and measured; the fix is a defect of an approved piece (Q-384 (a)) |
| D5 | a cibo's box, the barcode band | after «Aggiungi come marca» the line «Marca aggiunta» stays until the box is shut or another code is typed; the field stays green (W-149 (3)) | `features/library/code-band.tsx:109–113`: `setNote(r.say)` and nothing clears it but `reset` (the box shut) and `ask` | read in the code, not tried (it would write a marca) |
| D6 | a cibo's box, a confezione's tile | its price changes only on a hold; a tap does nothing; the tile has no corner mark (W-149 (5) «non riesco a modificare i prezzi»; PAT-13 since Q-391 (B): a tile he can change shows the corner and opens on a tap) | a tap: nothing; a 900 ms hold: a field (`pack-tap.png`, `pack-hold.png`); `features/library/boxes.tsx:543` «held, its price», `packages/kit/src/VariantRow.tsx:65` | seen; Q-437 |
| D7 | the same field | it opens as «1,4» for a price of 1,36 €; leaving a field saves what it holds when that differs from the stored value, so opening and leaving it would write 1,40 € | `VariantRow.tsx:65` passes no `digits`, `MisuraNumber.tsx:26` `digits = 1`, `field-save.ts:30` `if (p.ok === value) return shut()`; the field's text read on the screen: «1,4» | the «1,4» seen; the save read in the code, not tried. **Twins, not each checked:** `MacroRings.tsx:142`, `NutrientColumns.tsx:65` and `:134`, `Dock.tsx:108` pass no `digits` either (`MicroSky.tsx:189` passes 2) |
| D8 | a cibo's box, the cost tile | «≈ 0,12 € 91 g» sits at the left with nothing beside it; in a pasto the same tile has its bar (W-149 (5) «se non c'è la barra devono essere centrati») | photos `cibo-carote.png`, `pasto-pure-ragu.png` | seen; a defect of his own rule |
| D9 | a cibo's box | a price is said in three kinds of tile: the marca's «Lidl 1,32 €/kg», each confezione's «800 g 1,36 €», the cost «≈ 0,12 €» (W-149 (5); rule 03) | photo `cibo-carote.png`; `boxes.tsx:501` `meta`, `:556` `meta`, `:650` `price` | seen; Q-436 |
| D10 | the day's add, on a day to come | «+ Colazione» is offered, the pick draws its voce, the server refuses it, the voce goes and the toast says «Non è stato salvato. Riprova.» — trying again cannot work | the answer read: `{"refused":"future"}`; `core/things/log.ts:87` and `:325`; a test asks for it (`log.db.test.ts:300`, 3 Dec). MOD-15 says a voce after now is previsto | seen; Q-438 |
| D11 | the day's add, «Acqua» on a day to come | opens the old sheet: «Stato: Fatto · Previsto», Ora, Quantità, Nota, «Salva» (MOD-15: «no control asks it»; his W-42) | photo `saved.png` of the first run | seen; joins W-42 (session 8), no new question |
| D12 | a pasto's box in the Elenco | the keeping row is one dimmed tile «Scaldato», its drawing cut at the right edge | photo `pasto-ingr.png` | seen; the row goes with W-102 (session 3), no new question |
| D13 | a cibo's box, the marca and confezione tiles | `round-lib` prints «not in the gallery» for `.k-variant` (3 on each cibo) and «2 looks in one row of k-box» twice (PAT-94: every piece has its gallery entry) | `p2.mjs`, `p3.mjs` output | measured, not looked into |
| D14 | the day with its parts open, 9 Dec | `round-lib`: «tiles touching (0 px) in k-box» twice, «gaps 12/16 px in k-section», «empty band 32 px» | `p2.mjs` output (`oggi-09-open`) | measured, not looked into: which box is not named by the measure |

Not judged: titles ending in «…» («High Protein - L…», «Porridge Proteico: Lamponi, Cioccol…») —
the photos are taken with reduced motion, where VIS-10's roll is off by design (7d4965dc).

## 2. The spec against the code (the IDs the 4–5 Dec commits cite)

Verdicts: **ok** the code does it and a test cites the ID · **drift** the code or the spec says
something else · **untested** no test cites it. «Tests» = files under `src`, `packages`, `e2e`
that name the ID.

| ID | Verdict | Evidence |
|---|---|---|
| PAT-109, PAT-110, PAT-111 | ok in the code; **not in the spec** | 7, 6 and 7 test files cite them; they are defined only in the deltas of three open changes (`2026-11-29-add`, `2026-12-03-one-collection`, `2026-12-04-food-data`), `patterns.md` has no line for them |
| PAT-113 | **drift (the spec's text)** | `patterns.md:223` says each stato tile has «its border and number, the voto»; since the squares (Q-413 (A), ceceb2d5) and Q-411 A («no voto … on a stato») it draws none — six squares, no number, on Carote; the newer words live in `2026-12-05-edit-engine/delta.md` |
| PAT-13 | ok, with D6 and D7 | 13 test files; a confezione's price is the place left on a hold |
| PAT-15 | **drift (the «Today» cell)** | `patterns.md:64` says «`act` pill ✓»; the code is the rail's ring (`Box.tsx:284` `k-railkey`, `entry-acts.ts:50`, f51d7ad8); D2: not on a voce the Piano proposes |
| PAT-112 | ok | 1 test; `about-baseline.json` 104, as on 5 Dec |
| PAT-106 | ok, not opened | 5 test files |
| PAT-107, MOD-51 | **drift** | D1: a new riga in a pasto does not start from his standard |
| MOD-15 | **drift** | D10 (a pick after today is refused, not previsto); D11 (the old sheet still asks the state — its «Today» line says so) |
| MOD-20 | not recounted | its «Today» line («11 archive paths, 6 "parti da", restore for 3 types») is of 6 Nov; «disusato» (35b54200, 105348b8) is in the food-data delta; 12 test files |
| MOD-23 | ok, not opened | 6 test files |
| FD-96 (FD-95 folded in) | ok, not opened | 6 test files; W-141's two defects are session 3's |
| FD-40 | ok, not opened | 1 test (4a6bb35c) |
| TR-02, TR-03, TR-30, TR-62 | ok, not opened | 2, 2, 3, 1 test files; the gym's retro of 10 Dec closed the change |
| VIS-06, VIS-10, VIS-60, VIS-110, VIS-111 | ok, not opened | 2, 1, 1, 6, 12 test files |
| VIS-41 | **untested** | in `untested.txt`; 49ce05ea changed the halo under it |

## 3. The baselines (each may only shrink)

Counted by one script the same way at three points: the last commit of 3 Dec (08425649), the last
of 5 Dec (c3d31581), main today.

| Baseline | 3 Dec | 5 Dec | 10 Dec |
|---|---|---|---|
| `lint-baseline.json` (violations) | 151 | 151 | 151 |
| `scripts/cpd-baseline.json` (duplicated lines) | 520 | 478 | 468 |
| `docs/spec/untested.txt` (IDs) | 88 | 83 | 81 |
| `e2e/conformity-baseline.json` | 696 | 696 | 696 |
| `scripts/ui-baseline.json` | 844 | 844 | 844 |
| `reads-baseline.json` | 70 | 70 | 70 |
| `src/features/box/box-baseline.json` | 8 | 8 | 8 |
| `src/i18n/glossary-baseline.json` | 6 | 6 | 6 |
| `e2e/edit-baseline.json` | — | 2 | 2 |
| `src/i18n/about-baseline.json` | — | 104 | 104 |

None grew. Two were born on those days (edit, about). The 6 Nov audit kept no counts to compare.

## 4. The point

The engines and their tests held: no drift found in a rule of food or training. What slipped is at
the edges of the pieces swapped on those two days — a place that kept the old piece (D2, D11), a
reused piece without one of its marks (D3, D6, D8), a number passed through without its decimals
(D7), a constant where a rule exists (D1) — and the spec's own text, left behind in open deltas
(PAT-109…111, PAT-113, PAT-15).

## 5. What goes where

- **Fixed in this run, no question** (Q-424 (a): defects of approved pieces): D1, D4, D5, D7, D8. **Built 10–11 Dec, all five** (#517; each in W-153 or W-149 of BACKLOG).
- **His pick first:** D9 → Q-436 · D6 → Q-437 · D10 → Q-438 · D2 with D3 → Q-439 (BACKLOG «Needs
  your answer»).
- **Already in a session:** D11 → W-42 · D12 → W-102 · D13, D14 → with the next round on those boxes.
- **The spec's text** (PAT-109…111, PAT-113, PAT-15, MOD-20's «Today»): merged when each change is
  archived; no question.
