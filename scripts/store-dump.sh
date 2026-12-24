#!/usr/bin/env bash
# scripts/store-dump.sh — put the encrypted dump of scripts/backup.sh in private storage
# (ADR-0003, ADR-0004 update 24 Dec): a private repository, reached with a deploy key that opens
# that one repository and nothing else. Each dump is a branch of its own, `<kind>/<file name>`,
# one commit with one file: no clone, no race between two jobs, and an old one goes by itself.
#
# It exits 0 only when the storage answers with the very commit made here. So the job that calls
# it fails when a dump is not stored, and a migration after it does not start.
#
# Usage:  DUMPS_DEPLOY_KEY=... scripts/store-dump.sh KIND OUT_DIR
#   KIND: daily (kept 60 days, and never fewer than the newest 30) | pre-migration | pre-merge
#   (both kept for good). OUT_DIR holds exactly one *.dump.age.
# DUMPS_REMOTE: another remote, for the tests only.
set -euo pipefail

kind="${1:?usage: store-dump.sh KIND OUT_DIR}"
out_dir="${2:?usage: store-dump.sh KIND OUT_DIR}"
: "${DUMPS_DEPLOY_KEY:?DUMPS_DEPLOY_KEY (the private storage deploy key) is required}"
repo="nzvus/lifeos-dumps"
remote="${DUMPS_REMOTE:-git@github.com:$repo.git}"

case "$kind" in daily | pre-migration | pre-merge) ;; *)
  echo "store-dump: unknown kind «$kind»" >&2
  exit 1
  ;;
esac

shopt -s nullglob
files=("$out_dir"/*.dump.age)
if [ "${#files[@]}" -ne 1 ]; then
  echo "store-dump: expected one dump in $out_dir, found ${#files[@]}" >&2
  exit 1
fi
# Only what age wrote leaves this machine: a plain dump under the wrong name stops here.
if [ "$(head -c 21 "${files[0]}")" != "age-encryption.org/v1" ]; then
  echo "store-dump: ${files[0]} is not encrypted with age" >&2
  exit 1
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
export GIT_TERMINAL_PROMPT=0
# No git setting from outside (another login, a rewritten address): the deploy key is the only way
# in, so a run by hand proves the same thing the job does.
unset GIT_CONFIG_COUNT GIT_CONFIG_PARAMETERS
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1

# The storage must be private: if a stranger can list it, nothing is sent.
if [ -z "${DUMPS_REMOTE:-}" ] &&
  (cd "$work" && git ls-remote "https://github.com/$repo.git") > /dev/null 2>&1; then
  echo "store-dump: the storage is readable without a key: nothing sent" >&2
  exit 1
fi

(umask 077 && printf '%s\n' "$DUMPS_DEPLOY_KEY" > "$work/key")
# GitHub's own host key (api.github.com/meta), so no other server can take the dump.
echo "github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl" > "$work/hosts"
export GIT_SSH_COMMAND="ssh -F /dev/null -i $work/key -o IdentitiesOnly=yes -o IdentityAgent=none -o UserKnownHostsFile=$work/hosts -o StrictHostKeyChecking=yes -o ConnectTimeout=20"

name="$(basename "${files[0]}" .dump.age)"
branch="refs/heads/$kind/$name"
git init -q "$work/store"
cp "${files[0]}" "$work/store/"
cd "$work/store"
git add -- "$name.dump.age"
git -c user.name="lifeos backup" -c user.email="backup@lifeos.invalid" -c commit.gpgsign=false \
  commit -q -m "$kind $name"
made="$(git rev-parse HEAD)"

for try in 1 2 3; do
  if git push -q "$remote" "HEAD:$branch"; then break; fi
  if [ "$try" = 3 ]; then
    echo "store-dump: NOT stored, the push failed three times" >&2
    exit 1
  fi
  sleep $((try * ${DUMPS_RETRY_SECONDS:-10}))
done

stored="$(git ls-remote "$remote" "$branch" | cut -f1)"
if [ "$stored" != "$made" ]; then
  echo "store-dump: NOT stored, the storage does not answer with this dump" >&2
  exit 1
fi
echo "stored: $kind/$name"

# Old daily dumps go: older than 60 days AND not among the newest 30, so a stop of months
# deletes nothing. This dump is already safe: a failure here warns, it does not fail the job.
[ "$kind" = daily ] || exit 0
limit="$(date -u -d '60 days ago' +%Y-%m-%dT%H-%M-%SZ)"
if ! all="$(git ls-remote "$remote" 'refs/heads/daily/lifeos-*')"; then
  echo "::warning::store-dump: the old daily dumps could not be listed"
  exit 0
fi
old=()
while read -r ref; do
  [[ "${ref#refs/heads/daily/lifeos-}" < "$limit" ]] && old+=(":$ref")
done < <(cut -f2 <<< "$all" | sort -r | tail -n +31)
if [ "${#old[@]}" -gt 0 ]; then
  if git push -q "$remote" "${old[@]}"; then
    echo "old daily dumps removed: ${#old[@]}"
  else
    echo "::warning::store-dump: ${#old[@]} old daily dumps could not be removed"
  fi
fi
