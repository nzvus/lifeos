---
name: autopilot
description: Work lifeos's queue without the user - ROADMAP «Now», the open change's tasks and the backlog's Ready items - deciding what «yc» covers, parking the rest, ending with one report. Use only when the user says «ap», «ap yc», «procedi senza di me» or «devo andare»; never on your own initiative.
effort: high
---

# Autopilot (`ap`) for lifeos

"yc, but bigger" (global CLAUDE.md; PROD-39, 6 Nov; his «yc» on Q-28, 24 Nov): the user is away,
work the queue, decide inside the approved spec and plan, park the rest, report once.

What is open:
!`python3 scripts/hooks/spec_reminder.py | python3 -c "import json,sys;print(json.load(sys.stdin)['hookSpecificOutput']['additionalContext'])" | sed -n '2,40p'`

## Steps
1. **Read first**: the handoff's `## READ FIRST`, `.claude/rules/design.md`, the open change's
   proposal (its last §) and `docs/spec/changes/BACKLOG.md`. Quote back the lines you use.
   Then, **for each job**, decided or open (CLAUDE.md «Read first», Q-322 (a)): a decided job
   reads its IDs' paragraphs and the files it touches; an open one CLAUDE.md «Context, then
   plan, then work»: its reading list
   (searched: his § words, backlog items, studies, ORCA, IDs, domain file, the page, his
   export), all of it read, a plan in the proposal quoting it — before any code.
2. **The jobs**, in this order: a red CI or an open PR's review first; then his newest words
   (the last § of the proposal, the Syncthing inbox through `/triage`); then the open change's
   tasks; then the backlog's «Ready, in order»; then the handoff's named gaps. Stop only at
   **5 jobs**, a failed check (Claude runs each job's own checks; one retry with the error
   message, then stop the run; fleet P-034) or an empty queue (named gaps are not empty; his 27 Nov «ap i
   said») — or, the one early end, when all of memory say-when-to-change-chat's «yes» holds
   (all pushed, the next job opens a new topic, this chat already read a whole reading list
   or slipped): then the report says «Change chat now: yes, because…», the next reading list
   is in the handoff and his next step is «new chat, write `ap`». Before each job: is its page
   current (design.md «Current», memory rule-12-current-pages)? An obsolete page is never
   patched. And grep the backlog's open W-nn for the thing the job belongs to: where one says
   the whole is to be redone, the job is parked as a Q-nn, never built to its older approved
   text (his 29 Nov, W-26: «Continui a fare queste modifiche ma sono insensate»). Defects the
   critic pass named on a photo he saw come before new work (his 27 Nov: «non era il
   momento… avresti dovuto fare altro»).
3. **Decide like `yc`**: a detail the spec already implies — decide it, write «decided by Claude»
   with its undo in the proposal's § for this run. A new pattern, object model, word, or anything
   expensive to reverse (CLAUDE.md rule 1), and anything `yc` never covers (a delete git
   cannot undo — his data, a table, a remote resource —, rewrite history, publish, a new
   remote; a delete of code, pages or files in the repo IS covered, his 27 Nov): never alone — a Q-nn under «Needs your answer», then go on
   with work that needs no pick. A design he has not seen is never approved by `ap`
   (design.md rule 3): build it on the branch and show it.
4. **Never stop, never wait** (his 17 and 26 Nov): CI runs in the background, a push never
   waits for it; a red result comes before new work. One branch, one draft PR (CLAUDE.md rule 6 and «One PR per change»), ready at the end; check
   the PR's state in its own call before every push.
5. **Keep the backlog current as you go** (his 24 Nov: «remember to always update the inbox»): the
   run's line under «Decided by Claude», each question as a Q-nn at once, finished items under
   «Done» with the date and where they went. «Waiting for you» holds only what `ap` could not or
   must not do alone (a test on his phone, a login): never «merge PR #n» (his 24 Nov).
6. **End**: photos he should see opened in his browser (`verify` step 6, few photos: memory
   fewer-photos); the handoff rewritten; one report: what was built, the PR, his next step.

Last step, always: if a rule here or in CLAUDE.md misled you, one line under «Open» in
`RULES_LOG.md` (format at its top). Nothing went wrong = write nothing.
