# Tasks — 2026-12-13-food-follows-day

1. [x] `shareWeek` (pure) + `dynamicTargets` per day; property test (the days sum to the week). Spec: BD-31.
2. [x] `weekCostsReader` in `core/energy` (done sessions priced, planned ones from today); every reader of
   the targets through it. Tests on PGlite: a planned session raises its day, lowers the others.
3. [x] Replay on his export `(5)`: old against new per day for his last 4 weeks; the picture to him.
4. [x] His look, then the merge; BD-31 and PL-61 «Today» lines from the delta; archive.

Done 13 Dec: `core/day/targets.ts` `shareWeek`, `CostsOf`; `core/energy/costs.ts`; the five readers wired
(`readTargetsFor` → 7 pages, Oggi, Andamento, Obiettivi, Profilo); `targetWords` says the day's share
(«+ N kcal: sessione in questo giorno» / «− N kcal: vanno ai giorni con sessione» — words he sees first).
Tests: `core/day/share-week.test.ts` (2.000 random weeks), `core/energy/costs.test.ts` (PGlite, DT-30).
Replay: `LIFEOS/review/2026-12-13/food-follows-day/` (`replay.mts` → `replay.json`, `index.html`): 35 of 35
days, 5 of 5 weeks sum to 7 × their kcal; 18 days with a sessione +37…+185 (the +37 in a week of five), 17 others −84…−113.
Reads: +6 statements on a week with sessions (floors.json, /oggi and Andamento rows; next cut step 5).

His «yc» 13 Dec (after W-196): (1) (a) merge step 1 now, a goal's kind chosen on a screen in step 8; (2) (a) the words as built. Undo: revert this PR's step 1 commit (computed on read, nothing stored).
