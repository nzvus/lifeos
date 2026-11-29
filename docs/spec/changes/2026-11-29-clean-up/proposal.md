# The clean-up — proposal

**Zoom:** Z3 for the Elenco (PAT-42: every type's sort keys; PAT-43: its head) and Z1 for
what leaves the screens (product.md §4 «not now»); the rest is no spec change (dead code,
`ARCHITECTURE.md`, a counted ceiling under PRD-31). No new look, no new piece.
**ORCA cells:** none added. Tasks 5 and 6 name theirs before they are built (the «Status»
of the put-away objects in `orca/objects.md`; ACT rows «filter» of the Elenco's types).
**Premises checked:** §3.

## Why (the user's words)
- 29 Nov, «yc» on the whole review (Q-82…Q-87 (a); BACKLOG «Done»): step 1 of the order is
  the clean-up — «delete the dead code, put away the unused types, rewrite ARCHITECTURE.md,
  the read counter per page in CI. No look changes» (the review's §9).
- 29 Nov, W-21: «Ho notato che nell'elenco c'è dell'asimmetria nelle selezioni. Ad esempio,
  gli ingredienti posso ordinarli per voto, ma non i pasti e tutte le altre cose… Dovrei
  essere in grado di farlo sia in modo crescente che decrescente per ognuno di loro…
  l'aggiunta e la barra di selezione devono essere uniformate nel design tra tutte le
  sottopagine dell'elenco. Infine, la pagina "Tutto" è deprecata e va rimossa, così come
  probabilmente le altre pagine che non sono ancora state fatte.»
- 27 Nov, W-08: «i sottofiltri di ognicategoria devono essere simili, per esempio
  l'ordinamento per uso e voto dovrebbero sempre esserci». W-07: «la pagina tutto di elenco
  è vecchia». W-10: «l'elenco è molto lento a caricarsi, è normale?»
- 29 Nov, while this change was starting: «non chiedermi mai di cambiare modello… apri tu
  un agente e guidalo tu con quel modello» (memory `never-ask-to-change-model`).

## 1. The reading list (29 Nov) — what was read
Whole: both `CLAUDE.md`, `.claude/rules/spec.md`, the handoff, the review page (12
sections), BACKLOG «Needs your answer» (W-20, W-21, Q-81…Q-87), W-07…W-10, Q-59;
`page-states.json`, `features/places.ts`, `aggiungi/add-data.ts`, `ARCHITECTURE.md`, the
`change` and `retro` skills, the types-left delta and tasks; the memories the handoff names.
In part: `map.md` §4–§6 (not §1–§3), `ROADMAP.md` (its «Now» and the newest «Done»),
`patterns.md` (PAT-108, PAT-42, PAT-43), the types-left proposal (stops, round 2), the day
page and the two Elenco pages (their loads only), `core/kinds/catalog.ts` (the sort keys).
Not read: `lint-baseline.json`, `product.md` §4, `features/library/*`, the add panel's
client — they are tasks 5 and 6's reading, to be read whole before those are built.

## 2. The plan
The options: (a) one change, the code-only slices first and the two that change a screen
last, behind a stop B; (b) two changes (code now, the Elenco later); (c) everything behind
one stop. **(a)**: one PR per change (his «few PRs»), and nothing he must look at blocks
what he need not. Order: the read counter (it measures the rest), the dead code,
`ARCHITECTURE.md`; then «put away» (Q-85) and the Elenco (W-21), each shown as whole
screens before | after.

## 3. Premises checked (29 Nov, in the code)
- **«13 kit pieces no screen uses» (the review's §4, from `map.md` §4): false for
  deleting.** `map.md` says «inside the kit only, or unused»; grepped, every one is used by
  another kit piece or by the app under another export: `ChipRow`, `CriteriaTiles`,
  `VariantRow` in `PlanBox`; `DoneCells`, `DoneDay` in `MeasureView`; `Fascia`, `FitLine`,
  `Verdict` in `Nutrients` and `Criteria`; `Swipe` in `DateNav`, `PageSwipe`, `RangeNav`;
  `SheetInline` in `features/add/CaptureSheet`; `Toast` in `core/verbs` and `DayView`;
  `TimeField` and `Recurrence` in `Field`. **None is deleted.**
- **«3 old redirects nothing links to»: two.** `/oggi/andamento/qualita` and
  `/andamento/[tracker]` are named only by `nav.test.ts`. The third, `/[area]/ciclo/[id]`,
  is linked from `plan-sections.ts`, `from-tag.ts`, `block-items.ts`: it stays.
- **«one text-folding helper copied 5 times»: four functions named `fold` over text, three
  of them different** (the kit's trims; `kinds/user.ts` also turns marks into spaces; the
  fifth, in `metrics`, folds a window, not text). Only `Gym.tsx`'s is a copy
  (`core/food/choices.ts`'s, letter for letter).
- **«Oggi makes about 14 reads»: 54.** Counted by the new test on an empty account, a
  Sunday: Oggi 54 statements, Oggi · Elenco 14, Cibo · Elenco 19, Corpo · Elenco 6, Come
  valutiamo 5. The review counted the page's `await` lines; each hides several statements.
  Oggi's 54 by table: `decisions` 17, `entries` 15, `goals` 9, `settings` 6,
  `catalog_items` 4, `kinds` · `entry_values` · `entry_lines` 1 each — the same tables
  read again and again (a day's targets once per day of the week), not many different ones.
- **Not checked here** (the review's list, each needs a rule before a delete): «about 46
  functions in core that only their tests call», «some 20 stored fields no engine reads».
  They wait for the use test of the review's §9 (with step 3, movimento); nothing of them
  is deleted in this change. The signals list stays (the handoff: the count's seed).

## 4. Built (29 Nov, tasks 2–4)
- `src/app/(app)/reads.db.test.ts` + `reads-baseline.json`: each current page's function is
  run on PGlite with the real migrations, its nested server components too, and every
  statement counted; a page that reads more fails, and one that reads less fails until its
  ceiling is lowered. Runs in `npm test`, so in CI. Not counted: reads that need a row
  (a box read on open), the old pages.
- Deleted: the routes `/oggi/andamento/qualita` and `/andamento/[tracker]` (an old bookmark
  now gets «not found»; undo: revert the commit), `Gym.tsx`'s copy of `fold`.
- `ARCHITECTURE.md`: the bar's five places with the areas as a filter, no ⊕, the one door,
  which pages are old and where that is written, the read ceiling among the invariants.

## Decided by Claude while building (his «yc»; undo: revert the commit named)
1. The ceilings are the numbers of today, not targets: lowering Oggi's 54 is the first
   speed job, its own slice (which reads repeat per day of the week, which can run together).
2. The count is taken on a fixed Sunday: Oggi reads its targets once per day of the week up
   to today, so the number would change with the weekday.
3. The 13 kit pieces, the third redirect and three of the four `fold` stay (§3).
4. Tasks 5 and 6 change what he sees: design.md rule 3 («yc never covers a design he has not
   seen») — built on the branch, shown as whole screens, his word at stop B.

## Not in this change
- The 46 functions and 20 fields (§3); Q-86's four categories as the day's filter (it
  changes the routes: with the day that runs, step 7); the old pages (each leaves with its
  chain); Oggi's 54 reads lowered; the process's own clean-up (memory, `design.md`).

## Stop
- **Stop A:** his «yc» of 29 Nov on Q-82…Q-87.
- **Stop B (open):** tasks 5 and 6, as whole screens before | after at 320 on his data.
