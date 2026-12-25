# Tasks — 2026-12-13-send-changed

**Order (Q-501 (a), his «yc» 13 Dec):** 1, then **5**, then 2, 3, 4, 6, 7 — the web app stays beside the
local one (W-187), and 5 is in `core`, for both.

1. [x] Slice 1: held lists (`core/held.ts`, kit `useHeld`, `app/_server/held.ts`) and the first
   two on Oggi: the add's things and a voce's cibi. Tests citing DT-62: `core/held.test.ts`,
   `packages/kit/src/held.test.ts`; docs: ADR-0066, ARCHITECTURE, BACKLOG W-185.
   Places: (a) the list is read by `AddThings` in `DayDock` and `DayView`, the cibi by `DayView` → `EntryRow`: all three built; `LineAdd` reads its own on open (`lineCibi`), untouched; (b) Q-265 (a): the things still come with the page, the add opens with no read; (c) nothing leaves his screen.
2. [x] The day's voci, the brands and the water as held lists (106 + 16 + 4 KB of a tap's 221).
   (13 Dec, branch `held-day`) `DayView` takes the timed and untimed rows, the water (a list of
   one) and the brands (their entries, a map again on the phone) as `Held` lists; `day-page.tsx`
   hands each through `held()`. Measured in a browser on his export (`held-browser.mjs`, a
   production build, local Postgres; `LIFEOS/review/2026-12-13/speed/t2/`): +250 ml on his 12 Dec
   241,1 → 101,1 KB; a page load whole as before (967 KB). Test citing DT-62: `core/held.test.ts`
   (unchanged; the lists are the same mechanism). Places: (a) Oggi's `DayView`, its one place;
   (b) nothing drawn changes (the day's text after a tap equal to a fresh load, `held-same.mjs`);
   (c) nothing leaves his screen; (d) `action:…#addWater` (its `since`).
3. [x] The day's card and the week (32 KB) drawn from data, then held; the app's frame (50 KB)
   not sent again by a tap.
   (13 Dec, branch `held-card`) The frame's 46,5 KB were the about words (`ABOUT_FOR_KIT`, Q-304
   (a)) handed as props by the layout: now read by a client module (`features/shell/AppWords.tsx`),
   so they come once in the script the browser keeps (a 42 KB chunk, 15,9 KB gzip). The card goes
   as a held list of its fields (`features/day/HeldDayCard.tsx`); its weather apart (a panel drawn
   by the server). Measured in a browser on his export (`LIFEOS/review/2026-12-13/speed/t3/`):
   +250 ml on his 12 Dec 104,5 → 30,8 KB; a page load 967 → 926 KB. **Left, open:** the week's
   strip (3,2 KB, every day's score and bars; a per-day held list) and `PartsBand`'s copy of the
   card's energy (3,6 KB; read from the held card). Places: (a) the layout of every signed-in
   page, Oggi's card (its one place); (b) nothing drawn changes (the card's text read on screen,
   the day after a tap equal to a fresh load but the opened water box); an about text not opened
   on screen (the same constants, given from the script); (c) nothing leaves his screen;
   (d) `action:…#addWater` (its `since`).
