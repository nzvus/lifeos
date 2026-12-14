# Tasks — 2026-12-13-names-folders (the path's step 2)

1. [x] **The replay** (`scripts/replay`, kept for every later step): his export `(5)` loaded in a
   PGlite copy, every current page rendered at 13 Dec 21:00 Europe/Rome, its text and data, and his
   export file, written to `LIFEOS/review/<date>/replay/`; run twice on main, byte-equal (it is
   deterministic before it is a proof). `scripts/replay/replay.mjs` (+ `clock.mjs`, a frozen `Date`).
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen.
2. [x] **v1 out** (Q-530 (a)): `core/convert`, `profilo/da-v1`, `FromV1.tsx`, `scripts/load-export.ts`,
   `import-sessions.ts`, `cycle.v1.test.ts`. **A twin found 13 Dec:** Q-530's «read only by the v1
   loader» held for 2.645 of its 3.333 lines — `convert/file.ts` and `load.ts` (`replaceFile`) also load
   his current exports (`load-v2-export.ts`) and `cycles-repo.ts` reads `withCycleItems`: they move to
   `core/account`, kept; `day.test.ts`, `targets.test.ts`, `kinds.test.ts` read the v1 fixture through
   the converter: it is converted once, before the converter goes, into a committed v2-format fixture
   they load instead (their assertions untouched; the import lines change); `load-v2-export.ts` → `load-export.ts`; `V2_PGLITE_DIR` →
   `PGLITE_DIR` (`.env.example`, his `.env.local` named in the report); DT-40's «Today» line. Replay
   equal; the suite's count down by exactly the deleted tests.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen.
3. [x] **The words** (Q-523 (b), all English). **Pass A built 13 Dec** (names only — variables,
   functions, types, parameters, imports): `scripts/rename/rename.ts` (TypeScript's rename by symbol,
   in rounds; a name meeting another, or a global like `Set`, is left and listed), `words.json`
   (366 words; `keep`: `stati`), `check-diff.py` (the diff is renames only: 2.054 names, 0 other
   changes). 452 symbols, 2.103 places, 223 files; typecheck 0; suite 1.594 + kit 510 green; floors
   rows renamed with their actions (10). **The 81 that met another, 13 Dec:** clashes now asked of TypeScript's scopes (37 were only an alias of an English original); 44 real ones got a second word, `alt` in words.json (`…Param` for an address's value, `save…` for an action wrapping core's own) — 50 symbols, 192 places, `check-diff.py` 276 renames and 0 other changes (layout ignored; `--range` proves a commit: pass A 2.054, 0). Pass A has no name left. **Pass B, 13 Dec (keys):** 56 keys, 85 places — only a key no run-time read can reach: its word in no string of the code (whole, `?x=`, `x:` prefix), not a key of his export (13 Dec), no spot in a generated file, not a lookup table (`Record<string,…>` or read as `t[x]`), no member of the same name; check-diff 85 renames, 0 other. **Held, 117:** 110 read from a string (area slugs, prep states — step 8 —, kind keys, nutrient labels, address values), 6 lookup-table keys, 1 in `icons.generated.ts` — words of data, not names: step 8 or never. **Hand pass, 13 Dec:** `left.ts` (TypeScript's parser over every tracked .ts/.tsx/.mjs/.js) found 2 names left (a tuple label, `ui-check.mjs`'s address value): renamed — **0 Italian names in the code**; the guard: `npm run lint` runs `left.ts --check` (no name, held keys only shrink from 324, `left-baseline.json`). **Files, 13 Dec:** 37 moved to English (`move.ts`: TypeScript's getEditsForFileRename, 79 import edits; `files.tsv`), the ledgers' paths replaced as text (floors, replaced); `open-meteo` kept (the service's name); the guard counts file names too. **Comments, 13 Dec:** `comments.ts` (the parser's comment ranges; 8.018 comments) swapped the Italian domain words of 2.343 comments in 517 files; «…», backticks, a word before `§` (a document: `stato §22`) and words that are English too (`sale`, `piano`) kept; a backticked name or file the passes renamed takes its new name; «a/an» fixed only before a word it put in. 29 screen labels written bare got their «» by hand (`wraps.json`); an Italian phrase left: 0. Proof `--proof`: 520 files against HEAD, 0 with a change outside comments; a rerun changes nothing. **Replay of the head (aac96ed8) vs main, 13 Dec:** 5.001 pages (cap), 0 server failures; his export equal but the `timings` table (the crawl's own page timings, 16 rows more, ids and ms new every run); 393 pages differ by text — 392 only by the weather (`k-wx`, a live forecast: 6 changed sky, 2 lost the tile to a failed fetch) and the server actions' ids (hashed from the renamed files), and `/profilo` by the «Porta i dati da v1» door alone, as task 2 expects (`scripts/replay/same.py`). No folder moves in task 3: the only Italian folders are the 24 address routes under `src/app` and four dated archive folders. Was: **pass B** (keys:
   540, 889 places — a URL's query name, an area key, `icons.generated.ts`' source), `.mjs`
   scripts, file and folder names; replay owed. The rest of the task as first written: first the whole list of Italian words in identifiers,
   file names and comments; the map file (`scripts/rename-map.json`), applied by TypeScript's rename
   by symbol; Better Auth's `session` kept apart; step 8's words
   untouched. Proof: replay equal; suite same count and results; the tests' diff renames only
   (script); twin words at 0 (a check in `check.py`, it stays as the guard).
   **Proof seen 14 Dec:** the replay of HEAD 87603a9c… (`LIFEOS/review/2026-12-14/replay-head`, rerun after a browser crash at 1.415 pages) against task 4's (`2026-12-13/replay/full-task4`): 5.001 pages, 0 server failures, 4.613 equal; of the 388 that differ, `same.py` leaves 1 (`/profilo`, a server action's id in a hidden field's name, hashed from the file) — his export equal but the crawl's own `timings` (1.601 vs 1.600 rows). Files: `cmp-head-task4.txt`, `same-head-task4.txt`.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen.
