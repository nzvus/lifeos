#!/usr/bin/env bash
# One heavy run at a time on this computer (tests, a build, a whole lint), and only with 6 GB
# free: `bash scripts/heavy.sh npx vitest run …`. The push guard's own tests wait on the same
# lock (scripts/hooks/guard.py `lane`): on 23 Dec two at once filled the laptop's memory (W-259).
# 9>&- : a child that outlives the run does not keep the lock.
mkdir -p "$HOME/.cache"
exec 9>>"$HOME/.cache/lifeos-heavy.lock"
flock 9
while [ "$(free -m | awk '/^Mem/{print $7}')" -lt 6000 ]; do sleep 10; done
# half the cores: a laptop on all of them reached 97 °C (23 Dec)
half=$(( ($(nproc) + 1) / 2 ))
taskset -c "0-$((half - 1))" "$@" 9>&-
