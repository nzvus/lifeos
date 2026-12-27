---
name: verify
description: Check a lifeos v2 UI change on the phone before the PR - photos of every changed screen and kit piece at 390/360/320 px in dark, overflow per box, targets and one primary with ui-check. Use before pushing any UI change, or when the user says "verify" or asks to see the screens.
---

# Verify (PAT-92, PAT-80, PRD-12, PRD-14)

«Done» only after looking at the result, never from a green run (CLAUDE.md).

1. Start v2 in the background: `BETTER_AUTH_URL=http://localhost:3200 npx next
   dev -p 3200` (stop it with TaskStop, then check `ps` for children; never pkill). Preview
   account: `agent-preview@example.invalid` / `preview-password-123` (dev database only).
2. Kit pieces: open `/kit` (the gallery, PAT-94); every new or changed piece has an entry.
   A changed piece changes its gallery photos: stop the dev server, run `npm run shots`; for
   each failing photo LOOK at expected vs actual, and when the change is the intended one,
   `npx playwright test e2e/kit.spec.ts -g "<test>" --update-snapshots` and commit the photos
   with the piece (retro 7 Nov: the CI found ⊕'s «Chiudi» after the push).
3. Photos, dark, at 390, 360 and 320 px: the changed screens and an element crop of each changed
   box (memory «photograph every piece»: crops found defects full pages hid). Save them in the
   scratchpad and LOOK at each one: overflow inside a box, cut text, targets, contrast. A build
   of a design he approved: its round's photo beside it at the same width, every box measured
   in the DOM against it (design.md rule 6; `review/2026-12-01/voto/rects.mjs`).
   **Priority study (VIS-110, his 16 and 21 Nov, mandatory):** for each photo say what comes
   first, what is largest, what is far apart, and why; no action at the end of a list (at its
   head, or on the thing); write the answer in the PR.
4. `node scripts/ui-check.mjs --pages <the touched addresses>` at `--width 390` and `320`, the
   totals compared before (on `origin/main`, in a worktree of its own: the stash is shared between worktrees) and after; `--crawl` only when a shared kit piece
   changed, one width per run (each under 10 min; 4 Dec: both widths ran past it). `--list` names
   targets under 44 px. `--compare` is trusted only once W-30 rebuilds the baseline (it is older
   than /cibo and /corpo/andamento). A new failure is fixed, not added to `scripts/ui-baseline.json`.
   A state behind a tap (a box opened, a tile tapped) is measured by the round's own script with
   `scripts/round-lib.mjs` (`open`, then `shoot` before each photo), never by `--pages` alone; then `ui-check.mjs --tap <css>` on
   it: loose text, columns off one grid, empty bands, any one fails. No picture is shown with its line «not counted» (27 Dec).
5. In the PR: what was photographed, what to look at first, and the photos' path if he asked.
6. **Open it in his browser, every time** (his words 14 Nov, repeated 15 Nov «you did not write
   down that rule apparently»): write `index.html` beside the photos (`LIFEOS/review/<date>/…`),
   sheets first, one line each on what to look at, then `xdg-open` it. A path in the reply is
   not enough. Local file only, never published. A new sight (stop B) is never one crop: the
   whole box before | after, one line «look at…», and first the critic pass's own list of
   defects, each with its resolution (fixed: how, or options and a pick; design.md rule 6; his 28 Nov: «cosa mi dovrebbe significare questa foto?»).
   Every photo says which part is new and which is an old piece left as it was, with the
   step that redoes it; a page the change does not touch is not shown, a touched one is
   cropped to what changed (29 Nov, W-22: he answered on old rows shown with no mark).
