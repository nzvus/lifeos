# ROADMAP.md

> One file: future (top), present (middle), past (bottom). Completed sprints
> are compressed to a few lines by the `retro` skill — never deleted.
> This is the ONE plan (2026-10-15). The user's raw feedback goes to
> `~/Projects/LIFEOS/considerations.txt` (off Syncthing since 9 Dec); Claude folds
> it in here. The refactor plan, handoff, audit and feedback files of
> 2026-10-09…11 were folded in and deleted; their sources are in
> `docs/archive/spec-v1/sources.md`.

## Now: version one, then the one app (24 Dec, the user's «yc» on Q-680 to Q-682)
Change `2026-12-24-one-app`. **First the seven things that close version one** (`BACKLOG.md`, head of «Ready»), then a week of the
user's use. Then the one app in this app, page by page, each written new from eleven pieces: a trial card, then slices 1 to 7; old pages
left 24 → 0. It replaces the order of the path below: its steps 5 to 7 end in version one (Oggi from the device), 8 is slices 1 to 4
and its migration slice 7, 9 is slices 5 and 6; writing with no network, the gym and the Elenco on the device come after slice 4, then
10 and 11. Undo: one word of the user; delete this paragraph.

## Before: the rethink's path (decided 13 Dec, his «yc» on Q-528…Q-533; ADR-0070)
The plan of record: `docs/spec/changes/archive/2026-12-13-rethink/proposal.md` «Phase 3's hands» and
«Phase 3, the backlog through the path». Each step is one change folder and one PR when it starts:
0 the trials owed (desktop OPFS, first load; **done 13 Dec**, W-187) · 1 the food follows the day (BD-31; **done 13 Dec**) · 1b the open
defects of today's pieces (**done 13 Dec**: toasts on `<body>`, the rest measured) · 2 names and folders (**done 14 Dec**, #573, #575) · 3 one registry (**done 15 Dec**, #576) · 4 one write door (**done 15 Dec**, #578) · 5 one read
door · 6 the app holds his data · 7 Oggi in the app · 8 il tempo zoomed out + the one migration ·
9 the rest · 10 the server to its routes · 11 the phone shell · 12 kit and use · 13 spec and process.
The macro sessions' items are done inside the step their «Sweep 13 Dec» line names (BACKLOG).
**Next (Q-571 (a), his «ap yc» 18 Dec; the review of 17 Dec, §3 option B):** steps 6 and 7 for one job
only — acqua — end to end on his S22, before step 5 whole: the local store, the outbox, the sync, the
tap on Oggi; the read door grows only by what that slice reads. The path stops there if the tap is not
near its bound or the two databases do not stay equal. Undo: delete this paragraph (step 5 is next again).
**Then (Q-600 (a), his 18 Dec night):** acqua's tap met on his S22 (slice 9); step 5 starts now, change `2026-12-19-read-door`, while his phone's tables are counted against the server's each time it is near and on 25 Dec — a day not equal stops the work. Its build waits for Q-601…Q-603. Undo: «Q-600 c».

**The reframe (22 Dec evening; `docs/spec/changes/REFRAME.md`):** steps 6 and 7 are one work and start now, in
slices: the device answers Oggi's read, Oggi opens with no network, Oggi writes with none; the count of 25 Dec holds up
only the daily use, not the building. Steps 12 and 13 are no steps: their items run beside the path, in three lanes
(`BACKLOG.md`). The gym and the Elenco (9) before il tempo (8): Q-643, asked. Undo: delete this paragraph.
**The phone app sooner (Q-626 (a), his 22 Dec):** step 11, the phone shell, comes right after step 7, before 8, 9 and 10; its trial first (Capacitor loading the deployed page), else it waits for step 10. Steps 5, 6, 7 stay first; step 7 also holds the offline service worker (W-237). Undo: delete this paragraph.

