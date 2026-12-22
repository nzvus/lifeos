# The voto's parts and the sourced standards (study, 22 Dec 2026)

For step 8 of the path. Think first: nothing built, no look drawn. His words: W-180 (the voto drawn like
the macro bar, split by what makes it, previsti counted), W-142, W-54 (5); W-162 (his usual held by a
standard from the evidence), Q-442…Q-446. Counts are from his export of 21 Dec by script (rules copied,
not the app's own run: no database on the study's computer). No value of his is in this file.

## A. Each voto's parts

**A1. Every voto is exactly a sum (6 of 6 models).** One function, `engines/judgements/model.ts:99`
`score()`: each computable criterion has a grade 0–1, its weight is its share of the weights present,
voto = round(Σ weight × grade × 100) (`:121-136`). No cap, minimum or product at this level. One bar of
100 is exact for every kind: a criterion's stretch = its weight, filled = given, the rest = lost.
Not a plain fixed bar, with the honest drawing:
- a criterion with no data is left out and the weights re-spread (`:112-131`): no stretch, never an empty one;
- rounding (`:136`): draw exact pieces, written numbers rounded to add up to the voto;
- a pasto before a session is the higher of two sums (`features/food/lines-score.ts:109-122`, Q-484):
  draw the winning reading whole;
- under 6 of 11 density inputs there is no voto (`lines-score.ts:108`).

**A2. Kinds, weights, criteria present** (9 kinds, 6 models, 28 criteria; `judgements/registry.ts`).

| Kind | Model | Criteria (weight) | Present on the export | Segments |
|---|---|---|---|---|
| Pasto | FOOD v3 `food/score.ts:141` | densità 30, limiti 20, porzione 14, valore 10, q. carbo 8, q. grassi 7, sazietà 7, varietà 4 | 353 of 503 done pasti scored; 8 criteria on 68, 7 on 153, 6 on 53, 5 on 75, 4 on 4 | 4–8 |
| Cibo, riga | the same on 100 kcal `features/day/score.ts:100` | no porzione, no varietà | about 216 of 267 | 4–6 |
| Giorno | DAY v2 `features/day/day-score.ts:126` | obiettivi 40, recupero 30, abitudini 15, proteine distribuite 15 | 81 days: 3 on 67, 2 on 13, 4 on 1 (abitudini on 1) | 3 |
| Sessione | SESSION v2 `training/score.ts:98` | progressione 30, volume 25, sforzo 15, recuperi 10, tenuta 10, costanza 10 | 63: six on 27, five on 11, four on 7, three on 10, two on 6, one on 2 | 2–6 |
| Esercizio | the same on one `session-score.ts:513` | the same 6 | 454 esercizio-sessions | 2–6 |
| Notte | SLEEP v2 `sleep/sleep.ts:33` | durata 35, regolarità 35, come ti senti 20, continuità 10 | continuità on 1 night | 3 |
| Pesata | WEIGHING v1 `body/weighing.ts:47` | ritmo 40, affidabile 30, costanza 30 | ritmo only with a dated goal | 2–3 |
| Acqua | WATER v1 `hydration/hydration.ts:123` | quanto atteso 50, dopo l'allenamento 30, distribuzione 20 | a session on 30 of 53 water days | 2–3 |

**A3. Inside a criterion (28 of 28 read): three groups.**
1. **A mean of grades (11), exact.** Session by esercizio: progressione, sforzo, tenuta, costanza, recuperi
   (`training/score.ts:100-134`); giorno: obiettivi by nutrient, abitudini by voce (`day-score.ts:47-94`);
   pasto: porzione by its five amounts, q. carbo, sazietà; notte: come ti senti. A part's piece = its
   grade ÷ the count; the lost points belong to a part too.
2. **One grade from a total (11).** Densità, valore, q. grassi (by riga); proteine distribuite (by pasto);
   volume; durata, regolarità, continuità; the pesata's costanza; quanto atteso, dopo l'allenamento.
   A part's piece = its share of the total, the last step (band, cap, ramp) whole: MOD-61, built for a
   pasto by riga (`food/score.ts:317` `lineShares`, `kit/Score.tsx:603`).
