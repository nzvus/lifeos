# Gym, before step 8: twin esercizi (W-213) and the warm-ups that do not follow (W-210)

22 Dec 2026. Read only; nothing built. Export of 21 Dec; code at `origin/main` 015283e9. His page, with
his values, and the scripts: `LIFEOS/review/2026-12-22/gym/` (not in the repo).
## Reading list (read whole)
BACKLOG W-213, W-210, W-212, W-162, W-211; TR-02, TR-03, TR-04; MOD-20, MOD-23; PAT-18, PAT-19, PAT-24,
PAT-41, PAT-43; Q-300 (a), Q-345, Q-347 (a), Q-112 (a), Q-103 (a), R-291 (b) (archives); `core/catalog/`
`merge.ts`, `twins.ts`, `disused.ts`; `core/training/` `read.ts`, `history.ts`, `advice.ts`; `engines/training/`
`warmups.ts`, `equipment.ts`; `sessione/[id]/page.tsx`; `gym-live.ts`. No refusal found on either topic.

## A. W-213: the esercizi

**Counted** (`exercises.py`, `pairs.py`): 70 esercizi; 2 archived (merged 3 Nov, `mergedInto` set); 24 with a
done set; 44 live never done. Uses: 729 `session_exercise` entries, 60 places in 14 schede (5 deleted, 6
starter schede never done). 48 esercizi made on 2 Oct (the starter catalog), 22 before (his import).

**Twins:** 12 never-done Italian copies of an English esercizio he uses (the backlog named 11; «Curl ai cavi» /
«Cable biceps curl» is the twelfth). 11 of 12 share kind + pattern + equipment (read through `equipmentOf`) +
first muscle; «Lat machine avanti» / «Lat pulldown» differ in equipment (machine against cable) and were paired
by reading. That key gives 17 groups, so 6 are look-alikes that are not twins (free against guided, seated
against lying, indoor against outdoor): a hint to confirm, never an automatic merge.

**Picks** (the page lists all 70, numbered): merge 12 into the one he uses; keep 24 done; keep 32 never done
with no twin; 2 already archived. Why keep the 32: MOD-20 and Q-300 (a) already decide it — «disusato» is
computed on read, nothing written; it is built for ingredienti and pasti only («the gym waits»,
BACKLOG_ARCHIVE 4 Dec) and reaches esercizi and schede in step 8. Tapis roulant / Corsa, named a pair in
W-213, are kept apart (both done; indoor against outdoor). W-212's «four other seeds»: one goes with its
merge, three are truly one side at a time and stay.

**What a merge must move, and what the code does** (`core/catalog/merge.ts` `mergeIn`, the verb `mergeItems`
through the door, one transaction; tested on esercizi in `merge.db.test.ts`; used twice on production, 3 Nov):

| Thing | Where it lives | Moved by `mergeIn`? |
|---|---|---|
| History (sessions, sets) | `entries.item_id` (sets hang on the entry) | yes |
| Schede | `catalog_parts.part_item_id` | yes |
| Cycles | `cycle_step_items.item_id` (hold schede, not esercizi: 0 rows) | yes |
| Values the kept one lacks (guide, notes) | `catalog_values` | yes, taken |
| The other name | `catalog_values` field `aliases`, read by the search (`read.ts` 185) | yes |
| The one gone | archived, `mergedInto` → kept; never deleted | yes |
| Records, targets, trend, voto | computed on read from the history | nothing to move |
| Alternatives | no such thing stored (grep `alternativ`: none in core) | nothing to move |
| `settings.prefs.notTwins` (pairs of ids) | old ids stay, harmless | no, not needed |

Counted for the 12: 0 entries move (the copies were never logged, planned sessions included); 9 places in 5
starter schede change esercizio; no session and no scheda holds both twins, so no double is made.

**Missing:** (1) the only detector for esercizi is by name (`features/library/twins.ts`, `nameTwins`): it finds
none of the 12, so «Possibili doppioni» is empty and each merge is done by hand on the esercizio's page (PAT-18).
(2) No way to run a list of approved pairs. (3) After a merge the kept one keeps its own `sides`,
`loadStepKg`, `restS`: right here (the kept one is the one he tuned). (4) A scheda drops an archived esercizio
without a word (`read.ts` 244 `name.has`): the reason option (b) of the question is not the pick.

