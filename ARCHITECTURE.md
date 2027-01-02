# ARCHITECTURE.md

> Current state of the system only. No history, no alternatives, no rationale —
> those live in `docs/decisions/` and the spec (`docs/spec/`). Target: readable in
> 2 minutes, < ~150 lines. Update in the same commit as any change that alters it.

## System overview

One Next.js 16 (App Router) app in TypeScript at the repository root, plus its kit in
`packages/kit` (one npm workspace). v1 was retired on 6 Nov 2026 (DT-42): its code is in
git history; its export files are not read since 13 Dec (Q-530 (a)).

- **Data:** Postgres on Neon, branch `prod` (`DATABASE_URL`), or a local PGlite folder
  (`PGLITE_DIR`, migrated on start); Drizzle; Better Auth in the same database.
  Under Drizzle the database sends only what the server does not hold: a page render asks
  one write position, a changed answer only its new rows (`core/db/conditional.ts`,
  `requestScope` in `_server/runtime.ts`, W-183; off with `DB_READS=plain`; the kept answers wait in
  Vercel's Runtime Cache while no server runs, each checked by its md5 before use: `core/db/store.ts`,
  `_server/reads-store.ts`, Q-496 (a), off with `DB_STORE=none`).
  The same one level up: a page sends the phone only the lists it lacks, by their marks
  (`core/held.ts`, kit `useHeld`, `_server/held.ts`; ADR-0066, DT-62). A piece is not computed again
  while no answer it read changed (`core/db/kept.ts`, DT-63). A move between pages is the router's
  (kit `Go`, `features/shell/AppGo.tsx`), a link's too when it leads to a current page
  (`features/shell/current.ts`). The phone times its loads, moves and taps and sends them
  by beacon to `/api/tempi`, a table `timings` in his export (`features/shell/timer.ts`; ADR-0067, DT-64).
- **Model:** catalog objects and voci (entries) typed by kinds, declared once in the registry
  (`core/kinds`, `docs/spec/model.md`); every thing, relation, action and attribute is a row
  of `docs/spec/orca/`; the pure engines compute targets, voti, energy, planning.
