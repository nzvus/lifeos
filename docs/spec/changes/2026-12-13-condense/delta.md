# Delta — 2026-12-13-condense

## ADDED

- **DT-65** (domains/data.md, Z5; floors.md 6) **The code's size is a ledger that only shrinks.**
  WHEN a count of `scripts/condense.json` — the lines of each zone, the bytes of comments, the
  compares with a kind's name, the CSS rules that style a piece by its place, the write statements
  outside the one door, the server actions — rises above its stored number THEN `check.py` fails;
  WHEN it drops THEN the number is saved in the same commit. No bound exists for lines: a rule
  and a count, never called a proof. [his W-122, 5 Dec: «la metà del codice»; W-184, 12 Dec:
  «Dimostrare che tutto sia generalizzato e astratto»; W-187, 13 Dec: «condensare»] Today: not built.

## MODIFIED

- **PAT-24** (patterns.md, Z3; ADR-0069) Every write of the app is one verb through one door in
  `core/verbs`: a name, a typed input checked against the registry (MOD-01), through the
  identity-taking queries (ADR-0057); WHEN a verb succeeds THEN its result carries its exact undo
  as the inverse verb (merge: none, so it is confirmed first) and `undo` runs it; WHEN a screen or
  a shell writes THEN it binds that verb — no per-feature write, no per-field setter beside the
  door; an insert may be given its id. The verb is also the command a phone's outbox carries
  (ADR-0069). [n03, audit README §2; his W-178, 12 Dec: «unificare e astrarre e generalizzare a
  molti più comportamenti»] Today: the catalog's verbs only (`core/verbs` `act`); a voce, its
  righe, a sessione and a plan are written by their own functions (30 `set…`, 195 statements).
