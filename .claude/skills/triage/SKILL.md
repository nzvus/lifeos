---
name: triage
description: Put what the user said (the inbox ~/Syncthing/Inbox/lifeos.md, or their words in the chat) in its right place in lifeos - the words kept whole in the archive under the item whose outcome they serve, then that item written again for the need as it is now - reread the items it touched and, with "tutto", sweep the whole backlog (close what is built or overtaken, join what is one job, show contradictions). Use when the session-start note shows open inbox lines or «DUE: /triage tutto», when chat words enter the backlog, or when the user says "triage" or "triage tutto".
effort: medium
---

# Triage (lifeos): place it, never only store it

Asked for: `$ARGUMENTS` (empty = the new words; `tutto` = the sweep, below).

The inbox's open lines:
!`sed -n '/^## Open/,/^## Done/p' ~/Syncthing/Inbox/lifeos.md 2>/dev/null`

Fleet's `/triage`, with lifeos's spec process (PRD-41, PRD-43; his «yc» on Q-28, 24 Nov, and on
Q-307 (a), 4 Dec).

**His rule, 27 Nov (verbatim):** «ogni volta che viene aggiunto qualcosa al backlog, va visto
dove metterlo, perché magari si riferisce a qualche cambiamento gia in coda, o che comunque
sarebbe meglio accorpare a qualcosa. poi va formalizzato, fatto uno studio, dopo aver messo le
mie parole "crude" nel backlog, va formalizzato e preso nell'intero contesto dell'app e di tutti
i cambiamenti che voglio apportare di modo da non andare a caso e che sia tutto fatto con
criterio».
**His 4 Dec (W-75, W-76, verbatim):** «determinati cambiamenti sono macro cambiamenti, cioè macro
sessioni che riguardano tanti piccoli cambiamenti ma su zone comuni… alcune sono un po'
deprecate, sono molto vecchie»; «determinate cose non è che vanno spostate semplicemente nel
backlog, ma vanno messe nel posto giusto e eventualmente in backlog riformulato secondo le nuove
esigenze».

**The user, 26 Dec (verbatim):** «va rifinito il backlog perché non voglio che aggiungi e basta delle
cose alle cose future che faremo, ma vanno ben riformulate da zero secondo quello che tu ritieni
giusto, non io, tu».

So **an item is a need, not a remark**: one outcome the user sees, whole for an agent of your own model who
starts with nothing. A remark is a sample of a need, not a line to copy: say first what it is really
for, then change the item that serves it. The file was written again from zero that day, 53 items to
37; a line added at the end of one is how it grew to 53.000 words.

**The form** (labels exactly these; lines under 170 characters; under 380 words, quotes apart):
`- **W-nn** **the outcome in few words** (with W-aa: the ids it took in)`, then `**Outcome:**` what the user
sees and can do · `**Why:**` their few words that decide, with the date, and «the rest: words § W-nn» ·
`**Left:**` `(1) [not begun]`, `(2) [half]` … jobs in the order to build them, each one an agent can take
alone, `×N` when asked N times; a done part leaves · `**Here:**` the pieces, files, branches that exist, by
name, each opened or grepped · `**Decided:**` with its id, not to be asked again · `**Not in it:**` what is
left out or refused, by name · `**Judged by:**` the check, the number, or what is seen on which real day ·
`**Waits on:**` only under «Later». A part that needs a study says `study since <date>, by <who>`, or
`nobody, put off <date>: why`.

## Every item: raw → placed → formalized (inbox **and** chat)

The same three steps for an inbox line and for what he says in the chat (a remark, a refusal,
an answer that says more than its letter). Never only the first; in the same commit.

- **raw**: the words verbatim, with the date, written at once, before any work on them: at the end of
  § W-nn of `docs/spec/changes/archive/2026-12-25-backlog-words.md` (the item's own section; a new item, a new
  section), or in the `proposal.md` of the change that is open for it. Never in the item itself.
  **The repository is public** (Q-558 (a), his 17 Dec): words about him and not the app (his health,
  his mood, a name, a contact) stay in the inbox, word for word; the item gets a pointer to them and
  the app's side of the reading, and does not describe them. A pasted chat line is written without
  its sender's name («[12:07, 16/12/2026] :»).
