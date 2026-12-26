---
paths:
  - "packages/**"
  - "shells/**"
  - "scripts/**"
---

# The smallest complete change (fleet P-087, a trial: W-204)

A trial on one batch of changes, measured before any other repo takes it (W-204). The role's
order comes first: his understanding, then code quality, then speed (CLAUDE.md, Role). An
abstraction or a refactor he asked for (W-178) counts as asked.

- **Before code: does it need to exist?** Say in one line what you leave out.
- **Use what is here first:** `node scripts/pieces.mjs --kind <kind> «the job»`; what is new on screen has its
  block (`docs/spec/reuse/README.md`, held by lint). Then the standard library, then a package already installed. A new dependency only with a
  reason he reads in the PR.
- **No option, setting or abstraction nobody asked for.** His words, the spec or an ID count as
  asking.
- **A known limit left on purpose:** a comment `shortcut: <the limit>, <when to upgrade>`.
- **Risky logic keeps a small test:** a branch, a parser, money, a total, identity, his data.
  Never cut validation, data-loss handling (ADR-0003), per-user isolation or accessibility.
- **The step's report says what was skipped or not checked**, beside «not seen».
