# Change 2026-12-13-names-folders — names and folders (the path's step 2)

**Status:** opened 13 Dec (the path's step 2, Q-528 (a)); plan written; **his «yc» + «tutto in
inglese»** (13 Dec) set Q-523 (b), Q-534 (a), Q-535 (b), Q-536 (a); Q-537 (the spec's words) open,
it waits only for task 6.
**Zoom:** Z2 (the system's layers and folders) and Z1's words (product.md §3); no screen, no look.
**ORCA cells:** none — no object, relation, action or attribute changes; the ORCA tables' code
paths are rewritten by the same map (task 6).
**Premises checked:** (13 Dec, `git ls-files`, `git grep`, the script
`LIFEOS/review/2026-12-13/names/words.py`, which splits every identifier in `src`, `packages/kit/src`
and `scripts` into words, strings and comments left out):
- the English twins of his words, as words inside identifiers: entry 2.464 + entries 1.369, catalog
  1.980, kind 1.785 + kinds 469, meal 777 + 149, recipe 537 + 134, exercise 666 + 333, session 930 +
  255, brand 429 + 144, product 523, pack 331 + 137, routine 263, estimate 330 + 250, score 786, goal
  383, sleep 228; **and the Italian already there**: voce 304, voto 222, serie 155, pasto 140, marca
  106, pasti 79, voci 68, stima 60, riga 50 — the code says both today;
- `session` is also Better Auth's (909 `session`, 117 `sessionId`: the gym's and the login's mixed);
- the registry's keys are **stored in his data**: `key: "meal"`, `"session"`, `"food"`, `"product"`,
  `"recipe"`, `"routine"` (`core/kinds/builtins.ts:42…125`, `catalog.ts:175…279`) are the values
  of `entries.kind` and `catalog_items.catalog`;
- `core/kinds` imports `db/db`, `db/schema`, `identity/owner`, `engines/time`, `engines/training`,
  `engines/hydration` (8 imports): it cannot sit under `core` as `packages/model` yet;
- `v1`/`v2` outside the archive: 13 paths (`migrate-v2.yml`, `load-v2-export.ts`, `profilo/da-v1`,
  `convert/fixtures/v1-everything.json`, `cycle.v1.test.ts`, `drizzle/0000_v2_schema.sql`, 4 ADR
  file names, the retire-v1 runbook and change); `V2_PGLITE_DIR` in 14 files;
- the stored keys are English but one: his export `(5)` holds 162 key names, only `stati` Italian;
- Italian inside identifiers (13 Dec, same script, a first list by eye: `words-all.txt`): stati 382,
  voce 304, voto 222, cibo 188, serie 155, stato 143, pasto 140, marca 106, andamento 85, pasti 79,
  cibi 76, voci 68, voti 66, elenco 64, stima 60, misure 55, riga 50 … and i18n keys (`salva`,
  `annulla`, `aggiungi`), test foods (`patate`, `avena`); the whole list is task 3's first output;
- path references to rewrite: 528 doc lines (outside the archives) and 278 lines in `.claude`,
  `scripts`, `eslint`, `.github`, CLAUDE.md; Vercel builds from the repository root (`vercel.json`,
  no root directory set).

## Reading list (searched 13 Dec, read)
Rethink proposal whole (`changes/archive/2026-12-13-rethink/proposal.md`), its row 2, «The folders
and names of 2», «Why this order», «The proof of equal»; BACKLOG Q-523, Q-528…Q-533, W-190;
product.md §3 (the words); ARCHITECTURE.md; `scripts/criteria.json` `phase_of` (125 IDs at S2: BD 38,
FD 53, TR 34 — the domain files' formulas, moved, never changed); CLAUDE.md «Layout», «Data»;
memories rule-01, one-question-one-thing, drizzle-drop-order, migration-merge-order,
pixel-compare-before-after, generated-files-edit-the-source, vercel-cli-and-env-local.

## The lines it rests on
- Row 2: «`packages/{model,core,kit}`, `shells/web` (today's Next app as it is); the domain words
  in Italian, `v1`/`v2` out of code, paths and scripts; table names untouched (Drizzle maps the new
  TS names to the old tables until step 8)» · «refactor, mechanical: one rename map applied by a
  script» · «one deploy, nothing on his screen moves».
- Q-523 (a): «your screens' Italian words for what you log and keep (voce, cibo, pasto, scheda,
  serie, sessione…), English for programming words (door, read, sync); one word per idea in the
  spec, the screens, the code and the tables».
- Q-529 (a): «the Neon branch and the GitHub environment `prod`, the job `migrate`, the folder
  `exports/`, the variable `PGLITE_DIR`; Claude gives you the commands for Neon and Vercel, you run
  them». Q-530 (a): «[the v1 converter] leaves at step 2 (git keeps it, a revert brings it back)».
- «Why this order»: «Names before the doors (step 2) so the new code is written once in its final
  words.»
- product.md §3: «Words outside this table fail the glossary test.»

## His words (13 Dec, chat, over Q-534…Q-536, verbatim, whole)
«yc Ah, en realtà vorrei tutto in inglese.» — Q-523 turns to (b): «English in the code for
everything, each word mapped once to your Italian in the glossary». Read as (Claude): the code
(identifiers, file and folder names, the words in comments) all English; the screens stay Italian
(product.md §3 «UI in Italian»); his words quoted «…» stay verbatim.

## The plan
**1. Which words (Q-523 (b)):** every Italian word in the code becomes its English one; for
product.md §3's rows the English is the word the code and his data already use most (voce →
entry, pasto → meal, scheda → routine, marca → brand, cibo → food, voto → score, serie → set,
stima → estimate, riga → line, fascia → band, stato → state…), written once as a «code» column of
§3 (task 6). Bound: 0 Italian words in identifiers outside the screens' strings — a script with a
word list from i18n's strings and §3 checks it (task 3), not a proof. **Not renamed:** what step 8
deletes (plan, cycle, block, step, recurrence); strings, JSON keys of the export, SQL names, URLs —
so his data, his export and every route stay byte-equal. **One word, two ideas:** the gym's
`session` and Better Auth's login `session`: the login's stays inside `core/auth`, named
`authSession` where both meet.
**2. The stored keys** (Q-534 (a)): English already, but `stati` (a pasto's defaults) — renamed in
step 8's migration; until then the map file says `states` ↔ `stati`.
**3. The umbrella words** (Q-535 (b)): `catalog` and `kind` stay — English programming words.
**4. Folders:** `src/core` → `packages/core` (`@lifeos/core`), `packages/kit` stays; `src/app`,
`src/features`, `src/i18n`, `public`, `next.config` → `shells/web` (the Next app as it is).
**`packages/model` is not made in step 2** (Claude's, cheap: git undoes it): `core/kinds` reads the
database and three engines, so a `model` under `core` would break «imports one way»; step 3 makes
the registry one pure shape and moves it out then. Vercel builds from `shells/web` (Q-536 (a): he changes the Root Directory field when the PR is ready).
**5. `v1`/`v2` out** (Q-529 (a), Q-530 (a)): the converter (`core/convert`, `profilo/da-v1`,
`load-export.ts`, the fixture, `cycle.v1.test.ts`) deleted; `migrate-v2.yml` → `migrate.yml`, his
word «migrate v2» → «migrate» (CLAUDE.md, memories, the hooks that print it); `V2_PGLITE_DIR` →
`PGLITE_DIR`; `load-v2-export.ts` → `load-export.ts`; the Neon branch and the GitHub environment
→ `prod` by his commands (given in the report, one at a time). **History keeps its names:** the
applied migration `0000_v2_schema.sql` (Drizzle's journal names it), the ADR files and the
archives — a gap `none`: a past record is not renamed.
**6. The tool and the proof** (floors.md 5): the renamer is TypeScript's own rename (the language
service, by symbol — a string or another symbol with the same letters is never touched), folders
by `git mv`. **A correction to the rethink's proof:** «the map's inverse gives the old tree
byte-equal» cannot hold — the target words already exist (entry 2.464 beside voce 304…), so the inverse
is not one-to-one. The proof instead: (i) the replay (`scripts/replay`, task 1) on his export
`(5)` — every current page's text and data, and his export file, byte-equal before and after;
(ii) the whole suite on both sides, same count, same results, no test edited by hand (the renamer
edits test identifiers too: the diff of tests is renames only, checked by script); (iii)
`next build` output's routes equal; (iv) the twin-word count at 0.

## Not in this change
The registry's shape (step 3); the doors (4, 5); table names and stored keys (step 8's one
migration, Q-534 (a)); any screen word (the screens stay Italian).

## Stop
None before task 6 (Q-537); the outside renames and Vercel's Root Directory are his commands,
one at a time. One PR, one deploy (row 2).
