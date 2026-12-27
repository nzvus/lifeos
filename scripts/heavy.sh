#!/usr/bin/env bash
# A big job in the computer's one line, which is fleet's: `bash scripts/heavy.sh npx vitest run …`.
# Kept because notes on both computers name it. No fleet here: the job runs with no turn.
fleet="${FLEET_HOME:-$HOME/Projects/fleet}/fleet.py"
[ -f "$fleet" ] || exec "$@"
exec "$fleet" heavy "$@"
