# The history before the one app (24 Dec 2026)

Read by five Readers, a period each and the user's words apart; the judgements are the Lead's.
Whole: 2.687 commits that are not merges (3.475 with them) by subject; every change folder and its
archive; both audits; BACKLOG and its archive; REFRAME; RULES_LOG; the ledger of v2; 24 Nov to 24 Dec
of chats on archlinux. **Not read:** the laptop's chats (SSH refused this computer's key), any chat before
24 Nov (only what the notes quote), most commit bodies, seven of v2's spec files.
The Readers' tables, row by row: `~/Projects/LIFEOS/review/2026-12-24/one-app/readers/` (r1 Jul to 5 Nov, r2 6 to
27 Nov, r3 28 Nov to 12 Dec, r4 the words, r5 13 to 24 Dec). Short names: AR = `../archive/`.

## Commits a week, and what they touch (merges out; one commit can touch several)
| Week | All | Screens | Kit | Core | Docs |
|---|---|---|---|---|---|
| 30, 31 (Jul) | 7 | 0 | 0 | 0 | 7 |
| 40 | 228 | 159 | 0 | 134 | 136 |
| 41 | 92 | 45 | 0 | 44 | 33 |
| 42 | 122 | 53 | 8 | 51 | 85 |
| 43 | 105 | 85 | 28 | 51 | 83 |
| 44 | 98 | 53 | 17 | 22 | 65 |
| 45 | 95 | 56 | 26 | 29 | 70 |
| 46 | 105 | 40 | 24 | 23 | 86 |
| 47 | 160 | 75 | 89 | 21 | 151 |
| 48 | 305 | 112 | 85 | 58 | 275 |
| 49 | 570 | 164 | 139 | 68 | 525 |
| 50 | 267 | 101 | 74 | 53 | 245 |
| 51 | 292 | 48 | 11 | 66 | 255 |
| 52 (to 24 Dec) | 241 | 64 | 45 | 57 | 132 |

2.148 of 2.687 touch docs, 1.055 a screen. From 13 to 24 Dec 12 of a sample of 64 changed a thing the user
can see or hear (r5 §G6). Code lines (ts, tsx, css, no tests): 60.465 on 10 Oct · 97.053 on 24 Oct (two
apps) · 59.685 on 6 Nov · 91.176 on 1 Dec · 118.556 on 13 Dec · 136.234 on 24 Dec.

## Ten tries at the whole app
| # | Asked | Words | Planned | How far | What stopped it (seen unless «inferred») |
|---|---|---|---|---|---|
| 1 | 4 Oct | paraphrase only: similar things live in several places (ADR-0038) | S13, six steps | 2 to 5 built that day; 1 «map and unify every page» and 6 not seen | replaced by the refactor (15c146c7, 9 Oct) |
| 2 | 9 Oct | «forse va rifatto tutto da capo» (ROADMAP «phases 2b–3», 10 Oct) | phases 0 to 6 | 0 to 4 and part of 6 | the spec, then v2, both 15 Oct (6ac65786, ADR-0053) |
| 3 | 15 Oct | «astrarre e unificare al massimo… anche a livello di pagine e di ui» (ADR-0053) | v2: engines, schema, slices, switch | engines by 17 Oct; 157 of 280 live requests built on 6 Nov, 101 partly; it took v1's place that day and is today's app | «completamente inusabile» (`archive/spec-v2/design-register.md` §V, 29 Oct); «la specifica è un casino» (`ledger.md`:51, 6 Nov) |
| 4 | 30 Oct | «ripensare da capo… prendendo il meglio dalle 2 versioni» | map D, five steps | 1 to 3 | inferred: the requests of 3 Nov, then 6 Nov |
| 5 | 6 Nov | «come ci assicuriamo che… non abbiamo di nuovo lo stesso problema» (ADR-0061) | one spec, one registry, v1 off, type by type | done by 12 Nov, every task but two by hand | finished; the same day «still redundunt and confusing, and messy, and slow» (AR five-places/proposal.md:7). The week of use planned (Q-20) was skipped (W-02) |
| 6 | 13 Nov | «devi rifare tutto da capo» (same file:19) | five places, then ORCA rounds, then one Tile | 3 of 14 tasks; 42 of 67 sub-items | inferred: each new frame took over (20, 24, 27 Nov); «È estenuante» (:4586); closed by a summary, 28 Nov |
| 7 | 29 Nov | «ripensare l'app da capo, perché non è stata scritta con questo modello intelligente» (r4 A5) | one category end to end, nine steps | 1 to 4 on 29 Nov; the Piano (8) and Andamento (9) never | replaced by the rethink (ROADMAP «Before») |
| 8 | 3, 5, 12 Dec | «Vorrei tipizzare, astrarre e uniformare tutto» (W-59); «la metà del codice» (W-122) | one collection; condense | 5 of 9; 3 of 10 | folded into the rethink (AR condense/tasks.md); the code grew |
| 9 | 13 Dec | «rifare delle cose da zero… qualcosa di veramente nuovo, fresco» (W-190) | steps 0 to 13 and 1b | 0, 1, 1b, 2, 3, 4 done, 5 nearly; 6 for water only; 8, 9, 10 not begun | the front asked first (15 and 17 Dec); REFRAME, 22 Dec |
| 10 | 15 to 23 Dec | «adesso è arrivato il momento di uniformare veramente» (W-207) | one front, then look 8 | 3 of 8 tasks (the wall, 357 classes to 0, stays) | look 8 refused, 23 Dec 23:16 (W-265) |

**What repeats.** Work judged by a test ended (engines, registry, write door, the wall). Work judged by the
user's eye ended when it used pieces already liked, and began again when it was drawn new. Six of ten were
overtaken by a wider plan, not by a failure. No try wrote when a version is finished; try 5 did reach its
list, and the list was not the user's use. **Against it:** many single pieces were tried and liked the same
week (the ricette chips, edit in place, the moves, the push), and no data was lost.

## The planning, on its own
Day programs with slots (10 Oct, ADR-0044) · blocks in v2's spec (15 Oct), its rules parked 3 Nov · the Piano built
7 to 12 Nov (blocks, cycles, migrations 0006 to 0010) · the week drawn and refused 14, 15 Nov («fa veramente
schifo») · free days and one page of time decided 13 Dec (Q-524 (a), Q-527 (a)), not built. On 28 Nov 0 of 1.127
entries came from a block. The user: «il piano sarebbe la cosa che userei di più probabilmente» (W-192).

## Good, and stays
Oggi's rail and rows, the Elenco opened in place, a pasto's box, the gym's session look (round 20), the voto as one
piece, the rings, the micros' skyline, `StatoTiles`, the marca and ricetta chips, edit in place (#657), moves B,
the dock · the engines, the registry, the write door, the read door's rows, the export replay, the backup.

## Refused, never offered again (whole list with quotes: r2, r3, r4 §H)
Week strip and week rows of the Piano · polygon, ridge, measure tree · a second drawing of the macros · the generic
Tile · the kcal track in a pasto's band · numbers added on the gym's bars · the pencil on a name · big tall tiles
· weather as separate tiles · «Nell'Elenco» as a word · lists turned down · words where a number or a drawing
stands · the four looks of 22 and 23 Dec, look 8 · more work on Andamento's look after #679.

## The rule
A version is a short closed list. While it is open a new idea goes on the next list or takes the place of one
item. It ends by a week of use, not by ticks. Only then unify, with pieces already liked, each step removing the
old one. It would have ended 1, 2, 4, 7, 8, 9 (overtaken), 3 and 5 (no end by use), 6 and 10 (drawn new).
