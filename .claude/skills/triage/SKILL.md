---
name: triage
description: Move what the user wrote under "Open" in lifeos's inbox (~/Syncthing/Inbox/lifeos.md) into the open change's proposal or docs/spec/changes/BACKLOG.md, quoting their words, with a question where it is unclear and a counter-proposal where another way is better. Use when the session-start note shows open inbox lines and the user agrees, or when they say "triage".
effort: medium
---

# Triage the inbox (lifeos)

The inbox's open lines:
!`sed -n '/^## Open/,/^## Done/p' ~/Syncthing/Inbox/lifeos.md 2>/dev/null`

Fleet's `/triage`, with lifeos's spec process (PRD-41, PRD-43; his «yc» on Q-28, 24 Nov):

**His rule, 27 Nov (verbatim):** «ogni volta che viene aggiunto qualcosa al backlog, va visto
dove metterlo, perché magari si riferisce a qualche cambiamento gia in coda, o che comunque
sarebbe meglio accorpare a qualcosa. poi va formalizzato, fatto uno studio, dopo aver messo le
mie parole "crude" nel backlog, va formalizzato e preso nell'intero contesto dell'app e di tutti
i cambiamenti che voglio apportare di modo da non andare a caso e che sia tutto fatto con
criterio». So every item goes through three steps, never only the first:
- **raw**: his words verbatim in the backlog, at once;
- **placed**: grep the backlog, the open change (proposal, tasks, delta) and the spec (IDs) for
  the same subject; join it to the item or change it belongs to, and name each link
  («joins R-267 (h)», «against VIS-110»);
- **formalized**: a short study in the whole app's context — which IDs, patterns, places and
  queued changes it touches, what it conflicts with, where it falls in the order — written in
  the item (or a study file when long), with a Q-nn only for what he must pick. A claim on his
  data (what a photo seems to show) is counted on his newest export and quoted before the
  question is written (27 Nov, Q-63: memory check-premise-on-export). A cause (of a failure, a
  bug) is checked the same way before it is written, a CI failure's from `gh run view
  --log-failed`; a cause the inbox line itself guesses counts as a claim (1 Dec, W-44; fleet P-050).

1. Split each line into single ideas; join an idea to an existing item when it is the same subject.
2. Where it goes:
   - it belongs to the open change (`docs/spec/changes/<open>/`): a new § at the end of its
     `proposal.md`, his words verbatim with the date;
   - else `docs/spec/changes/BACKLOG.md`: **«Ready, in order»** as a W-nn (can be done as
     written; big work later becomes a change folder through `/change`), **«Needs your answer»**
     as a Q-nn (one or two questions, options, the recommended one first), or **«Proposed
     differently»** (the aim is good, another way is better: say which and why). Never drop an
     idea silently.
3. Move each line from "Open" to "Done" in the inbox with the date and where it went (`→ §245`,
   `→ W-07`). A `[host]` tag stays with the item when it is for one machine only. Check: every
   line he wrote is found, word for word, in its new place.
4. Report in a few lines; ask the open questions (`yc` takes the recommendations).

Last step, always: if a rule misled you, one line under «Open» in `RULES_LOG.md`.
