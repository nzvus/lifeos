# Tasks — adding, redone whole

1. [x] The reading list (proposal §1); the study on his 29 Nov export (`count.py`,
   `replay.py`); the page `LIFEOS/review/2026-11-29/add/index.html`, blocks A–G.
   **Stop A: his word on Q-129…Q-136.**
2. [~] After stop A (his «yc», proposal §7: (a) × 8 — written):  the delta's rows (ORCA, PAT-10, PAT-60,
   PAT-99, PAT-100, FD-64, the levels of W-23); the files left unread (§1) read.
   *30 Nov:* the delta written (PAT-109 the add tile, ATT-161, ATT-162, ACT-50, ACT-51 added;
   PAT-10, PAT-42, PAT-60, PAT-99, PAT-100, FD-01, FD-64, OBJ-02, OBJ-24, OBJ-26, six ACT rewritten);
   the word: «confezione» (Q-144 (a), his «yc» 30 Nov; the spec renamed at task 6). Left: the unread files, before round 2's build.
3. [ ] Round 1, the model: the assunzione (Q-132) and ingrediente › marca › confezione
   (Q-134) in core and the Elenco; the scripts on his data written, dry-run on his newest
   export, shown, started by him. Tests citing FD-64 and the new rows.
   *30 Nov:* stopped at its start on **Q-145** (the field `dose` is already every cibo's «Di
   solito»). Counted on the 30 Nov export for the script: 101 assunzioni, one riga each
   (Creatina 3,41 g × 48, Capsula 7,2 g × 28, Caffè macinato 7,2 g × 25); 52 point to the
   archived pasti salvati CAFFÉ, CREATINA; 6 pasti hold only one of them (ruolo «auto»).
   *30 Nov, his «yc» on Q-145 (a):* FD-64 in core — the mark «presa a dosi», a compound
   proposes it, the kcal guess gone (`intake.ts`, its test); the script `intake:dose`
   (`core/food/intake-moves.ts`, tested): on the 30 Nov export 54 assunzioni forget their
   pasto salvato, 6 pasti become assunzioni, 0 kept; written on the local copy, a second run
   «nothing to do». **Run by him on production, 30 Nov 19:54** (`--write`): 54 unlinked
   (25 CREATINA, 29 CAFFÉ), 6 pasti → assunzioni, as the dry run. *The Elenco's «Assunzioni»* (Cibo, after Ingredienti): the cibi
   rows marked, the same box; seen at 360 on the local copy (`LIFEOS/review/2026-11-30/
   assunzioni/`). Its box still shows the four macro bars at 0 g and «Di solito» not first
   (ATT-161's tile): round 2, with the box. **Left:** FD-01's
   box and the split packs' script with Q-118.
   *30 Nov night:* the split packs' script built (Q-99 (a)): `joinPack` in `core/food/edit.ts`
   (tested), `fill:foods` steps `joinPacks` and `packSizes`; data
   `scripts/data/foods-fill-2026-11-30-q99.json`. Dry run on a copy of his 30 Nov 19:30
   export: 2 joins (Macinato di suino › Lidl into 750 g, Doppio concentrato › Campo Largo into
   200 g), written, again 0, the barcodes seen on the sized packs
   (`LIFEOS/review/2026-11-30/q118/dry-run-q99.txt`). **His to start on production.** Five live
   packs had no size: Q-148 answered the same night — three sizes and two prices added to the file (again a dry run, 7 writes, again 0); the Passata waits for FD-01's «? g». **Left:** FD-01's box.
   *30 Nov night (§9 of the proposal):* the kit's `PackRow` (FD-01, OBJ-24; `pack-row.test.tsx`), in the gallery `#confezioni` with its states, photos in CI; seen at 360 and 320 (`LIFEOS/review/2026-11-30/packs/`). Shown alone, **refused** («pessimo, orribile, voglio vederlo con l'ingrediente poi, e non è per nulla coerente»): parked on `park/packrow-2026-11-30`, reverted. The study W-39 done (30 Nov night, two options in the box, photos): his pick Q-152, then the build.
4. [ ] Round 2, the add and the dock (Q-129, Q-130, Q-131, Q-133, Q-135): the list with
   «Adesso», a pick on the rail with its box open, the dock as its shut level, every chip's
   amount. Kit gallery first; `verify`; the replay run again on the build's rank. **Stop B.**
5. [ ] Round 3: an ingrediente and a percorso made in place; the run as a tragitto «di
   corsa» (W-33, TR-40) with its script; `/aggiungi/pasto`, `/aggiungi/assunzione`,
   `/aggiungi/attivita`, the composer, `/voce/[id]`, `/percorso/nuovo` deleted; W-30's
   baseline per width.
