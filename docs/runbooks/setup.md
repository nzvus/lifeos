# Runbook: setup (local, Neon, GitHub, healthchecks.io, Vercel)

What exists and how to rebuild it. Each step says how to check it worked. Items marked
**[verify]** depend on third-party dashboards that change; follow what the dashboard shows.
v1 was retired on 6 Nov 2026 (§11); its setup is in git history.

## 0. Tools on your machine (Arch)

```bash
sudo pacman -S --needed nodejs npm python age postgresql
node --version   # must be >= 22.12
```

`postgresql` provides `psql`, `pg_dump` and `pg_restore` for drills; no server needed.

## 1. Install and run the tests (no database needed)

```bash
cd ~/Projects/lifeos
npm ci          # exact versions from package-lock.json
npm test        # PGlite: real Postgres in-process, the real migrations
npm run lint && npm run typecheck
npm run shots   # the kit photos (PAT-94); stop any `next dev` first
```

## 2. Neon (the database) **[verify]**

Project `lifeos` — **never delete it**. Branch `prod` (the default; named `v2` until 14 Dec)
holds the app's database `lifeos_v2`. v1's branches `production` and `dev` were deleted on 14 Dec
(W-199).

Connect → branch `prod`, database `lifeos_v2`: the **pooled** URL (host with `-pooler`) is for
Vercel, the **direct** one for migrations, backups and loading. In every URL replace
`sslmode=require` with `sslmode=verify-full`; libpq tools (`psql`, `pg_dump`) then need
`PGSSLROOTCERT=system`, the Node app does not.

## 3. Local development

The app runs without a database server: PGlite in a folder, migrated on start.

1. `cp .env.example .env.local`, put a secret in `BETTER_AUTH_SECRET`
   (`openssl rand -base64 32`), set `ALLOW_SIGNUP=true`.
2. `npm run dev` → http://localhost:3200/sign-up: create your account. Stop the server
   (a PGlite folder has one user at a time).
3. `npm run load:export -- <export.json> --email <your email>` (reads `.env.local`). Check:
   it prints the rows loaded.
4. `npm run dev` again; Oggi shows your days. Set `ALLOW_SIGNUP=false`. To start over,
   delete `.pglite/`.

## 4. Backup encryption key (age)

```bash
mkdir -p ~/.config/lifeos && age-keygen -o ~/.config/lifeos/backup-key.txt
grep 'public key' ~/.config/lifeos/backup-key.txt   # age1...: goes to GitHub
```

The **private** key decrypts every backup: a copy in the password manager and one offline.
Never committed, uploaded, or in Syncthing unencrypted.

## 5. healthchecks.io (dead-man's switch, DT-34)

Two checks, period **1 day**, grace **6 hours**: `lifeos backup` (pinged by `backup.yml`'s
`dump` after a stored dump) and `lifeos app` (pinged by `app-health` after `/api/health`
answers 200, i.e. the database ran a query).

## 6. GitHub repository settings

| Where | Name | Value |
|---|---|---|
| environment `prod`, secret (was `v2` until 14 Dec) | `DATABASE_URL_DIRECT` | Neon **direct** URL of `lifeos_v2` |
| repository secret | `HEALTHCHECKS_BACKUP_URL` | ping URL of `lifeos backup` |
| repository secret | `HEALTHCHECKS_APP_URL` | ping URL of `lifeos app` |
| environment `prod`, secret | `DUMPS_DEPLOY_KEY` | private half of the deploy key of the dumps' private repository (below) |
| repository variable (was `AGE_RECIPIENT` until 24 Dec) | `DUMPS_AGE_RECIPIENT` | your `age1...` public key |
| repository variable | `APP_URL` | `https://lifeos-8ezd.vercel.app` |

Environment `prod` has no protection rule: the daily backup must run unattended.

