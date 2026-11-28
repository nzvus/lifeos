# Standards in the Elenco: what he usually uses, learnt and editable — a study (R-296 (c), 25 Nov)

A draft by Claude for his corrections; nothing here is decided until he picks (rule 1). No code.
It reads what exists: MOD-51 Proposta, MOD-50 Progresso, MOD-43 voto (`usualBand`), PL-12 usual
time, TR-02 load step, and the Elenco object pages (PAT-30, PAT-43).

## 1. His words (proposal §296, 16 Nov, verbatim)
- «un comportamento comune dell'elenco, ovvero di mostrare e rendere modificabile le
  configurazioni standard per certi elementi, ovvero quantità, pesi, tempi, standart presi dagli
  storici recenti per pasti, esercizi, misure, tragitti, che si adattano al contesto»
- §297 (25 Nov): «deve essere un tipo di configurazione settabile, immagino nell'elenco, per ogni
  esercizio. insieme a tante altri tipi di configurazioni»

## 2. What the app already learns (read in the code, 25 Nov)
| type | learnt value | where it is computed | where he sees it |
|---|---|---|---|
| alimento / assunzione | the **last** quantity (newest done line) | `core/food/catalog.ts` `lastQty` | prefills the Composer and «Aggiungi pasto»; not in the Elenco |
| esercizio | the load step from his loads | `features/training/present.ts` `learntStepKg` → `stepFor` | only as the step in the session; the Elenco form shows «Salto di carico» empty |
| esercizio | his set-to-set drop, his rest | `learntDrop`, `learntRest` (`core/engines/training`) | the session's proposal and rests; not in the Elenco |
| esercizio | next loads and reps | `core/training/plan.ts` `proposeSets` | the session only |
| blocco del piano | the usual time | `core/engines/planning/apply.ts` `defaultTime` (PL-12) | the Piano |
| misura (pesata) | the last kg | `core/engines/body/weigh-in.ts` `lastKg` | the weigh-in form |
| voto | his usual range | `core/engines/judgements/model.ts` `usualBand` | the bracket over a voto's bar (§308) |
| tragitto | — | not an object yet (R-296 (a)) | — |

So the values exist, each computed in its own place, **none shown or editable on the thing's own
page**, and only the gym ones depend on a context (the scheda, the position). The food uses the
last quantity, not the usual one, and the same at breakfast and at dinner.

## 3. What «standard» means, one model for every type
A **standard** of an object = for each of its numbers (quantity, load, reps, rest, time, duration)
a value with its source:
- **set** by him on the object page — always wins (as «Salto di carico» today, §297);
- else **learnt**: the median of the last N uses (N = 8, at least 3, PAT-55's «no claim before
  the 3rd») **in the same context**; never the last single value;
- else the type's default (the 100 g, TR-02's step) shown as «stima» (PRD-22).

The **context** is the cut the type already has: a food by the meal it sits in (colazione,
pranzo, cena, spuntino — the time slot); an esercizio by scheda and position (TR-24); a misura
by none; a tragitto by its direction. MOD-51 then reads the standard instead of each place
computing its own: one engine, every new voce prefilled from it.

## 4. Options for the Elenco (Q-50)
- **(a) One «Di solito» Box on every object page (recommended).** One kit Box, the same on an
  alimento, esercizio, misura, tragitto: one tile per number, its value, the context chips
  above (colazione · pranzo · cena, or the schede) when there are cuts, the source as the tile's
  small label («ultime 8», «tuo», «stima»). Tap a tile → edit in place (VIS-110: no new page); a
  set value shows «tuo» and a reset to the learnt. Follows tileification (VIS-111), everything
  in place, one engine (MOD-51). Cost: a kit piece + the `standard` engine + one source per
  type; the four types in one change.
- **(b) The learnt value as the form fields' placeholder** («di solito 80 g») on the existing
  forms. Cheap, but no context cut, hidden until he opens the form, and free text in a field —
  what he asked to stop.
- **(c) Only the engine**: the medians and contexts behind every prefill, nothing on the
  object page. Fixes the «last, not usual» flaw, but he asked to *see and edit* them.

## 5. Slices after his pick (for (a))
1. Spec delta: MOD-51 reads the standard (set > learnt in context > stima), PAT for the
   «Di solito» Box; tests on his export (each prefill of the last 4 weeks vs what he did).
2. The engine + food (quantity by slot) — photo at 320 of an alimento.
3. Esercizio (load, reps, rest, step; «Salto di carico» moves into the Box).
4. Misura; tragitto with R-296 (a).
