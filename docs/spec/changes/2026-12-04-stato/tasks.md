# Tasks — 2026-12-04-stato

1. [ ] His answers to Q-303, Q-304.
2. [~] Read USDA's retention factors (release 6) and yields; the stati built in, each sourced. 4 Dec: retention read, `core/food/states.ts` (proposal §7); yields downloaded, not read.
2b. [ ] The round of the stato tile (§7) → Q-323; then the mark on a pasto's ingredient, the cibo's box, the weight.
2c. [x] Second round (§9, W-83): sources quoted; yields and water, «Sbucciato»/«Disossato», the voto per stato, six looks → Q-324.
2d. [~] Third round (§12, W-84, Q-325 (a)): one look, drawings, one parte edibile, the «cos'è» on a tap → his word; «Congelato» and «Raffreddato» → Q-326.
3. [x] The coverage count (4 Dec): 176 used things with no text; page `LIFEOS/review/2026-12-04/coverage/`; the order → Q-316.
4. [ ] The delta; then the slices.
5. [x] Q-316 (a), 4 Dec: the texts' test (`src/i18n/about.test.ts`, baseline `about-baseline.json`, only shrinking) and the texts of the 18 gruppi and 42 nutrients (`src/i18n/about.ts`).
6. [ ] The texts in Q-316 (a)'s order: the stati with them; the esercizio values with the gym redo; tipi and voci; a field only when its name does not say it.
   Gruppi and nutrients shown (4 Dec, round, branch `about-in-place`): kit `About` (`AboutWords` once in the app layout, `AboutTile`), in the picked macro's panel, the micro label, the cibo's «Gruppo» fact → Q-319 (a), his «yc» 4 Dec with the gap fix; PR #466. The macros' kinds: a round 4 Dec (branch `kinds-about`, `MacroColumns` rows tap → `AboutTile` under the section; photos `LIFEOS/review/2026-12-04/kinds/`) → Q-320 (a), his «yc» 4 Dec; PR #468. Left: the stati with their build.
   Left by `scripts/round-lib.mjs`'s first run (4 Dec, /tune-rules; states no check had reached, at 360): a box opened on Oggi «tiles touching (-5 px) in k-box» and «empty band 40 px» in the day's section; an Elenco cibo opened «2 looks in one row of k-box» ×4 — fixed in the next round on those places, or named with a pick.
   4 Dec, kinds round: «tiles touching» in an opened box was the measure, not the page — rows a scroller hides were measured as shown; `scripts/ui-measure.mjs` now measures a tile by what its scrollers show and does not judge one they cut. «Empty band 40 px» is above the timeline's «4 h 46 senza niente» pill, there once a box is open, before any tap — left for the day page's round. The Elenco's «2 looks» not reached yet.
7. [x] W-51 / Q-235 (a): the tile that shows a text in place (a round first), the «?» to the criterion's own part. Round drawn 4 Dec (`InfoTile` `explain`, branch `info-tile-open`); Q-318 (a) by his «yc», with the colour from the model's order (`place`); PR #465. Places: a voto's picked criterion (every voto: pasto, giorno, sessione, pesata, sonno, acqua), «Come valutiamo»'s criteria; removes `.k-voto-why`.
8. [x] The chain, slice 1 (§20): four groups, `allowed`, In frigo / In freezer / Scaldato, resistant starch by §16, every combination tested, the texts. The kinds remainder dropped (§20). Places: a riga's stati row on Oggi (`stati-row.ts`, `day-brands.ts`), Come valutiamo's Pasto texts; removes nothing.
9. [x] (§21; Places: a riga's stati row and marca drop-down on Oggi, the day's micros; removes the «Cotto ·» tiles) One migration PR (§20's order): the picks saved, FD-95's factors per cibo, the `cooked = 1` righe, `cooked.*` and `cooked.ts` removed — dry-run on the export, his «migrate v2».
10. [ ] Q-330's round: the factor in place, the pasto's keeping row; In frigo's voto judged on the whole pick.
