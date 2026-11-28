# One model — the tables for stop A (28 Nov)

A draft by Claude for his word; nothing here is decided (rule 1). No code, nothing drawn.
Read from: `orca/attributes` (References), `orca/relationships`, MOD-41/43/56/61/63, FD-20…54,
BD-02/30…32/53, TR-33/50, `core/food/score.ts`, `core/engines/judgements/registry.ts`,
`core/engines/targets/{ranges,slots}.ts`, `features/day/{score,day-score}.ts`.
Counted on his export of 27 Nov (`lifeos-2026-11-27.json`, 1 127 live voci) by two scripts kept
in `LIFEOS/review/2026-11-28/one-model/` (`discover.py`, `discover2.py`): Claude's own sums of
the lines, not the app's code — the app's numbers may differ by rounding.

## 1. What each measure is judged against today, by frame
«—» = shown with no reference. **Bold** = the gap his §369–§372 name.

| Measure | ingrediente (own, per 100) | pasto (a voce in the day) | giorno | periodo |
|---|---|---|---|---|
| kcal | — (ATT-61) | **the whole day's target as the bar's end, no zones** (ATT-03) | zones on the week's target, ±5 % · ±10 % · +25 % (FD-31); the spend as a second mark (ATT-131) | the same zones on the mean |
| proteine | in «densità» × quality | **protein only: 0,25–0,4 g/kg (FD-35); on the bar the day's target, no zones** (ATT-04) | 1,6–2,2 g/kg (FD-31) | on the mean |
| carboidrati · grassi · fibre | fibre in «densità»; kinds in two quality criteria | **the day's target, no zones** | FD-31; the «hard day» carbs floor is in the code and nothing sets it (`hardDay`) | on the mean |
| limiti (zuccheri liberi · saturi · sale · trans) | criterion «limiti»: the WHO day limit × the thing's share of the day's kcal (≥ 10 %) | the same criterion; **on the bar the week's mean, not that share** (ATT-07) | FD-31, and the 7-day mean decides (FD-33) | the mean |
| micro | 8 of them in «densità» (share of the day's need per 100 kcal) | the same; **no range of its own** | AR · PRI · UL (FD-40); the 80 % coverage rule not built (FD-41) | — |
| composti | — | caffeine ≤ 200 mg a dose (FD-62) | ≤ 400 mg; at bed < 50 mg | stores (creatina) |
| acqua | — | a drink: — | the need by this hour (FD-72) | days on target |
| serie · esercizio | — | the last comparable time (TR-20…22) | — | sets per muscle 10–20 a week (TR-25); e1RM trend |
| sessione | — | its plan (volume, RIR band), his learnt rest (TR-50) | — | the ritmo's «n volte» |
| sonno | — | 7–9 h fixed; his last 7 nights (BD-53) | the day's «recupero» = this voto | regularity |
| pesata | — | its conditions (BD-02) | — | the goal's pace (BD-03) |
| passi | — | — | the goal, 8 000 | the 7-day mean |

**What it shows.** The same nutrient is judged three ways that do not meet: in grams by zones on
the day; per 100 kcal inside a pasto's voto; against the whole day's target on a pasto's bar.
A «range for the portion» already exists, hidden in two criteria (limiti, densità: both scale
by the pasto's share of the day's kcal); kcal and the macros have none. The one criterion meant
to give it, «adatto al blocco» (10 %), reads a blocco: **0 of his 1 127 voci has one**, and
only the old composer page computes it. So on Oggi it never counted.

## 2. Which voci move another's range or voto today
| From → to | The rule | Moves | Order in time | On his data |
|---|---|---|---|---|
| sessione → pasto | protein ≥ 0,3 g/kg within 2 h after («momento», 4 %) | the pasto's voto | after only | 27 of 226 timed pasti on his 34 days with both |
| sonno → pasto | a light pasto in the 2 h before bed («momento») | the voto | before | not counted |
| pasto → sessione | carbs 0,5–1 g/kg 1–3 h before (FD-12) | nothing: a hint, never judged | before | 43 pasti in that window |
| sonno → sessione | a night < 6 h: one set fewer (TR-33) | the proposal | before | not wired; 5 of 30 sessions with a night logged |
| creatina, caffeina → sessione | shown beside it | nothing | — | — |
| sessione, meteo → acqua | sweat and heat raise the need (FD-70); 1,25–1,5 × sweat in 2 h | range and voto | after | built |
| sessione, passi, tragitti → giorno | the spend (BD-32) | **nothing judged: BD-31 «targets do not follow the day»**; drawn as the balance | — | 53 of 57 fed days have steps or a session |
| the 7 days before → giorno | the limits' mean (FD-33) | the day's voto | before | built |
| pasti → giorno | targets 40, protein spread 15 (FD-54) | the day's voto | any | built |
| sonno → giorno | «recupero» 30 | the day's voto | before | built |
| the day before, night, training → pesata | reliability (BD-02) | voto and trend weight | before | partly built |
| pesata + pasti → every day | the week's target, once a week (BD-30) | every day's ranges | 56 days before | built |
| caffeina → sonno | mg left at bed (FD-62) | judged on the caffeine, not in the night's voto | before | built |
| any voce → signals («al momento», lanes) | MOD-63 | — | both | decided, not built |

**What it shows.** Fourteen links, each coded in its own place; twelve look only backward in
time; none is a row of `orca/relationships` (it has «derived from» only for signals and voti).
His «si influenzano a vicenda, indipendentemente dalla temporalità» has no place in the tables.

## 3. The model proposed — one rule, already half written
MOD-61 says a whole's voto comes from its parts. Its mirror is missing: **a part's range comes
from its whole's range.**

> Every amount has a **budget** on the frame where evidence sets its range. A part is judged on
> its **share** of that budget. The share is what he usually does (his standard, MOD-51), moved
> by what the other parts took or will take, and by declared context. A thing alone (frame own)
> keeps a second, constant voto: its quality per 100 kcal. The two are never mixed.

| Budget (measure · frame) | Its parts | Usual share (learnt) | What moves it (context, each a named reference) |
|---|---|---|---|
| kcal · giorno | pasti by ruolo | his median share by ruolo | the other pasti of the day; the spend (Q-71) |
| proteine · giorno | pasti | by ruolo; never under 0,25 g/kg where it is a main pasto | a sessione within 2 h; before sleep |
| carboidrati · giorno | pasti | by ruolo | a sessione 1–3 h after it; a hard day |
| grassi · fibre · micro · giorno | pasti | the pasto's share of kcal | — |
| limiti · giorno and 7 days | pasti | the pasto's share of kcal (as «limiti» today) | the week's mean |
| caffeina · giorno | doses | — | the hour of bed |
| acqua · giorno | drinks | by the hour | sessione, weather |
| passi · giorno | windows, tragitti | by the hour | — |
| serie per muscolo · settimana | sessioni › esercizi | by scheda | each muscle's days since its last load |
| carico × ripetizioni · l'ultima volta | serie | his learnt drop | the night, his readiness |
| ore di sonno · notte and 7 nights | pieces | — | caffeine at bed, a late pasto, an evening sessione |
| peso · the goal's pace | pesate | — | the day before (BD-02) |

A pasto in the day and a sessione in the week are then the same case: both spend a budget that
other parts share. The day's card and a pasto's card are one design because they are one rule
at two frames (his §372).

In the voto: the pasto's «adatto al blocco» (10 %) and «momento» (4 %) become one criterion
«porzione» (14 %), reference «context»; the other 86 % (densità, limiti, qualità, sazietà,
varietà, valore) stay as they are. In ORCA: ATT-03, ATT-04, ATT-07's References become
«fascia»; micros get a row on OBJ-01; a new relation word «moves» with a row per line of §2.

## 4. Conflicts — his word (BACKLOG Q-69, Q-70, Q-71; Q-67 is absorbed by them)
1. **Order in time (Q-70).** Claude's §371 (4) said «judged only on what came before». His
   §372 says «indipendentemente dalla temporalità». They cannot both hold.
2. **The spend and the kcal target (Q-71).** His §371: the voto counts «quello che hai
   consumato nella giornata». BD-31 (his earlier pick): a session does not raise today's kcal.
3. **Context and the number.** PRD-21 and MOD-53: context «never inside the number». His
   §371: voti «devono contare molto del contesto». No conflict if context moves the *range*
   (a named reference of a criterion, MOD-43, shown on the tile and in «Come valutiamo»),
   never the amount. Proposed so; no question.
4. **His data against «what the day still needs».** Of his 33 closed days with a week target,
   21 ended more than 10 % over it (14 of them more than 25 %), 5 within ±5 %; median eaten ÷
   target 1,21. If a pasto's kcal range were only «what is left», most of his dinners would get
   a range near zero and a bad voto for the day's excess, not for the pasto. So the share
   starts from his usual one and what is left only moves it, inside a floor and a cap; and
   «porzione» weighs 14 %, so the day's excess lowers the day's voto, not each pasto's quality.
5. **A fixed share by ruolo is weak on his data.** Share of the day's kcal by ruolo, median
   (quartiles), days ≥ 1 200 kcal: colazione 28 % (13–35), pranzo 20 % (16–27), cena 26 %
   (14–46), spuntino 32 % (20–44); 16 days have pasti with no ruolo. So the usual share is
   learnt per ruolo from his last uses (MOD-51's rule), never a constant.
6. **When the frame-day voto moves.** 27 of 159 ruolo groups were over 1,25 × their usual
   share; in 15 the next one was under its own — his «il pasto dopo che aggiusta» is real, about
   half the time.

## 5. Not counted (said, not guessed)
The spend per day (needs the app's energy engine); the micros' coverage per pasto; pasti near
bed. Each is counted with the real code in task 5, before any rule is merged.
