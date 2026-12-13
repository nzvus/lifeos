# Tasks — 2026-12-13-names-folders (the path's step 2)

1. [ ] **The replay** (`scripts/replay`, kept for every later step): his export `(5)` loaded in a
   PGlite copy, every current page rendered at 13 Dec 21:00 Europe/Rome, its text and data, and his
   export file, written to `LIFEOS/review/<date>/replay/`; run twice on main, byte-equal (it is
   deterministic before it is a proof). `scripts/replay/replay.mjs` (+ `clock.mjs`, a frozen `Date`).
2. [ ] **v1 out** (Q-530 (a)): `core/convert`, `profilo/da-v1`, `FromV1.tsx`, `scripts/load-export.ts`,
   `import-sessions.ts`, `cycle.v1.test.ts`. **A twin found 13 Dec:** Q-530's «read only by the v1
   loader» held for 2.645 of its 3.333 lines — `convert/file.ts` and `load.ts` (`replaceFile`) also load
   his current exports (`load-v2-export.ts`) and `cycles-repo.ts` reads `withCycleItems`: they move to
   `core/account`, kept; `day.test.ts`, `targets.test.ts`, `kinds.test.ts` read the v1 fixture through
   the converter: it is converted once, before the converter goes, into a committed v2-format fixture
   they load instead (their assertions untouched; the import lines change); `load-v2-export.ts` → `load-export.ts`; `V2_PGLITE_DIR` →
   `PGLITE_DIR` (`.env.example`, his `.env.local` named in the report); DT-40's «Today» line. Replay
   equal; the suite's count down by exactly the deleted tests.
3. [ ] **The words** (Q-523 (b), all English): first the whole list of Italian words in identifiers,
   file names and comments; the map file (`scripts/rename-map.json`), applied by TypeScript's rename
   by symbol; Better Auth's `session` kept apart; step 8's words
   untouched. Proof: replay equal; suite same count and results; the tests' diff renames only
   (script); twin words at 0 (a check in `check.py`, it stays as the guard).
4. [ ] **The folders** (Q-536 (a)): `packages/core`, `shells/web`; tsconfig paths, Vitest, eslint
   boundaries (ADR-0002), Next `transpilePackages`, `vercel-ignore.sh`, playwright, the hooks,
   `check.py`, `map.mjs`, `floors.py`, `criteria.py`. Proof: replay equal; suite; `next build`
   routes equal; kit photos unchanged.
5. [ ] **The job and the outside names** (Q-529 (a)): `migrate-v2.yml` → `migrate.yml`, his word
   «migrate»; GitHub environment and Neon branch `prod` by his commands, one at a time; the backup
   job reads the new environment (the next dump's artifact seen, memory green-job-not-proof).
6. [ ] **The docs and the setup**: the 528 doc lines and 278 setup lines citing a moved path,
   rewritten by the same map (a script, each old path asserted once); ARCHITECTURE.md, CLAUDE.md
   «Layout», the 125 S2 IDs' «Today» paths; product.md §3's «code» column; the spec's words by Q-537; `check.py` WARN/ERROR 0. Then archive.