- **placed**: grep the backlog, the words' archive, the open changes (proposal, tasks, delta) and the
  spec (IDs) for the same subject, by what it is for and not only by its words. Then, in this order:
  1. a change folder is open for it → a new § at the end of its `proposal.md`, its tasks changed;
  2. an open item has the outcome it serves → that item is **written again from its whole need**: read
     its section of the words' archive, old and new together, then write each line that changes (the
     outcome, the parts and their order, what is refused, how it is judged). Never a line added at the
     end, no new ID;
  3. it is part of two → each takes its part, and the words go under the one that takes more, the other names it;
  4. no item's outcome holds it → a new W-nn in the form above, put in the order at the head of
     «Ready, in order». Rare: say in the report which items were looked at and why none holds it.
  **Said again:** the third time he asks for the same thing (or says «più volte»), it is built
  in the session he says it, as a slice ahead of the order (not a study), or the item says why
  not in his words and the report names it (12 Dec, W-171; 5 Dec, W-42/W-122).
  Name each link («joins W-34», «against VIS-110»). Then ask of what it touched: **does it make
  an older item obsolete, or contradict one?** Obsolete → closed (below). Contradiction → both
  sides quoted with their dates; his later words win when they speak of the same thing, else
  one Q-nn.
- **formalized**: a short study in the whole app's context — which IDs, patterns, places and
  queued changes it touches, what it conflicts with, where it falls in the order —
  its result in the item's own lines (or a study file when long),
  with a Q-nn only for what he must pick, its
  **Rests on:** as CLAUDE.md rule 1 says (a claim on his data counted on his newest export:
  27 Nov, Q-63, memory check-premise-on-export; a count read as a habit or a reason also says
  where each value came from — typed, a preset, a default, a copy: 11 Dec, Q-456). A cause (of a failure, a bug) is checked the
  same way before it is written, a CI failure's from `gh run view --log-failed`; a cause the
  line itself guesses counts as a claim (1 Dec, W-44; fleet P-050).

Kinds (fleet P-106, his «yc» in fleet, 18 Dec): a **W-nn** under «Ready, in order» (can be done
now, as written), under **«Later»** when it waits on a step past ROADMAP «Next», a date, another
item or a thing he brings (its `**Waits on:**` line says which; never under Ready), or a **Q-nn**
under «Needs you» (one or two questions, options, the recommended one first, and an `**Answer:**` line: what he types); an idea whose
aim is good but another way is better is a question too, the other way its recommended option
(there is no «Proposed differently»). Never drop an idea silently. An answered item leaves «Needs you» in the commit of its answer (memory
answered-items-leave-needs).