5b. [~] W-41, the voto element (BACKLOG W-41, Q-155…Q-175; page `w41/index.html` §«Decided»).
   *1 Dec:* Q-170 (a), Q-172 (a) by his «yc»; the delta §«W-41» written (VIS-112…VIS-115 added;
   VIS-43, VIS-102, VIS-107, PAT-51, PAT-52, PAT-106, MOD-43, TR-25 changed). **Left:** the build —
   one kit piece for `CriteriaTiles`, `CriteriaPick`, the mini skyline; the `k-kcols` grid; the
   cube's three rows; the esercizio's time chart; MOD-43's graded and new criteria in core with
   tests; `verify` at 360/320.
   *1 Dec, slice 1 (core):* SESSION v2 — progressione, sforzo, recuperi graded, **tenuta** added
   (`score.ts` `repDrop`, per side; `registry.ts`; words in `present.ts`, `i18n`); tests cite
   MOD-43. Seen on his 30 Nov export by the real code: tenuta on 494 of 545 esercizio-sessions,
   63 below full, none at 0; sforzo graded on 81 of the 122 with a RIR. Costanza parked (Q-176).
   *1 Dec, Q-176 (a) by his «yc»:* **costanza** against his own rhythm (`constancy`); weights
   30 · 25 · 15 · 10 · 10 · 10; on his export 16 of 24 esercizi full, 7 below, 1 new.
   *1 Dec, slice 2 (kit):* the kit piece **`Voto`** (VIS-113) in place of `CriteriaTiles`,
   `CriteriaPick` and the mini skyline: shut = bars strip + number with its wave; open = fan from
   5 criteria else bars, the side column (fan · number · bars), the criteria as the `k-kcols`
   grid by points lost, scrolling past 5; a tap rings a row/wedge/bar and opens its «Come
   valutiamo» tile; the number shuts it. The shut rows draw the same strip (`VotoBars`). Each
   criterion's icon in `i18n/judgements.ts` `CRITERION_ICONS`. VIS-114's grid (rows 28, names
   11, bar 3, gaps 3) for every `k-kcols`. 57 dead CSS rules of the old tiles gone (cpd 532 →
   521). Tests `voto.test.tsx` cite VIS-113, VIS-114. Seen at 360 and 320 on his 30 Nov export
   (pasto, Macinato misto, Lat pulldown; photos `LIFEOS/review/2026-12-01/voto/`). **Left:** the
   comparison's data (pasto vs its day, the other marca: the piece draws `compare`, no caller
   passes it yet); slice 3, the cube's three rows and the time chart (VIS-115).
   *1 Dec, slice 3 (his «yc», after «dove è finito… la parte superiore»):* the kit piece
   **`Trend`** (VIS-115) under the esercizio's cube — 7 · 30 · 90 at its left, Forza (best
   e1RM) · Volume (working sets in 7 days, TR-25) · Voto, weekly lines, months named, 7 days as
   points with dates; data `features/training/exercise-trend.ts` (tested) from the log and the
   voti already read on open, no new query. The cube (PAT-106): «Nel tempo» dropped where the
   chart is, its chips gone with one cut left, the e1RM panel gone (Forza holds it); for every
   cube the run's total at its line's start-left and the key «fatto · previsto · l'ultima volta»
   as three tiles spread (the refused number tiles removed); «record» moved left (round 16's
   fault). The shut voto's strip drawn at a fixed size (CI's photos caught it mid-measure).
   Seen at 360/320 on his export (Lat pulldown, 7 · 30 · 90); photos `review/2026-12-01/voto/`.
   *1 Dec, slice 3b (his «hai buttato le cose dei round?… i voti non erano così»):* the esercizio's
   box set back to round 17 — its voto the list alone (`Voto list`, `PlanBox votoList`: the time
   chart stands for fan and bars, Q-169), the fact tiles Andamento · Carico massimo · Record ·
   Di solito ×3 folded (Q-160 (a)), the dashed line «di solito». Compared side by side with
   round 17's photo (`review/2026-12-01/voto/cmp-round17-build.png`).
   *1 Dec, slice 3c (his «cose disallineate e senza tile… una differenza vera e propria»):* every
   box measured in the DOM (`rects.mjs`) against round 17's photo edges: the cube's view one
   ground tile (x 10–294, its content 18–286, 191 px), the time chart on the band's edge (its
   row had the band's 6 × 10 px padding and ground: x 15 → 5, as the voto's number), 8 px
   between cube, chart and voto, the run's total «1,7 t ▲ 7 %» in its own band at the line's
   end. Pairs `d-all.png`, `d-cube.png`, `d-trend.png`.
   *1 Dec, slice 3d, his words (verbatim):* «I due grafici devono essere in tile diverse e
   separate… stai tileificando troppo, hai messo due tile una sopra l'altra, non è necessario.
   Una tile per il grafico delle barre, una per quella della linea, tre ci sono già per ogni
   legenda… ne basta una.» Built: the cube the one container; the bars and the run line each a
   tile; the key its three tiles; the extra ground of 3c gone. Seen at 360/320.
   *Then (verbatim):* «spazia meglio, e metti delle griglie sotto a entrambi, non vedi che è fatto
   male e non si capisce?» Built: the bars on a grid every 16 px (round 14), the run line on
   quarter lines and a line at each set; its tile 58 px, the line 32 px under the total.
6. [ ] Archive: the delta merged, the handoff, the retro.
