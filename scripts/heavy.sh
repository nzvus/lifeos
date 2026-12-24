#!/usr/bin/env bash
# One heavy run at a time on this computer (tests, a build, a whole lint), and only with 6 GB
# free: `bash scripts/heavy.sh npx vitest run …`. The push guard's own tests wait on the same
# lock (scripts/hooks/guard.py `lane`): on 23 Dec two at once filled the laptop's memory (W-259).
# 9>&- : a child that outlives the run does not keep the lock.
mkdir -p "$HOME/.cache"
exec 9>>"$HOME/.cache/lifeos-heavy.lock" 8>>"$HOME/.cache/lifeos-push.lock"
# A push waiting for the lane goes next (guard.py `lane`): the turn is given up till it has had its own.
while flock 9 && ! flock -n 8; do
  flock -u 9
  flock 8
  flock -u 8
done
flock -u 8
while [ "$(free -m | awk '/^Mem/{print $7}')" -lt 6000 ]; do sleep 10; done
# half the cores: a laptop on all of them reached 97 °C (23 Dec)
half=$(( ($(nproc) + 1) / 2 ))
taskset -c "0-$((half - 1))" "$@" 9>&- 8>&-