**The dumps' private repository** (`lifeos-dumps`, ADR-0004 update 24 Dec): private, Actions off,
no collaborator, one deploy key with write access. No copy of the key is kept; a lost or leaked
one is replaced (then delete the old key from the repository's settings):

```bash
d=$(mktemp -d) && ssh-keygen -q -t ed25519 -N '' -C lifeos-backup -f $d/key
gh repo deploy-key add $d/key.pub --repo nzvus/lifeos-dumps --allow-write --title "lifeos backup"
gh secret set DUMPS_DEPLOY_KEY --env prod --repo nzvus/lifeos < $d/key; rm -rf $d
```

Branches: `main` protected, status check `check` (from `ci.yml`) required.

## 7. Vercel **[verify]**

Project `lifeos` (named `lifeos-v2` until 6 Nov), Root Directory `shells/web` (since 14 Dec,
Q-536 (a); «Include files outside the root directory» on), Next.js detected; Vercel installs only
`@lifeos/web`'s tree, so what its build needs (types, `typescript`) is in `shells/web/package.json`;
`shells/web/vercel.json` sets the region and the ignore step (`scripts/vercel-ignore.sh`: production
when the app changed, previews only for `drizzle/`, `packages/core/src/db/` or a `*-preview` branch).

- Production: `DATABASE_URL` (pooled URL), `BETTER_AUTH_SECRET`, `ALLOW_SIGNUP=false`.
- Preview: its own `BETTER_AUTH_SECRET` only; no database, so a preview proves the build only:
  every page, `/sign-in` too (it reads the session and `env()`), answers a server error (seen 14 Dec).
- New account: `ALLOW_SIGNUP=true`, Redeploy, sign up, back to `false`, Redeploy.

Check: `https://lifeos-8ezd.vercel.app/api/health` returns
`{"status":"ok","database":"ok","commit":"<sha>"}`.

## 8. Migrations

Schema change → `npm run db:generate` → read the SQL in `drizzle/` → commit → push → Actions
→ `migrate` → Run workflow on the PR branch → type `migrate` (backup first, in
private storage; then migrate; then the PR's migration gate re-runs). Check the data, then merge.

## 9. Restore drill

Follow [restore-drill.md](restore-drill.md) with the newest `daily/…` dump of the private storage.

## 10. Loading data

- **An export (Profilo's download) into a local account:** `npm run load:export --
  <export.json> --email <email>` (local PGlite only; it replaces what the account has). The
  v1 files' loader left on 13 Dec (Q-530 (a)): `git revert` of its commit brings it back.
- **His cibi's empty kinds and micros, and marche with their own (R-312):**
  `DATABASE_URL='<direct URL>' npm run fill:foods -- scripts/data/foods-fill-2026-11-26.json
  --email <email>` (dry run: «+» to write, «=» kept as his; `--write` writes, one transaction;
  a second run writes nothing). The file is made by `scripts/data/make-foods-fill.py` from his
  export, USDA SR Legacy (2018-04) and the USDA retention factors (Release 6); every number
  names its record. A file's «correct» rows change only a value whose source is still Claude's
  fill (`was`); a value he typed is kept (§322, `foods-fill-2026-11-27-r322.json`).
  The same script makes a cibo none has (`foods`), archives cibi (`archive`, never a delete)
  and gives a new pack its barcode; a pack is found by its size, named as the app does
  (Q-118, W-35: `foods-fill-2026-11-30-q118.json` from `make-q118.py`). It can also restore a
  cibo, set its label on his word, delete a misplaced pack and move a day's righe to another
  cibo (W-36: `foods-fill-2026-11-30-w36.json`). The micros of 12 Dec (Q-486, Q-487):
  `foods-fill-2026-12-12-micros.json`, from the tool's modes «micros» (the four new ones, and each
  old unnamed estimate replaced by its record: «correct» with `was` = the old source) and
  «near-micros», joined in one file.
  A new fill is checked before it runs, and in CI: `npx tsx scripts/food-values.ts` computes each
  number again from the row it cites and fails on one with no row, another number or a broken sum
  (W-201). A row not cited before: `scripts/data/make-food-sources.py` first (its head says how).
- **His assunzioni into one shape (FD-64, Q-145 (a)):** `npm run intake:dose -- --export
  <lifeos-….json>` (a dry run on an export, no database), then `DATABASE_URL='<direct URL>'
  npm run intake:dose -- --email <email>` (dry run) and `--write` (one transaction; a second
  run writes nothing). An assunzione forgets its pasto salvato; a pasto of only ingredienti
  presa a dosi, with the app's ruolo, becomes an assunzione.

## 11. v1 retired (6 Nov 2026, DT-42)

Gone: v1's Vercel project, code and secret (6 Nov); its export files and its Neon branches
`production` and `dev` (14 Dec, W-199, after every live v1 row was found in v2). Its setup is in
git history.