4. [x] The two Elenco's lists and the gym's sessione (a serie: 153 KB, 95 of them the sessione).
   (13 Dec, branch `held-gym`) Two wrappers, the pieces themselves untouched (`Gym.tsx` is at 800
   lines): `features/training/HeldGym.tsx` takes the «+»'s esercizi (50 KB, never changed by a
   serie), the esercizi, the cube's parts and its past sessioni as held lists;
   `features/library/HeldLibrary.tsx` the Elenco's three lists (only the shown one is read).
   Measured on his export, the request as the app's script makes it (`LIFEOS/review/2026-12-13/
   speed/t4/heldcap.py`, a production build, local Postgres): a serie changed 107,1 → 19,7 KB; a
   cibo renamed in Cibo's Elenco 370,7 → 23,1 KB; an esercizio renamed in Corpo's 226,6 → 19,2 KB;
   a first answer 1–3 % bigger (the marks). Places: (a) the sessione page and the Elenco's
   shelves of Cibo and Corpo (their one place each); (b) nothing drawn changes: the Elenco
   refreshed by the app after a rename equal to a fresh load, the rename shown; the sessione the
   same, but its changed serie is not printed at rest (a column's label), so not seen
   (`speed/wt/.held-refresh.mjs`); (c) nothing leaves his screen; (d) `changeGymSet`,
   `objectRename` (measured now: 122 unmeasured).
5. [ ] A piece not computed again when nothing it reads was written (the 350 ms; W-185's cut 2).
   **5a** [x] (13 Dec, branch `kept-pieces`) the mechanism `core/db/kept.ts` (DT-63) and Oggi's
   first three pieces: the add's list, the day's brands, a sessione's views. Tests citing DT-63:
   `core/db/kept.db.test.ts`; the guard in `app/(app)/reads.db.test.ts`.
   Places: (a) the three are computed in `readAddThings` (`add-things.ts`; callers: `readDayDock`), `readDayBrands` (`day-brands.ts`; `day-page.tsx`) and `readSessionViews` (`session-score.ts`; `day-page.tsx`, `routine-view.ts`, `exercise-view.ts`, `session-score.ts:140`): all built, every caller passes through the kept one; (b) no answer of his on a look: nothing drawn changes; (c) nothing leaves his screen; (d) floor rows: `page:/oggi/[[...day]]` (its `since` note; HTTP not measured again).
   **5b** [x] (13 Dec, branch `kept-day`) the add's list split (`addFood`, `addTraining`: a water
   tap computes neither again); the local time of an instant asked once (`localParts`: the
   sleep scores' cost); the value's reference and the week's boxes kept; a key takes each input
   once (kept.ts P3). Tests citing DT-63: `kept.db.test.ts`, `logical-day.test.ts`, the guard.
   Places: (a) `readThingsOf` (`add-things.ts`; its one caller `readAddThings`), `localParts` (`core/engines/time/logical-day.ts`; every caller, the function itself changed), `valueRefOf` and `presentWeek` in `day-page.tsx` (their other callers, Andamento, the Elenco and a cibo's page, untouched: PRD-55, a later slice); (b) no answer of his on a look: nothing drawn changes; (c) nothing leaves his screen; (d) floor rows: `page:/oggi/[[...day]]` (its `since` note).
   **5c** [x] (13 Dec, branch `kept-now`) a key per day for the week's boxes (`keptWeek`,
   `features/day/week-kept.ts`; the 7 days' means drawn on copies, `withMeans`) and per cibo
   and per pasto for the add's rows (`addCibo`, `addPasto`: a pasto by its own cibi); each
   name its own room in `kept` (a `size`), so the rows never push a page's pieces out. Tests
   citing DT-63: `kept.db.test.ts` (a room per name), the guard's count (6 → 12).
   Places: (a) `readFoodEntries` (`add-things.ts`; its one caller `readThingsOf`), the week's
   boxes on Oggi (`day-page.tsx`; Andamento's `presentWeek` untouched, PRD-55); (b) no answer of
   his on a look: nothing drawn changes (the page's data equal to main's, byte for byte, on his
   export); (c) nothing leaves his screen; (d) floor rows: `page:/oggi/[[...day]]` (its `since`).
   **5d** [x] (13 Dec, branch `kept-minute`) each day's score kept by its own inputs and
   computed once for the strip's numbers and bars (`keptScores`, `dayScoreOn`: only today's
   takes the minute of now); the value's reference keyed on the fields it reads
   (`valueInputs`); each cibo's stati on the day kept by its cibo (`ciboStati`). The three
   cases timed over HTTP on a production build and Postgres, main against the branch. Tests
   citing DT-63: the guard's count (12 → 19).
   Places: (a) `dayScores`' one Oggi caller (`day-page.tsx`; Andamento's untouched, PRD-55),
   `weekScores` and `weekBars` (an optional computed map, their other callers as before),
   `valueRef` on Oggi, `dayBrandsOf`; (b) nothing drawn changes (the page's data equal to
   main's, byte for byte, on his export); (c) nothing leaves his screen; (d) floor rows:
   `page:/oggi/[[...day]]` (its `since`).
   **5e** [x] (13 Dec, branch `rows-out`) the day's rows moved out of `day-page.tsx` (792 → 702
   lines) as a function of data (`app/(app)/oggi/day-rows.ts`): the compounds' context takes
   his zone as data (`timeZone`, the same words as `timeOf`), `readVoceGrown` gives its data
   and `voceGrownOf` the builder; the two lists of rows kept as a whole — every row reads the
   whole day, so per voce gains nothing. Two type keys read in their specialisation folders
   (`isSessionKind`, `isStepsKind`; the baseline 10 → 8). Tests citing DT-63: the guard (19 → 21).
   Places: (a) Oggi's rows, timed and untimed (`day-page.tsx`, its one place); `compounds.ts`'
   other callers keep `timeOf`; (b) nothing drawn changes (the page's data equal to main's,
   byte for byte); (c) nothing leaves his screen; (d) `page:/oggi/[[...day]]` (its `since`).
6. [x] A move between days by the week's strip is a whole page load (883 KB, found 13 Dec in the
   browser test): a script's move, so the held lists are not sent again.
   (13 Dec, branch `held-move`) The kit's `Go` (`packages/kit/src/go.tsx`): the app gives its
   router once (`features/shell/AppGo.tsx`, the signed-in layout); `DateNav`'s links (the strip,
   the month, «↩ oggi», the arrows), `Swipe` and `PageSwipe` move by it; with none, a page load as
   before; a new-tab click stays the browser's. Measured in a browser on his export
   (`LIFEOS/review/2026-12-13/speed/t6/`, `wt/.held-move.mjs`): to the 11th 838,9 → 157,2 KB,
   back to the 12th 931,8 → 17,8, «↩ oggi» 661,7 → 45,2, a touch swipe 201,1 against 932; each
   day's text equal to a fresh load; the month shuts after a day is picked, as before
   (`wt/.held-month.mjs`). Test citing PAT-54, DT-62: `packages/kit/src/go.test.tsx`.
   Places: (a) `DateNav` (Oggi; also Piano's week and the old pages that use it), `Swipe`
   (`RangeNav`: Andamento's period), `PageSwipe`; **still page loads, named:** `RangeNav`'s presets and month days (Andamento, an old page:
   PRD-55), and the app's own `location.assign` (`entry-acts.ts`, `AddThings.tsx`, `DayView.tsx`,
   `code-band.tsx`: a form's page; `SignOut`: must reload) — one move each, a later slice (**6d**);
   **6c** [x] (13 Dec, branch `held-add`) the dock's tabs (`AppNav`, now inside the layout's
   `Go`): against a full load of the same page in the same build (`speed/t6b/tabs.txt`,
   `wt/.tabs.mjs`) Oggi 662,7 → 15,7 KB, Piano 24,4 → 5,9, Andamento 217,9 → 74,8, Obiettivi
   50,5 → 19,7, the Elenco 485,9 → 370 (a first visit, its lists new); each page's text equal to
   a fresh load, no page error; (b) nothing drawn changes;
   (c) nothing leaves his screen; (d) `page:/oggi/[[...day]]` (its `since`).
   **6b** [x] (13 Dec, same branch) the add's things the same on every day: 8 kinds were new on
   every move (13,5 KB, the acqua's uses 6,4) because each carried the day in its form's link and
   the day's voto (Q-291 (a)). The link has no day now (`formOn` adds it on the phone) and the
   voti come beside the things as a held list, one piece a kind (`features/add/day-bound.ts`,
   `kindVoti`), taken where the things are (`DayDock`, `DayView`: a list taken only when the add
   opens is never held). On his export (`speed/t6b/`; the move's fetch is cut by the browser once
   Next has read it, so bytes are counted to the cut): to the 11th 157,2 → 142,4 KB, back to the
   12th 17,8 → 17,9 (the voti's mark), «↩ oggi» 45,2 → 31,5, a swipe 201,1 → 186,2; a water tap
   30,9 (30,8 before); each day's text equal to a fresh load. Test citing DT-62:
   `features/add/day-bound.test.ts`. What a new day still brings: its 13 voci 94 KB and its card
   27 KB, the phone cannot know them (the bound's premise); a voce's 7 KB is W-178's to condense.
   **6d** [x] (22 Dec, branch `ap-22-dec-moves`) the app's own moves, and every link to a current
   page. The three left calls of `location.assign` take the move as data (`railKey`, `tapPlanned`:
   `go`, from the kit's `useGo`; `code-band.tsx`: `useGoNew`), and one handler on the page's own
   element (`AppLinks`, in the layout) takes a plain tap on any link whose address is a current page
   (`features/shell/current.ts`: a day, an area's Elenco, «Come valutiamo», the gym and its start).
   A link to the page on screen itself stays a load: it starts it over. The Elenco's list is keyed
   by its shelf and its search, so its state starts over as by a load. In a browser on two
   production builds, base and branch, **a seeded account, not his data** (50 cibi, 6 esercizi, 8
   days), 360 × 649 by touch, 5 runs a move, KB unpacked as the browser counts them (gzip in
   brackets), a cut fetch counted, the scripts in the browser's keep:
   **23 Dec (W-250):** five old forms whose save lands on a current page are moved to as well
   (`SAVES_TO_CURRENT`): the phone keeps its lists, so the save brings what changed.

   | Move | Before | After |
   |---|---|---|
   | Oggi, «Inizia» → the gym | 50,8 (11,9) | 21,8 (6,1) |
   | Oggi, the tick of a planned pasto with no blocco of a kind → its page | 37,5 (10,7) | 7,8 (4,1) |
   | Oggi, «Inizia» of the Piano → `/palestra` | 35,7 (10,5) | 12,3 (4,8) |
   | Elenco, a barcode already his → the cibo, open | 80,5 (17,7) | 12,2 (6,2) |
   | Oggi, an open pasto's name → the Elenco | 80,8 (18,9) | 41,9 (11,1) |
   | Elenco, an ingrediente's tile → its box, open | 81,1 (17,9) | 47,5 (10,6) |
   | Elenco, Ingredienti → Pasti salvati | 74,9 (16,5) | 40,2 (9,8) |
   | Elenco, Cibo → Corpo | 85,7 (14,2) | 27,5 (7,1) |
   | Elenco, Esercizi → Schede | 35,5 (10,2) | 8,5 (3,8) |
   | Elenco, an esercizio's «?» → «Come valutiamo» | 59,3 (14,9) | 22,5 (7,4) |
   | «Come valutiamo», Pasto → Sonno | 56,8 (14,9) | 19,9 (6,6) |

   Each move: 1 page load before, 0 after; the page's text equal to a fresh load, 55 of 55; no page
   error. The time from the tap to the page drawn, the two builds by turns (7 each, a PC busy with
   other work, so a sign and not a figure): the median less in 10 of 11 («Inizia» 669 → 548 ms, the
   Elenco's chips 1.618–1.834 → 917–1.307), the pasto's page the same within the noise (875 → 942);
   not timed on his phone (task 7). Seen too: the gym opened by a move asks its screen lock and lets it go on
   «back», its clock stops, a running serie and a pausa go on when he returns, «back» to Oggi says
   «Riprendi» once a serie is logged; the same code asked twice opens again. Tests citing DT-62:
   `entry-acts.test.ts`, `plan-tap.test.ts`, `features/shell/current.test.ts`,
   `packages/kit/src/go.test.tsx`; the guard `lifeos/no-page-load` (`eslint/fitness.mjs`) fails on a
   page load by script in the app's screens and the kit, but for `SignOut.tsx`, `go.tsx`, `held.ts`.
   Places: (a) every link in the signed-in layout; **still page loads, named:** the links to old
   pages (Profilo, `doppioni`, a cibo's · an esercizio's · a scheda's own page and forms, blocco,
   ciclo, `/voce`, Andamento: PRD-55, each when its page is redone, a line in `current.ts`), `SignOut`
   (must reload), a held list lost (`held.ts`: the load is the point); (b) nothing drawn changes;
   (c) nothing leaves his screen; (d) floor rows: `page:/[area]/elenco`,
   `page:/oggi/andamento/come-valutiamo`, `page:/palestra` (their `since`);
   `page:/[area]/sessione/[id]` stays unmeasured: no number on his data yet.
   *Checked again (22 Dec), three finds:* a pausa running as he leaves the gym by a move rang no
   more (its end was cleared): kept off screen now, test `pausa-push.test.ts` with the real `sw.js`
   (W-132; the ring on his phone not seen). Oggi by a move after a reload of a page with no held list
   (also by the tabs since 6c) was «This page couldn’t load»: the cookie outlived the memory; one
   `HeldKeep` in the layout clears it, and tells this tab's own lists when it is in view again. A
   move to `#c-…` lands on its criterion (3 of 3 with a slow database) but drew no ring (a router's
   move sets no `:target`): drawn from the address. The last two in a browser, `e2e/moves.spec.ts`.
   **6e** [x] (22 Dec, branch `w236-held`, W-236) a list not held is never drawn as an empty one:
   `useHeld` throws, `HeldKeep` (now around every page) shows the wait of `loading.tsx` and loads the
   page once; three loads in a row at most, then the page's own error with its key. In a browser on a
   seeded account, six pages (Oggi, a day gone, three shelves of the Elenco, a sessione), their lists
   taken away together and one at a time, 27 cases: before, 2 broke Oggi (the card's fields), the
   lists that show drew an empty page first, and up to 9 loads were started; after, 27 of 27 drawn
   whole, one load each, only the wait before it. A move's bytes the same (7 of 7), a page load of
   Oggi +496 B unpacked (the wait). Tests: `held.test.ts`, `e2e/moves.spec.ts`. Two tabs both in
   view, the other one shut: the cookie is empty, so the next move brings its lists whole (12 → 41
   KB, once), nothing wrong drawn, and the cookie is told again.
7. [ ] Timed on his phone (Q-306 (a)); then the question on Q-497 (c).
   **7a** [x] (13 Dec, branch `timings-preview`, Q-502 (a), ADR-0067, DT-64) the app times itself:
   `features/shell/timer.ts` (a load, a move, a tap; ms and bytes; phone or computer) in
   `AppTimer`, sent by beacon to `/api/tempi` → `core/measures/timings.ts` → the table `timings`
   (`drizzle/0017_timings.sql`), in his export. Seen locally on a production build with the
   table: 25 rows, each kind, bytes equal to the browser's own count (a move to the 11th
   145.819 B, back 18.470, a water tap 32.221, the Elenco's move with its redirect 378.803);
   three slips found and fixed on the rows (a move ended at its address, not its answer; a
   load's page read a second late; a redirect's second answer not counted). Test citing DT-64:
   `core/measures/timings.db.test.ts` (a cross-user read). Places: (a) every signed-in page
   (the layout); (b) nothing drawn; (c) nothing leaves his screen; (d) `route:/api/tempi`.
   **7b** [x] (24 Dec: `scripts/floors/seen.mjs`, the page rows' `seen`, from the export of 20 Dec; a tap is
   timed by its page, not its action, so no action's row has one) after «migrate» and some days of his use: a median per page and action from
   his export, by device, into the floors' rows. **Rows land, seen 13 Dec** on export
   `lifeos-2026-12-13.json`: 21 rows from his phone, 13:04–13:24 UTC (5 load, 9 tap, 7 move).
   Leads for the medians, one sample each, not a finding yet: a move to `/oggi/2026-12-13` from 8 Dec
   562,6 KB (task 6 measured «↩ oggi» from the 12th at 31,5 — a different move, its lists new),
   an Oggi tap 676,2 KB in 2,7 s at 13:05 (before #565's deploy) against 40,1 KB at 13:23.
