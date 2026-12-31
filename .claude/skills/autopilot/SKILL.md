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
   tasks; then the backlog's «Ready, in order»; then the handoff's named gaps. No fixed job cap
   (his 21 Dec: «dovremmo pulire chat quando non ne vale piu la pena, e avere un cap fisso non ha
   senso»; fleet P-034). Stop only at a failed check (Claude runs each job's own checks; one retry
   with the error message, then stop the run) or an empty queue (named gaps are not empty; his 27 Nov
   «ap i said») — or, the one early end, when all of memory say-when-to-change-chat's «yes» holds
   for this chat (all pushed, this chat slipped or read a whole reading list itself; a job that
   opens a new topic goes to a worker, step 3, and no longer ends the run alone): then the report says «Change chat now: yes, because…», the next reading list
   is in the handoff and his next step is «new chat, write `ap`». Before each job: is its page
   current (design.md «Current», memory rule-12-current-pages)? An obsolete page is never
   patched. And grep the backlog's open W-nn for the thing the job belongs to: where one says
   the whole is to be redone, the job is parked as a Q-nn, never built to its older approved
   text (his 29 Nov, W-26: «Continui a fare queste modifiche ma sono insensate»). Defects the
   critic pass named on a photo he saw come before new work (his 27 Nov: «non era il
   momento… avresti dovuto fare altro»).
3. **Who does each job** (fleet P-090, his «yc» 15 Dec; kept after W-203's trial: fleet's review of 17 Dec, «holds here»). This chat is
   the **boss**: it reads step 1's common files once, makes the plan, and alone writes his words
   into the proposal, records, pushes, keeps the PR, runs `/tune-rules` and writes the report.
   - A **big job** (an open topic by «Read first», code in more than one file, or a UI change) goes
     to one **fresh worker**: the Agent tool, `subagent_type: general-purpose`, `model: opus` for building, and for a plan or design step (his «yc» 22 Dec, fleet P-109: Opus 5.6 in Fable's place; never `fable` until a measure shows it better, the user's 24 Dec: «Ricordati di non utilizzare Fable, ma solo Opus 5.6»; before, his 19 Dec: «la manodopera… a livelli discendenti… Opus, Sonnet, Haiku… tutto il resto che riguarda tanta progettazione, Fable»), in
     the background. **In parallel where it can be** (his 20 Dec, W-231: «parallelizzare il più possibile
     il lavoro… senza ovviamente sprecare token»): the first worker works in this checkout; a job that
     needs none of a running job's results and touches none of its code files gets its own worker at
     once, in a side worktree on its own branch cut from the run's branch head (`git worktree add
     ../lifeos-<job> -b <branch>-<job>`, node_modules hard-linked: `cp -al`), the replay takes
     a free port by itself; the boss merges it back and settles the shared ledgers (tasks.md,
     `reads-baseline.json`, `inventory.tsv` regenerated, `floors.json`), then replays the **merged** tree's
     sample before `gh pr ready` (two slices equal alone are not proven equal together; a page apart
     only by a client mark — `dim`, a ring — is replayed again before it is called a defect: run 21). A job that builds on another waits for it.
     Never more workers than the jobs that are ready, never a second worker on the same job, never
     the Agent's own `isolation` (it starts from main). A **small job** (a
     decided change in one file, a backlog line, a red CI with its error) stays inline; while a worker
     runs, the boss's own inline jobs go in a side worktree (`git worktree add`), pushed when the
     worker is back (a half-done tree refuses the boss's push: RULES_LOG 18 Dec).
   - **The brief** (the worker sees nothing of this chat; CLAUDE.md and the hooks it loads
     itself): the job's text whole (W-nn, Q-nn, the task), the IDs it rests on, step 1's «for each
     job» reading rule and step 2's stale-job check, «count this brief's premises again (a
     line, a count, a pattern) before you build on one» (run 4: 6 of 32 were not writes), its checks (`vitest related` + `typecheck`
     in each touched workspace, `check.py`; a UI change `verify`, photos made but not opened; CI runs Node 22: a Node API newer than 22 needs a stand-in, RULES_LOG 19 Dec), and
     its limits: commit on this branch, never push, never a PR, never his data, a migration, a
     delete git cannot undo, another way round a hook that refuses (it is a stop, said in the report; a job
     on the other PC writes its files there, fleet P-099), or a setup file (`.claude/`, CLAUDE.md, `scripts/hooks/`) unless the
     job is that; decide like `yc` (rule 1); a question it cannot settle goes in its report (a
     worker cannot ask him).
   - **Its report**, its last message: the job's id; commits (hashes); files changed; checks run
     and what was seen, or «not seen»; decisions with reason and undo; questions, as Q-nn drafts;
     the backlog move; photos (paths).
   - **The boss checks it itself**, not from the summary: the commits exist (`git log`),
     `git diff --stat <before>..HEAD` names the same files, `check.py` 0 ERROR, the tests it ran
     pass here again (`scripts/*.test.mjs` are vitest files: `npx vitest run`, never `node --test`), nothing deleted outside the brief, each number a Q-nn draft rests on
     counted again at its source (Q-609: 24 said, 7 true). Then the decisions go under «Decided by
     Claude», the questions become Q-nn, the item moves. A failed check: one fresh worker with
     the error message, then stop the run (fleet P-034).
4. **Decide like `yc`**: a detail the spec already implies — decide it, write «decided by Claude»
   with its undo in the proposal's § for this run. A new pattern, object model, word, or anything
   expensive to reverse (CLAUDE.md rule 1), and anything `yc` never covers (a delete git
   cannot undo — his data, a table, a remote resource —, rewrite history, publish, a new
   remote; a delete of code, pages or files in the repo IS covered, his 27 Nov): never alone — a Q-nn under «Needs you», then go on
   with work that needs no pick. A design he has not seen is never approved by `ap`
   (design.md rule 3): build it on the branch and show it.
5. **Never stop, never wait** (his 17 and 26 Nov): CI runs in the background, a push never
   waits for it; a red result comes before new work. One branch, one draft PR (CLAUDE.md rule 5 and «One PR per change»), ready at the end; check
   the PR's state in its own call before every push.
6. **Keep the backlog current as you go** (his 24 Nov: «remember to always update the inbox»): the
   run's line under «Decided by Claude», each question as a Q-nn at once, finished items under
   «Done» with the date and where they went. «Needs you» (a `**Yours:**` item) holds only what `ap` could not or
   must not do alone (a test on his phone, a login): never «merge PR #n» (his 24 Nov).
7. **End**: photos he should see opened in his browser (`verify` step 6, few photos: memory
   fewer-photos); the handoff rewritten; one report: what was built, the PR, his next step, and the run's count (jobs by a worker and inline, commits, retries, failed checks), also in the run's line under «Decided by Claude» (fleet rereads the cost a commit on 2027-01-17: over 1,5 times inline with no fewer failed checks means back to inline).

Last step, always: if a rule here or in CLAUDE.md misled you, one line under «Open» in
`RULES_LOG.md` (format at its top). Nothing went wrong = write nothing.
