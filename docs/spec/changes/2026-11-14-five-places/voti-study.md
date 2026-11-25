# Voti: fixed ranges, his history, the context — a study before any build (Q-46 (a), his «procedi yc», 25 Nov)

A draft by Claude for his corrections; nothing here is decided until he picks (rule 1). No code.
It reads what exists: MOD-41 fascia, MOD-43 voto, FD-30…36, TR-21, the E7 registry
(`core/engines/judgements/registry.ts`), and `andamento.md` (voto · andamento · monitoraggio).

## 1. His words (proposal §291, 25 Nov, verbatim)
- «per quanto riguarda i voti quando ci sono anche andamenti e monitotaggi o quel che sono, devono
  essere strutturati in modo diverso, tenendo ben conto questi dati che sono funzione del contesto
  piuttosto che costanti»
- «ogni cosa, tipo, puo avere sia voti di dati costanti o voti dati da medie e monitoraggi
  precisioni sullo storico e contesto. Anche loro combinazioni»
- «Quindi probabilmente dovremmo rivedere ik tutto»

## 2. Four references a criterion can be judged against
| reference | what the fascia's edges come from | example today |
|---|---|---|
| **F fixed** | evidence, the same for everyone (FD-31, a source per edge) | fibre ≥ 14 g/1 000 kcal |
| **P personal** | a constant of his: body weight, need, goal | protein 1.6–2.2 g/**kg** |
| **H history** | his own past: a mean, a trend, the last sessions | bed time against his 7-day mean |
| **C context** | the moment: the plan, the hour, the weather, the training of the day | water drunk against what is due **by now** |

A **combination** is a criterion with two references at once (his «anche loro combinazioni»):
e.g. salt judged on the day (F) and on the 7-day mean (H), FD-33.

## 3. Every criterion today (the registry, 6 voti, 27 criteria — all counted)
| voto | criterion | weight | reference today | could also be |
|---|---|---|---|---|
| pasto | density | 30 | F (NRF per 100 kcal) | — |
| pasto | limits | 20 | F (WHO per 100 kcal) | H: the day's room left after the week's mean (FD-33) |
| pasto | value | 10 | F (nutrients per euro, fixed scale) | H: against his usual € per meal |
| pasto | fit | 10 | C (the block's shares) | — |
| pasto | carbsQuality | 8 | F (10:1 carbs:fibre) | — |
| pasto | fatQuality | 7 | F (2:1 unsat:sat) | — |
| pasto | satiety | 7 | F | — |
| pasto | variety | 4 | F (food groups) | H: groups over the week |
| pasto | timing | 4 | C (training, bedtime) | — |
| sonno | duration | 30 | P (his need) | H: his need learnt from the nights he feels well |
| sonno | regularity | — | H (7-day mean) | — |
| sonno | continuity | — | F (minutes awake) | — |
| sonno | feel | 20 | his check-in | — |
| sessione | progression | — | H (last sessions, TR-21) | — |
| sessione | volume | 30 | C (the block's plan) | — |
| sessione | effort | — | C (planned RIR band) | — |
| sessione | rests | 10 | F (the exercise's range) | H: his learnt rest (TR-10), see Q-48 |
| pesata | reliable | — | C (conditions, the day before) | — |
| pesata | pace | — | P + H (the trend's slope against the goal's) | — |
| pesata | consistency | — | H (valid weigh-ins in 7 days) | — |
| acqua | expected | — | C (need by the hour, E10) | — |
| acqua | afterTraining | — | C (the session's sweat) | — |
| acqua | spread | — | F + C (small doses, 2 h before bed) | — |
| giorno | dayTargets | — | F + P (FD-31 zones, g/kg), H for the limits (FD-33), C for a day still going (FD-34) | H: the micros' week |
| giorno | recovery | — | the sonno voto | — |
| giorno | habits | — | C (what was planned) | — |
| giorno | proteinSpread | — | P (0.3 g/kg a meal) | — |

(«—» in weight: the registry has one; this table lists the reference, not every number.)
Counted from the table, one row per criterion: F alone 9, P alone 2, H alone 3, C alone 8,
combinations 3 (pesata pace, acqua spread, giorno dayTargets), other 2 (feel, recovery) = 27.

**What this shows.** History and context are already in the voti (11 of 27 criteria use H or C
alone, 3 more combine), but each in its own way: the regularity uses a 7-day mean, progression the
last sessions, water an hourly curve, limits a 7-day mean drawn as a tick. Nothing says which
reference a criterion uses, the ruler draws them all the same (a fixed fascia), and «Perché?»
cannot say «against your usual». That is what he sees as «costanti».

## 4. Three shapes for the model
**(a) recommended — every criterion declares its reference(s); the fascia is built from them.**
MOD-43 gains one field per part: `ref: F | P | H(window, stat) | C(source)`, a list for a
combination with its rule (the worse of the two; or both drawn, the voto on one). The fascia
(MOD-41) stays four levels; for H its edges come from his own spread (e.g. ottimo within ±½ his
usual spread, da evitare beyond 2), for C from the expected-at-this-moment. One engine draws the
ruler with the reference as a channel (a mean tick for H, a «by now» mark for C — already
VIS-102's channels in `andamento.md` §3), and «Perché?» names it («rispetto alla tua media di 7
giorni»). Each voto's parts move to their reference one by one, the engine once.
- Keeps: MOD-41, MOD-43, FD-30…36, VIS-43, PAT-51. Changes: MOD-43 (one field), MOD-41 (edges
  from H or C).
- Cost: one engine change and a row per criterion; nothing to migrate (the registry is code).

**(b) two numbers per criterion: absolute and relative.** Each criterion scores against F and
against H; the voto blends them with a weight per criterion; the ruler shows two marks.
- More honest when the two disagree; doubles every ruler (against dense-instruments: one question
  per instrument) and every weight is one more slider.

**(c) voti stay fixed; history and context move to the andamento.** A voto judges only F and P;
everything H or C becomes an andamento tile beside it (`andamento.md`).
- Simplest to draw; goes against his «voti dati da medie… Anche loro combinazioni», and takes
  the regularity, progression and water's timing out of their voti.

## 5. Questions for him (one pick each)
1. The shape: (a), (b) or (c)? Claude recommends (a).
2. With (a): a combination takes the **worse** of its references (recommended: a good day never
   hides a bad week), or the voto uses one and the other is only drawn?
3. The candidates in the last column of §3: which become H (recommended first: sessione rests →
   his learnt rest, Q-48; sonno duration → his learnt need)?

## 6. Not here
The andamento and monitoraggio tiles (`andamento.md`); the weights and «Come valutiamo»'s sliders
(product.md §4 «not now», design.md «Open against ADR-0063»); the gym's proposals (R-291 (b), #389).

## 7. His pick (25 Nov, proposal §297–§298) and what it asks
- Q-49: «per il resto yc» → **(a)**; a combination takes the **worse** of its references; sessione
  rests and sonno duration move to his history first.
- His §298: «per i voti, di ogni tipo, deve sempre essere possibile avere feature di selezione con
  annessa descrizione del criterio, come per i pasti». So, for every voto (pasto, sessione,
  pesata, sonno, acqua, giorno), open: each criterion a tile that can be picked; the pick shows
  (1) what it measures (the registry's `why`), (2) its reference, named as in «Perché?»
  («rispetto alla tua media di 7 giorni», «entro le 15 dovresti essere a 1,2 l»), (3) the value
  against it on the one ruler (VIS-43). Today only the pasto can be picked (`CriteriaTiles`
  `filter`); the generic `Box` cannot.
- Claude's «altro» (his «se ti viene in mente altro meglio»), to show with the photos: the
  reference drawn on the tile itself (a mean tick for H, a «by now» mark for C, nothing for F),
  so a tile says without words whether it is judged against the rule or against him.

## 8. Slices (each shown as photos of the real screens before the next)
1. MOD-43 gets `ref` per part (F · P · H · C, a list for a combination); the registry fills it
   for the 27 criteria as in §3; «Perché?» names it. Engine only, tests.
2. The generic `Box` passes a selection to `CriteriaTiles` like the pasto, the pick showing the
   three lines above — one kit change for every voto (PAT-51, VIS-43). Photos 320 first.
3. Sessione rests → his learnt rest (TR-10) as the fascia's centre; sonno duration → his learnt
   need. Each with a test from his export.
