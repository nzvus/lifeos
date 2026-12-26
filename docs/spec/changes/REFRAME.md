# The reframe of lifeos's backlog (22 Dec 2026, evening)

By fleet's `research_notes/P-117/reframe-brief.md`. **54 of 54 open items judged**, with the 12 open
change folders and the 3 open inbox lines. Three Readers (sonnet) read every item whole against the
code and the export of 22 Dec; the verdicts are mine. Nothing was run and no screen was looked at:
«built» here means code and commit. A dated page: the live state is `BACKLOG.md`, in this order.
The Readers' files: `~/Projects/LIFEOS/review/2026-12-22/reframe/` (x1yoga).

**Counts of the 54:** done already 10 · merge 19 · rethink 5 · study 2 · keep 18 · drop 0 (what I would
drop is inside items, below).

## What the count says
- **23 of the 32 «Later» items waited on steps 8, 9 or 12 of the path**, weeks away: things the user sees
  were parked behind work they do not see. That is a large part of «sei troppo lento». Now an item waits
  only on a job that touches the same files, or that decides its look.
- **18 «Left» or «Waits on» lines were false**, built since or waiting on something refused: W-34, W-42,
  W-54, W-56, W-121, W-133, W-145, W-149, W-151, W-156, W-161, W-180, W-207, W-208, W-212, W-215, W-233, R-311.

## The path, read again: the local app can come sooner
Seen in the code: the sync already carries any row (the outbox holds rows, not water), and the device
already loads every table. Only the questions a page may ask it are water's six (`device/asks.ts`).
So steps 5, 6 and 7 are not a queue of three:

| Step | Before | Now |
|---|---|---|
| 5, one read door | first, whole | built. Left: 20 taps on the S22, the archive, the retro; they hold up nothing |
| 6, the app holds the data | every verb, before Oggi | only what Oggi asks, built with it |
| 7, Oggi on the device | after 6 | **starts now**, in slices: first Oggi opens with no network, then it writes with none |
| 11, the phone shell | after 7 | its trial shares no file with the rest: built beside 7 |
| 9, the gym and the Elenco | after 8 | proposed **before** 8 (Q-643) |
| 8, il tempo, Andamento, the Piano | after 7 | after the gym and the Elenco (Q-643) |
| 10 · 12, 13 | last | 10 last; 12 and 13 are no steps any more, their items run beside the path |

The count of 25 Dec (the phone's water against the server's) no longer holds up the building; it holds up
turning the store on for daily use. Till then all of it stays behind the switch `?locale=si`.
What still costs time: Oggi's page is 749 lines drawn by the server, with 30 actions in its folder and the
gym's 18. The weather, the sign-in and the barcode search need the network, always.

## The items
«Judged by» is written before the work. Who: the laptop unless said. The user's part: none unless said.