**Closing an item** (it goes under «Done»: the date, the reason, the evidence; never deleted):
- *built* — the code, a test or a merged PR does it (opened or grepped, named);
- *superseded* — later words of his, or a later answer, on the same thing (quoted);
- *gone* — its page or piece no longer exists or is to be redone whole (rule 12; then its
  words are carried into the redo's session as input, not kept as a job);
- *joined* — one job with another: the item that stays (the older ID) names it in its head,
  «(with W-nn)», its open parts go into «Left», its words' section stays in the archive.
Old is a reason to check, never a reason to close. Not built, not superseded, only old and
unsure → it stays, on the **«Still wanted?»** list: one Q-nn, one row per item with the pick,
never one question each.

## The inbox (no argument)

1. Split each line into single ideas; each goes through the three steps above.
2. Move each line from "Open" to "Done" in the inbox with the date and where it went (`→ §245`,
   `→ W-07`). A `[host]` tag stays with the item when it is for one machine only.
3. Check: `python3 .claude/skills/triage/sweep-check.py` (no head lost, no quote of his lost);
   every line the user wrote is found, word for word, in the words' archive or the proposal; then
   `python3 .claude/hooks/backlog-check.py -q` (fleet P-071): its faults only shrink.
4. **Needs you: his steps** (fleet P-063, P-071, P-106: one «Needs you» since Q-599 (a); his words to dotfiles, 11 Dec: «devi smetterla di mettere
   tutto in Waiting for you»): read every item there with a `**Yours:**` line. It holds only a step that is his, or a failure
   that would cost and not show; a thing only to look at goes to Done as «not seen». Each item has a
   `**Yours:**` line (the one action) and `Closes when:` (what he does or says, or what Claude can see
   itself). One Claude can now see done → Done, with what was seen. One older than 7 days with no
   reply → asked once, whole, in this run's reply, marked `**Asked D Mon**`; asked 7 days ago and still
   no reply → Done as «not seen», word for word, with how to bring it back.
5. **The light reread, every run, also with an empty inbox** (Q-557 (a), his «yc» of 17 Dec; fleet
   P-100, his «assicurati di fare refinement anche del backlog, dovrebbe essere compreso nella skill
   di triage?»): every item this run touched, and the order at the head of «Ready, in order», reread
   whole against the state, each claim checked (a PR looked up, a count run, `git log`): its section
   still right (one that waits → «Later» with `**Waits on:**`; a «Later» item whose wait is over →
   Ready; `backlog-check.py` names both), its **Left:** true, a step already taken written as done, an ID in the order that is
   under «Done» taken out, a question answered elsewhere written in and closed. The archive's words stay word
   for word. The whole file is reread only by `/triage tutto`. Drop it if: three runs in a row it
   changes no item (then weekly), or a sweep finds a stale item that a run had touched (then
   every item, every run).
6. Report in a few lines: each remark, the item it went to, what that item says now that it did not (before
   → after); ask the open questions whole (`yc` takes the picks).

## The sweep: `/triage tutto`

Due when the session-start note says so (more than 30 items under «Needs you»), after a
change is archived, or when he asks. A judgment job (memory model-per-step): the main session
reads and decides; nothing here is handed to a cheaper model.

1. **Read it all**: BACKLOG whole, each open change's proposal (its last §§) and tasks, the
   handoff. Before any edit, the counts per section (the check prints them).
2. **Each open item, one verdict**, checked not guessed (the function opened, the PR looked up,
   his later words found): *stays*, written again where its need changed · *closed* (built, superseded, gone, joined) ·
   *still wanted?*. Answered questions go to «Done» first — they are the easy half.
3. **The order** at the head of «Ready, in order», rewritten whole: what is open of version one, what
   goes side by side, what goes in line, what waits for a date. It keeps every order the user already
   gave; a move is said with its reason. Two items that are one job in the code are joined, one that
   is two is split, and an item past its words is written again.
4. **Contradictions**: both sides quoted with dates, in the report; settled by his later words
   or one Q-nn each.
5. **«Done» to the archive**: the blocks the sweep closed, and what was under «Done» before
   it, move whole to `docs/spec/changes/archive/BACKLOG-done-<date>.md`; the live file keeps
   what is open and the answers the next sessions are built from.
6. **Check**: `python3 .claude/skills/triage/sweep-check.py` — every head that was there is
   still a head (open, «Done» or the archive), every «quote» of his is still there word for
   word, head by head (the counts per section only shown: a count hides a head that moves). `python3 scripts/check.py`. Then run
   `scripts/hooks/spec_reminder.py`: its «DUE: his answer on …» must name exactly the open
   questions (the note reads words like «answered», «parked», «his word» near a Q-nn as
   settled: an open question's own text avoids them).
7. **Show him one table** (a page opened in his browser, `LIFEOS/review/<date>/sweep/`): the
   counts before → after, the items in their order, every closure with its
   reason, every merge, every contradiction, the «Still wanted?» rows with the picks. One
   commit; `yc` takes the picks; git undoes any closure. The first sweep's tool, to reuse:
   `LIFEOS/review/2026-12-04/sweep/rebuild.py` (one verdict per block, fails on a block with none).

Last step, always: if a rule misled you, one line under «Open» in `RULES_LOG.md`.