3. **Not a sum (5) and one single number.** Minimum: limiti (`food/score.ts:297`), split by riga on the
   deciding limit only (built). Product: affidabile (`body/weigh-in.ts:94`), the water's distribuzione
   (`hydration.ts:151`). Steps: varietà (`food/score.ts:280`). A voto inside: the day's recupero. One
   number: ritmo. Drawn whole (the night's own bar for recupero).

By place: pasto by riga is built for 8, of which 3 by a stand-in (`food/score.ts:376-378`: varietà and
valore by kcal, porzione by kcal and protein) to draw whole; giorno by pasto splits 2 of 4; sessione by
esercizio 6 of 6; esercizio by serie 3 of 6. Pieces: one riga on 116 of 353 scored pasti; 7–9 esercizi on
53 of 63 sessions.

**A4. Previsti.** The day's voto counts them already (`day-score.ts:56-72, 111`; Q-482 (a)). A hatch =
voto(done + planned) − voto(done), per criterion, both from the read door (PAT-114). It can be negative:
while a day goes, a value under its good zone is full (`targets/ranges.ts:75`), so planned food can only
lower obiettivi. Live planned pasti in the export: 0 (the 212 are deleted rows of the old Piano): not
built, not «no need».

## B. What each judged value stands on (45 read; table with links on his page)

18 a fixed standard · 3 his usual inside a standard · 12 a fixed number of the app's own · 6 his usual
only · 4 his plan or word · 2 stored, not judged. Evidence searched on 34 questions; Singer 2024, the
ACSM 2026 position stand and the Nordic recommendations 2023 opened twice; most papers as abstracts.

| Value | Today | Evidence | Pick |
|---|---|---|---|
| Working pausa 60–180 s `rests.ts:30` | standard | Singer 2024 (9 studies): small benefit over 60 s, none seen over 90 s; ACSM 2026: insufficient data | keep; drop «ACSM 2026» from the citation |
| Sforzo RIR `expected.ts:16` | standard | ACSM 2026: near failure or 2–3 RIR; the two bands are nobody's | keep, add the source |
| Weekly serie 10–20 `session.ts:18` | standard | ACSM 2026 ≥ 10 sets a week; 20 not a proven top; indirect = half fits (Pelland) | keep |
| Pace 0,5–10 s `rests.ts:45` | both | Schoenfeld 2015 confirmed | none |
| Reps per movement `progression.ts:60` | app | 30–100 % 1RM equal for size; per movement is convention | say so |
| Tenuta ≤ 20 % `score.ts:123` | app (his numbers of 30 Nov, frozen) | no standard | say the app's |
| **Costanza** `score.ts:72` | his usual only; full on 312 of 312 | all major muscles each week (ACSM 2026, WHO 2020); frequency no effect at equal volume | **Q1** |
| **Warm-up ramp** `warmups.ts:22, 94` | his habit | no standard; one acute trial: 40 and 80 % of the working load | for W-210's study: % of the day's working load |
| Session length | not judged | no standard in minutes | nothing |
| Progressione | his usual | no norm for a rate of gain | stays his |
| Valore `food/score.ts:298` | his usual, listed «fixed» | none (rankings only) | relabel, reason |
| **Porzione, kcal** `food/portion.ts:139` | his usual + context | NNR 2023: not enough evidence for meal patterns | **Q2** |
| Porzione, protein `portion.ts:156` | standard | ISSN 2017: 0,25 g/kg or 20–40 g a dose | none |
| Densità line, q. carbo, q. grassi, sazietà, varietà, kcal ± 5 % | app | no threshold at any source named | say the app's |
| Durata 7–9 h `sleep.ts:22` | standard, listed «personal» | AASM 2015 ≥ 7 h; NSF 7–9 | relabel |
| Regolarità `sleep.ts:53` | his mean, fixed scale | NSF 2023: be regular, no minutes | stays, reason |
| Continuità `sleep.ts:65` | standard | Ohayon 2017: ≤ 20 good, ≥ 51 poor | none |
| Ritmo `weighing.ts:39` | standard + goal | 0,5–1 % a week (Helms 2014) | none |
| Pesate 5 of 7, the clues, water doses | app | no count or protocol at a source | say the app's |

Sources opened: frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2024.1429789 ·
ACSM position stand 2026 (Currier et al., MSSE) · pub.norden.org/nord2023-003 (meal patterns) ·
pmc.ncbi.nlm.nih.gov/articles/PMC5477153 (ISSN) · PMC5867436 (Morton) · aasm.org adult sleep duration
consensus · escholarship.org/content/qt9xc5x5h2 (Ohayon) · PMC7719906 (WHO 2020).

## C. Questions to him (two) and the build's order

- **Q1 costanza:** (a) pick: the esercizio's main muscle trained in each of the last 4 weeks, the worse
  of it and his rhythm (full on 283 of 374 counted, against 312 of 312 today); (b) twice a week (full on
  124 of 374). Adds to Q-176 (a), as Q-446 (a) said.
- **Q2 porzione:** (a) pick: the kcal stay on his usual, the reason written (no standard exists);
  (b) a band of the app's own.

Order: 1 honest labels and sources (registry refs, citations, «dell'app*», the test's reasons; no voto
moves; needs nothing) · 2 costanza (Q1) · 3 porzione (Q2) · 4 the bar's numbers in one engine (`score()`
gives given and lost; each criterion its group and its parts, through the read door; the 3 stand-in
cuts become whole; proven equal on the export; needs nothing: MOD-61, PAT-114) · 5 the look, drawn on
real things, his yes · 6 the previsti's hatch, after the plan is built · 7 the ramp, after W-210's study.

Decided by Claude (undo: a question on each): the 12 app's-own numbers kept and named; regolarità
stays; the long pausa keeps losing points (2 of 641 pauses over 3 min); products and step tables drawn
whole. Left as later questions: protein's zone in a deficit (Morton 2018 leaves deficits out; ISSN
2,3–3,1 g/kg), the waist as a judged value (NICE waist ÷ height), the steps' band.

Not seen: the app's own voti on the export; review pages before 22 Dec (other computer); NICE, WHO
waist, ACSM 2007, Liu 2023 at the source.
