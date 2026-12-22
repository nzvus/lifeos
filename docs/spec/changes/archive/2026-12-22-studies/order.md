# The order of two exercises on one muscle (W-221)

22 Dec 2026. A study; nothing built. Code at `main` d0236762. The user's counts, tables and scripts are
private: `LIFEOS/review/2026-12-22/w221/` (not in the repo).

## The answer
Yes, it is normal: the second exercise on a muscle starts tired. The app does not take it into account,
neither when it proposes a load nor when it judges progress. The spec already asks for a comparison «in the
same position» (MOD-50, MOD-51, TR-20), but that is not built, and TR-20's definition would miss this case.

## Read
W-221 and its words (C1, C2), W-162, W-104; TR-01, TR-20 to TR-26, TR-30 to TR-32, TR-50, TR-60; MOD-43, MOD-50,
MOD-51; `engines/training/` `progression`, `trend`, `score`, `session`; `core/training/` `advice`, `plan`,
`history`; `session-score.ts`; the gym's page.

## What the code does
| Question | Today | Where |
|---|---|---|
| The proposal | last session and the one before, whatever their order | `core/training/advice.ts:98-111` |
| Progressione in the voto | done reps against that same proposal, so a changed order reads as a loss or a gain | `engines/training/score.ts:135-143`, `session-score.ts:436-444` |
| The usual progressione (bracket) | the same | `session-score.ts:115-153` |
| «L'ultima volta» in the gym | the last session, any order | `sessione/[id]/page.tsx:170` |
| Hard sets before, place | computed for each past session | `core/training/history.ts:35-38`, `61-80`, `326-333` |
| Who reads them | only a trend that no screen shows; the Library's trend is not given them | `advice.ts:219`, `238`; `exercise-extra.tsx:63-67` |
| `orderEffect`, engine `nextSession` | called by tests only | `engines/training/session.ts:73`, `116` |

Two defects beside it:
1. **TR-20's class is the wrong one.** «First exercise of the session, or not» sees almost none of the real
   swaps: the pair comes late in the session, so both are «not first» in either order. The useful class is the
   place **among the session's exercises with the same main muscle**.
2. **The stored order is not always the order done.** Some sessions have every set of the «second» exercise
   timed before the «first». TR-01 promises the order actually done. The sets' own clock settles it.

## What the export says (in words; numbers in the private folder)
- The drop is large and clear on the triceps pair the user named, in both directions.
- Biceps points the same way, but one order is too rare to give a size. Upper back: too few swaps to say
  anything. Legs: far too few. Abs: small and uncertain. Chest: no clear drop, with a fair number of swaps.
- So there is no single percentage to apply to every muscle.
- Limits: not an experiment. The user picks the order and the load, swaps come in runs, the clock is missing on
  older sessions, and the estimated maximum above 10 reps is rough.
- Replay of the app's own functions: when the place changed, the proposal missed what was then done by clearly
  more than when it did not, and the exercise's voto fell on a move later. The session's voto moved little and
  never changed colour band.

## What the research says (abstracts opened on PubMed, not the full texts)
- **Reps fall when an exercise comes later**, large or small muscle: [Simão 2007](https://pubmed.ncbi.nlm.nih.gov/17313265/);
  review, [Simão 2012](https://pubmed.ncbi.nlm.nih.gov/22292516/). Similar exercises suffer at the end of a session, more
  with 1 minute of rest than 3: [Miranda 2010](https://pubmed.ncbi.nlm.nih.gov/20508461/).
- **Size, two chest exercises, 5 sets each**: bench press 34.4 reps first, 25.9 second (−25 %); chest fly 33.5 and
  27.9 (−17 %); the total of both not different: [Senna 2019](https://pubmed.ncbi.nlm.nih.gov/30988856/).
- **Against**: one set each, no difference in total reps or work, [Gentil 2007](https://pubmed.ncbi.nlm.nih.gov/18076251/); most of
  six orders alike, [Miranda 2013](https://pubmed.ncbi.nlm.nih.gov/24067121/); same exercise not different between two
  orders, [Romano 2013](https://pubmed.ncbi.nlm.nih.gov/24511353/).
- **Over weeks**: strength grows most in what is done first (effect 0.32 and 0.58); muscle size does not differ (0.03,
  p = 0.86), 11 studies: [Nunes 2021](https://pubmed.ncbi.nlm.nih.gov/32077380/). One 12-week trial found more triceps volume when
  small muscles came first: [Spineti 2010](https://pubmed.ncbi.nlm.nih.gov/20938358/).
- So: changing the order is harmless for size; for strength, first goes what matters most. No advice to give.

## Options
**(a) Like with like — the pick.** The proposal, the progressione and «l'ultima volta» start from the last session where
the exercise had the same place among its main muscle's exercises, inside TR-24's six weeks; else from the last
session, as today. TR-20's class is redefined so. No percentage, no new number on screen, no migration.
- For: it carries out what MOD-51 already says; best on the pair with the clear drop.
- Against: the base can be some weeks old; on muscles with few swaps the replay was no better or slightly worse.
- **Rests on:** `advice.ts:98-111`; the replay of every past exercise-session, base by base, with ages of 0 to 120
  days (without an age limit it is worse); Senna 2019. Changes TR-20; extends Q-50 (a); keeps Q-103 (a), Q-344 (a).

**(b) Only the judgement.** The proposal stays; the progressione compares with the last session at the same place.
- For: smaller; the voto stops falling for a swap. Against: the gym still proposes a load that is too heavy or too
  light, and the voto no longer judges against what was proposed (TR-50 says it does).
- **Rests on:** `score.ts:135-143`, `session-score.ts:436-444`; the replay's voti. Changes TR-50.

**(c) Do nothing.** Keep one order, or read a swap's voto with that in mind.
- For: no work; the session's voto hardly moves. Against: on that pair each swap gives a wrong load, twice (there and
  back).
- **Rests on:** the replay's session voti; Nunes 2021 (size does not suffer).

Not offered: a learnt or fixed «−x %» for the order. TR-60 dropped it, and the export gives no size for most muscles.

## For the build of (a), so nothing is decided again
- Place = how many exercises with the same main muscle (`muscles[0]`) have a working set before it, by the first
  working set's clock, else by the stored position. One pure function; `history.ts` `place` becomes it.
- One filter in `adviseExercise`, given today's place, so the gym, the voto and the Library agree. In the gym, today's
  place = same-muscle exercises already begun, else those planned before it; it is computed again after a reorder.
- Tests: a swapped pair, no session at that place, one older than six weeks, a session with no clock.
- Seen when: the replay is run again on a new export and the miss after a swap falls as in the study.
- Why the stored position differs from the clock was not found: reproduce it on screen first.