- **Screens:** the bar's five places — Elenco · Piano · Oggi · Andamento · Obiettivi (kit
  `PLACES`); an area (Cibo · Corpo · Mente) is only a filter of a place (`/{area}/{place}`,
  `features/places.ts`), with a chip only where it has a type to show
  (`features/area-chips.ts`). What he does not use is **put away** in the registry (`away`
  on a kind or a catalog type: money, pantry, his own trackers…): kept, offered nowhere. No ⊕: adding is in place on Oggi
  (`features/add/AddThings` in the dock open, an empty time and a pasto's righe; PAT-100, PAT-109). A thing is one Box, drawn from data through one door
  (`features/box` `planBox`, PAT-108), the same on Oggi and in the Elenco; a voce is opened
  and edited there, never on a page of its own.
- **Old and new together (29 Nov):** 5 pages are current (Oggi, an area's Oggi, the two
  Elenco — no «Tutto», `/oggi/elenco` redirects — and Come valutiamo), 2 half, 22 old (13 Dec) — each route's state is in
  `docs/spec/page-states.json` and `docs/spec/map.md` §5 (not in git: `npm run map` writes it). The old ones still serve adding
  (`/aggiungi/*`: every row of Oggi's add panel links there), the object pages
  (`/{area}/{type}/{id}`, `/voce/{id}`), the gym, Piano, Andamento, Obiettivi, Profilo.
  They are replaced one category at a time (`ROADMAP.md` «Now»), each step deleting its own.

## Component map

```
shells/web/        the Next app (@lifeos/web), run from the root: next … shells/web
  src/app/        routes, layouts, route handlers, server actions (thin)
    _server/      composition root: env.ts, runtime.ts (the one Db + Auth), owner.ts
                  (session -> Owner; every page and action starts with requireOwner())
    (auth)/       /sign-in, /sign-up
    (app)/        every signed-in page; layout.tsx mounts the one NavBar (PAT-01);
                  reads.db.test.ts counts each current page's database reads
    (device)/     /locale: Oggi's page kept on the device, drawn from it by oggi/day-drawn.tsx,
                  the server page's own drawing (W-237 A2); made by the build, no session
    api/          auth/[...all], health (DT-34), sync (+ sync/load: a device's first load), tempi,
                  meteo, palestra (a day's weather, a session started: for a device's Oggi)
  src/features/   presenters and client components (account, add, day, food, library =
                  the Elenco, money, objects, plan, progress, shell, training,
                  gallery = /kit); box/ = `planBox`, the one door to a thing's box
  src/i18n/       common.ts, glossary (PAT-93)
packages/core/src/ no framework (@lifeos/core): db/ (schema, client, test-db), identity/ (Owner, ownedBy),
                  kinds/ (types, catalog.ts MOD-01), things/ (one list of what
                  he can add, «Adesso», PAT-109), verbs/ (act + undo, PAT-24), entries/,
                  day/, food/, training/, plans/, goals/, quality/, energy/, movement/,
                  pantry/, money/, catalog/, account/ (export, CSV, loading a file), auth/, health.ts, engines/ (pure: targets, judgements, energy,
                  sleep, training, planning, time, view = a box's plan from ORCA rows, …)
packages/app/src/ the client app (@lifeos/app, ADR-0070): device/ = his data on the device —
                  PGlite on OPFS in a worker, the repo's migrations, the first load, the outbox
                  and the sync loop (DT-66), what Oggi reads kept for the next start (answers.ts), the
                  hours to come drawn to HTML, in the page before its scripts (painted.ts);
                  started only where `?locale=si` turned it on;
                  the worker packed apart by esbuild (`scripts/device-worker.mjs`, Q-595 (a))
                  into `shells/web/public/device/` before `next dev`/`next build`, never committed;
                  day/ = what the device computes for a box (the water's, Q-589 (a)), the
                  words passed in by the shell
packages/kit/     styles/ (tokens, kit.css, fonts), Glyph, format F, calendar, and the
                  pieces: Box, PlanBox, Nutrients, Andamento, Cube, FactRow, Find, List,
                  NavBar, … (PAT-*; who uses each: docs/spec/map.md §4), each in /kit
drizzle/          committed SQL migrations (generated, read, committed)
e2e/              Playwright: photos of /kit against committed images (PAT-94), the
                  layout and conformity checks of every kit piece (PRD-31)
eslint/           fitness rules (PAT-90) + lint-baseline.json at the root
scripts/          check.py, map.mjs (writes docs/spec/map.md, not in git), hooks/ (Claude Code guards),
                  backup.sh, store-dump.sh, restore-drill.sh, vercel-ignore.sh, cpd.mjs, load-export.ts
                  (a local account), replay/ (every page on his export, equal before and after), ui-check.mjs
docs/             spec/ (the truth: product, model, patterns, visual, domains/, orca/,
                  changes/ with BACKLOG.md), decisions/ (ADRs), runbooks/, archive/
```

## Key invariants

| Invariant | Enforced where |
| --- | --- |
| Logged data is never lost or silently corrupted | Daily encrypted `pg_dump` outside Neon + drilled restore (DT-34); migrations only via committed SQL, applied by `migrate.yml` after a backup; deletes go to a trash |
| A user can never read another user's data | Every repository takes an `Owner` (only from a verified session) and filters with `ownedBy()`; never middleware (CVE-2025-29927) |
| A screen is a composition of kit pieces | Fitness lint with a shrinking baseline (PAT-90), jscpd (PRD-53), glossary test (PAT-93), kit photos (PAT-94) |
| A «built» requirement has a test citing its ID | `scripts/check.py` (PRD-42), local and CI |
| A box line is its ORCA row drawn with its instrument | `planBox` refuses the rest; `features/box/box-baseline.json` (PAT-108) |
| A page does not read the database more than before | `reads.db.test.ts` + `reads-baseline.json` (Oggi 54, Cibo · Elenco 19 on 29 Nov) |
| Every baseline only shrinks | lint, cpd, box, reads, ui, `untested.txt` (PRD-31) |

## Boundaries & interfaces

```
app  ->  features  ->  core          features never import each other or app;
 |          |           ^             core imports no framework, never reads process.env
 |          |      packages/app       packages/app: core and the kit, never Next or the web shell
 +----> packages/kit  <---+           the kit never imports the app
```

- Server actions live in `app/`, next to their route; client components get them as props.
- `app/_server/` reads the environment lazily, so `next build` needs no secret (CI builds
  with none, as Vercel previews do).
- CLI scripts (`scripts/load-export.ts`) get an account by email.

## Persistence & durability

Schema: `packages/core/src/db/schema/*` → `npm run db:generate` → read the SQL in `drizzle/` → commit
→ `migrate.yml` on the PR branch (backup, then migrate; type «migrate») → the CI
migration gate finds that run → merge. Never `drizzle-kit push` on a shared database.

Backups: `backup.yml` daily → `scripts/backup.sh` (pg_dump -Fc, verified, encrypted with
age) of branch `prod` (GitHub environment `prod`) → `scripts/store-dump.sh`: private storage, 60 days (pre-migration: kept); a missing
secret or a dump not stored fails the run. Restore: `scripts/restore-drill.sh` into an empty database only.
Export/import: Profilo → Esporta (DT-40); `scripts/load-export.ts` for a whole file.

## Delivery

Vercel Hobby, project `lifeos` (root directory = the repository root; named `lifeos-v2` until 6 Nov); production only
from protected `main` with green CI (`ci.yml`: static = check.py + typecheck + lint, test,
build with no secret, kit-shots, offline; `check` holds the migration gate). `scripts/vercel-ignore.sh`
builds production only when the app changed, previews only for schema changes or
`*-preview` branches (100 deployments a day). healthchecks.io gets a ping after each dump
and from the `app-health` job (`/api/health`, a real query): silence is the alarm.

## Cross-cutting concerns

- **Config/secrets:** `app/_server/env.ts` (`.env.example`); Vercel env; GitHub environment
  `prod` for backup and migrate; the age key only on the user's machine.
- **Auth:** Better Auth, email + password, DB sessions; sign-up only with `ALLOW_SIGNUP=true`.
- **Time:** «today» from the user's timezone, never the server's clock.
- **PWA:** `app/manifest.ts`, installable; no user data on the device (DT-60) unless `?locale=si`
  turned this browser on (`packages/app`, Q-585 (a)); `?locale=oggi`: Oggi whole from the device,
  with no network too — `public/sw.js`, registered as `/sw.js?oggi`, keeps `/locale` and its
  files; its sync refused, the server draws it while there is network, the outbox kept; turned
  off (`?locale=no`), what waits is still sent (`leave.ts`). Never in the installed app's window.
- **Testing:** Vitest next to the code (`*.test.ts`, DB tests on PGlite with the real
  migrations); Playwright only for the kit photos; Claude Code hooks run related tests,
  typecheck and lint on edits (PAT-91).
