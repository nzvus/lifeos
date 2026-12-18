# Change 2026-12-18-moves — the moves' trial (W-214 job 1, fleet P-104 table C)

**Status:** opened 18 Dec by his «yc go on» (Q-578 (a): the moves first). **Picked 18 Dec: Q-579 (B)** — «fatto le prove, effettivamente b sembra meglio. yc»; built into `kit.css` (task 3), the trial removed; the text below is the trial as it was shown. **A trial, not a look:**
nothing here changes what the app shows until `<html>` carries `data-moves`, and only a server
started with `MOVES_TRIAL=1` draws the switch that sets it. No look is approved here.
**Zoom:** Z3 (VIS-90: one timing for every open and close). It asks to change VIS-90 only after
his pick (Q-579); until then VIS-90 holds as written.
**ORCA cells:** none (no object, relationship, action or attribute; a move is how a piece appears).
**Premises checked:** § «Premises checked» below, each with its file or script.

## Why
His words of 17 Dec, verbatim and whole in BACKLOG W-214 (one truth: not copied here); the line
this answers: «col tocco, con animazioni coerenti, minimizzazione, espansione, tutto in modo
pervasivo». Fleet's study (his «yc» there, 18 Dec night) gave lifeos job 1, quoted from
`~/Projects/fleet/research_notes/P-104/direction.md` «The part of each repo»: «The move table on
its three commonest openings (a box, a sheet, a toast), with question 2's two timings», and from
its inbox line: «he picks by hand; if he cannot tell them apart, or no trial was shown by
2027-01-17, 0.5 s stays (VIS-90 as it is)». His «yc go on» of 18 Dec took Q-578 (a).

## Reading list (decided step: the IDs' lines by grep, the files touched)
Fleet `direction.md` § C (the table), «The part of each repo»; `ground.md` § 2; `visual.md` VIS-90;
`patterns.md` PAT-23 (the sheet), PAT-74 (the toast); `.claude/rules/design.md` (whole, loaded);
`packages/kit/src/Box.tsx`, `ThingBox.tsx`, `Sheet.tsx`, `Toast.tsx`, `ToastSlot.tsx`;
`shells/web/src/features/day/OpenBox.tsx`; `kit.css` lines 203–218 (`.k-reveal`), 1149–1166,
2376–2390, 3061–3084, 3197–3213, 4095–4123.

## The lines it rests on
- Table C: «A thing opens in place (a box…) | it grows downward from its own top edge, its
  content fading in behind; what is above never moves, what is below is pushed | Move; closing is
  the same back, one step faster».
- Table C: «A layer over the page (a sheet, a toast, a panel) | it comes from the edge it lives on
  and goes back to it; in slowing down, out faster | Move in, Base out».
- Table C: «Durations are the shell's steps (Live 70, Quick 120, Base 180, Move 240, Long 450)»;
  «Every move can be cut short and turned back».
- VIS-90: «One timing `--t-box` ≈ 0.5 s on `--ease` for every open and close… `prefers-reduced-motion`: off or a switch».
- `ground.md` § 2: «A box opens and closes with no motion: its content is mounted and unmounted»;
  «With no motion at all: a sheet, the dim behind it, a toast (in and out)».

## What
1. **Slice 0 (built, e459a6ab):** reduced motion ends every animation (45 → 0 on 7 pages).
2. **The trial (built):** the three moves above, in a stylesheet of their own
   (`packages/kit/styles/moves-trial.css`), every rule under `html[data-moves]`:
   «a» = 0,5 s in and out (VIS-90's one timing); «b» = 240 ms in, 180 ms out (Move, Base).
   A closing thing stays while its way out plays (`packages/kit/src/leave.ts`: `useLeave` for a
   sheet and a toast, `useOpenMove` for a box), for the length the stylesheet names; with no trial
   on, or under reduced motion, the length is 0 and it leaves in the same frame, as today.
   A box drawn open at load does not play (only after a hand opened or shut it).
3. **The switch:** three keys «0 · A · B» fixed at the top centre of every page, unnamed on
   purpose (the hand picks, not the number); kept on the device; drawn only by a server started
   with `MOVES_TRIAL=1`. Production never draws it.
4. **After his pick (Q-579):** the winner moves into `kit.css` with VIS-90 rewritten in
   `delta.md`; the trial file, the switch and the flag go; fleet is told (its rule C enters
   `features/design.md` only then).

## Premises checked
- «No move today» — seen, not read: `LIFEOS/review/2026-12-18/moves/box.mjs` on `/cibo/elenco`
  at 360 (off: the content is there in one frame, gone in one), `layer.mjs` and `out.mjs` on
  `/kit?aperto=altro|toast` (off: 1 position in, 0 ms out).
- «Both timings play» — the same scripts: box a 0 → 545 px in ≈ 0,5 s, back in ≈ 0,5 s; b in
  ≈ 0,24 s, back in ≈ 0,2 s; sheet a 468 ms in, 553 out; b 226 in, 248 out; toast a 439 in, 544
  out; b 236 in, 235 out (a dev server on this PC; the way out's wait adds about 50 ms).
- «Who opens a box» — `grep -rn "expanded=" packages/kit/src shells/web/src`: `ThingBox` (every
  current box), `OpenBox` (Oggi's day box; its `levelKey` path keeps its level and is **not** in
  the trial), `ThisTime` (the obsolete Piano: not touched, rule 12).
- «Nothing changes with the trial off» — the kit's 517 tests and the 440 related app tests pass
  unedited; the photo suite (20) passes with no photo rewritten.

## Not in this change
The other rows of table C (a state in place, a thing opening from another, siblings, tiles making
room, data drawn, a press); a level's way out; the «+10» rows, a field opening in place, the
clock (ground § 2's «no motion» list beyond these three); any change of VIS-90 before his pick.

## Known weaknesses of the trial (each with what is done)
1. A box in the Elenco reads its details on open: the content can grow once more when they
   arrive. Seen in `box.mjs` with the trial off (356 → 547 px in 140 ms); with it on the growth
   takes the late height in (no jump measured). His eye decides.
2. Closing, the head switches to its shut form only when the content is gone (a step, not a
   blend). Next cut, if he names it: the head's pieces cross-fade.
3. `interpolate-size` (growing to a height not known) needs Chrome 129 or later: his S22's
   Chrome has it; on a browser without it the box appears at once, as today.
4. The way out is timed by a clock, not by the animation's end: about 50 ms late on this PC.
5. Stills cannot show any of this: no photo is shown; the trial is on his phone.

## Stop
**Stop B:** his hand on the S22, the three keys; his answer to **Q-579**. Nothing merges before it
(a design he has not seen; CLAUDE.md rule 6).
