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
- 29 Nov, a new chat, the whole message: «yc». No question was open (Q-81…Q-87 and Q-59
  are settled): read as Claude's picks on the open points of tasks 5 and 6 (§5, §6), built
  on the branch; the screens stay his to see at stop B (design.md rule 3).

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

## 5. Task 5 — what he does not use leaves the screens (Q-85 (a))
**Read (29 Nov, second chat).** Whole: `product.md`, `orca/objects.md`, `orca/README.md`,
`design.md`, `features.md`, `kit.md`, `core/kinds/kind.ts`, `builtins.ts`, `registry.ts`,
`aggiungi/add-data.ts`, `aggiungi/kinds.ts`, `features/add/rank.ts`, `AddHere.tsx`,
`features/places.ts`, the kit's `NavBar.tsx` (`AreaFilter`), `shell/nav.ts`, `AppNav.tsx`,
`area-index.tsx`, the review's §4, §5 (categories), §9, §11, §12; BACKLOG Q-82…Q-87, W-07…
W-10, W-21. In part: `model.md` (MOD-01, MOD-02), `core/entries/check.ts` (`enterable`),
`entry-form.ts` (`kindRows`), `day-page.tsx` (its area lines), `catalog.ts` (the types'
`list`). Not read: the goals page, `profilo`, the old `/aggiungi/*` forms (old pages).

**Counted on his 27 Nov export** (`count.py`): cucinato 4 (last 6 Oct), uscita 2 (7 Oct),
diario 2 (25 Oct), come stai 19 (last 26 Oct); attività, lettura, faccenda, spesa, scorta,
riposo, misure 0; his own trackers 0 rows; 51 categorie di spesa; goals 9, three on a
measure nothing logs (studio, libri letti, risparmio).

**The lines it rests on.** Q-85 (a): «money, pantry, cucinato, attività, lettura, faccenda,
his own trackers and the three goals with no data leave the screens and the «+» (data and
code kept); the Piano stays». product.md §4: «goals with no data (log them or remove
them)», «a pantry that plans… the Dispensa is only a filter». PRD-02: «a domain without
data gets no new structure». MOD-02: «Pages, forms, lists… read the registry». PAT-03:
«WHEN a type has nothing in a place THEN it has no line there». PRD-50: per pattern, never
per screen.

**Options.** (a) one flag in the registry («put away») on a kind and on a catalog type;
every place that *offers* a type reads it (the «+», the area chips, a shelf, a goal's
row); (b) a list of keys in each screen; (c) delete the code. **(a)**: (b) is what PRD-50
forbids, (c) is Q-85 (b), not taken. A put-away type comes back by deleting one word.

**The rule.** `away: true` on batch, activity, reading, chore, movement, purchase,
stock_count (kinds) and on tracker, money_category (catalog types); a tracker of his own
is away while its type is. *Offered* = enterable and not away. A voce already logged
still shows on its day and still opens (logged data is never hidden: his 8 old voci).
Derived from it, never listed: the «+» panel's rows, doors and «Nuovo tracker»; the area
chips (an area with no type left has no chip: **Soldi** goes; in the Elenco **Mente** too,
it has no thing there); Cibo's «Dispensa» shelf and «In casa · Comprato» (they need
`purchase`); a goal on a measure nothing offered logs is not listed.

**Picked on the open points** (his «yc»; each undone by one line):
1. *Come stai stays.* The review's own table puts it in «misure» and a voto reads it; it
   is not on Q-85's list. It stays in the «+»; whether it earns a tap in the dock is the
   day that runs (step 7).
2. *Diario stays* (2 voci): not on Q-85's list. Said to him, his to send away.
3. *«Attività fatta» stays*: it is a sessione (cardio), not the type «attività»; its page
   goes with movimento (step 3).
4. *Mente keeps its chip on Piano and Andamento* (come stai, diario live there); those
   two are old pages, only their chip row changes.
5. *The goals page is not reworked* (rule 12): the three goals are filtered out by the
   rule, nothing else moves.