4. [x] **The folders** (Q-536 (a)): `packages/core`, `shells/web`; tsconfig paths, Vitest, eslint
   boundaries (ADR-0002), Next `transpilePackages`, `vercel-ignore.sh`, playwright, the hooks,
   `check.py`, `map.mjs`, `floors.py`, `criteria.py`. Proof: replay equal; suite; `next build`
   routes equal; kit photos unchanged. **Built 13 Dec:** `git mv` of 815 files — `src/core` → `packages/core/src`
   (`@lifeos/core`), `src/{app,features,i18n}`, `public`, `next.config.ts`, `vercel.json` →
   `shells/web` (`@lifeos/web`); 694 imports `@/core/…` → `@lifeos/core/…`; 305 paths in tools and
   comments by `scripts/rename/paths.py` (the map, reused by task 6; a rerun finds 0; v1's own paths
   in three comments kept: history); 10 relative paths that climb to the root, by depth. Claude's
   picks (cheap, git undoes them): `@lifeos/core/*` resolved by tsconfig `paths` and Vitest's alias
   (118 deep specifiers: no barrel like the kit's); one root tsconfig and typecheck,
   `shells/web/tsconfig.json` extends it for Next; `next dev|build|start shells/web` from the root,
   so the cwd (`.pglite`, `drizzle/`) is unchanged; `.env.local` stays at the root, read by
   `loadEnvConfig` in `next.config.ts`; `turbopack.root` and `outputFileTracingRoot` = the root;
   the deps split by what each part imports (lock: only the two workspace entries); the root lint
   ignores `packages/kit/**` only (was `packages/**`: core would have lost ADR-0002's rules), core's
   rule bans all of `@/*`; `vercel.json` in `shells/web` (Vercel reads it from the Root Directory),
   `ignoreCommand` `../../scripts/…`. **Task 2's twin:** `V2_PGLITE_DIR` → `PGLITE_DIR` (24 places;
   his `.env.local`'s key renamed by Claude, undo: rename it back); `replay.mjs` sets both and
   builds `shells/web` when the commit has it. Tools: map, inventory, criteria, condense, floors,
   cpd, replaced, check, the guard hook, CI's cache. **Proof:** 582 moved files byte-equal, 216
   only imports and layout, 17 the hand edits above (script, 0 other); typecheck 0; suite 1.594
   (as task 2) + kit 510; lint, cpd 392, map unchanged, 0 names left; `check.py` 0 ERROR, 146 WARN
   (as HEAD); floors 37 of 157 (as HEAD); `criteria.py` equal but comment bytes +27 (the paths in
   comments) and the deepest folder 6 → 8; `next build shells/web` 44 route lines equal. Owed:
   the replay of this commit, the kit photos (CI), and **his Root Directory switch (Q-536 (a))
   before the merge**, proven first by a `*-preview` build. **14 Dec:** he set Root Directory `shells/web`
   («Include files outside» and «Skip deployments» on: core and kit are `@lifeos/web`'s workspace
   dependencies). A push of `names-folders` just before the switch was deployed (no `vercel.json` at the
   root any more, so its «only main and *-preview» gate was gone) and failed: the root's `next build
   shells/web` left `.next` in `shells/web`, Vercel looked at the root. With the switch both the gate and
   the build read `shells/web`; a push of the same commit to `-preview` made no new deployment, so the
   proof is the next commit's preview. It failed in `next build`'s type check: Vercel installs only `@lifeos/web`'s
   tree (256 packages), and `@types/*` and `typescript` were the root's. Moved to `shells/web`'s
   devDependencies (080d0686; same versions, the lock moved only those 6 entries); proven first on a fresh
   clone with `npm ci -w @lifeos/web` (257 packages) and `next build` in `shells/web`: green. The
   preview of 080d0686 built (`DWwo6VpTbJ63xcdgSuESHEe32Mzb`); behind Vercel's login. He opened it: a server error on `/sign-in` too — reproduced on the fresh clone
   with no database (`env()`: «set exactly one of DATABASE_URL and PGLITE_DIR»); main's sign-in reads
   `getSession` and `env()` too (since October), so no preview ever served a page: setup.md's line said
   otherwise, fixed. The preview proves the build; the runtime proof is production's `/api/health` (the
   new commit, «database ok») and his Oggi right after the merge; Vercel's Instant Rollback if not. **Replay of task 4 (f06f942d) vs task 3 (aac96ed8), 14 Dec:** 5.001 pages,
   0 server failures; 3.811 equal; of the 1.190 that differ, 1.187 only by the passi chip's label that
   main's W-197 fix (6420d218, merged in by df11429a) changed on purpose, 1 by that and the weather tile,
   1 (`/profilo`) by a server action's id (hashed from the moved file); his export equal but the crawl's
   own `timings` (1.604 vs 1.601 rows). **Equal.** Files: `LIFEOS/review/2026-12-13/replay/cmp-head-task4.txt`.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen.
5. [x] **The job and the outside names** (Q-529 (a)): `migrate-v2.yml` → `migrate.yml`, his word
   «migrate»; GitHub environment and Neon branch `prod` by his commands, one at a time; the backup
   job reads the new environment (the next dump's artifact seen, memory green-job-not-proof).
   **14 Dec:** he made the environment `prod` (its secret seen, 16:07 UTC); the jobs and the live docs
   moved to `prod` and «migrate» in #575 (BACKLOG «Waiting for you», step 2 task 5). Neon, his: `v2` the
   default and renamed `prod`, v1's `production` and `dev` deleted (W-199); `/api/health` «database ok» after
   it. **Seen 14 Dec, after #575's merge (8f1bb0ce, 16:38 UTC):** production's `/api/health` «database ok» on commit 8f1bb0ce; the backup started by hand (`workflow_dispatch`, run 49338485473): artifact `db-backup-prod-49338485473`, 806.052 bytes (the last `v2` one 789.026). Left, his (a remote delete): the GitHub environment `v2` — BACKLOG «Waiting for you».
6. [x] **The docs and the setup**: the 528 doc lines and 278 setup lines citing a moved path,
   rewritten by the same map (a script, each old path asserted once); ARCHITECTURE.md, CLAUDE.md
   «Layout», the 125 S2 IDs' «Today» paths; product.md §3's «code» column; the spec's words by Q-537; `check.py` WARN/ERROR 0. Then archive. **Paths, 14 Dec (first part):** `paths.py` on every tracked doc and setup file outside
   the archives finds 23 full old paths (`src/core|app|features|i18n/…`); 8 in 7 files that say where
   a thing is today rewritten (CLAUDE.md «Schema change», ARCHITECTURE, ADR-0004's ignore rule, setup
   §, patterns.md PAT-93 and the kit route, two open proposals); 15 kept as history (this change's own
   record of the move, BACKLOG, `audit-2026-12`, ADR-0056 and ADR-0069's counts). CLAUDE.md «Layout» and
   ARCHITECTURE's tree rewritten for `shells/web` + `packages/core`. Claude's pick (cheap; undo: run
   the map on them): the **short** forms (`core/food`, `features/day`: 814 lines in 80 files) stay — they
   name a folder under its package's source, still true after the move; the 528 counted on 13 Dec were
   these. **14 Dec, product.md §3's «Code» column:** each of the 27 rows gets the code's English word (from
   `scripts/rename/words.json` and, for the 11 it lacks, the name the code uses: `format`, `block`,
   `cycle`, `DayPlan`, `expense`/`income`, `tracker`, `channel`, `command`, `filter`, `level`, `tile`);
   the column is the table's last, so the glossary test's «Not» (the 4th) is untouched (4 of 4 green).
   **Left: the spec's prose** — 944 Italian domain words outside «…» and backticks in the 25 live spec
   files (`audit-2026-11` is dated: history, kept); a script like `comments.ts` (the map, «…» and
   backticks kept, a word before `§` kept), its proof «0 changes inside «…»», then `check.py` 0. **Built 14 Dec:** `scripts/rename/docs.ts`
   on the spec as it stands (product, model, patterns, visual, map, `domains/`, `orca/`; not `map.md`, made by `map.mjs`) and the open
   changes' deltas — 23 files; proposals, tasks, BACKLOG and audits are records, kept. 1.836 words in 22
   files (the 944 counted only words.json's; this adds §3's Code words the map lacks — `cycle`, `pack`,
   `format`, `portion`, `block`, `weigh-in`… — and its two-word names: il tempo → time, le cose → things,
   giornata tipo → day plan, pasto salvato → saved meal). Kept whole: «…», backticks, fences, links, IDs,
   a word before `§`, product.md §3, a table's label column (ORCA «Name», «Attribute», patterns' «Verb»:
   the screen's words) and 31 Italian phrases written bare («luce del giorno», «da evitare»: listed by
   `--list`). Proof: every protected span byte-equal, in order (the script throws otherwise). ORCA's Form
   `voce` → `entry`: `check.py`'s list and `box.test.ts`'s reader follow. By hand: 11 half-swapped labels
   back to Italian («parte da», «corpo libero», «Doppio concentrato › Campo Largo», «Parte edibile»…), «genitori e
   figli» → parents and children (MOD-23). `check.py` 0 ERROR, 149 WARN (as HEAD); glossary, ORCA view and
   box-plan tests 54 of 54.
