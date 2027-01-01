# ADR-0068: A cibo with marche reads their values, computed on read

**Status:** accepted (his «Ok», 13 Dec, on Q-512 (a), with «fai in modo che questo non avventi per nulla», dictated, read as «non appesantisca»)
**Date:** 2026-12-13
**Amends:** ADR-0055 («Values resolve format › product › food»: the food's own level).

## Context
ADR-0055 gives a cibo «typical values» and lets a marca's label replace them field by field. On his
export of 13 Dec (`lifeos-2026-12-13.json`) the two drifted with nothing to show it: the milk's
calcium was 2.000 mg on the cibo and 120 on its Lidl marca (the label says 200). He cannot open a
cibo's own values when it has marche (W-188), and 76 of his 83 cibi with marche have exactly one —
ADR-0055's own tripwire. 38 of 1.688 righe on those cibi carry no marca and read the cibo's own.

## Options considered
### A. The marche's values, computed on read
- Pros: one truth per field (nothing stored twice, as totals are); the drift cannot exist; no migration.
- Cons: every reader of a cibo's values must apply it; the 38 righe without a marca move.
### B. Keep ADR-0055, open the cibo's values, flag a field 2× from a marca's (FD-08)
- Pros: no reader changes.
- Cons: two numbers for one thing stay; he must keep them in step by hand.
### C. ADR-0055's tripwire: a cibo with one marca becomes one thing
- Pros: one level where there is one brand.
- Cons: a migration of 76 cibi; the levels differ by cibo.

## Decision
**A.** A cibo with marche has, for each field, the mean of its marche that hold that field (one
marca: its value); its own stored value counts only for a field no marca holds, and for a cibo
with no marca. **The function exists:** `brandMean` (`core/food/brands.ts`, ADR-0060, his pick of
3 Nov), weighted by his use, and the add already applies it (`core/food/choices.ts`: a cibo picked
with no marca, and so its logged snapshot). What does not is every other reader — the micros and
kinds read on each view (`readFoodEstimates`) and the cibo's box — which read the cibo's own
stored value: that gap is the milk's 2.000. So the rule is one: `brandMean` wherever a cibo's
values are read; each reader applies it inside the query it already
runs — no new read, no stored copy (his condition: nothing heavier; the floors' rule, Q-498 (a)).
A format still resolves over its marca, a marca over the cibo (ADR-0055 unchanged below the cibo).
**Open in the plan (not his choice):** the weights need his uses; a reader that has none must get
them without a new read (from the choices the page already holds), else the plain mean differs
from the add's on the 5 cibi with two marche — named, never silent.
**Tripwire:** a reader's rows or time grow on the floors' table (`scripts/floors.json`) — then the
mean moves into the query itself.

## Consequences
- The readers: `readFoodChoices` (the add, search, the snapshot a log takes), `readFoodEstimates`
  (kinds, micros, compounds on read), `readEstimateSources`, the cibo's box (`verbs` `readValues`,
  `itemValues`). A cibo's box says «media di n marche» where n > 1; a field a marca holds is not
  edited on the cibo (W-188 (1)).
- Righe keep their snapshot (ADR-0007): their kcal and macros do not move; their micros, read on
  each view (memory micros-computed-on-read), move where the cibo's own differed — said in the PR.

## Amended 31 Dec 2026: a day already eaten keeps what it read (Q-691 (a), W-286)
«Their micros, read on each view, move» above no longer holds for what was eaten. A write that changes what
a food says (a value, its source, the group, the share eaten, the name; a marca made, archived, given back,
deleted) writes on each line eaten the values that would move, and no other (`est.<field>`,
`core/catalog/keep-past.ts` `keepSaid`); a value the food lacked is still read there once it is filled in.
Where the share eaten or the group moves, that alone is written (`est.edible`, `est.group`): the line reads
its food by it, a value filled in later too.
A macro's kinds are kept together: one more of them would move the split. The mean of marche that differ also
moves by eating one and by time, with no write to hold it: a line of such a food keeps it when it is written
(`keepDrift`, one read more on a log with foods) or ticked (`keepStatus`, in the tick's own read).
What the lines say after a write is worked out from its rows (`past-read.ts` `written`), read again only where a line,
a use or a marca's food moved. One planned
keeps nothing: it is of its food as it is, a joined one of the food kept, till it is eaten; planned again, it
lets go of what it kept. One never ticked, only shown as confirmed by the setting (`pastState`), is planned. A join keeps the whole line (the mark `est`), so nothing is
filled in from the other food. Counted on the export of 20 Dec: 39.315 rows to copy every value on every
line eaten, 0 to start this way, one row a line for a micro corrected. No column, no migration.
**«Annulla».** What was eaten before a change says the same after its undo, whatever came between: rows a later
change relied on are written again (`undoing`, in the undo's own read and write; `keepUndone` where it goes row by row). What was eaten **between** a change and its undo goes back
with the food: the change was a slip, it was never so (Claude's decision, 31 Dec; to undo it, both take
the lines on the food too, not only those the change wrote on).
**A limit, accepted.** A device writes with the food as it has it. A pasto logged there offline, and sent after
the food was corrected elsewhere, came with no kept value: it reads the corrected food. Its rows are stored as
they are (ADR-0070), so the server would have to guess what the device showed.
**«Valore per euro».** Its reference was the 80th percentile of the foods priced today, so a price moved past
voti. Each `week_targets` / `day_targets` row keeps it for each of its days (`payload.valueRef`), never replaced.
The first server page that has read the foods and finds a row without it gives it to every row of the person that
lacks it, in one write (`energy/ensure.ts` `fillValueRefs`): one opening closes the whole past. Live only where
missing (fewer than 5 foods priced, too). Today and the days to come use the week's number, so a new price moves the
reference the next Monday. A past week made later by a page with no foods is given it when Oggi or Andamento shows
it, or with the next new week. A device never writes it. A file exported before this has none: its past is given the
reference of the day it is filled. The weights and the sex, changed on purpose, still move past voti. The old code
ignores the key.
**Undo of all this:** `git revert`; the old code does not read the rows without the mark, so the days read their foods
again. Rows are taken off by each write's «Annulla».

## What I learned
<to be written by the developer>
