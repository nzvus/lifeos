# Delta — 2026-12-23-one-edit

## MODIFIED

- **PAT-13** (patterns.md, Z2; ACT «modifica» on every stored ATT) — **one gesture, one engine**:
  WHEN a value he can change is held (a finger, the mouse's left button, 400 ms), right-clicked, or Enter
  is pressed on it THEN it is typed where it stands: the field takes the focus, its box, type and
  alignment are the text's own, and no piece of the box moves by a pixel, on opening, typing, saving or
  refusing; a longer text scrolls inside. In a tile of several parts the part under the finger is typed
  (a ring's arc its limit; a micro's bar that micro). WHEN it is tapped THEN the tile does what it says;
  only a tile whose tap says nothing opens the field too (a line's grams, a price, a fact's number).
  WHEN he leaves it or presses Enter THEN the new value is drawn at once; a refusal puts the old one back
  and says why in the toast. WHEN a marca, a ricetta or a pack is being typed THEN the row's «+» is its
  bin, in the same box. WHEN what is held is a sum (a pasto, the day) or a value seen after a prep THEN it
  says so: a micro in its tile's head line, a macro in the toast. Kit: `useValueEdit` (`value-edit.tsx`),
  `value-place.ts`; a choice shown at once: `useChosen`. Changes Q-583 (a), Q-463 (M1), R6.
- **PAT-71** (patterns.md, Z2) adds — WHEN a thing opens THEN what the page already holds is drawn at
  once and each piece still read waits in its own place at its own height (`MicroSky` `waiting`,
  `PrepTilesWaiting`, `GroundSlot`), so nothing under it moves when it comes; a piece as high as its width
  has that height in the server's page or before its first paint, never a fallback's (`useWidth`, `--cell`).
- **VIS-90** (visual.md, Z3) adds — a box's sideways rows slide in once, with the opening, in `--t-move`;
  once open (`is-settled`) what changes in it stands at once.

## Checks
- `e2e/edit.spec.ts`: round a row turned into its choices (PAT-13 R5) nothing moves by more than 0,75 px.
- `e2e/edit.spec.ts`: each field typed in place in the gallery, every piece of its box within 0,75 px
  of where it was: open, with a longer text, after Esc; the text where the value stood; a saved number
  drawn at once. No baseline.
- `packages/kit/src/value-edit.test.tsx`: what is typed, read and drawn.