**For the build (decided; undo: `git revert`, the script's `--undo`; corrected 22 Dec: «Ripristina» does not undo a merge):** a script in `scripts/` like `fill-foods.ts`:
the approved pairs by name, a dry run printing `mergePreview`, then `mergeItems` per pair, after the nightly
dump; he runs it (his data). The kept name is the one he uses. A detector by movement: step 8's choice.

## B. W-210: the cause, reproduced

**Method** (`ramp.mts`, run with `npx tsx`): the export's rows shaped as `readHistoryRows` returns them, then
the app's own `historyOf`, `adviseExercise`, `sizeSets`, `stepFor`, `learnRamp`, `rampHabit`, `opensGroup`,
`warmupSets`, wired as `sessione/[id]/page.tsx` 144–205 (a page, so its wiring is copied). 454
esercizio-sessions, 24 esercizi. A warm-up proposed on 103, done on 67. A warm-up proposed or done at least
once on 17 of 24 esercizi; a steady ramp (`rampHabit` true at the last time) on 3 of 24.

**Reproduced: yes, on 2 of those 3** (his two presses). Since the work load proposed went one step up, the
three warm-ups proposed are the ones of the lower load, on every Push since (6 sessions each). The third
(lat pulldown) moved: its shares land on the step. Of 18 times the proposed work load rose one step with the
same learnt %, the warm-ups moved 15 times and not at all 3 times: those 3 are his two cases.
Not seen: the screen on those days (no proposal is stored; the code changed 4 Dec, R-291 (b)).

**Cause 1, rounding down** — `engines/training/warmups.ts:172`:
`loads?.findLast((x) => x <= want + 1e-6) ?? Math.floor(want / step + 1e-6) * step`, with the work load's own
step passed in at `sessione/[id]/page.tsx:196`. TR-03 says it: «Loads round down to the step». A share that
falls between two steps always loses up to one whole step: 112 of 251 proposed warm-up sets are half a step
or more under their exact share.

**Cause 2, the engine learns from itself** — `warmups.ts:58–84` (`learnRamp`: % = warm-up ÷ first work set,
median of the pool) fed at `page.tsx:145–146` with every done ramp, and `gym-live.ts:25` puts the proposal
in the next set, so a done warm-up is most often the proposal accepted. The rounded-down load is stored as a
lower %, the median falls, the next load is cut again. `drift.mts`, from his real pool, he doing what is
proposed, one step up every 12 sessions: the learnt % falls at each step and both ramps stay where they are
for five steps up (the run's end). Unbounded: a warm-up that never rises.

**Bound, argued from P1–P2:** P1 a stack moves only in its step s; P2 a warm-up is a load on it. So no
design puts every warm-up closer than s/2 to its share, nor moves all of them at every step up. Now: up
to s under (cause 1), unbounded with cause 2. Gap after the fix: none.

**Fix in words (smallest that removes both):**
1. `rampSets`: the nearest step, a tie down; the rack path the same (nearest pair). Never 0, never the work
   load, never twice: unchanged. TR-03's sentence changes. Decided by Claude; undo: `git revert`.
2. The loads no longer learnt: fixed shares by length (`defaultRamp(n)`); `learnRamp` keeps only what cannot
   drift, the usual length and the reps (whole numbers come back as they went). This changes Q-347 (a), so
   it is **question 2**; his «yes» needed before the build.
Tried and dropped (`fix_sim.mts`, `fix_sim2.mts`): nearest step alone (the first warm-up still freezes, the
others creep up); «a ramp equal to the replayed proposal teaches nothing» with no new column (unstable as old
ramps leave the 120-day window). Keeping the learning needs a stored mark «done as proposed»: option (b).
Which shares: no standard exists (`../voto/study.md` line 74: one acute trial, 40 and 80 % of the working
load; it leaves the % to this study). So the app's, said as such: his ramp before the drift, frozen (a half,
two thirds, five sixths; as «Tenuta» holds his frozen numbers), which gives what he typed himself on one of
his two cases on his last two Push days. Cost: the Pull pool's steeper ramp is lost.

**Tests that fail today** (`warmups.test.ts`): (1) `rampSets` on a work load one step higher, his learnt
shares, 5 kg step: today equal to the lower load's ramp; expected: each load within half a step of its
share. (2) Random input: for any work ≥ 2 steps and any share, |load − work × share| ≤ step / 2 unless a
«never» rule drops the set; today up to one step. (3) The loop: a pool of ramps, then 40 sessions done as
proposed at a higher load: the proposal at the end equals the proposal from the first pool; today it does not.

**The same cause elsewhere:** `rampsByLength` (`warmups.ts:114–124`, `page.tsx:228`, «+ / − Riscaldamento»)
and the approach set (`warmups.ts:30`, `149`) go through the same two functions: fixed by the same change.
Read, not replayed, for the echo (a learnt value fed by the app's own proposal): the learnt rest and drop
(`advice.ts`) — no rounding between proposal and record, so an echo gives back the same number; `learnStep`
reads work loads he chose; W-162's costanza and porzione propose nothing that is relearnt.

## Questions (whole on the page)
1. The esercizi: «all as picked» or the rows he changes. (a) recommended: merge rows 1–12, keep the rest;
   (b) also archive the never-done with no twin. Rests on: the counts, `merge.ts`. Changes none.
2. The warm-up loads: (a) recommended: fixed shares, nearest step, his habit still deciding whether, how
   many, the reps; (b) keep learning, with a mark on each set (a migration). Changes Q-347 (a). Left:
   his two answers; the screen on a real session (not seen).