## Before: one category end to end (decided 2026-11-29, his «yc» on Q-82…Q-87) — replaced 13 Dec by the path above
The whole review he asked (W-20; `LIFEOS/review/2026-11-29/review/index.html`): the goals,
his rules and the model of a thing hold; one idea is missing (a quantity that grows through
the day), the work went by layer and never finished a chain add → show → edit → use, and
the app carries more than he uses. No rewrite. Five goals, in order: log in one tap where
it shows · see the day as it runs · know if it is working · fast · small.
Each step is one change, one PR, one look at whole screens, and deletes its old pages
(the carried work per step: `docs/spec/changes/BACKLOG.md` «Ready», the head):
1. ~~**Clean-up**~~ — done 29 Nov (#413; «Done» below).
2. ~~**The count of the day, as tables**~~ — done 29 Nov (#414, #415; «Done» below).
3. ~~**Movimento**~~ — done 29 Nov (#416, #417; «Done» below).
4. ~~**The gym**~~ — done 29 Nov (#418, #419; «Done» below). Legs' tile → step 8 (W-32), the
   run's build → step 5 (W-33).
5. **Cibo's add and «what is next»** on the rail.
6. **Riposo and misure** — sonno and pesata added in place; the rest of `/aggiungi` goes.
7. **The day that runs** — one instrument, one grammar for every measure, costo too.
8. **The Piano rethought** — planning anything, learnt from what he does (W-21).
9. **Andamento and Obiettivi** from the counts; the bar settled.
Three checks come with the chains: every used type can be added and edited from Oggi; every
stored number is read by an engine or is on a list that only shrinks; a ceiling of reads
per page.

## Before: lifeos v2 build (ADR-0053, 2026-10-15 → 11-03) — paused 2026-11-06
The developer: "un'app completa per tracciare tutto il mio quotidiano… temporalmente
intelligente… astrarre e unificare al massimo". The v1 spec (`docs/archive/spec-v1/01–08`)
describes today's app and its issues; the v2 target is `docs/archive/spec-v2/`: one
timeline engine (kinds, entries, catalogs, templates, goals, metrics,
judgements, decisions), a hybrid schema, a parallel app, design boards first.
v1 gets fixes only; its open requests (gym auto mode, rests, coherent advice,
compact rows, filters, meal roles, day templates, micronutrients, food identity,
scanning) are placed in the v2 spec.
1. **Target approval** — **approved 2026-10-16** («target approvato»): ADR-0053, `docs/archive/spec-v2/*`, the design system and the
   "lifeos v2" boards (links in `docs/archive/spec-v2/README.md`). The boards keep
   taking the developer's comments while the code is written.
   - **Data refinement** (2026-10-16, migration.md «Refinement update»):
     audit of the 16 Oct export (135 items), corrections to approve, a
     marked estimate layer for every missing catalog field; then the boards
     run on the refined copy.
2. **Workspace** (ADR-0056, option B): v1 stays at the root, `apps/v2` next to it; `packages/kit` with
   the first slice that has UI; Vercel project and Neon branch for v2 with the first slice that
   serves pages (the developer creates them).
3. **Engines** test-first — **done 2026-10-17** (#203–#215): E1–E11 in
   `apps/v2/src/core/engines/`. Open, named on each engine's **Code** line in
   engines.md: E7's weights for day targets, distribution,
   recovery and habits (the developer's); each E7 part's scorer with its slice.
4. **v2 schema + converter + parity** — schema merged (#216, ADR-0057);
   converter, loader and parity in #217: the developer's refined export loads
   whole, and 626 numbers of v1 and v2 are equal. The trend weight's parity
   waits for the body slice.
5. **Slices**: day timeline + generic kinds → food → training → body and mind
   → habits, activities, goals → money and pantry → review. Each slice checked
   on the phone against the developer's data.
   - Day timeline, core (s139): `core/kinds`, `core/identity`, `core/day`
     (`loadDay`); the developer's 14–16 Oct read whole, no unknown kind or
     field.
   - `packages/kit` (s140): the boards' kit.css, tokens, fonts, icons, `F`
     and the components the day needs.
   - v2 app + V-01 (s141): Next in `apps/v2`, Better Auth, local PGlite
     loaded from the refined export; Oggi shows the timeline and the untimed
     items. Neon branch `v2` migrated (#222); the Vercel project and the
     phone check on Neon are the developer's (setup.md §10).
   - The day's Box (s144): Nutrients L1 (kcal, macros eaten + planned,
     where from, maxima) against the targets in force: a day's fixed copy,
     else the accepted week with the day's shift, as v1. Days with neither
     show none until E5 runs live on E4 (body slice). The day's scores wait
     for E7's weights. Filters by domain and state (find.md §4), remembered
     in the browser.
   - ⊕ and the entry sheet (s145): the kinds a plain form can enter (not
     meals, sessions, money or pantry: their editors come with their
     slices), the sheet generated from the kind's fields, done or planned,
     a time or a span (a night's bed the evening before), saved through
     `core/entries`. Rows: «Fatto» and «Salta» on planned ones,
     «Ripristina» on skipped ones, swipe left (or Delete) to the 30-day
     trash; a toast with «Annulla» for each.
   - Food, composer first part (s146): ⊕ → Pasto: foods and their products
     from the catalog (searched without accents, most eaten first, added at
     the last quantity), a stepper per line, the meal and the day with it
     recomputed live, role from the time unless chosen; the server rereads
     the catalog for each line's snapshot (ADR-0007). Next: Nutrients L0/L2
     and the macro kinds, estimate/scan, recipes, servings; drink-only
     meals as `drink`.
   - Editing (s147): «›» on a meal or a plain kind opens `/voce/<id>`, its
     composer or sheet filled with what was logged; a sheet writes only the
     fields it shows; a meal's old lines keep their snapshot (ADR-0007).
   - Saved meals in the composer: the recipes found by the search add all
     their foods (the preferred product when it is one), and the meal is of
     the recipe (`item_id`), as converted meals are.
   - Macro kinds (s150): the day's Box and the composer split protein,
     carbs, fat and fibre into kinds; the grams are the lines' snapshot,
     the catalog's estimates only give the shares (v1's fibre type lists
     split evenly where no grams were estimated); «senza stima» shows what
     no estimate covers.
   - Micronutrients (s150): the day's Box shows the vitamins and minerals
     the eaten foods carried (catalog estimates × grams; sodium from the
     lines' salt) against E5's EFSA targets from the person's sex and birth
     year; only micros some food carried, «n su m coperti · stime».
   - Servings and «Salva anche come pasto» (s151): a meal's servings
     multiply its foods (kept when not 1); a composed meal can be saved as
     a new recipe (a new name, its foods at one serving, the product as
     preferred) and is then of it.
   - Gym mode, first part (s153): ⊕ → Allenamento starts a session from a
     routine (most trained first) or none; each exercise's sets are
     proposed by E6 from its last two sessions, saved when ticked (RIR
     scale), with the suggested rest; add an exercise, finish (minutes).
     Oggi's sessions open in it. Next: loads per dumbbell (the developer's
     answer on v1's lateral raises), warm-ups, auto mode, flags.
   - «Stima a mano» (s156): the composer types a meal's totals instead of
     its foods; one line, confidence 0.60, `estimated`; reopens as typed.
   - Libreria (s157–s165, V-07): foods (products counted under them),
     saved meals and exercises; search and sort (use, name, kcal, protein,
     protein per 100 kcal, fibre, e1RM); pages for each; a food's editor
     (only changed values written, as typed), «Nuovo cibo» (also from the
     composer's empty search), «+ Prodotto» (brand, label values over the
     food's); a saved meal's editor and «Registra»; «Nuovo esercizio»
     (movement, equipment, one side); «Archivia» for all three.
   - Gym mode (s160): warm-up sets (not counted towards the proposal);
     loads per dumbbell, stored as the total.
   - Piano, first part (s159, V-08): the week's planned entries, «+ previsto».
   - Andamento (s158, s167, V-06): «Il periodo» over 7, 30 or 90 days (one
     read for the range): Nutrients averaged over days with meals, the
     weight (first vs last week's mean), training (sessions, per week,
     working sets, time), each day's kcal. Next: trackers, goals.
   - Oggi and Impostazioni (s166): water +250/+500 ml; theme per device;
     the 30-day trash with «Ripristina»; «Esporta i dati» (JSON).
   - Log again (s168): «Registra di nuovo oggi» from a logged meal (today's
     values), ⊕ «Di nuovo» (the last meals), «Duplica» a saved meal.
   - Obiettivi (s169, V-09): the goals in force with their progress (weight:
     now vs start, pace vs needed, ETA, on track; steps days on target;
     study hours a week) and «Nuovo obiettivo» (the pace derived and judged).
   **From 2026-10-23: dossiers first** (`docs/archive/spec-v2/method.md`, the
   developer's considerations of 10-22): each domain designed whole —
   evidence, an audit of the data, model, acceptance tests — and reviewed
   before its code changes. Order: training → movement (routes, trips) →
   day templates and routines → expenditure → micronutrients → meal roles.
   Added 2026-10-24: meal score (merged, slice in #264), day templates
   (merged), ranges (`dossiers/ranges.md`: zones per nutrient in the bar,
   caffeine and creatine, the day score; built #268–#271), targets
   (`dossiers/targets.md`: E4 + goal + model → the day's targets; decided
   by the agent at the developer's request, slice a built).
   Added 2026-10-25: pantry (`dossiers/pantry.md`, V-12: stock derived from
   purchases and what is eaten, the shopping list, batches; drafted and
   decided by the agent while the developer was away, for their review).
   Added 2026-10-29, after the developer's «la sessione palestra fa schifo»
   and the export of 29 Oct: session (`dossiers/session.md`: order,
   generated warm-ups, the screen's states, reversibility, resume), capture
   (`dossiers/capture.md`: ⊕ ranks instead of listing, the role stored,
   doubles, planned → done), activity (`dossiers/activity.md`: runs and
   cardio logged after the fact, steps as the phone's total), data repair
   (`dossiers/data-repair.md`: orphan exercises, meals without a role).
   Order: session first in the redesign's boards and code (developer,
   2026-10-29); urgent gym fixes shipped in #294. The session's states are
   on the canvas (board «Sessione — gli stati», 29 Oct). Then energy of the
   day (`dossiers/energy-day.md`: each session, run and the steps with
   their burn as a range, the day live, hours on feet instead of three
   levels; the week's targets unchanged), after the developer's «non vedo
   il loro consumo calorico».
   Added 2026-11-03: plan (`dossiers/plan.md`, ledger PLAN-33…35, CONTRA-04: blocks
   with real meals and rotations, layers = areas, if-then rules across areas, suggestions
   from his history, «scheda» for «routine»). Decided 3 Nov («ok alle raccomandazioni»); code parked on `archive/s247-v2-plan` (phase 4).
   Added 2026-11-03: objects (`dossiers/objects.md`, ADR-0060 proposed, ledger
   FOOD-44…48, TRAIN-37: families — level, variant, copy, merge — for every catalog;
   the brands' weighted mean; formats and price per kg; intakes as items with a dose;
   one meaning for running). Decided 3 Nov, ADR-0060 accepted; slices a–g built (#323).
   Added 2026-11-03: compounds (`dossiers/compounds.md`, ledger FOOD-40:
   creatine stores filling and emptying day by day, caffeine judged at his
   own bedtime and said only when it matters; slices a–c).
   Added 2026-11-03: costs (`dossiers/costs.md`, ledger HOME-14: what a
   line, meal, day, week and typical day cost, always «≈», kept apart from
   Soldi's money spent and the pantry's value; price snapshot on new lines,
   no migration; slices a–d).
   Added 2026-10-30: sleep (`dossiers/sleep.md`, ledger BODY-29: a broken
   night is one period with its hours and time awake, naps counted in the
   24 h and described, the sheet says the dates; fixes `nightOf` reading the
   first piece only and the form placing a piece before 04:00 on the night
   after), built 30 Oct in #312; left: nap words, a day chip per time,
   Oggi's bar with the gap drawn.
   - Training dossier, first slices (s173): E6 trend, expected reps,
     learnt and adaptive rests, session length; gym mode with «Inizia» and
     the setup delay, «Automatico» (sets assumed until «Fine»), RIR on the
     last set, readiness, an exercise's own rest and setup, the minutes
     left; the trend on the exercise's page. Then: dumbbell loads by the
     rack's pairs; one side at a time on the set's clock; the session score
     (E7: progression with sets at another load brought to the proposed one,
     volume, effort, rests; parts without data named); «Prima:» the night,
     intake, carbs, coffee and creatine days before the session.
   - Estimates in the library (s171): a typed estimate saved as a saved
     meal with its totals, from the composer or later from `/voce/<id>`.
6. **Switch** when every v1 screen id is covered and parity is green.
   Decided 2026-10-17 («voglio utilizzare la nuova versione quanto prima»):
   switch now for food and the day (load the refined 16 Oct export), gym
   in v1 until gym mode is in v2, then bring those sessions over. The import
   is `npm run import:sessions` (setup.md §10 step 6).
In parallel on v1: ADR-0052 B (merge) and C (CSV), if still wanted before v2.

## Open items owned by the user
- **PRs to review and be able to explain** (CLAUDE.md rule 6, deferred): #126–#186; pick 3 to walk through.
- **Habits the learnt expenditure needs (ADR-0041/0042):** weigh in every morning; close each day.
- **Assistant:** off unless `ASSISTANT_ENABLED=true` ("no AI for now", 2026-10-09).
- **Security:** rotate the production DB password pasted on 2026-09-30, unless already done.
- **Decisions:** ADR-0007 still `proposed`; "What I learned" missing in most ADRs; a retro for s71–s102 never run.

## Backlog (v1 era; each item now lives in docs/archive/spec-v2 or is dropped there)
- Back-test of the learnt expenditure on the developer's export (refactor plan Phase 2)
- Training: deload suggestion, one rest field (planned; actual derived) — ADR-0049 leftovers
- Code: routes ≤ ~150 lines, logic in `core/`; drop `user_settings.target_*` (deprecated by ADR-0008)
- Sleep import from Health Connect / Apple Health, if a native shell or an export becomes available (ADR-0031 tripwire)
- Offline logging at the gym (ADR-0019 tripwire)
- Movement extras: stairs, bike commuting
- Finance: accounts and balances, bank/PayPal importers, monthly report
- Day planner, tasks/habits, rewards over an event stream (the timeline already shows every logged kind)
- Notes bridge to the Obsidian vault; home bridge on a LAN device — needs its own ADR
- Assistant: more tools, streaming — only when it is turned back on
- Template meta-loop: reset `ai-native-starter`; record what this project taught in its TEMPLATE-CHANGELOG

## Done

### One write door — the path's step 4, change 2026-12-15-write-door (#578, 15 Dec)
Shipped: the door and the Writer, 79 verbs each with a property test and one undo (`revert`), the verbs' table, «Nell'Elenco» (its word key refused, W-207), writes outside the door 162 → 22 (`plans/`, step 8).
Decisions: Q-544 (a), Q-552 (a), Q-546 (a). Lesson: writes got about a fifth dearer (178 → 213 statements on 26 calls) and no floor row moved; a target was written before counting what stays. Carried over: the review's findings 2 and 3, Q-570…Q-574 (finding 1 fixed 17 Dec).
Cost: #578 alone 1.699 model calls, 1,1 M output, 282,8 M cache read; 13–15 Dec in all (step 3's retro in brackets): 5.905 calls (1.155) · output 3,9 M (0,7) · cache read 1.018,6 M (184) · 22,9 h (5,4) · 35 PRs (2) · CI 236, 12 red (50, 6) · 35 builds (2) · 1 round turned down (0). Review: `docs/spec/changes/archive/2026-12-13-rethink/review-2026-12-17.md`. The interview is owed.

### One registry — the path's step 3, change 2026-12-14-registry (#576, 14–15 Dec)
Shipped: one `Type` (`core/kinds/types.ts`, four forms) that `Kind`, `CatalogType` and `Signal` are read from; compares with a type's name 115 → 24 by four rules (traits in `traits.ts`, signals' parts read by `partOf`/`entriesOf`, one type's own code in maps by type key, the intake flag's left for FD-64), the 24 a named list `scripts/type-keys-left.tsv` held by `check.py` (Q-543 (a)); seven signals declared with their entries (OBJ-83…86, Q-541 (a), Q-542 (a)); the slots `band` and `variants` declared only (Q-539 (a)); the replay made cheap (the weather frozen, a 119-page sample per slice, his «yc»). Every slice: the registry dump equal, the replay equal but the export's `timings`, no test edited. The full replay `replay-step3-full` vs `replay-base` (15 Dec, 59 min): 5.001 pages, 0 server failures, 4.997 equal; the export but its `timings`; 3 open `/cibo/elenco` boxes the base saved still loading, each byte-equal to `replay-q541`'s loaded copy (`cmp-step3-full-base.txt`).
Decisions: the old shapes stay as views and leave with the pages redone in steps 8–9 (Q-543 (a)); the pantry's signal named «scorta del cibo» («scorta» is OBJ-21). Lesson: a task's final rule («the lint with no baseline») was written before counting what could not leave in the step — count what stays before writing the rule; a handoff's «Next» named two old pages (rule 12) — grep the backlog's «redo whole» before listing a file as next. Carried over: the 3 one-type lines (not scheduled), the 21 on pages of steps 8–9 and FD-64; step 4.
Cost (`retro-stats.py`, 14–15 Dec, every change of those days; beside it step 2's retro, 13–14 Dec): 1 155 model calls (3 551) · output 0,7 M (2,4) · cache read 184 M (644) · active 5,4 h (13,5) · PRs merged 2 (27) · CI runs 50, 6 red (166, 9) · production builds 2 (27) · rounds turned down 0 (0); this change's own: not split out — #576 was not merged at the count, so it sits inside «elsewhere» (563 calls, 0,3 M out, with main's and other branches'). The interview: skipped by his «skip», 15 Dec.
<!-- retro skill appends compressed entries here, newest first -->

### Names and folders — the path's step 2, change 2026-12-13-names-folders (#573, #575, 13–14 Dec)
Shipped: the replay (`scripts/replay`: his export, every current page, byte-compared); v1's converter out (Q-530 (a)); 0 Italian names in the code (TypeScript's rename by symbol, 2.103 + 192 places, keys 85, 37 files; the spec's prose 1.836 words; a lint guard holds it); the workspace `shells/web` + `packages/core` (Q-536 (a), his Root Directory switch); `migrate.yml`, the GitHub environment and the Neon branch `prod` (Q-529 (a)), the first `db-backup-prod-…` artifact seen (806 KB). Every task's replay equal but the weather, a server action's hashed id and the crawl's own timings.
Decisions: short paths (`core/food`) kept in docs; `packages/model` left to step 3; history keeps its names. Lesson: a rename is searched by the old name in the tests and guards too — `guards.test.mjs` held «environment: v2» and #575's `test` went red once (RULES_LOG, Open); Vercel installs only the shell's tree, so its build deps live in `shells/web` (080d0686). Carried over: the environment `v2` deleted (his); step 3.
Cost (`retro-stats.py`, 13–14 Dec, every change of those days; beside it the stati's retro, 11 Dec): 3 551 model calls (1 010) · output 2,4 M (0,9) · cache read 644 M (188) · active 13,5 h (4,3) · PRs merged 27 (2) · CI runs 166, 9 red (31, 1) · production builds 27 (2) · rounds turned down 0 (1); this change's own: #573 603 calls, 0,4 M out, 114 M read; #575 488, 0,3 M, 90 M. The interview is owed (he was away, «ap»).

### Gli stati, round 2 — change 2026-12-11-stati-2 (#519; #520 its data repair, 11 Dec)
Shipped: a pasto has no stato of its own (W-102); a figlio of an archived genitore changed again (MOD-23, Q-447 (a)); the study of M1–M9 on five sources and his export — «In umido» (the liquid eaten), every factor the median of every source with its band, a measured food's own factor, potatoes kept and warmed (FD-96; Q-448…Q-450 (a)), three pairs added (uova lessate, patate and carne al vapore); «nessun dato» tiles for keeping and warming on every gruppo (Q-416 (a)); the stati by place (PAT-113; Q-456 (a)): as bought set on the cibo by the lock held, three chips, two can be on (Q-457 (a)), the cotture on a saved pasto's riga, all in view (Q-458 (b)), keeping and warming on the day (Q-452 (a)'s row). Decisions: no yield per cibo (Q-454 (a)); a pasto's cooked weight goes to the ricette study (Q-459 (a), W-159); no stato of his own now (Q-460 (a)). Turned down: screen 2's look B, the tall list (W-166) — one refusal, answered by a study, not a second build. Lesson: a count's «why» is a claim too — «he taps the same pick each day» and «together 6 of 7 times» were his presets arriving, seen only when `catalog_parts.defaults` was listed beside the day's righe. Carried: #520 (39 righe «Lessato» → «In umido») after his «migrate v2»; not seen on his phone. Cost (`retro-stats.py`, 11 Dec, every change of the day; beside it the gym's retro, 5–10 Dec): 1 010 model calls (4 296) · output 0,9 M · cache read 188 M · active 4,3 h · PRs merged 2 (#517, #518) · CI runs 31, 1 red · production builds 2 · rounds turned down 1; this change's own replies are in «elsewhere», 663 calls.

### The gym, redone from the study — change 2026-12-04-gym (#479–#482, #491, #499, #501–#507, #510–#515, 4–10 Dec)
Shipped: the live gym of round K from a usability study on his export (PAT-63: one level, the esercizi's row on top, a held chip's verbs as tiles, the count as − n + tiles, every «cos'è» with its «?»); the setup counted before a serie (TR-62); one side at a time by his taps, two rows sx · dx read as one, the bar of two halves, dx's own reps, the count's tile lit on its side's half (TR-13); «Rifai», «Chiudi», «Salta», «Dopo» out (TR-07); the pausa's beep with the app hidden; the RIR starting on the serie before's; the last time inside the bar; the load in a serie's colour, a star for his best, the reps on a live forecast (TR-21, TR-23); the advice of now above the key (TR-34); a finished sessione changed on the day, and one look for a sessione and an esercizio on the day and in the Elenco (PAT-30). | Against the tasks: 3 met (20 rounds; W-129 whole, his notes of 5, 7 and 9 Dec); 1 partly (TR-13's reads built and tested; body weight + zavorra in e1RM and the tipo «a tempo» not built — `sets.ts` `e1rm(reps, kg)`, `read.ts` kinds); 2 decided, not built (Q-352…Q-356 (a): TR-63's verdict, TR-50's band, TR-12 at 60 s — `score.ts` still reads «±30 % of the planned»). | Decisions: Q-348…Q-356, Q-363…Q-365, Q-375…Q-379, Q-388, Q-416…Q-423, Q-426…Q-435 (BACKLOG «Done»); 2 rounds turned down (round 3 of the live screen, W-107, 5 Dec; round 17b, W-161, 10 Dec: «è troppo complesso… le scelte combinate»). | Cost (`retro-stats.py`, 5–10 Dec, every change of those days; beside it 4 Dec, the stato's day, by the same script): 4 296 model calls (3 669) · output 3.1 M (2.5 M) · cache read 862.7 M, ≈ 201 k a call (628.0 M, ≈ 171 k) · 38 sessions, 17.9 h active (30, 14.8 h) · 34 PRs (27) · 209 CI runs, 14 red (176, 11) · 33 production builds (15). The gym's own first 18 PRs: 2 838 calls, 547.7 M cache read, #482 alone 1 126 calls and 240.1 M. The stato entry's own «5 499 calls, 22 sessions» was counted by hand before the script and is not comparable. | Lesson (Claude's; the interview skipped by his «andiamo avanti»): the tasks file stopped being the plan — its three boxes were never ticked, task 3 became a log, and «W-129 is whole» became the finish line, so two rounds he had decided (the model's reads, the references) were never built and no one saw it until this retro; and one change made 19 PRs against «one PR per change». | Carried: tasks 1 and 2's builds (BACKLOG session 7's row); the delta and the archive; `Gym.tsx` at its 800-line ceiling; still to hear: the pausa's sound with the screen off (W-132), how the forecast, the stars, the advice and the lit half feel; W-144, W-34, W-54 (4)(5).

### Lo stato — change 2026-12-04-stato (#465–#475, 4 Dec)
Shipped: a riga's stati «come comprato → come mangiato» (FD-96: parte edibile → cottura → in frigo / in freezer → scaldato, one per group, the impossible refused by `allowed`; USDA R6 retention by gruppo, CREA water, resistant starch from §16's studies), saved on the riga (migration 0014, FD-95 folded); the factors beside each micro and macro in the box's columns, a cibo's own factors and its share of resistant starch held in its Elenco box; the pasto's keeping row (In frigo, In freezer, Scaldato on each riga that can take them, the pasto's voto after the tap); the texts of gruppi, nutrients, kinds and stati in place (kit `About`, `InfoTile` `explain`). | Against the tasks: 1, 3, 5, 7–11 met; 2 partly (yields not read); 4 partly (the delta lacks §26–§31 and the stati's PAT: before the archive); 6 partly, by design (esercizio, tipi, voci to their changes). | Decisions: Q-303…Q-340 (BACKLOG «Done»); 4 rounds refused or corrected (W-92, W-93, Q-336, W-94). | Lesson (his, 4 Dec): «la cosa più frustrante è vedere che il contesto si riempie immediatamente e che abbiamo speso molti più token… facevi un po' più di errori banali, tipo nel non riutilizzare codice e grafiche» — counted: 4 Dec 22 sessions, 5 499 model calls, ≈ 183 k tokens re-read a call, 22 PRs, 139 CI runs; the reuse slips are now design.md 4 + `round-lib` `piecesOff` (#475). | Carried: the delta and the archive; the yields; W-95 → Q-341 (numbers in the retro). The interview stopped after its first question (his «andiamo avanti»).

### The gym — change 2026-11-29-gym (#418, #419, 29 Nov)
Shipped: a live sessione takes the whole screen in three parts (PAT-63: the strip over, the cube as ground with the lit serie ringed, under it two step tiles and one key that is the clock, its colour the state; the last time behind and beside; the pausa stepped and kept per esercizio, TR-07); the ramp by his last four times and the reps rule «as last time, one more on the weakest» fixed by replay on his 29 sessioni (TR-03, TR-30, TR-31: «as done or one more» 55 → 64 % of sets); auto mode, the superset and the start delay deleted (TR-14…17); kit `LiveStrip`, `LiveFoot`, `ClockKey`, `StepTiles`. Decisions: Q-101…Q-128 (BACKLOG «Done»); VIS-111 «free text two lines at most»; TR-22 the comparison drawn, never a sentence; TR-40 a run is a tragitto «di corsa» (Q-128 (a)). Lesson: the screen was built twice and refused twice from a sketch and a few words; it passed only after studies on the real pieces — what he does counted, priority, then the look — each shown before a build (design.md 3, memory «usability study before a screen»). Carried over: Legs' tile and Q-126, Q-127 to the Piano's rethink (W-32; the rule `idleSteps` exists, on his export the ciclo said «Legs» on 32 of 39 mornings); the run's build and the script for his 7 old runs to step 5's add (W-33); Q-124 (the past behind, for every instrument) with W-31; the look's weak points (the pausa's tile against the rare keys at 320, nothing tried with a thumb) to his first real session; W-30 (the ui-check baseline).

### Movimento — change 2026-11-29-movimento (#416, #417, 29 Nov)
Shipped: the signals' engine (`core/engines/signals`: by sum, by reading, by decay, by rate, the state) with its first readers — the day's steps (BD-40: readings, never a sum; a period reads the last by hour), «speso finora» by the hour (BD-32), a tragitto priced inside «Passi» (BD-43), movimento's state (BD-45, new, drawn nowhere yet); the dock rethought (PAT-99: chips that leave when done, «Passi» whole and «+ n», the edit in the strip, the sheet deleted); a tragitto logged in place from a percorso's row (`/aggiungi/tragitto` deleted); a percorso's box in the Elenco with its values changed on their tiles; one rule at the door — a voce that is not a pasto shows no sentence and no pill (`voce-face.ts`); six «reach» rows are numbers on tiles, the box baseline 11 → 8. | Against the roadmap's line («a reading and a tragitto added in place, the lane, the burn counting a tragitto, edit on the tiles»): three of four met; **the lane not built** (Q-93 (a): it waits for step 7), and the add and the dock are met only «per ora» — his W-26 on the run's page: «Continui a fare queste modifiche ma sono insensate… non ci siamo proprio», adding redone whole at step 5; a percorso is still made on the old page. | Decisions: his «yc» on Q-92…Q-100 and at stop B; 32 small ones by Claude (the archived proposal, «Decided by Claude»). | Lesson: an `ap` run built the edit of the dock and a row in the «+» panel, each correct to its approved text, and he rejected the whole they belong to — a piece of a thing he has already called wrong (W-16, 27 Nov) is not worth building before that thing's picture; and he judged the model (what an assunzione is, W-27) only when he saw a screen, so a step starts from the model as a picture, not from its tables. | Carried: BACKLOG «Ready» steps 5 and 7 («From movimento»).

### The count of the day — change 2026-11-29-count-of-day (#414, #415, 29 Nov)
Shipped (spec only, no code, no screen): MOD-65 — the signal of MOD-01 finished: every quantity that changes through time is declared once (parts, how it grows: sum · reading · decay · rate, or a state; frame; budget; projection) and one engine will give its level at any hour to the lane, «al momento», the day and a period; BD-40 (passi are readings at an hour, the last is the day, never summed; the larger of reading and spans on foot), BD-43 (a tragitto details the readings, never adds); OBJ-80…82, REL-73…80, the relation word «details». | Against the tasks: 1–5 met; ATT-159 and ATT-160 not merged (a voce's attribute row must be a slot of the box's plan: code) — carried to step 3. | Decisions (his «yc» on Q-88…Q-91 (a)): no new word; judged by the hour only water — replayed on his 27 Nov export, his usual day misses a real one by 12–15 points of the day's kcal at every hour, no better than a straight line, so the review's «expected by each hour» was dropped. | Lessons: (1) Claude's first count read a riga's kcal as the amount (it is per 100): found only when one real day was drawn — one known total is checked against the app's rule before any replay; (2) six correct tables did not give him the whole («mi è molto difficile avere il quadro completo»): a model step is shown as a picture on one of his real days, blocks lettered, tables second (memory `model-as-picture`); (3) #414 was merged before stop A: a spec PR at a stop says so in its title. | Carried: the signals' engine and its first readers (step 3); the spend and the balance by the hour, not counted; `model.md` is 305 lines (check.py WARN). The interview was skipped (his «yc»).

### The clean-up — change 2026-11-29-clean-up (#413, 29 Nov)
Shipped: the reads per page counted in CI (Oggi 54 statements, ceilings only shrink); two dead redirects and a copied `fold` deleted; `ARCHITECTURE.md` current; what he does not use put away by one word in the registry (`away`: money, pantry, cucinato, attività, lettura, faccenda, his trackers; 16 → 12 doors in «+», no Soldi chip, 8 → 5 goals listed); the Elenco with each type's sort keys both ways, one head on five lists, «Tutto» removed. Decisions: his «yc» on Q-85 (a) and on stop B (W-22); come stai, diario, misure stay offered; no voto key for scheda and percorso. Lesson: of the review's dead-code list, checked in the code, 13 «unused» kit pieces were all used, 2 of 3 redirects and 1 of 5 `fold` were dead, and «14 reads» were 54 — a list from a sweep is a premise, never a delete; and a before | after page that shows old rows unchanged reads to him as their approval asked («queste tile sono tutte deprecate»). Carried: the 46 functions and 20 fields «only tests read» (step 3's use test), Oggi's 54 reads, the percorso's and scheda's boxes (steps 3, 4), Andamento and Obiettivi whole (step 9), a gallery sample of the sort band.

### The types left — change 2026-11-29-types-left (#411, #412, 29 Nov)
Shipped: the 41 box lines by nine rules, the baseline 41 → 8 → 11 (three «reach» rows seen once the third box was measured); every voce of the day through `planBox`, the day's third box and the kit's `EntryDetails` deleted, no voce leaves the day for `/voce/<id>`; a voce's numbers changed on their tiles (round 2b); PAT-108 with its two new sentences. | Against the tasks: 1–4 met (24 boxes byte-equal for round 1); 5–8 never built, carried by name into the review's steps; stop B never held — his answer to round 2's photos was Q-81 («e il loro utilizzo?»), W-20 and the whole review, so round 2's boxes are built, not approved. | Decisions: his «yc» on Q-77…Q-80; fourteen small ones by Claude (BACKLOG «Decided by Claude»). | Lesson: round 2 removed the only way to change a passi's number and no check saw it (he did); a box round with no owner of «add → show → edit → use» opens holes — the chain test of the review's §9. No interview held: he was away («yc»); his three retro questions wait for him.

### Cleanup and one model — the plan of 6 Nov, phases 0–4 (6 Nov → 29 Nov)
Shipped: phases 0–3 on 6 Nov (freeze; the audit `docs/spec/audit-2026-11/`; the one horizontal spec, ADR-0061; the guards, #327–#328); phase 4 «one type at a time»: v1 retired (#330), kit patterns, tracker, food and meal, exercise and scheda, the Piano (#332–#349), then five-places, one-model, kit-shell, types-left (entries above and the change archive). | Replaced 29 Nov by «one category end to end»: the review found 24 of 31 pages still old after three weeks by layer. | Never done: money and pantry (put away, Q-85 (a)); PL-60 (a food blocco's real kcal judging its share of the day) — carried to the Piano rethought. | The plan's full text: this file's history before 29 Nov (`git log -p ROADMAP.md`).

### The kit shell — change 2026-11-28-kit-shell (#409, 28 Nov)
Shipped: PAT-108 — a Box's slot is data in the shape of its instrument and `PlanBox` draws the approved piece; four of its holes closed (`before`, `misure`, `between`, `children`), `planBox` the one door for 11 types with a 41-line baseline that only shrinks; the link tile opens the Elenco by id; the conformity check on `/kit` (319 cases per width); FD-55's floor 0,75 and the ruolo in a pasto's macro chevrons. | Against the tasks: 1, 2, 4, 6 met (24 boxes byte-equal before and after); 3 partial — the model stands, the kcal track in a pasto's box was rejected and reverted (W-17); 5 met for cibi and pasti, a sessione's and a scheda's members not; no stop B was held, the one new sight was refused. | Decisions: his picks Q-66, Q-72, Q-73, Q-74 (a); by «yc» the `bands`, Q-75, Q-76 and the close. | Lesson: plumbing proven by equal bytes went through five slices without a remark, the one new sight was refused at once — a photo is a stop B only whole, before and after, saying what to look at; and two «Build» lines of the proposal were wrong until counted (the link column existed; by name 325 of 2.090 lines would miss). | Carried over: the 41 baseline lines, the day's third box and the word tiles (group 3); the band on top with Q-72's spend (W-17, group 4); a pesata's and a night's box not seen in the app; W-18.

### One model — change 2026-11-28-one-model (#407, 28 Nov)
Shipped: MOD-64 «a part's range comes from its whole's range» (the mirror of MOD-61); FD-55 «porzione» in a pasto's voto (model `food` v3, 14 %, replaces «fit» + «timing»), Oggi's macro chevrons on the same ranges, FD-31's hard-day floor wired, ORCA's relation «moves». | Decisions (his two «yc»): Q-69 (a) the rule for every measure, Q-70 (a) the day read whole and live, Q-71 (a) the kcal target stays the week's (BD-31). | Lesson: the tables found the cause before any formula — 0 of 1 127 voci had a blocco, so the one «portion» criterion never ran; and a replay on his export with the app's readers showed the cost (39 voti down a band) before he merged. | Carried over: the other budgets (BACKLOG «Ready» 1b), the kcal zones on a pasto's bar and the moves by name (group 2), a photo of the tile at 320.

### Phase 4 step 5: the Piano — change 2026-11-07-piano (#339–#349, 7–12 Nov)
Shipped: blocchi and cicli as catalog objects (MOD-36) on the generic page, «Nuovo blocco/ciclo» generated, the kit «Ogni quanto» (six kinds, «nel ciclo» last), the Piano of a day from blocchi on Oggi and Oggi · Piano, previsti written with `entries.block_id`, «Ripeti nel Piano», «Rec» → three Obiettivi (his 2211/167/61 kept), steps as blocchi «nel ciclo» with the caffè following its anchor; day models, habits and `slots.ts` gone; migrations 0006–0010 each dry-run on his export and checked after; the first v2 restore drill (pass) | Acceptance (plan.md): 2, 3 (tests), 4 and 6's targets met; 1 partial (no «18 % del giorno»: PL-60); 5 (PL-50) not in this change; 6's «Nuovo ciclo» deletable not checked | Decisions: Q-14…Q-18 his picks, Q-19…Q-24 by «yc» (logged with undo) | Lesson: a pure engine test (caffè 07:30 → 08:10) proved the pattern before any screen; a long report with IDs hid the one action he had to take | Carried over: PL-60 share (ROADMAP «Now»), Q-25 drop of the old tables, the item named for a weekday (PL-02).

### Phase 4 step 4: esercizio and scheda onto the generic pieces — change 2026-11-07-exercise-scheda (#338, 7 Nov)
Shipped: esercizio on the generic ObjectPage; the scheda with a page, «Inizia», its exercises composed on the kit Composer (lines without quantity, Su/Giù) and «Schede» in Corpo · Elenco; the kit Timer drawing the gym clock (same HTML in 7 states); pages −5 | Decisions: scheda «Parti da» only, no variants (decided by the agent); Q-13 to the inbox | Lesson: a refactor of a live screen is proven by recording its output before and after (HTML here, pixels for the composer) | Carried over: Q-13; a dev-only React key warning on the exercise page; TR-37 duration on the scheda page.

### Phase 4 step 3: cibo and pasto onto the generic pieces — change 2026-11-07-food-meal (#335–#337, 7 Nov)
Shipped: cibo/prodotto label values in the registry, edited in place with an exact undo (source kept); cibo and pasto on the generic ObjectPage, `/componi`; the food composer and ⊕ on the kit `Composer`, `Find`, `Capture`, ⊕ over the page (`@capture`); doppioni on the one name detector; pages −8 | Decisions: Q-11 and Q-12 «scegli tu» → (a) (PAT-43, PAT-60) | Lesson: he merges each PR within minutes — check the PR in its own call before every push and branch again from main; a shared kit piece inside a page (ObjectForm, Composer) must be photographed with its folds open and before/after | Carried over: nothing in the change; «In casa» waits for money/pantry.

### Refactor phases 4 and 6, the movement model, the Today review — s89–s102 (2026-10-10 → 10-11, no retro yet)
Shipped: reps left per set and progression gated by them, readiness and volume notes (#171–#172, ADR-0049, migration 0035); Today as one page and one timeline of slots, entries, sessions and the day's events, entries edited in place, slot suggestions, one nutrient bar, score row (#173–#178, #180, ADR-0050); steps count from zero and the level is time on your feet, on the trend weight (#179, #182, ADR-0051); set times that survive a misclick (#181); week navigation and a month calendar (#182). Phases 0–3 of the 2026-10-09 plan were done before (see below) | Decisions: ADR-0049 A×4, ADR-0050 A; ADR-0051 delegated | Lesson: #178–#181 shipped in a hurry were sent back ("non volevo un lavoro così frettoloso"): check every touched surface on the phone against the developer's data | Carried over: retro; the spec.


### Refactor, phases 2b–3 and the audit — s77–s88 (2026-10-10, no retro yet)
Shipped: the goal and the weekly check-in (#157–#158, ADR-0043), export of calibration factors (#159), day programs with slots, shift and new moments (#161–#163, ADR-0044), the goal as kind + target + day with planned pace (ADR-0045), an audit on the developer's data with five display fixes (#164), the goal as the one source and recomposition with a target (#165, ADR-0046), "This week" (#166, ADR-0047), the check-in made optional (#167, ADR-0048). Migrations 0031–0034, 570 tests | Decisions: ADR-0044 A×4 ("procedi"); the rest delegated ("fai tutto quello che ritieni meglio") | Lesson: features shipped faster than the developer could try them, and layering a goal on day types without retiring the old fields made the app look broken ("forse va rifatto tutto da capo"). An audit on the developer's own data showed the engine right and the concepts overlapping. Explain a feature in one plain sentence before shipping it, and retire what it replaces in the same PR | Carried over: retro; second audit on a fresh export; "What I learned" for ADR-0040–0048.

### Refactor, phases 0–2a — s71–s75 (2026-10-09, no retro yet)
Shipped: Phase 0 — snacks placed by their time, Lidl receipts (quantity under the item, no discount summary, shop from the chain), barcode in every browser (ZXing ponyfill, HD, check digit), implausible weigh-ins confirmed and all but ignored, assistant behind `ASSISTANT_ENABLED`, an export uploaded as a pack explained, a hydration bug on /ingredients/new (#151); Phase 1 — one day engine `core/day` for every screen, carbs take the rest, Trends shows dynamic days' targets (#152, ADR-0040); Phase 2a — expenditure learnt from the whole log and scale (#153, ADR-0041), closed days and a learnt factor on estimates (#154, ADR-0042, migration 0030). 505 tests | Decisions: plan D1–D5 accepted ("procediamo"), D7 and the details delegated | Lesson: simulation with a known truth chose the estimator — 14-day Kalman windows wasted the data (±0.065 after 12 weeks) and "estimates are less sure" alone changed nothing; a learnt bias did. A push after a merge happened again (#154 → #155): check the PR state in its own call | Carried over: retro; the developer's review on the phone; "What I learned" for ADR-0040–0042.

### After the S11–S12 retro — slices s45–s60 (2026-10-02 → 10-03, no retro yet)
Shipped: steps at one cost per step (ADR-0032); a "+" in every section, adding only from it; where things live — sub-tabs everywhere, Today in Summary · Food · Training (ADR-0033); 24-hour times, energy as spending / eaten / verdict; the assistant shown at work; packs — a starter for every new account, import from Settings — and sign-up by one-use invitation (ADR-0034); tabs by moment: the Plan tab (the month as a calendar), Training as a library, program days as lists with skip (ADR-0035); speed — Today's views switched in the browser, food edits optimistic with "The day with the plan" live, one parallel round of queries; the dynamic-day fix and migration 0024 (#141). PRs #126–#141, migrations 0022–0024, 438 tests | Decisions: ADR-0032–0035 (0035 delegated) | Lesson: the developer's export loaded into the preview account found in minutes what a day of screenshots on test data hid — the first-food copy without a dynamic type's mode (no targets: no energy bar, empty rings) and an importer that silently dropped the same fields; the round-trip test now seeds them | Carried over: retro for these slices; developer review on the phone; "What I learned".

### S11–S12 — The day as a plan, design review, body and sleep (2026-10-01 → 10-02, retro 2026-10-02)
Shipped: day page as a plan (plan / start / record training, goal line with the balance wanted / with the plan / so far, NutrientRow "colour = state", macro bands); training programs as a cycle with per-day overrides; gym mode fixes (clock, rest, warm-ups) and exercise guides with double-progression targets; smarter weigh-ins (context, trend, BMI); movement from the most measured source; sleep; the whole design review — 360 px at 120 % text in every theme, tabs by task (Today · Training · Food · Progress · Assistant), the "+" and sheets, autosaving settings, compact lists, delete with confirmation. PRs #105–#125, ~400 tests | Decisions: ADR-0021–0031; design choices S1–S7 delegated to the agent | Lesson: real use found what tests missed — the gym clock that never started, sets planned as already done, sleep that a phone's time picker never saved, a client constant rendered as a function; each is now a test, a lint rule or a note in the agent's memory. The phone emulation and the 360 px / 120 % audit caught every overflow the developer saw | Carried over: developer review on the phone, "What I learned", the movement extras and sleep import (backlog).

### S08–S10 — Pantry, energy, assistant (2026-10-01, retro 2026-10-02)
Shipped: pantry (products of any kind, purchases, counts, derived stock, shopping list, batches as portions, reminders); energy model with ranges (BMR, everyday level, walking, training done and planned) and calibration from the weight trend; dynamic day types (gain / recomposition / cut); the assistant (encrypted key on the server, tools with Undo, attachments, barcode → Open Food Facts); installable PWA. Migrations 0014–0016 | Decisions: ADR-0014, 0017–0020 (0021 corrected the model's double counting the next day) | Lesson: a column on an existing table broke production until migrated (#103) — new tables first, and the migration gate now checks a real `migrate.yml` run, not a label | Carried over: the assistant never tried with a real key; developer review.

### S06–S07b — Training and one edit model (2026-09-30 → 10-01, retro 2026-10-02)
Shipped: exercises, typed sets, sessions planned/done, routines, burn as a range; importers that reproduced every hand-made tonnage; muscle groups and movement patterns with icons; Training as progress; live gym mode; one edit model everywhere (drafts, pinned bar, Undo, trash with a 30-day purge); training logged from the day like food. Migrations 0008–0013 | Decisions: ADR-0005, 0013, 0015, 0016 | Lesson: Vercel's 100 deploys a day ran out twice — slices are grouped into fewer PRs, previews only for schema changes | Carried over: developer review on the phone.

### S01–S05 — Walking skeleton, nutrition, day types, interface, themes (2026-09-29 → 09-30, retro 2026-10-02)
Shipped: v1 live on the free tier (auth, ingredients, meals, daily log with snapshots, export, CI, backups, restore drill passed); day types with targets stable for past days; phone/desktop layouts, smart search and sorting; planned vs eaten, estimated meals, moments, tags, ratings, day-quality score; themes as tokens, light/dark/system; trends and analysis on 7/30/90 days; FitForge and lifeos importers. Migrations 0001–0007 | Decisions: ADR-0006–0012 | Lesson: two same-day production incidents — a PR merged before its migration (#22), and an inline function passed to a client component (#44); both now guarded (CI gate; render pages locally before a UI PR) | Carried over: ADR-0007 still proposed; the developer's review of S01–S05 on the phone, never done; review-and-explain-each-diff (CLAUDE.md rule 6) suspended at the developer's choice since 2026-09-30.

### S00 — Foundational decisions (2026-07-23 → 2026-09-29)
Shipped: ADR-0001..0004 + 0006 accepted; 0005 deferred to training by design | Retro (2026-09-29): comprehension questions skipped at the developer's choice; Q07 — the decisions hold for v1, and a home server/bridge for domotics, Syncthing and finance is planned later; Q08 — from now on the agent writes code and the developer reviews each diff and can explain it before committing | Lesson: not recorded — Q09 was not answered, and it must be in the developer's words | Carried over: "What I learned" sections.