## 6. Task 6 — the Elenco: the same sorts, one head, no «Tutto» (W-07, W-08, W-21)
**Read.** Whole: `features/library/Library.tsx`, `library.ts`, `MakeInPlace.tsx`,
`[area]/elenco/page.tsx`, `shelves.tsx`, `oggi/elenco/page.tsx`, the kit's `SortChips`,
`ListHead`; `patterns.md` §1 and §4; distill §230–§241. In part: `catalog.ts` (each
type's `list`), `library-data.ts` (where a row gets its voto). Not read: #376's diff
(distill §239–§240 hold what it decided), the kit's `List`.

**The lines.** W-21: «gli ingredienti posso ordinarli per voto, ma non i pasti e tutte le
altre cose… sia in modo crescente che decrescente per ognuno… l'aggiunta e la barra di
selezione devono essere uniformate nel design tra tutte le sottopagine… la pagina "Tutto"
è deprecata e va rimossa». W-08: «l'ordinamento per uso e voto dovrebbero sempre esserci».
PAT-42: «the type's declared sort keys», «one band of tiles… never wraps». VIS-110: «no
action ever at the end of a list — at its head». Found: `TABS` in `Library.tsx` writes the
keys by hand, `catalog.ts` `list.sort` says `use · name` and nothing reads it; esercizi
have a button and a bare field, schede and percorsi a button, no search, no sort.

**The plan.** (1) Each type declares its keys in `catalog.ts`; the Elenco reads them:
ingrediente and pasto `uso · voto · nome · kcal · proteine · proteine/100 kcal · fibre`,
esercizio `uso · voto · nome`, scheda and percorso `uso · nome`. (2) A tap on the key that
is on turns it round; the tile shows its way (↓ ↑), nothing else is added to the band.
(3) One head for the five lists: the kit's `ListHead` (search, «+») and the sort band
under it; where making in place is not built (esercizio, scheda, percorso) «+» opens the
type's «nuovo» page, in the same tile. (4) `/oggi/elenco` goes: the bar's Elenco opens the
area he last had open, else Cibo; the chips are Cibo · Corpo.

**Picked** (his «yc»): *a scheda and a percorso have no voto key*: neither has a voto, and
a scheda's (from its sessioni) is a new measure — the gym's study (step 4), never made up
here; W-08's «always» holds for every type that is judged. *The last area* is kept in a
cookie the page writes (no account data).

## 7. Built (29 Nov, tasks 5 and 6) — and checked on his data
- **The rule:** `away` in `core/kinds/kind.ts` and `catalog.ts`; `offered()` in
  `core/entries/check.ts`; a tracker of his own away with its type (`registry.ts`).
  Read by: the «+» panel (`aggiungi/kinds.ts`, `add-data.ts`: rows, the doors written by
  hand, «Nuovo tracker»), the area chips (`features/area-chips.ts`; the kit's `AreaFilter`
  draws a chip per link given), the Elenco's lists (`shelvesOf`), the goals page, the
  ritmo's form and Profilo's list (old pages, one word each).
- **The Elenco:** the keys in `catalog.ts` (`SORT_KEYS`, each type's `list.sort`), read by
  `Library` and the new `ShelfList` through one hook (`use-sort.ts`); `listRows` sorts any
  row both ways; the kit's `SortChips` shows the way, `ListHead` takes `addHref`.
  `/oggi/elenco` redirects (cookie `elenco`, written by `RememberArea`); `Library`'s index,
  its «Aggiungere» rows and `shelfLines` are deleted.
- **On his data** (the local copy, 29 Nov; `LIFEOS/review/2026-11-29/clean-up/`, `shoot.mjs`,
  `before/` · `after/` with each page's words):

  | Screen | Before | After |
  |---|---|---|
  | «+» · «Tutti i tipi» | 16 doors, «Nuovo tracker» | 12: Lettura, Spesa, Attività, Faccenda gone; no «Nuovo tracker» |
  | Area chips, Elenco | Tutto · Cibo · Corpo · Mente · Soldi | Cibo · Corpo |
  | Area chips, Piano · Andamento | the same five | Tutto · Cibo · Corpo · Mente; no «Soldi ›» door |
  | Cibo's lists | Ingredienti · Pasti salvati · Dispensa | Ingredienti · Pasti salvati |
  | Obiettivi | «8 obiettivi · 2 senza dati» | «5 obiettivi» (studio, libri letti, risparmio not listed) |
  | Sort, ingredienti | Più usati · Nome · Voto · Kcal · … | Uso ↓ · Voto · Nome · Kcal · … |
  | Sort, pasti | no Voto | the ingredienti's seven |
  | Sort, esercizi | Più usati · Nome · Voto | Uso ↓ · Voto · Nome |
  | Sort, schede · percorsi | none | Uso ↓ · Nome |
  | Head, esercizi · schede · percorsi | a wide «+ Nuovo …» button, no search (esercizi: a bare field) | search and «+» tile, as the ingredienti |
  | `/oggi/elenco` | the index of every catalog | opens Cibo · Elenco (the last area) |

  A second tap on «Uso ↓» gave «Uso ↑» and the least used first on all five lists; no page
  overflows at 320.

**The critic pass** (design.md rule 6; photos at 320 `after/heads.png`, `elenco-schede.png`):
1. *The tile that is on grows by its arrow*, so the band's other tiles move a few pixels on
   a tap. Kept: the way must be read on the key itself (PRD-29: no second tile for it).
2. *«+» is one tile with two behaviours*: ingredienti and pasti are made in place, esercizi,
   schede and percorsi open their old «nuovo» page. Named, not fixed here: making them in
   place is movimento's and the gym's step (3, 4).
3. *«Uso» replaces «Più usati»* as the key's word, so that «Uso ↑» reads right; his own word
   (W-08: «l'ordinamento per uso e voto»). His to change.
4. *A percorso's row is still the old Box*, with «4 volte in 90 giorni» as loose text beside
   a sort by uso (VIS-111): its box is movimento's (step 3).
5. *«Tutto» is still a chip on Piano and Andamento*, and six of his nine schede say «0
   volte»: old pages and his own data, untouched (rule 12).
Not done, said: the kit gallery has no sample of the sort band (it never had; adding one
re-tints every gallery photo: with the next kit change that rewrites them). The old
ingrediente page still shows «In casa · Comprato» (the page goes with step 5).

## Decided by Claude while building (his «yc»; undo: revert the commit named)
1. The ceilings are the numbers of today, not targets: lowering Oggi's 54 is the first
   speed job, its own slice (which reads repeat per day of the week, which can run together).
2. The count is taken on a fixed Sunday: Oggi reads its targets once per day of the week up
   to today, so the number would change with the weekday.
3. The 13 kit pieces, the third redirect and three of the four `fold` stay (§3).
4. Tasks 5 and 6 change what he sees: design.md rule 3 («yc never covers a design he has not
   seen») — built on the branch, shown as whole screens, his word at stop B.
5. (Second chat, his «yc».) The picks of §5 and §6: come stai, diario and «Attività fatta»
   stay; Mente keeps its chip on the old pages; no voto key for a scheda or a percorso;
   «Uso» for «Più usati»; the last area in a cookie. Undo any: the line in `builtins.ts` /
   `catalog.ts` / `library.ts` it names, or revert the commit «feat(clean-up): put away…».
6. A voce of a put-away type already logged still shows on its day (his 6: 4 cucinato, 2
   uscite): hiding what was logged was not asked.
7. The e2e places measure Cibo · Elenco and Corpo · Elenco in place of the index.

## Not in this change
- The 46 functions and 20 fields (§3); Q-86's four categories as the day's filter (it
  changes the routes: with the day that runs, step 7); the old pages (each leaves with its
  chain); Oggi's 54 reads lowered; the process's own clean-up (memory, `design.md`).

## Stop
- **Stop A:** his «yc» of 29 Nov on Q-82…Q-87.
- **Stop B:** his 29 Nov, on the page of whole screens before | after: «…Per il resto, ok. yc»
  (whole in BACKLOG W-22: the old rows he saw — percorsi, schede, goals, Andamento — are not
  approved by it; they are redone in their steps, 3, 4 and 9).
