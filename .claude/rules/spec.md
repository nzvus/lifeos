---
paths:
  - "docs/spec/**"
---

# The spec (ADR-0061, PRD-40…43)

- Three horizontal files (`product`, `model`, `patterns`) + `domains/` (rules, formulas) +
  `visual.md`. A rule lives in one file with its ID; elsewhere it is cited by ID, never copied.
- Outside `changes/` the spec is edited only while a change is open (`change` skill; the hook
  blocks it otherwise). One change per backlog item; one change a lane, three lanes at most: each lane's ground is written before it
  starts, and two changes never share a spec page (W-243, 22 Dec; it answers Q-309 (a)).
- His words go in at once, quoted with the date: in the open change's `proposal.md`, else in
  `changes/BACKLOG.md` (W-nn words, Q-nn questions only he settles; answered or moved = «Done»
  with the date). A question is settled only by a fixed mark naming it — `**Answered 4 Dec:** Q-nn (a)`,
  `**Parked 4 Dec:** Q-nn`, `**Refused 4 Dec**` — which the start note reads (/tune-rules 4 Dec); `check.py` fails a mark in live text off that form, and warns on an item under «Needs you» that is built or whose questions are all settled (/tune-rules 5 Dec). His loose notes: `~/Syncthing/Inbox/lifeos.md`, moved by `/triage`. Inbox or
  chat, an item is never only stored: raw → placed in the item whose outcome it serves → that item written again, as the
  `triage` skill says (Q-307 (a)); `/triage tutto` sweeps the whole backlog.
- «Built» = a test cites the ID (PRD-42); an ID in `docs/spec/untested.txt` is a debt that may
  only shrink. «Today:» lines say what the code does now, with paths.
- `python3 scripts/check.py` after every edit: duplicate IDs, uncited ADRs, incomplete changes.
