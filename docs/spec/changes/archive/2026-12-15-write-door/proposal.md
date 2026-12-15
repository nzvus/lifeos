# Change 2026-12-15-write-door — one write door (the path's step 4)

**Status:** opened 15 Dec by his «step 4 ap yc». One PR (draft until the end, CLAUDE.md rule 6).
**Zoom:** Z2 (the system's layers: every write of `core` through one door); no screen, no look.
**ORCA cells:** one row added, OBJ-87 «attesa» (task 8, Q-552 (a): the timings' object, so the
verbs' table has a row for them); none other changes (the verbs are the ORCA `actions` the code
already has; the table of each type × each action is task 7).
**Premises checked:** the § below, each with its file.

## Why
His words that set the step (all quoted in the rethink's archive, `2026-12-13-rethink/proposal.md`):
W-189, 13 Dec: «dobbiamo pensare all'estendibilità … come dobbiamo impostare adesso il lavoro in modo
che possiamo estenderlo in futuro»; W-190, 13 Dec: «astrarre, quindi design pattern … Stupiscimi e non
fare errori»; his «yc» on Q-528…Q-533 (the path, 13 Dec); 15 Dec, chat: «step 4 ap yc».

## Reading list (searched 15 Dec: `grep -rn "step 4\|write door\|PAT-24\|Q-520\|outbox"` in `docs/spec`, `docs/decisions`, BACKLOG, the rethink and condense archives; read whole unless said)
- The rethink's proposal (archive `2026-12-13-rethink`) lines 72–96, 205–240, 336–513 (the phases,
  the spine, Phase 3's hands, the backlog through the path); ROADMAP «Now».
- `LIFEOS/review/2026-12-13/refactor/pairs-table.md` whole (103 writes, by door).
- PAT-24 and PAT-21 (`patterns.md` lines 74–83); ADR-0070 lines 20–67 (the outbox); BACKLOG Q-520
  (line 462), W-189, W-190, W-56 and Q-263 (`BACKLOG-done-2026-12-05.md` line 155).
- Code: `packages/core/src/verbs/index.ts` lines 1–240 (`act`, `undo`, `Undo`, `Refusal`), its test's
  head; `account/{prefs,dock,weights}.ts` (the settings writers), `account/export-file.ts` lines 13–45
  (`V2_TABLES`, the owner's tables), `identity/owner.ts` (`ownedBy`), `db/db.ts`; `scripts/condense.py`
  (how «writes outside the door» is counted: `WRITE = \.(?:insert|update|delete)\(` outside
  `DOOR = ("verbs", "db", "convert")`); how «Annulla» is rebuilt today: `oggi/[[...day]]/actions.ts`
  (15 places answer «the value it had»).
- Not read here: each storage's functions past their head lines — each slice reads its own whole.

## The lines it rests on
- The path, step 4: «the 103 writing functions as verbs — typed input checked by the registry, the
  owner, an id it may be given, its exact undo; each verb also writes its command (the outbox's row)
  | refactor: the old functions call the door until their callers move, then go | property per verb:
  do then undo = before; replay equal; writes outside the door 162 → 0 | the 117 actions still
  answer, now through the door».
- The spine, 2: «every write a verb — name, typed input checked against the registry, the owner, an
  id it may be given, its exact undo … The verb is also the command a phone sends (ADR-0069)».
- PAT-24: «each result carries its exact undo as the inverse verb (merge: none, so it is confirmed
  first); `undo` runs it … every write is a verb here, and each verb also writes its command to the
  outbox the sync route replays».
- ADR-0070: «Every verb writes on the device and adds its command to an outbox in the same
  transaction» and «New: `packages/app`, the worker, **the outbox table**, the sync route» (step 6).
- Q-520 (a), never answered, taken into phase 2's spine: «one door, `act`, keyed by the registry;
  five storages under it (a voce 39 writes, a catalog thing 39, a setting 9, a day's decision 7, a
  serie 4)».
- The backlog through the path, 3: «**Step 4** builds this table as the registry's verbs (the door
  knows each type's actions), so the places in steps 7–9 draw them from it; the looks stay step 12's».

## Premises checked
On main 6c0e3fdd, 15 Dec.
- `python3 scripts/condense.py`: «writes in core outside the door» **166** (162 at the path's count,
  13 Dec; +4 since). `core/verbs/index.ts` is 789 lines (check.py's limit 800): the door goes in a
  new file.
- The 5 writes only tests call (pairs table), each grepped in `packages`, `shells`, `scripts`:
  `linkEntryItem`, `moveEntry`, `reorderExercises` — only their tests; `setUserKindArchived` — no
  caller and no test; `saveDayToStep` — only its test, and it is the old Piano's (`plans/`), which
  step 8 removes whole.
- The settings storage: 9 functions, every one an upsert of the one `settings` row of the owner
  (`account/*.ts`, opened: `prefs.ts`, `dock.ts`, `weights.ts`) — so its exact undo is that row as
  it was, whatever Q-544 picks.
- «Annulla» today: the actions answer «the value it had» and the screen calls the same setter with
  it (`oggi/[[...day]]/actions.ts` lines 105, 169, 182, 205, 246, 270, 286, 315, 418, 465);
  `act` holds 5 inverses by name (pairs table «Undo in core»).
- No outbox table exists (`grep -rn outbox packages/core/src/db/schema`: none); ADR-0070 puts it in step 6.
- Property tests: `fast-check` is not a dependency; random inputs are drawn by a seeded generator of
  our own (no new package).

## The plan (decided inside the path; each line's undo: git)
1. **The door** — `core/verbs/door.ts`: `defineVerb({ name, input, write })` and `run(db, owner,
   verb, input, { id? })`. `input` is a zod schema (the registry's field schemas where the verb writes
   declared fields, `valuesSchema`); a bad input is refused `invalid`, as `act` does. One
   transaction; the verb writes only through the `Writer` it is handed. The answer: `{ ok, value,
   command, undo }`; `command` = `{ verb, input, id }` as JSON — the outbox's row, stored from step 6
   (no table, no migration here).
2. **The Writer** — `core/verbs/writer.ts`, the one place outside `db` and the loader that calls
   Drizzle's insert, update or delete: `add`, `change`, `drop`, `put` (an upsert), each scoped by
   `ownedBy` (isolation at the data boundary, CLAUDE.md invariants), each reading the rows it is
   about to touch first, so the door knows every change it made (their rows before and after).
3. **The undo** (Q-544 (a), his «yc» 15 Dec): one for every verb — `revert` of the rows the door
   recorded; «Annulla» calls it from task 6; no inverse per verb.
4. **The proof per verb (floors.md 5):** a property test — the owner's tables (`V2_TABLES`, the
   export's) read before, the verb run on seeded random inputs, its undo run, the tables read again:
   equal; the other user's tables untouched. The replay sample equal (`scripts/replay/sample.py`); the
   whole export once at the step's end. No test edited, skipped or deleted.
5. **Order** (Claude's, cheap): settings (9, the frame's first proof), serie (4), a day's decision (7,
   the old Piano's three go with step 8, not moved), a voce (39), a catalog thing (39, `act` folded in),
   then the loader and the timing (3). Q-520 (a) said «a voce first»: the settings go first because
   their undo needs no pick, so the frame is proven while Q-544 waits.
6. **The verbs' table** (backlog through the path, 3): each type × each action from the registry,
   W-56's «Nell'Elenco» among them if he answers Q-263.

## Task 7: the verbs' table (plan, 15 Dec, «ap»)
**Open** (a choice no ID settles: the table's shape and its action words). **Read for it, whole:**
this proposal and tasks.md; the rethink's archive proposal «Phase 3's hands» and «the backlog
through the path» (lines 352–513); `orca/README.md`, `actions.md`, `objects.md`; patterns.md §2
(PAT-10…24); model.md §1–§3 (MOD-01, MOD-02, MOD-14, MOD-20); product.md's PRD rows and its words
(§3: «previsto · fatto · saltato» = `planned` · `done` · `skipped`); BACKLOG W-55, W-56, W-121,
W-148, W-156, W-177 and Q-263 (`BACKLOG_ARCHIVE.md`); code: `verbs/{door,all,index}.ts`,
`kinds/{type,types,catalog,catalog-type,traits,kind}.ts`, `features/objects/present.ts`
(`pageVerbs`), `use-object-verbs.tsx`, kit `actions.ts` (`splitActions`). **Stale-job check:** no
open W-nn redoes the actions or the registry whole (W-121, W-177 (1), W-156, W-148 (4) all name
«step 4's table»).
**The lines it rests on.** The path: «**Step 4** builds this table as the registry's verbs (the door
knows each type's actions), so the places in steps 7–9 draw them from it; the looks stay step
12's». W-121 (2), read as: «a table of each type × each action, counted on the code … its first two
columns named by him: **confirm** and **un-confirm**». Q-263 (a): «step 4 writes it as one verb in
the verbs' table; its button is drawn when Oggi moves into the app (step 7)». MOD-01: «verbs —
which of patterns.md §2 apply». PRD-10: «One object, one page, the same actions». MOD-02 rule 3:
«one type's own code is a map typed by the registry's keys». orca/README: «Action: log · plan ·
change · skip · start from · merge · archive · delete … filter · drill · compare · why».
**Today, counted:** only the 12 object types declare `verbs` (the `act` names); the 20 entry types
declare none, so no code can say which actions a meal or a weighing has; `actVerb` is not in
`VERBS` (step 6's replay could not find `act`'s commands).
**The plan.** `core/verbs/table.ts`, pure data (a screen may read it): each door verb says once
what it acts on — a trait of the entry types (every one; with lines; an interval; a number, a
choice, `servings`, `estimated` field), the object types declaring an `act` verb, one type's own
keys, or a keyless ORCA object (the settings OBJ-65, the day OBJ-66, its targets OBJ-59, a serie
OBJ-07, a goal OBJ-58) — and which actions it does; `act`'s rows are read from the registry's
declared `verbs` and the entries' bin. The table is built from those at load: **228 rows**, 32
registry types and 5 keyless objects × 12 actions, 458 ways (a verb, or `act` with its verb).
«Nell'Elenco» is declared as one verb, `toLibrary`, on every type with food lines (meal, intake,
batch), **pending 7b**: its body and button are the trial, measured whole. `actVerb` joins `VERBS`.
**Proof:** `verbs/table.test.ts` — every door verb in `ON` and every `ON` verb a door verb (77 = 77,
`toLibrary` the one pending, not a verb); every row's verbs in `VERBS`, `act`'s verb declared by its
type; every door verb in a row (78 of 78); every entry type has log, confirm, unconfirm, skip,
change, delete; «Nell'Elenco» on the 3 food types, one verb; orca/actions.md's 37 writes each a row
but 3 named gaps (ACT-05 «Salva come» is ORCA's «start from», saveAs here; ACT-28 a brand from the
food is the brand's own log; ACT-39 the old Piano's «Questa volta», step 8). No runtime path
changes (no caller reads the table yet), so no replay.

## Questions (BACKLOG «Needs your answer»)
Q-544 (a) and Q-263 (a), his «yc» 15 Dec (BACKLOG «Done»): one undo for every verb; «Nell'Elenco» as one verb in task 7.

## Not in this change
The outbox table and the sync (step 6); any screen or look; the reads (step 5); the old Piano's
writers (`plans/`, step 8).

## His words, 15 Dec (chat, during «ap yc»; verbatim, whole)
«Senti, ma come sta andando il lavoro che stiamo facendo? Cioè da quando abbiamo iniziato dici che
ne sta valendo la pena? Stiamo uniformando, compressando eccetera. E dici che in futuro migliorerà
la cosa? Riusciremo nel nostro intento?» Claude's answer: writes outside the door 162 → 94, an exact
undo for each verb moved, one hidden loss found (a voce's lines' snapshot cascaded away with no undo);
but core's lines grew (33,088 → 33,452+), the shrink is owed by tasks 6 and 8, and nothing shows on
his screen yet. Its pick: finish step 4 (tasks 6, 7), then build W-56's «Nell'Elenco» (Q-263 (a)) on
the door as the path's trial before step 5 — small and quick = the path proven, else stop and rethink.
**His «yc» on that pick.** So: after task 7, the trial (task 7b below), before task 8.

## His words, 15 Dec evening (chat, on the run 3 report; dictated, verbatim, whole; «[…]» = his paste of Claude's lines)
«Ok, ma a livello grafico l'abbiamo fatto, così come altre cose. C'hanno un loro relativo grafico, cioè un qualcosa che insomma abbiamo fatto uno studio di osservabilità e raggiungibilità delle funzionalità e tutto il resto?, cioè da ambi i lati. Perché sennò ha poco senso. […] Eh, perché ok quindi fino adesso abbiamo fatto solo lato backend, ma anche frontend va fatta questa informazione, cioè uniformità, conformità, tutta questa cosa di diciamo astrarre tutto, accomunare tutto il codice. Cioè ho sempre detto di fare questa cosa sin dall'inizio con le schede dei tipi, uniformare tutto. Quindi anche lì e se questo significa modificare leggermente certe cose, accomunarle, va bene, è meglio così. Scegliere di rifare determinate cose di modo che siano più modulari e più uniformate eccetera e non avere 50 tipi diversi, completamente diversi. È per quello, cioè perché poi è più facile estendere, è più facile rileggere tutto, andare a correggere, dire a lunga. E se anche backend non hai applicato lo stesso tipo di ragionamento, allora va fatto. E spero che questo non comporti rifare tutto da capo ma che non lo so, le review che hai fatto, cioè tu abbia fatto qualche review che ti dà qualche insight di dove andare a cambiare cosa che tu non sia cieco completamente come prima di come è fatto il codice. Non lo so come è adesso la situazione di fatti, se è un po' come prima. Ah, e spero che ovviamente tutto questo non abbia modificato la velocità e la complessità spaziale, oltre che computazionale del caricamento, del loading del database, perché abbiamo fatto un lavoro bello pesante prima. Anzi, spero che l'abbia migliorato. Cioè spero che queste cose devono andare tutte in parallelo. Parametri funzionali e non funzionali, cioè tutto quanto. Per quanto riguarda le domande invece, il porridge, ecco, questa apre una questione che riguarda le ricette, che è il cambiamento che andrà apportato, cioè invece di creare centomila versioni della stessa, facciamo le ricette o le varianti della stessa ricetta. Non so come gerarchizzarle, perché anche lì non voglio avere tremila ricette di un unico pasto. Non so nemmeno, dobbiamo anche individuare quali nomi dare a cosa, quali livelli gerarchici di dato e di informazione. Tipo se aggiungi ingredienti diversi in diverse cose, magari un tipo di ricetta. Se modifichi solo leggermente qualcosa, magari è solo una variante di una ricetta. Non lo so. O magari facciamo semplicemente tutte ricette, non lo so. Per quanto riguarda la domanda due, sì, si riferisce al discorso che facevo prima sull'unificare anche lato front-end. Non so se tu ti riferisci a una cosa specifica, singola, io mi riferisco a tutto quanto. Come in passato mi riferivo a tutto quanto e forse non coglievi la profondità del cambiamento che volevo apportare. Cioè, allora mi rendo conto che quando te l'ho detto in passato non avevamo ancora completato l'implementazione di determinate cose e volevo prima farlo e poi generalizzare, cosa che poi non abbiamo fatto molto. Cioè abbiamo fatto ma solo in parte, in modo superficiale. Magari adesso è arrivato il momento di uniformare veramente. Cioè adesso che vedo che più o meno mi piace come vengono mostrati, sono poco uniformi ma sono carini, adesso possiamo fare lavoro su quello. Magari dato che forse richiede tanti token lo facciamo dopo, non lo so, perché adesso stanno per scadere i token e la sessione si rinnova giovedì alle tre e avrò anche Fable, quindi magari non lo so, deleghiamo i compiti più importanti a quello e magari anche una code review, una review, una retro delle sessioni che abbiamo fatto fino adesso, dato che Fable è molto più intelligente. Magari tu sai come gestirlo, come massimizzare, ottimizzare il suo utilizzo. Per quanto riguarda la quarta domanda sul sodio, sì, come dici tu per il resto anche la cinque, come dici tu. Quindi diciamo che abbiamo ancora molta strada da fare, immagino che oltre il task 8, cioè adesso si rifà solo una parte perché dopo, cioè alla fine comunque dovremo eliminare completamente tutto il codice vecchio. Cioè magari adesso possiamo eliminarne la parte che abbiamo liberato, insomma. Però sì, a livello grafico c'è molto di vecchio ancora, credo. Tipo la pagina di conferma della palestra, di salvataggio, per dirne una. Quella non so se è nel backlog, ma te l'ho detto mille volte che è ancora vecchia. Però vabbè Diciamo che il suo lavoro lo fa, Non so quanto bene e come però lo fa, quindi per ora va bene, però teniamo, tieni conto che è vecchio. Ah, ma mi hai inviato delle foto, dato che sono in remote control le posso vedere sul telefono. Però dato che abbiamo messo il sistema di remote control automatico, fai in modo che le possa vedere sia dal telefono che da PC. Quindi oltre che mettermele così me le apri anche nel browser come facciamo di solito quando sono da PC. Comunque no, non mi piacciono per niente quei tasti. Vabbè poi comunque li rivedremo, però devi usare banalmente un'icona. Ti ho detto di non usare i tasti, vabbè non ti biasimo che tu abbia tralasciato le regole sul graphic design perché questa sessione non ti competeva. Quindi vabbè. Magari per ora lascialo così, poi facciamo un'icona o se vuoi, se ci tieni, puoi fare un'icona veloce e basta, intuitiva. Però vabbè»
**Read as (Claude):** (1) no study of reach and visibility was made for «Nell'Elenco»'s key: it was placed in the existing row as the trial, a word key — refused, an icon (he allows a quick one; a refusal goes back to the study, so it waits: W-207); (2) Q-548 (a), but whole: the front end made uniform as the back end was — one way per action, per box, per type, rebuilt where needed (W-207, with W-178); (3) speed and size go in parallel, never worse (floors.md); (4) Q-547 opens recipes and their variants (W-208); (5) Q-550 (a), Q-551 (a); (6) the big studies and a review/retro of the sessions by Fable from Thursday 15:00; (7) the code freed now may be deleted (task 8); the gym's save page is old, kept for now; (8) photos: sent to the phone and opened in the browser, both.

## Stop
**A:** passed 15 Dec (Q-544 (a)). Moving a write behind the
door needs no pick — every option writes through the Writer; only how the undo is exposed differs
(corrected 15 Dec: the first plan held every storage past the settings for it). **B:** none (no look).

## Decided by Claude (15 Dec, «ap yc»)
- The door in two new files (`door.ts`, `writer.ts`), not in `index.ts` (789 lines). Undo: git.
- Delete `setUserKindArchived` only: no caller, no test, and `act` already archives a tracker
  (`actOnTracker`). The other three with no caller stay and go through the door: `reorderExercises`
  is «Fai dopo» (TR-35, open in change `2026-12-04-gym`), `moveEntry` il tempo's «Sposta» (step 8),
  `linkEntryItem` W-56's «Nell'Elenco» (Q-263); `saveDayToStep` goes with step 8. Undo: `git revert`
  of task 2's commit.
- The ROADMAP's «The interview is owed» line of step 3's retro: his «skip» 15 Dec (handoff) written.
- Task 4: a write on read enters the door only to write — `ensureWeekTargets` reads its week
  first, E4 runs before the door, the verb's input is the week it made (a replayed command writes the
  same row, E4 is not run again); a render reads 1 statement, as before. Undo: `git revert` of task
  4's commit (or a verb taking the day and clock, E4 inside the transaction).
- Task 4: the week's payload checked as a record, not `WeekEnergy` field by field: a stricter
  schema would add a refusal, so a thrown page, on a render path that never refused (a NaN of E4).
  Undo: a `z.object` of `WeekEnergy`'s fields in `ensure.ts`.
- Task 4: the Writer's `add` takes `orNothing` (`ON CONFLICT DO NOTHING`, only the rows it inserted
  recorded), keeping the old insert's guard; `isoDay` exported from `kinds/recurrence.ts` for the
  verbs' days (`kinds/catalog.ts` keeps its own copy, a later slice). Undo: git.
- Task 5a: one commit, not a pure split first — every moved function is rewritten as a verb, so a
  move-only commit would be replaced whole by the next. Undo: git.
- Task 5a: `createEntry` and `updateEntry` judge the state by the time (`statusAt`, his slack, now)
  before the door, and the verb writes the entry as given — a replayed command writes the same row
  (as task 4's E4). The times a write stamps (`trashEntry`'s `at`, `setEntryTime`'s `now` and clock)
  are in the input for the same reason. Undo: `now` and the slack into the verb's input.
- Task 5a: a number that is not one (NaN, ∞) and a minute out of the day stop in the old function,
  answering «nothing changed» as before; a command with them is refused `invalid`. Undo: git.
- Task 5a: `updateEntry` drops the lines' snapshot by name before the lines: the foreign key's
  cascade would delete it unrecorded, and `revert` could not put it back. Undo: git.
- Task 5a: `createEntry` takes the id it is given (ADR-0070: a device makes its rows' ids); the
  other verbs make theirs, until a phone sends one. Undo: drop the `given` line.
- Task 5a: the property helpers (`seeded`, `ownerTables`) in `verbs/property.ts`; `door.db.test.ts`
  keeps its own copies (no test edited beyond the names line), folded in task 6. `time`
  (`z.coerce.date()`) in `entries/inputs.ts` is a second copy of `training/sets.ts`'s, folded then too.
  Undo: git.
- Task 5b: `logThing` and `logEstimate` (`things/log.ts`) are not verbs: they read and judge
  before the door (the registry, his last values, the clock, his foods) and each path then writes
  through exactly one verb (`createEntry`, `setEntryNum`, `startSession`, `logActivity`,
  `logTrip`) — one transaction, one command, as task 4's E4. They had no write of their own.
  Undo: a `logThing` verb with the Writer handed down every helper.
- Task 5b: a session's 9 writes in a new `training/session.ts`, re-exported by `write.ts`
  (621 → 298 lines; it keeps the catalog things, task 6). `ENTRY_KIND_VERBS` in `all.ts` (the
  name check refuses the Italian «voce» in code). Undo: git.
- Task 5b: `dropExercise`'s time is in its input (`at`); the old function stamps now. A value
  not a whole 1–10 (sets) or 1–5 (readiness) stops in the old function, answering `false` as
  before, without the entry's read it did first. Undo: git.
- Task 5b: `finishSession` sets its exercises done or skipped in two changes (with a set,
  without), not one `UPDATE … CASE`: each through the Writer, the outer row named by hand in the
  subquery. Undo: git.
- Task 5b: the pantry's `logPurchase` and `logCount` are one verb each over the values as rows
  (`vals`), the old functions build them; a stranger's item still throws «not found», nothing
  written. `logTrip`'s input is the four fields of the route it copies, not the whole route.
  Undo: git.
- Task 6a: a meal's line changes (`setRecipeFood`, `setRecipeFoodBrand`, `setRecipeFoodPreps`,
  `setKin`'s found link, `detachParent`, `linkNear`) are not verbs: each reads the family (and the
  usual brand, the day's choices) before the door, as it did, and writes through one verb,
  `setRecipeParts` (a meal's own lines as given; false when it is not his live meal), as 5b's
  `logThing`. `createProductFrom` likewise (one `createProduct`). Undo: a verb per action with
  its reads inside, the Writer handed to `ownLines`.
- Task 6a: «È una marca di» (`makeBrandOf`) is one transaction now, its brand made and «Unisci»
  (`mergeIn`, the Writer handed down) — two before. An archived food still keeps the brand made
  and answers false, as when they were two. Undo: `git revert`, or a `mergeItems` call after.
- Task 6a: the catalog's creations take the id they are given (`createFood`, `createProduct`,
  `createFormat`, `createRecipe`, `createEstimateRecipe`, `addChild`), as `createEntry` (ADR-0070:
  a device makes its rows' ids). Undo: drop the `given` lines.
- Task 6a: a price that is not a number becomes 0 in the old `setPackPrice` (the same rows: the
  day's manual price dropped, none written); a `k` not a number stops in the old `setParentK`
  (false, as before); `replaceRecipe`'s «empty» is judged in the verb only (a refused save opens a
  transaction, +2 statements). Undo: git.
- Task 6a: `putBack` stays a verb (its «Annulla» moves to `revert` with the screens, 6b); the
  test's inputs in `verbs/catalog-inputs.ts` (check.py warns on a file over 400 lines), only the
  test imports it, as `property.ts`. Undo: git.
- Task 6b-1: the seven verbs in one list, `THING_VERBS` («a catalog thing past the foods»), not
  in `CATALOG_VERBS`: that list's test draws food-catalog inputs for each. Undo: git.
- Task 6b-1: W-154 (goals redone whole, step 5 and 8) is not a stale job for `createGoal`: it
  redoes what a goal measures, the write stays and step 4 counts it; `plans/` was left out only
  because step 8 deletes it whole. Likewise W-34 (the gym redone) for the exercise catalog.
  Undo: `git revert` of 6b-1's commit.
- Task 6b-1: `saveExerciseSettings` checks its bounds in the old function first (`false`, as
  before, now without the exercise's read), the verb's schema holds the same bounds; its read and
  writes are one transaction now (before: the read, then a transaction). `createUserKind`'s `shape` is checked by the
  schema (`invalid`) before the database's check would throw: the caller (`buildUserKind`) never
  sends another. Undo: git.
- Task 6b-1: the reads «his live item of this catalog» and «his live item of this name» in one
  file, `catalog/live.ts`, used by the food verbs too (the new verbs cloned them: cpd 318 → 341;
  folded, 309). `verbs/index.ts`'s «any but this one» and `plans/items.ts`'s `ownsItem` stay, named
  in tasks.md. `word` joined `seeded` in `verbs/property.ts` for `door.db.test.ts`. Undo: git.
- Task 6b-2: **how «Annulla» reaches the screen** — the rows the door recorded travel to the
  browser **sealed**: an HMAC-SHA256 of the owner's id and the changes, keyed by the auth secret
  the server already has (`BETTER_AUTH_SECRET`, no new setting), checked by `revertSealed` before
  `revert` (which checks each row against the owner again). Chosen over an undo table (a
  migration, an outbox before step 6) and over rows sent back unsealed (a forged «before» row
  would insert anything as his). No expiry: `revert` already refuses a row moved since, so an old
  token can only put back what is still as it left it. Undo: `git revert` of the commit (or an
  undo log table, keyed by id, when step 6's outbox lands).
- Task 6b-2: an old function's caller gets the changes by `recorded(fn)` (Node's
  `AsyncLocalStorage` around the door's runs), not by 78 old functions each answering their
  changes. The door calls a hook (`onRun`) set by `verbs/undo.ts`, not an import: `door.ts`
  reaches the browser's bundle through the schemas a screen reads, and `node:async_hooks` broke
  `next build` there (seen, then fixed). Undo: each old function answering `run`'s changes.
- Task 6b-2: `act` is one verb (`actVerb`, its command `{ verb, type, id, payload, at }`), its
  writes through the Writer, its sub-verbs (`mergeIn`, `trashEntryVerb`, `restoreEntryVerb`,
  `setRecipeParts` through `detachIn`) on the same Writer (`within`); a refusal judged after a
  write throws, so «Elimina» of a meal held by a food line no longer leaves its children let go.
  Its undo is its changes; `isInverse` and the inverse per branch gone; «Unisci» still answers
  none (PAT-24: confirmed first). Undo: git.
- Task 6b-2: undoing a create **deletes the row**; it was trashed before (the inverse verb). Four
  test lines asserted the old answer (`verbs.db.test.ts` 61, 173–181, 555; `log.db.test.ts` 101,
  383, 385) and changed with it, the shape being the change (Q-544 (a)); no assertion dropped.
  `logThing`'s undo is its changes too. Undo: git.
- Task 6b-2: on Oggi every «Annulla» of a write is `revertChange(token)`: status, «tieni le …»,
  servings, a line's quantity, brand, add and removal, time, a span's end, a number, a choice,
  a note, «Elimina», «Togli i previsti», a drink's time and bin, the steps' reading; the objects'
  verbs (`objectUndo`) and a brand's or pack's bin too. Gone: `putLineBrand`, `restoreLine`,
  `bringBack`, `bringBackAll` and the checks of a line sent back (server actions 117 → 114).
  An estimate's first number keeps no «Annulla», as before (its token null). Undo: git.
- Task 6b-2 **left**: a log's «Annulla» (the add's pick, the dock's water and «Al volo», a meal
  logged from the Elenco) still trashes its entry by id (`removeEntry`): those actions answer
  an id the screen also opens, not «the value it had»; the next slice gives `Picked` its token.
  `putBack` (`food/remove.ts`) keeps its verb and its own test, with no caller left in
  `shells/web`: retiring it deletes test lines, so it goes with that slice. Undo: n/a.
- Task 6b-2: `verbs/index.ts`'s «any but this one» is `liveTwin`'s new `except` (one read for
  every catalog verb). Undo: git.
- Task 6b-3: a log's «Annulla» is the revert of its token, like every other write: the log
  actions answer `{ id, undo }` (`Picked`), the id still opening the new box. A redirect carries
  the token in its address (`?fatto=<id>&undo=<token>`), chosen over a cookie (a page cannot
  clear it) and over a token rebuilt from the id on the page (the rows read later, not the rows
  written); a token past 6.000 characters is left out, its toast then has no «Annulla» (a
  `shortcut:` comment; an intake made ~3.000). The arrival's old «Annulla» set the entry back
  to previsto; now it is gone (Q-544 (a)). Undo: git.
- Task 6b-3: `removeEntry` stays, «Elimina»'s action (a row's, a drink's bin). `putBack`
  retired with its registry entry and its property input; `remove.db.test.ts`'s two «comes back»
  lines revert the recorded changes instead (the same claim, the new path). Undo: git.
- Task 7: the table in `core/verbs/table.ts`, not a new key of the registry's `Type`: a verb
  says once what it acts on (78 lines), where a key on 37 types would name the same verbs again
  per type; the table is still the registry's, built from its declarations (traits, `verbs`,
  `savedFrom`). Undo: `git revert`, or an `actions` key on `Type` read the same way.
- Task 7: the action words are ORCA's (log, change, skip, start from, merge, archive, delete) with
  «plan» folded into «log» (MOD-15: the time decides the state, one verb, `createEntry`), PAT-19's
  restore, PAT-22's saveAs, W-121's «confirm» and «unconfirm» (his words; `setEntryStatus` to
  `done` and back to `planned`), and «toLibrary» for «Nell'Elenco» — code keys only, no word on
  screen. Undo: git.
- Task 7: «Nell'Elenco» declared, not built (`pending: "7b"`): the trial measures the path's cost
  end to end (files, lines, time), and a core verb built here would hide half of it. Undo: build
  the verb here and drop `pending`.
- Task 7: `actVerb` joins `VERBS` (`ACT_VERBS`): the table names `act`, and step 6's replay looks
  every command up there. One line of the «every verb's name» test widened (`+ ACT_VERBS.length`;
  no assertion removed). Undo: git.
- Task 7: away types keep their rows (their verbs and code stay, MOD-01 «away»): a place filters
  them as it filters the add. Undo: skip `away` in `build`.
- Task 7 **left** (named, each its step): W-156's icon per action and W-177 (1)'s tap or hold per
  action are looks (step 12); W-148 (4)'s in-place openings a study (step 12); the 3 ORCA gaps
  above stay in the test's named list until ORCA or the code changes.
- Task 7b: «Nell'Elenco» reads the voce's rows, not its type (MOD-02): a voce whose item is his
  live saved meal of the same kind → that meal; one line with no food → a stima; otherwise its food
  lines → a new meal. An intake of one food becomes a saved meal of one line (his W-56: «li
  rendiamo semplicemente pasti veri e propri, sarebbe più semplice»). Undo: `git revert` of the commit.
- Task 7b: «the same» compares the voce's lines with the meal's foods expanded (MOD-23): each
  line a part of the same food at the same amount, the brand only where the meal names one (a
  meal that names none is logged on his usual brand, `onUsualBrand`, which is no change). Undo: git.
- Task 7b: a changed meal keeps each part that still holds a line (its presets, pack and brand),
  at the voce's amount; a new line brings its brand and pack. A meal it holds (MOD-23) is kept
  while the voce holds that meal's foods × k, the surplus its own lines; a held meal's food
  lowered or gone is refused `kin` («cambialo nell’Elenco»), never a parent let go or changed
  unasked — Q-draft to the boss. Undo: git.
- Task 7b: a new meal's name is the voce's label, else its foods' names joined while they fit the
  Elenco's 40 characters (the box's dish, cut at a whole name); a name another live meal has is
  refused `taken`, never a twin «(2)» (the Elenco's twins list). A stima's name is its line's
  («Stima» for his old converted ones). Undo: git.
- Task 7b: the new meal is `createRecipe` with no lines, then `setRecipeParts` (one rule for a
  part's brand and pack, the same as a changed meal's), not `createRecipe`'s own lines (which keep
  no pack). `within` takes the outer command's id for the row it makes (ADR-0070). Undo: git.
- Task 7b: a voce still naming another item (a meal deleted since: 12 voci in his export) gets
  its new meal but keeps that link (`linkEntryItem` links only a voce with none; a `shortcut:`
  comment). A stima has no price yet (W-55, step 3): none saved. Undo: git.
- Task 7b: the key is a word key of the existing actions row (PAT-101 «salva come pasto»), no
  icon (the kit's icons have none for it; a new one is a kit piece); round-lib names it «one piece,
  two looks» beside «?» and the bin — the same as every word key there. Its look is shown first
  (Q-263 (a)), not approved. Undo: git.
- Task 7b **left:** the stima's price and fields (W-55, step 3); a stima as a meal's line and in the
  Piano (step 8); the Elenco's «Registra» on a cibo (W-56 (3)); a held meal lowered (Q-draft).
- Task 8: «writes outside the door» counts database writes only — Drizzle's insert, an update or
  delete on the client or chained to `set`/`where`/`returning`, raw SQL that writes — not a Map's
  or Set's `delete` nor a hash's `update` (6 of the 32 were, 5 of the start's 162). The stored start
  stays 162 (the ledger's history); 157 by the exact count. Undo: `git revert` of the commit.
- Task 8: the loader (`account/load-file.ts`) stays a writer by hand, by plan line 2 («the one place
  outside `db` and the loader that calls Drizzle's insert…»), over line 5's «then the loader»: it
  replaces the whole account from a file, no screen calls it, its undo is the dump (ADR-0003);
  through the Writer every row would be read before and returned after, and its command would be
  the whole file. The count leaves it out, as at the start (it was `core/convert`); the move of 13
  Dec dropped that only by accident (the «+4 since» above). Undo: drop `LOADER` from the count and
  make `replaceFile` a verb over the Writer.
- Task 8: the timing was first left out — through the door its beacon writes in 4 statements
  against its floor's bound of 2, two numbers pulling apart (floors.md 7) — then moved by his
  Q-552 (a) (15 Dec): `recordTimings` a verb, its floor row «his choice». Undo: `git revert` of
  its commit.
- Task 8 (Q-552 (a)): the ORCA row is OBJ-87 «attesa» (entry, measurement, no registry key), the
  name Claude's until he gives one. Undo: rename the cell.
- Task 8 (Q-552 (a)): the bound `beacon-write` stays 2 statements: P2 now says the batch is one
  statement even with step 6's outbox row (a CTE writes both), the door's BEGIN and COMMIT being
  this design's, not the bound's; the row's gap is his choice, not a higher bound. Undo: P2 as it
  was in `floors.json`.
- Task 8 (Q-552 (a)): `timings` is in the export but not in the loader's `V2_TABLES` (an older
  file has none). So the export's list is named once, `OWNED_TABLES` (`account/export.ts`), and the
  Writer and `ownerTables` read it, not `V2_TABLES`: every property test now also compares
  `timings`. Chosen over adding `timings` to `V2_TABLES`, which would change what the loader
  replaces. Undo: `git revert`, or `timings` into `V2_TABLES` with the loader's old-file case.
- Task 8: the old Piano's 22 stay (this proposal's «Not in this change»); `saveDayToStep` (6 of
  them, only its test calls it) is not cut alone: MOD-31's «Today:» names it under the model «Out»
  since 13 Dec, deleted whole with `plans/` in step 8. Undo: n/a.