### Keep, rethink, study: 25, and W-80 reopened
| Item | Verdict | Need | Ground | After | Judged by | Lane |
|---|---|---|---|---|---|---|
| W-159 ricette | keep; 3 sittings | «un unico pasto con le sue diverse ricette»; no figli, no genitori | `features/library`, `core/food`, `core/catalog`, kit `IngredientTable`, `MealBox`; 1 line of `day/EntryRow` | nothing | «Annulla» after a swipe seen; names whole at 360 and 320; the replay sample equal but for the rows named. Part: a look, Q-644 | B1, B2 |
| W-237 the local app | keep; 4 sittings | «il prima possibile… una vera e propria app in locale… ovunque» | `packages/app`, `core/sync`, `app/(app)/oggi`, `features/day`, `public/sw.js`; `shells/phone` (new) | A3: B1 (one shared file) | network off: Oggi opens and shows the server's day; then log, change, delete, network on: both databases equal. Part: a hand, the phone | A |
| W-214 one touch | rethink | «quando tocchi viene esteso… quella cosa dappertutto»; the macro in a pasto's row | kit `VariantRow`, `kit.css`, `LiveChips` | picture: nothing. Build: the user's word, B1 (`kit.css`) | the picture without genitori at 360 and 320 beside today's; built: 0 letters cut on touch, the row's height equal. Part: a decision | C1, C3 |
| W-216 the holds | keep; 1 sitting | «se premi per troppo tempo si annulla… troppo poco, non fa niente» | kit `hold.ts`, `LiveRun` | nothing | 15 of 15 kinds pressed at 360; 12 px of drift keeps the hold, 5 of 5. Part: a hand, the S22 | C2 |
| W-34 the gym in use | rethink: redone 5–10 Dec | «Metà schermo è vuoto… stupiscimi» | `features/training`, kit `Cube` | C3 | its remarks recounted one by one on today's gym; only what fails is built. Part: a look | C4 |
| W-211 only reps added | rethink: drawn, no sentence | «quei valori… divrebbero essere spiegate» | `core/training/plan.ts`, `features/training` | C3 | the reason and the range on the set, words only on a touch; equal to `Target.reason` on every session of the export. Part: a look | C4 |
| W-207 one shape for every box | keep; cut in keys, tick, icons | «non avere 50 tipi diversi»; «devi usare banalmente un'icona» | `features/box/plan.ts`, `day/entry-acts.ts`, `core/verbs/table.ts` | Elenco: B2. Day: A3 | every key a box shows is a row of the verbs' table; no word key but those named. Part: a look | B4, then A |
| W-201 the food's data | keep; 2 sittings | «solo numeri, non parole»; values «a caso» | `core/food/edit.ts`, `scripts/fill-*` | the copy's fix before the audit | a copied marca keeps its source (test); a value its group cannot hold is named by a script, the milk's calcium first; no format's name holds a letter, its word is in the marca. Part: one run | B3 |
| W-56 the stime | keep | «un tasto che lo aggiunge ai pasti… un prezzo» | `core/food/meal.ts`, `features/food` | B2 (a stima is a pasto with no ingredienti) | a stima with a price and its micros, logged from the Elenco. Part: a look | B5 |
| W-42 the old forms | rethink: called done, three «+» of the Elenco still open old pages | «si apre ancora la schermata di settaggio deprecata» | `Library.tsx`, `RouteShelf.tsx`, `app/(app)/aggiungi` | B1 | a script finds no link to an old form on a current page | B4 |
| W-80 by hand | keep; reopened | «per ogni cosa devo poter decidere manualmente» preferiti and disusati | `core/catalog`, a migration, the open box | C3 (where its two keys live) | the hand wins over the rule both ways (test). Part: a look, «migrate» | after C3 |
| W-233 the band | keep; cut in two | «automatizzare tutto, senza… gravare sugli accessi» | the reader: a new folder in `core`, alone | reader: nothing. Its door: A2 on the PC, A4 on the phone | on a copy of the file: minutes, nights and steps equal to `band`'s; read twice, nothing doubled. Part: the band worn | A5 |
| W-219 drag on Oggi, the hour on its column | study | the cards dragged so they «si scambino», two pasti made one | `Timeline`, `EntryRow` | A3, C2 | first question: how often is a time changed, how near are two pasti? The export says | after A3 |
| W-154 goals, Andamento | study | «obiettivi che riguardano qualsiasi tipo»; each fact with its history | `core/goals`, `core/read`, Andamento | the gym and the Elenco (Q-643) | first question: which measures can carry a goal, how often one measures too, and what does the main goal set for each? Drawn on one of the user's days. Part: a decision | after A |
| W-25 a food at its moment | keep, small | the voto that knows its moment, «generalizzato» | `core/food/moment.ts` | A3 | the savoiardi alone before a session judged by that moment, as their pasto is. Part: a look | after A3 |
| W-150 the «?» | keep, small | «è completamente inutile» | kit `PlanBox`, `PrepTiles`, `About` | C3 (same pieces) | 0 «?» whose tile already says it | C4 |
| W-72 water in food | rethink: half is done | «dovremmo considerare anche gli alimenti» | `core/engines/hydration` | A3 | food's water in the day's drinking, one day checked by hand. Satiety, thirst by weather: a study | after A3 |
| W-183 the floors | keep | «al minimo possibile dimostrabile» | `scripts/floors.json` | each step of A measures its rows again | 42 of 159 measured, 1 at the bound; no page about to leave the server is measured again. Now: the medians of the export's 1.140 timings | night |
| W-221 the second esercizio | keep, dated | the order of two esercizi | `core/training/place.ts` | 2 Feb 2027 | the replay again on new sessions | waits |
| W-160 a part of the export | keep, low | «determinati range di date» | `profilo/csv` | A3 (a read on the device) | the sessioni's or the esercizi's history between two dates, serie included, one file. Part: what it is for | last |
| W-213 the twins | keep | «ridondanti, o senza storico» | `scripts/merge-exercises*` | the user's next export | 12 archived, 9 parts moved, 0 entries changed; then the script goes | waits |
| W-241 the gnocchi | keep | «perché… non viene renderizzato il voto?» | none | the user's next export | 16 fields and a voto on the 4 pasti | waits |
| W-240 the factors' generator | keep | not the user's words | `scripts/` | the desktop (its files are there) | the script's output equals the repo's file, byte by byte | desktop |
| W-238 three reads timed | keep, low | not the user's words | `core/things`, `core/training`, `core/food` | the desktop | three medians before and after | desktop |
| W-242 the two rules | keep, small | the user's yes | `scripts/floors.py`, `floors.md` | nothing | a row whose files changed says «stale», seen on one | night |
| W-202 the fixed meals | keep | «pasti fissi»; «raggiungere anche micronutrienti» | the user's data | Q-645 | the chili written as the other four, if still wanted. Part: a decision | waits |

