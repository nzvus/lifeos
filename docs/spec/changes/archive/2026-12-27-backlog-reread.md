# The backlog reread against the code (27 Dec 2026)

Read: the items from W-280 to W-243, their text of today. Checked in the code or in git, one claim or more: 21 items (W-25, W-33, W-34, W-42, W-56, W-80, W-154, W-159, W-160, W-207, W-211,
W-221, W-243, W-247, W-265, W-268, W-269, W-272, W-276, W-282, W-285). The others were read only for doubles and contradictions. No screen opened. **No item found already done; nothing deleted.**

## Proposed drops and joins, for a yes
| Part | Proposal | Why |
|---|---|---|
| W-56 (2) | join to W-207 (6) | the means that count 0 (`period.ts`) are drawn by `/oggi/andamento` alone, and the user said not to work on it (24 Dec, W-154). The new wide view takes «≥» as its rule |
| W-25 (3) | drop | an esercizio and a percorso have no voto, so there is nothing for a moment to change; nobody asked for that voto |
| W-269 (5) | drop | cold and kcal burnt: put off since 4 Dec, no number of the app waits for it; heat, (4), stays |
| W-269 (6) | drop | the phone's sensors must name a number the band does not give; none is named after three askings, and the band is in (W-233) |
| W-278 (2) | join to W-271 (1) | once the form writes the kind the user sets it by hand: no script. The value stays in the inbox |
| the end of a pausa | one owner, W-281 (2) | it stands in four items: W-211 (5), W-233 (7), W-237 (6), W-281 (2). The first three keep a pointer |

W-269 (5) and (6) hold words of the user: their yes, not Claude's.

## Wrong, put right in the item
- W-265 (1): `e2e/conformity-baseline.json` holds 2,653 lines, not 2,096: the group rule froze its cases on 27 Dec (03e144da3).
- W-243 (3): merged local branches are 137 on x1yoga and 587 on archlinux, worktrees 61 and 107; it said about 400 and 35.
- W-233 (2), W-34: `w233-left` and `gym-fix` are on archlinux alone, never pushed (`gym-fix` has a copy in Syncthing). `w233-left` is on one disk.
- W-272: the session's page is `[area]/sessione/[id]/page.tsx:302`.

## Still true, seen
W-33 (a run still calls `logActivity`) · W-34 (2) (`size` reads the added kilos) · W-272 (`paceVerdict` has no caller) · W-160 (`csv.ts` reads no set) · W-269 (4) (`maxApparentC: null`) ·
W-276 (4) (the retracted paper is still cited, `filter.ts:85`: one line, it could go with any pull request) · W-243 (4) (three functions called by tests alone) · W-221 (2) (the tool is there) ·
W-154 (1) (`readMicroMeans` is drawn nowhere) · W-80 (no favourite is stored) · W-56 (1) («Registra» on pasti and assunzioni only).
