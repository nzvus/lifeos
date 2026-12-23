# Change 2026-12-23-one-edit — one way to edit, one way to open (W-251)

**Status:** closed 23 Dec (branch `w251-finish`). Decided by the user: a hold edits everywhere, a tap goes on editing
grams, prices, facts, the dock's count and the night's hours; Q-652 (a), a line's marca keeps its two rows below;
Q-653 (a), the words under gruppo and movimento on one line that rolls.
**Zoom:** Z2 (PAT-13 Modifica, PAT-71 Loading) and Z3 (the kit's fields). No type, field or number of
the model changes; no migration. **ORCA cells:** the action «modifica», on every attribute that has it.
**Premises checked:** the 43 editable fields counted from the code (23 stood still, 15 moved or added
something, 5 not known from the code); the micros' fault reproduced in Chrome with a mouse (below).

## Why (the user's words, 22 Dec 23:45, dictated, whole)
«ci sono ancora alcune cose da aggiustare, tipo la renderizzazione […] di quando è in caricamento
l'apertura. Magari non sarà un problema perché tipo velocizzeremo tutto, però ogni volta che qualcosa si
apre, le animazioni di apertura e quello che viene mostrato in caricamento […] come avviene, cosa andrà
mostrato. Inoltre molte modifiche che avvengono non sono uniformi, tipo molte modifiche di campi di testo
o di numeri o di altro dovrebbero essere in place e non spostare la cosa da modificare. Tipo avviene già e
sembra perfetto per determinate cose, in realtà non proprio. Tipo per i valori dei macro nei cibi, però
tipo ecco i nomi dei cibi oppure le marche, i grammi, i soldi, i pesi, quelle cose non avviene ancora. […]
il motore di modifica ecco non l'abbiamo uniformato. Tipo magari impostiamo che il tocco prolungato attiva
la modifica, perché tipo io i micro adesso da PC non riesco a modificarli perché credo siano troppo
piccoli, nemmeno se tengo premuto o se tocco il numero, insomma. Anche perché spesso toccare semplicemente
la tile attiva quella dell'informazione e non quella della modifica. Quindi non so, possiamo utilizzare il
tocco prolungato come modifica e la porzione del tocco, perché magari quelle tile sono partizionate,
eccetera.»

## What was wrong with the micros (seen in Chrome, a mouse, 1512 and 360 px)
A hold on a bar did what a click does: it opened the label. In the label a hold on a row did nothing; a
click on it said «cos'è»; only the digits, 19 by 16 px, typed. On a pasto and on the day nothing answered.

## The rule, decided (undo: revert the branch)
1. **A hold edits**, on every value that can be edited: finger, mouse, or Enter on the focused value. In a
   tile of several parts, the part under the finger.
2. **A tap does what the tile already says.** Where a tap had nothing to say it still opens the edit.
3. **The value is edited where it stands**: its own box, type and alignment; nothing around it moves.
4. **One engine** (`value-edit.tsx`): the piece stays drawn, its text made invisible, the field laid over it
   out of the flow — so it cannot move anything. Names, numbers and times use the same one.
5. **The new value shows at once**; a refusal puts the old one back and says why in the app's toast.
6. **An opening shows at once what the page holds**; the rest waits at its own height.

## Changes of answered questions
- **Q-583 (a)** «a hold that opens several things only shows them»: a hold now types the value under the
  finger at once. Its reason (a frame that opened under the finger) is gone: no frame opens.
- **Q-463 (M1)** the frame with the field, the price and the bin: the frame is gone. The price is edited on
  its own tile; **the bin takes the place of the row's «+» while the name is typed**, same box.
- **PAT-13 R6** «a tap changes it, never a hold»: a tap still does, a hold does too.

## Left out, with why
- Choices (a food's group, an exercise's pattern, a line's marca, the note): what is picked needs a row of
  tiles; it opens in the row's own height, or by the rows under a line (Q-409 (c)). A hold opens it too.
  **A fact's choices, 23 Dec** (branch `w251-choices`): the row of choices with words was 19 px higher than
  the values' row; each choice's «cos'è» is now on one line and rolls (VIS-10), and nothing moves. This
  changes Q-507 (C)'s «in two lines» (Q-653 (a)). Undo: revert its commit.
  **A line's marca is not changed:** the line touched stays where it is, what is under it moves 64 px (28 px of
  marche, 28 of preps, the gaps). Drawn at 0 px, one of its nine tiles is whole in view: kept (Q-652 (a)).
- The gym's head and chips, the preps: their hold is a verb, not a value.
- The clock on a tap (rail, night, drink) stays: a hold types the hour where it is. In the compact rail
  the hour is written sideways: there a hold opens the clock.
- In a row scrolled sideways the bin is drawn beside the tile being typed, over its neighbour: the «+» is
  out of sight there.