### Merged: 19, the user's words whole in the item named
| Into | From |
|---|---|
| W-214 | W-74 the whole app's review · W-127 one look for tiles with a drawing · W-130 toasts and pop-ups · W-148 what opens what · W-149 the open head · W-200 the nutrients opened: six asks of one question, what a touch opens and how |
| W-207 | W-121 the confirm tick · W-156 icons, not words · R-311 every value editable |
| W-183 | W-182 Neon · W-185 speed · W-184 the same method on sessions (fleet's P-080) and on files |
| W-34 | W-54 the gym's drawings · W-161 numbers simple to read |
| W-159 | W-208, the same ask |
| W-154 | W-181 every fact's history |
| W-201 | W-176 the photos' leftovers |
| W-56 | W-55 the whole stima |
| W-72 | «Left by the archive» of 4 Dec; studied 25 Dec (`archive/2026-12-25-studies/signals.md`), split in W-268 to W-270, the water mended (#734) |

### Done already: 10, moved to Done
W-133 (one clock, the likely and the advised hours, 13 Dec; its rest is in W-219 and W-34) · W-145 · W-151 ·
W-162 · W-180 (bars by parts, 22 Dec; the hatch goes with the Piano, W-154) · W-212 · W-215 · W-217 · W-218 ·
W-220 (its rule stands here; every repo is fleet's). What only the user's eye can close is on the handoff's list.

### The 12 change folders
Go on: `recipes` (its task 2 still drew the refused list down: mended today), `acqua-local` (25 Dec),
`read-door` (closes with it), `front-uniform` (W-207). To archive, what is left being placed: `add` → W-42 ·
`day-card` → W-25 · `macro-rings` (one line of VIS-50) · `one-collection` → W-207 · `food-data` → W-80 ·
`gym` → W-34 · `edit-engine` → W-207 · `send-changed` → W-183. One docs job, W-243.

### The 3 inbox lines
P-123's three untold items: gone with this order. The hook that may hang on many options: W-243. The barcode
reader's file from a foreign server: into W-237, the app must work with no network.

## «Decided» lines that today contradicts
- Fleet's job (2) and Q-565's drawing, ricette as a list down: refused 22 Dec; W-207 and W-208 waited on it.
- Q-578 (a), fleet's design jobs 2–6 before the rest: job 2 is refused and the look waits on the user's film
  pictures. Jobs 3 to 5 wait for that look; nothing else waits for them.
- Q-309 (a), one change being built at a time: three lanes are three. The rule's files wait for `/tune-rules` (W-243).
- Q-585 (a), «the computer stays as today»: the user wants it «sia sul PC che sul telefono».
- W-159 «after step 8», W-42 «done», W-34 «to be redone»: all three false.
- W-211's plan, a sentence in the user's words: 22 Dec, «testo al posto della grafica? assolutamente no».

## Forgotten, found again
- **The «↺»** in a tile's lower left corner, back to the advised value: the user's own idea (W-136, Q-394 (c),
  5 Dec), answered, not found in the code, in no item. → W-207.
- **The tick that un-confirms, in one place** (Q-561 (a)); **a note on every type, a scheda's four actions,
  «Parti da»** (Q-560 (a)): answered 18 Dec, «nothing built», in no item. → W-207.
- **W-80**, preferiti and disusati by hand: only in a change folder. → an item again.
- **More values when a marca is touched, the macro in a pasto's row** (22 Dec): in no «Left». → W-214.
- «Latte proteico senza lattosio»: calcium 2000, its label says 200. Seen on 12 Dec, in no «Left». On the
  export 286 of its 291 logged lines take the marca's 120 and 5 take the 2000. → W-201.
- The gym's order advice (W-34), a fact's forecast (W-181), the goal's kind changed by hand (W-154): named there.
- How it was searched: of 556 questions, 146 are cited by no code, spec, code commit or open item. I read the
  heads of those from Q-300 on, and three whole. Those before Q-300 were read the same evening, 292 of them, 65 cited by nothing: three asks held by no item, now in W-33 (the run) and W-25 (the timeline's sonno and creatina, the absorption curve); three doubtful (Q-124, Q-187, Q-81). List: `~/Projects/LIFEOS/review/2026-12-22/q-before-300.md`.

## Lanes
| Lane | Ground, its own | In order |
|---|---|---|
| **A · the app on the device** | `packages/app`, `core/sync`, `app/(app)/oggi`, `features/day`, `sw.js`, `shells/phone` | A1 the device answers Oggi's read, not only water's · A2 Oggi opens with no network · A3 Oggi writes with none · A4 the phone shell's trial · A5 the band's reader (both alone, any time) |
| **B · ricette and food** | `features/library`, `features/box`, `core/food`, `core/catalog`, `core/kinds`, `core/verbs/table.ts` | B1 the `ricette` branch mended and merged · B2 the ricette themselves · B3 the food's data · B4 the Elenco's «+» and keys · B5 the stime |
| **C · one touch and the gym** | `packages/kit` with `kit.css`, `features/training` | C1 the picture finished (no code) · C2 the holds · C3 the one piece, after the user's word · C4 the gym's rest and the «?» |

**Shared grounds.** B1 changes `kit.css`, the kit's index and `day/EntryRow.tsx`, so **B1 lands first**; then
`kit.css` is C's and `EntryRow` is A's. B2 needs one prop on the kit's `MealBox`: done before C3 starts.
`core/verbs/table.ts` is B's, A only reads it. `floors.json`, `cpd-baseline.json`, `inventory.tsv`,
`condense.json` and the gallery photos are written by the Lead after each merge, never by a Builder.
`drizzle/`: nobody before W-80. `package-lock.json`: A4 only.

**Joined** by the Lead, one pull request a job, each from the newest main: B1, then whichever is green. On the
merged tree: typecheck, lint, the changed files' tests, the replay sample when a read moved, the photos when the
kit moved; CI runs the rest. Fresh eyes (a Checker, the job and the diff only) on A1, A3 and B2: they touch every
read or write. A lane that fails stays on its branch and the others go on; a red B1 holds up only A3, C3 and B2.

## The order, and what needs nobody
1. **Tonight:** C1 (the user is here only on the morning of the 23rd, and it is their question) and B1 up to its
   photos. Beside them, no ground shared: A5, W-242.
2. **On the desktop, from 21:00:** W-240, W-238, B1's replay, W-183's medians.
3. **The 23rd after midday, nobody there:** A1, A2, B3, C2, W-243; A4's build, not its install.
4. **Needs the user:** C1's answer, Q-643 to Q-645, the S22 for C2 and A4, an export.

## The five that matter most
1. Oggi opens with no network (A1, A2). 2. The ricette (B1, B2). 3. One touch everywhere (C1, C3): six older asks
hang from it. 4. The holds (C2), felt at every use. 5. The band's reader (A5): steps and sleep no longer typed.

## What I would drop, and why (the user decides)
- ~~The absorption model (`day-card` task 8): I found no words of the user asking for it.~~ Wrong: the words are in Q-189 and Q-217 (a), read the same evening; it stays, in W-25.
- A barcode's Open Food Facts categories: no wrong guess on the 40 foods it would help.
- Old pages moved onto the new list (`one-collection`): they go whole with step 9.
- «A tempo» and the added weight in the forza: 0 such sets logged, already «not now» (Q-444 (a)).

## What I doubt
- **My «Left» lines.** A blind reader took five items at random with their source words: 4 of 5 were narrower than
  the words (W-160, W-201, W-154, W-133; W-150 right). Those are mended, and I compared the rest with the Readers'
  lists of asks: W-56, W-214 and W-219 grew. No second blind pass was made. So **a job's brief is written from the
  user's words in the item, never from its «Left» alone.**
- **A1's size.** Oggi's page reads 18 modules of `core`; on the S22 the water box alone is drawn in 72 ms. The
  whole day may not fit the 100 ms line. A1 measures it before A2 is built.
- **The gym before Andamento** (Q-643): the tables are then renamed with phones already holding data. A phone
  can always load everything again, so I would take that risk.
- **W-214 holds seven asks now.** One answer may not settle them all: each keeps its own line there.
- «Built» for W-133, W-145 and W-180 is read from code and commits, not seen on a screen today.
