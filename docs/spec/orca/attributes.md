# orca — attributes (schema: README.md; rows from round 1, ADR-0064)

| ID | Object | Attribute | Field | Reading | Question | Instrument | Level | References | Data | Source |
|---|---|---|---|---|---|---|---|---|---|---|
| ATT-01 | OBJ-01 | ruolo (colazione · pranzo · spuntino · cena) | meal.role | category | name | word | 0 | — | ✓ | FD-10; 285/315 (silhouette, VIS-41) |
| ATT-02 | OBJ-01 | ora | — | time | rhythm | rail | 0 | — | ✓ | MOD-10; 306/315 |
| ATT-03 | OBJ-01 | kcal | — | amount | reach | bar | 0 | band | ✓ | FD-20, bars-study §22.1; FD-55 (its share of the day, one-model) |
| ATT-04 | OBJ-01 | macro (proteine · carboidrati · grassi · fibre) | — | amount | reach | bar | 0 | band | ✓ | VIS-50, bars-study §22.1; FD-55 (its share of the day, one-model) |
| ATT-05 | OBJ-01 | voto | — | score | verdict | skyline | 0 | band | ✓ | FD-50…54, VIS-43 |
| ATT-06 | OBJ-01 | righe | — | composition | composition | parts | 1 | — | ✓ | MOD-11; 1111 lines |
| ATT-07 | OBJ-01 | limiti (zuccheri liberi · saturi · sale) | — | amount | reach | bar | 1 | band | ✓ | FD-33, FD-36; FD-55 (its share of the day, one-model) |
| ATT-08 | OBJ-01 | porzioni | meal.servings | amount | name | word | 1 | — | ✓ | FD-93; 200/315 |
| ATT-11 | OBJ-01 | costo | — | amount | source | rows | 2 | — | ◐ | FD-80…84 (prices on 65 formats) |
| ATT-12 | OBJ-01 | da dove (ingredienti per macro) | — | composition | source | rows | 2 | — | ✓ | bars-study §22.1 |
| ATT-13 | OBJ-02 | dose | — | amount | reach | bar | 0 | band | ✓ | FD-60, FD-62 (caffeine ≤ 200 per dose) |
| ATT-14 | OBJ-02 | presa | — | done | yes/no | cells | 0 | goal | ◐ | bars-study §22.5 (not wired to his logs) |
| ATT-63 | OBJ-02 | nome della dose («1 capsula», «misurino») | — | category | name | word | 0 | — | ✓ | FD-64; his Q-30 (4)(a) |
| ATT-64 | OBJ-02 | composto (caffeina · creatina · taurina) | — | amount | reach | bar | 1 | band | ✓ | FD-65; his Q-30 (2)(3) |
| ATT-15 | OBJ-03 | ml | water.ml | amount | reach | bar | 0 | target | ✓ | FD-70…73; 74 |
| ATT-16 | OBJ-03 | ora | — | time | rhythm | rail | 0 | — | ✓ | bars-study §22.6 |
| ATT-17 | OBJ-05 | durata | session.durationMin | time | rhythm | rail | 0 | — | ✓ | TR-01; 45 |
| ATT-18 | OBJ-05 | voto | — | score | verdict | skyline | 0 | band | ✓ | TR-50 |
| ATT-19 | OBJ-05 | esercizi | — | composition | composition | parts | 1 | — | ✓ | TR-01; 318 |
| ATT-20 | OBJ-05 | prontezza | — | rating | name | word | 1 | — | ◐ | TR-33; 3 (field not in the registry); in Gym one tile beside the key before the first set: a choice (Q-102 (a), his «yc» 29 Nov; task 6e) |
| ATT-21 | OBJ-07 | carico × ripetizioni (e1RM) | — | amount | reach | bar | 1 | past self | ✓ | TR-21, bars-study §22.9; 1378 loads |
| ATT-22 | OBJ-07 | riscaldamento | — | category | name | word | 1 | — | ✓ | TR-04; 110 |
| ATT-23 | OBJ-07 | RIR | — | rating | name | word | 1 | — | ◐ | TR-01; 86/1013 |
| ATT-24 | OBJ-07 | riposo prima | — | time | rhythm | rail | 1 | — | ◐ | bars-study §22.9; 624 starts |
| ATT-25 | OBJ-09 | passi | steps.steps | amount | reach | bar | 0 | target | ✓ | BD-40; 43 |
| ATT-26 | OBJ-09 | in piedi (ore) | steps.onFeetH | time | name | word | 1 | — | ○ | BD-42, reframe §12; 1; Q-100 (a), his «yc» 29 Nov: an amount with no goal of his is a number on its tile, changed where it is (as ATT-118, R8) |
| ATT-27 | OBJ-10 | peso | weigh_in.weightKg | amount | trend | line | 0 | goal | ✓ | BD-01; 34 |
| ATT-28 | OBJ-10 | condizioni (a digiuno · dopo il bagno · dopo l'allenamento) | weigh_in.fasted, weigh_in.afterToilet, weigh_in.afterTraining | presence | name | word | 1 | — | ✓ | BD-02; 33; keyed on its three fields (types-left R3, his «yc» 29 Nov) |
| ATT-29 | OBJ-10 | vita (cm) | weigh_in.waistCm | amount | trend | line | 1 | — | ✓ | BD-70; 31 |
| ATT-30 | OBJ-12 | notte (letto → sveglia) | — | time | rhythm | rail | 0 | — | ✓ | BD-50; 40 |
| ATT-31 | OBJ-12 | ore | — | time | reach | bar | 0 | target | ✓ | bars-study §22.7 |
| ATT-32 | OBJ-12 | regolarità | — | time | spread | band | 1 | mean | ✓ | BD-55, `engines/sleep` |
| ATT-33 | OBJ-12 | qualità | sleep.quality | rating | name | word | 1 | — | ✓ | BD-53; 36 |
| ATT-34 | OBJ-14 | umore · energia · stress | checkin.mood | rating | trend | line | 0 | mean | ✓ | DT-51 (own 28-day baseline); 19 |
| ATT-35 | OBJ-22 | nutrienti per 100 | — | amount | composition | parts | 1 | band | ✓ | FD-04; 144 |
| ATT-36 | OBJ-22 | voto per 100 kcal | — | score | verdict | skyline | 0 | band | ✓ | FD-50 |
| ATT-37 | OBJ-22 | gruppo | food.group | presence | name | word | 0 | — | ◐ | VIS-31 (icon); 105/144 |
| ATT-38 | OBJ-22 | NOVA | food.nova | rating | name | word | 1 | — | ✓ | FD-91; 122 |
| ATT-39 | OBJ-22 | usato in | — | composition | source | rows | 2 | — | ✓ | PAT-30 |
| ATT-40 | OBJ-24 | prezzo al kg | — | amount | trend | line | 1 | — | ◐ | FD-81; 65 prices |
| ATT-41 | OBJ-25 | righe | — | composition | composition | parts | 1 | — | ✓ | MOD-20; 200 |
| ATT-42 | OBJ-25 | voto | — | score | verdict | skyline | 0 | band | ✓ | FD-53 |
| ATT-43 | OBJ-27 | e1RM | — | amount | trend | line | 1 | record | ◐ | TR-24 |
| ATT-44 | OBJ-27 | fatti (movimento · attrezzo · lati · muscoli) | exercise.pattern | category | name | word | 1 | — | ✓ | proposal §62; 70 |
| ATT-45 | OBJ-28 | esercizi | — | composition | composition | parts | 1 | — | ✓ | PAT-62; 60 |
| ATT-46 | OBJ-30 | ogni quanto | — | category | rhythm | cells | 0 | — | ✓ | PL-20; 3 |
| ATT-47 | OBJ-31 | passo di oggi | — | category | rhythm | cells | 0 | — | ✓ | PL-33; 34 steps |
| ATT-48 | OBJ-47 | scorte | — | amount | stock | tank | 0 | band | ◐ | FD-63 (words today) |
| ATT-49 | OBJ-46 | caffeina rimasta | — | amount | rhythm | rail | 1 | band | ○ | FD-61, FD-62 (a pill today) |
| ATT-50 | OBJ-43 | energia del giorno | — | amount | composition | parts | 1 | — | ✓ | MOD-54, BD-20…24 |
| ATT-51 | OBJ-58 | vai a (kg/sett.) | — | amount | reach | bar | 0 | goal | ✓ | MOD-42, bars-study §22.11; 9 |
| ATT-52 | OBJ-58 | data raggiunta | — | time | prediction | fan | 1 | goal | ✓ | bars-study §22.8 |
| ATT-53 | OBJ-66 | energia e macro del giorno | — | amount | reach | bar | 0 | target | ✓ | bars-study §22.13 |
| ATT-54 | OBJ-66 | il giorno ancora in corso | — | amount | prediction | fan | 0 | target | ◐ | FD-34 |
| ATT-55 | OBJ-66 | voci | — | composition | rhythm | rail | 0 | — | ✓ | VIS-60 |
| ATT-56 | OBJ-66 | voto | — | score | verdict | skyline | 0 | band | ✓ | MOD-43 |
| ATT-57 | OBJ-66 | micro (n su m) | — | amount | reach | cells | 1 | band | ◐ | FD-40, FD-41, bars-study §22.3 |
| ATT-58 | OBJ-66 | tempo vuoto | — | time | rhythm | rail | 0 | — | ✓ | VIS-62 |
| ATT-59 | OBJ-51 | serie per muscolo | — | amount | composition | parts | 1 | band | ✓ | TR-25 |
| ATT-60 | OBJ-49 | meteo | — | category | name | word | 0 | — | ✓ | VIS-75 |
| ATT-61 | OBJ-22 | kcal per 100 | — | amount | reach | bar | 0 | — | ✓ | PAT-30 «one value», target.md §2; Deliver ③ (decided by Claude) |
| ATT-62 | OBJ-25 | kcal | — | amount | reach | bar | 0 | target | ✓ | PAT-30 «one value», target.md §2; Deliver ③ (decided by Claude) |
| ATT-66 | OBJ-02 | porzioni | intake.servings | amount | name | word | 1 | — | ◐ | 44/95; as ATT-08; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-69 | OBJ-04 | porzioni | batch.portions | amount | name | word | 0 | — | ✓ | 4/4; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-70 | OBJ-04 | righe | — | composition | composition | parts | 1 | — | ✓ | MOD-11; 4 cucinati; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-73 | OBJ-06 | riposo impostato | session_exercise.restS | time | rhythm | rail | 1 | — | ◐ | 205/352; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-74 | OBJ-06 | serie | — | composition | composition | parts | 1 | past self | ✓ | TR-01; 1676 set; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-75 | OBJ-07 | fatta | — | done | yes/no | cells | 0 | — | ✓ | 1167/1676; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-76 | OBJ-07 | tempo (s) | — | amount | reach | bar | 1 | past self | ◐ | 20/1676 (plank, cardio); ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-77 | OBJ-07 | distanza (m) | — | amount | reach | bar | 1 | past self | ◐ | 12/1676; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-78 | OBJ-08 | modo | trip.mode | category | name | word | 0 | — | ✓ | 7/7; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-79 | OBJ-08 | km | trip.distanceKm | amount | reach | bar | 0 | — | ✓ | 7/7; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-80 | OBJ-08 | a piedi (m) | trip.walkingM | amount | name | word | 1 | — | ✓ | 7/7; BD-43: details the readings; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export; Q-100 (a), his «yc» 29 Nov: an amount with no goal of his is a number on its tile, changed where it is (as ATT-118, R8) |
| ATT-81 | OBJ-09 | minuti a piedi | steps.walkingMin | time | name | word | 1 | — | ◐ | 8/50; as ATT-26; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export; Q-100 (a), his «yc» 29 Nov: an amount with no goal of his is a number on its tile, changed where it is (as ATT-118, R8) |
| ATT-82 | OBJ-09 | livello | steps.level | category | name | word | 1 | — | ◐ | 28/50; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-83 | OBJ-14 | momento | checkin.moment | category | name | word | 1 | — | ◐ | 1/19; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-84 | OBJ-23 | kcal per 100 | — | amount | reach | bar | 0 | — | ◐ | 19/92; as ATT-61; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-85 | OBJ-23 | nutrienti per 100 | — | amount | composition | parts | 1 | band | ◐ | 20/92; as ATT-35; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-86 | OBJ-23 | NOVA | product.nova | rating | name | word | 1 | — | ◐ | 17/92; as ATT-38; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-87 | OBJ-27 | guida | exercise.guide | presence | name | word | 2 | — | ◐ | 54/70; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-88 | OBJ-29 | modo | route.mode | category | name | word | 0 | — | ✓ | 5/5; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-89 | OBJ-29 | km | route.distanceKm | amount | name | word | 0 | — | ✓ | 5/5; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export; Q-100 (a), his «yc» 29 Nov: an amount with no goal of his is a number on its tile, changed where it is (as ATT-118, R8) |
| ATT-90 | OBJ-29 | durata (min) | route.durationMin | amount | name | word | 0 | — | ✓ | 5/5; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export; Q-100 (a), his «yc» 29 Nov: an amount with no goal of his is a number on its tile, changed where it is (as ATT-118, R8) |
| ATT-91 | OBJ-29 | a piedi (m) | route.walkingM | amount | name | word | 1 | — | ✓ | 5/5; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export; Q-100 (a), his «yc» 29 Nov: an amount with no goal of his is a number on its tile, changed where it is (as ATT-118, R8) |
| ATT-92 | OBJ-30 | ambito | block.area | category | name | word | 0 | — | ✓ | 3/3; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-93 | OBJ-31 | avanza | cycle.advance | category | name | word | 1 | — | ✓ | 6/6; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-94 | OBJ-31 | se salti | cycle.onSkip | category | name | word | 1 | — | ✓ | 6/6; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-95 | OBJ-58 | traguardo | — | amount | reach | bar | 0 | goal | ✓ | 9/9 goals; ORCA Define round 1, every object (proposal §354, 27 Nov); data counted on his 27 Nov export |
| ATT-96 | OBJ-01 | composto (caffeina · creatina · taurina) | — | amount | reach | bar | 1 | band | ◐ | as ATT-64, a meal with coffee; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-97 | OBJ-05 | dispendio (≈ kcal) | — | amount | reach | bar | 0 | — | ✓ | MOD-54, BD-24; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-98 | OBJ-09 | dispendio (≈ kcal) | — | amount | reach | bar | 0 | — | ✓ | MOD-54, BD-23; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-99 | OBJ-05 | serie allenanti | — | amount | reach | bar | 0 | past self | ✓ | TR-01; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-100 | OBJ-05 | volume (kg) | — | amount | reach | bar | 1 | past self | ✓ | TR-25; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-101 | OBJ-05 | esercizi fatti (di quelli previsti) | — | done | yes/no | cells | 0 | — | ✓ | PL-21; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-102 | OBJ-08 | durata | — | time | rhythm | rail | 0 | — | ✓ | 7/7; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-103 | OBJ-10 | verso l'obiettivo | — | amount | reach | bar | 0 | goal | ✓ | MOD-42, BD-01; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-104 | OBJ-12 | sveglio (min · volte) | — | time | reach | bar | 1 | — | ◐ | BD-50; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-105 | OBJ-03 | voto | — | score | verdict | skyline | 0 | band | ✓ | FD-73; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-106 | OBJ-10 | voto | — | score | verdict | skyline | 0 | band | ✓ | BD-02; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-107 | OBJ-12 | voto | — | score | verdict | skyline | 0 | band | ✓ | BD-53; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-108 | OBJ-03 | la settimana (bevuta su bisogno, per giorno) | — | amount | reach | cells | 1 | target | ✓ | FD-70…73; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-109 | OBJ-22 | usi | — | amount | rhythm | cells | 1 | — | ✓ | PAT-107; the head shows it only when the list is sorted by uses (PAT-42, PAT-30 «one value»); computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-110 | OBJ-25 | usi | — | amount | rhythm | cells | 1 | — | ✓ | PAT-107; the head shows it only when the list is sorted by uses (PAT-42, PAT-30 «one value»); computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-111 | OBJ-27 | usi (l'ultima volta è la cella più recente) | — | amount | rhythm | cells | 1 | — | ✓ | PAT-107, TR-20; the head shows it only when the list is sorted by uses (PAT-42, PAT-30 «one value»); computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-112 | OBJ-28 | usi (le sue sessioni, una scelta) | — | amount | rhythm | cells | 1 | — | ✓ | W-129 (24), 10 Dec: open, its sessions as a row, one picked, drawn as the gym draws it (ATT-45), as an exercise's (ATT-111); §352 (2); computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-113 | OBJ-29 | usi | — | amount | rhythm | cells | 0 | — | ✓ | §352; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-114 | OBJ-27 | record (carico massimo · più ripetizioni) | — | amount | name | word | 1 | record | ◐ | TR-23; computed, shown on the current pages (sweep of 27 Nov, proposal §356); a record is a fact, its reach is the cube's notch (PAT-106; types-left R8, his «yc» 29 Nov) |
| ATT-115 | OBJ-27 | di solito (serie · ripetizioni · carico) | — | amount | name | word | 1 | — | ✓ | PAT-107, R-296 (c); computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-116 | OBJ-27 | voto (dell'ultima sessione) | — | score | verdict | skyline | 0 | band | ✓ | TR-50, §331; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-117 | OBJ-22 | di solito (g · per ruolo) | — | amount | name | word | 1 | — | ✓ | PAT-107; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-118 | OBJ-22 | prezzo (€/kg, suo o dalle confezioni) | — | amount | name | word | 1 | mean | ◐ | FD-81, his §221; computed, shown on the current pages (sweep of 27 Nov, proposal §356); his §221 «€/kg a plain field» wins over the sweep's bar (types-left R8, his «yc» 29 Nov) |
| ATT-119 | OBJ-22 | da controllare (valori che non tornano) | — | presence | name | word | 1 | — | ◐ | FD-04 plausibility; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-120 | OBJ-23 | prezzo (€/kg) | — | amount | name | word | 1 | mean | ◐ | FD-81; 3/92 typed + packs; computed, shown on the current pages (sweep of 27 Nov, proposal §356); as ATT-118 (types-left R8, his «yc» 29 Nov) |
| ATT-121 | OBJ-23 | voto per 100 kcal | — | score | verdict | skyline | 0 | band | ◐ | FD-50; as ATT-36; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-122 | OBJ-24 | prezzo | — | amount | reach | bar | 1 | — | ◐ | FD-81; 80 observations; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-123 | OBJ-24 | valore (su 100) | — | score | verdict | skyline | 1 | band | ◐ | FD-84; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-124 | OBJ-31 | passi | — | composition | composition | parts | 1 | — | ✓ | PL-33; 34 steps; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-125 | OBJ-44 | trend (kg) | — | amount | trend | line | 1 | goal | ✓ | BD-01; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-126 | OBJ-41 | punti per criterio | — | composition | composition | parts | 1 | band | ✓ | MOD-43, VIS-43; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-127 | OBJ-42 | peso | — | amount | composition | parts | 1 | — | ✓ | FD-51; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-128 | OBJ-42 | punti persi | — | amount | reach | bar | 1 | band | ✓ | FD-51; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-129 | OBJ-42 | perché (da Come valutiamo) | — | presence | name | word | 2 | — | ✓ | PAT-51: in «Perché?», never under the tiles; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-130 | OBJ-42 | rispetto a (media · regola · come dici di stare) | — | category | name | word | 2 | — | ✓ | PAT-51; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-131 | OBJ-43 | dispendio contro mangiato (il bilancio) | — | amount | comparison | ghost | 0 | target | ✓ | W-14, Q-61 (a), §339; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-132 | OBJ-43 | come è stimato ogni pezzo | — | presence | name | word | 2 | — | ✓ | PAT-51: «peso, altezza, età…» go in «Perché?»; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-133 | OBJ-52 | costo del giorno (mangiato → a fine giornata) | — | amount | prediction | fan | 1 | — | ◐ | FD-82, FD-83; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-134 | OBJ-55 | giorni con dati (n su m) | — | amount | reach | bar | 1 | target | ✓ | MOD-41, PRD-23; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-135 | OBJ-55 | cosa manca (giorni, valori strani, doppioni) | — | presence | source | rows | 2 | — | ✓ | PRD-23; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-136 | OBJ-49 | temperatura (ora · per ora) | — | amount | trend | line | 1 | — | ✓ | VIS-75; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-137 | OBJ-49 | aria | — | rating | name | word | 1 | band | ✓ | VIS-75; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-138 | OBJ-50 | ore di luce (alba → tramonto) | — | time | rhythm | rail | 1 | — | ✓ | VIS-61; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-139 | OBJ-66 | chiuso (ho segnato tutto) | — | done | yes/no | cells | 0 | — | ✓ | 46 day_closed; computed, shown on the current pages (sweep of 27 Nov, proposal §356) |
| ATT-140 | OBJ-79 | stato (previsto · fatto · saltato) | — | done | yes/no | cells | 0 | — | ✓ | VIS-22; 1111 fatti, 13 saltati, 3 planned; inherited by every entry (OBJ-79, his «yc» 27 Nov, proposal §357) |
| ATT-141 | OBJ-79 | nota | — | presence | name | word | 1 | — | ◐ | 24 of 1127 entries; inherited by every entry (OBJ-79, his «yc» 27 Nov, proposal §357) |
| ATT-142 | OBJ-79 | stima (affidabilità) | — | presence | name | word | 0 | — | ◐ | VIS-23; 29 under 1; inherited by every entry (OBJ-79, his «yc» 27 Nov, proposal §357); absorbs ATT-09 (meal.estimated) and ATT-67 (intake.estimated), retired by his pick of 27 Nov (proposal §359) |
| ATT-143 | OBJ-79 | origine (un passo di ciclo · dal Piano) | — | category | name | word | 0 | — | ◐ | PL-33; 34 steps, 0 blocchi on entries; inherited by every entry (OBJ-79, his «yc» 27 Nov, proposal §357) |
| ATT-144 | OBJ-79 | contesto (prima o dopo l'allenamento · a digiuno) | — | category | name | word | 1 | — | ✓ | MOD-53, PAT-33; inherited by every entry (OBJ-79, his «yc» 27 Nov, proposal §357); absorbs ATT-10 (a meal's context), retired by his pick of 27 Nov (proposal §359) |
| ATT-145 | OBJ-01 | micro (n su m) | — | amount | reach | cells | 1 | band | ◐ | as ATT-57 at the meal's share of the day's kcal; his §372 «vale anche per i micronutrienti»; FD-55 |
| ATT-146 | OBJ-27 | serie della sessione scelta | — | composition | composition | parts | 1 | past self | ✓ | PAT-106 (the cube); 49 sessions; types-left R4, his «yc» 29 Nov; counted on his 27 Nov export |
| ATT-148 | OBJ-03 | bevute del giorno | — | composition | composition | parts | 1 | — | ✓ | distill §273–§280 «each drink a tile»; 100; types-left R4, his «yc» 29 Nov; counted on his 27 Nov export |
| ATT-149 | OBJ-22 | confezioni (della marca scelta) | — | composition | composition | parts | 1 | — | ✓ | his §317; 91 formats; types-left R4, his «yc» 29 Nov; counted on his 27 Nov export |
| ATT-150 | OBJ-23 | confezioni (grandezza · prezzo · valore) | — | composition | composition | parts | 1 | — | ✓ | as ATT-149; types-left R4, his «yc» 29 Nov; counted on his 27 Nov export |
| ATT-151 | OBJ-23 | gruppo (del suo ingrediente) | — | presence | name | word | 0 | — | ◐ | as ATT-37, saved on the ingredient (Q-51 (a)); types-left R6, his «yc» 29 Nov; counted on his 27 Nov export |
| ATT-152 | OBJ-23 | di solito (g · per ruolo) | — | amount | name | word | 1 | — | ✓ | as ATT-117, PAT-107; types-left R6, his «yc» 29 Nov; counted on his 27 Nov export |
| ATT-153 | OBJ-25 | porzioni | — | amount | name | word | 1 | — | ✓ | as ATT-08; types-left R6, his «yc» 29 Nov; counted on his 27 Nov export |
| ATT-154 | OBJ-25 | ruolo · piatto · nota | — | category | name | word | 1 | — | ◐ | 19 · 12 · 1 of 27; types-left R6, his «yc» 29 Nov; counted on his 27 Nov export |
| ATT-155 | OBJ-02 | costo | — | amount | name | word | 1 | — | ◐ | FD-80; a number, as ATT-118 reads a price; types-left R6, his «yc» 29 Nov; counted on his 27 Nov export |
| ATT-156 | OBJ-22 | limiti per 100 (zuccheri · saturi · sale) | — | amount | reach | bar | 1 | band | ✓ | as ATT-07; his §217–§221; drawn as plain tiles until stop B (types-left R9, his «yc» 29 Nov; counted on his 27 Nov export) |
| ATT-157 | OBJ-23 | limiti per 100 (zuccheri · saturi · sale) | — | amount | reach | bar | 1 | band | ◐ | as ATT-156 (one row per object: the proposal's ATT-156 named two); types-left R9, his «yc» 29 Nov; counted on his 27 Nov export |
| ATT-158 | OBJ-04 | costo | — | amount | name | word | 1 | — | ◐ | FD-80; as ATT-155 (types-left R6, round 2: the cucinato on the door); 4 cucinati |
| ATT-159 | OBJ-09 | ora della lettura | — | time | rhythm | rail | 0 | — | ◐ | BD-40, MOD-65, ACT-19; 6/50 readings have an hour (his 27 Nov export); a reading from the dock is placed at its minute |
| ATT-160 | OBJ-09 | incremento dalla lettura prima | — | amount | name | word | 1 | — | ○ | his W-20 «mostrarli come incrementi», 29 Nov; MOD-65 `increments`; no day of his holds two readings yet (27 Nov export) |
| ATT-161 | OBJ-22 | parte edibile (%) | food.edible | amount | name | word | 1 | — | ○ | FD-09; his W-49 (2 Dec), Q-232 (a): weighed with what is not eaten; source USDA SR «refuse»; a number on its tile, changed where it is (as ATT-118, R8) |
| ATT-162 | OBJ-23 | parte edibile (%) | product.edible | amount | name | word | 1 | — | ○ | FD-09; as ATT-161, a brand's own over its food's (FD-01) |
| ATT-169 | OBJ-25 | ricette | — | composition | composition | parts | 1 | — | ○ | MOD-21, PAT-103; Q-565 (b), Q-646 (a): its ways as one row of chips, the first one included, each its name, kcal, voto and macro strip, open its price too; drawn once there is a second, none in the export of 22 Dec; replaces ATT-147 |
| ATT-170 | OBJ-66 | in tutto, da–a (kcal di un giorno non chiuso per intero) | — | amount | reach | cells | 1 | — | ✓ | BD-46; day_rough |
| ATT-171 | OBJ-22 | nome della dose | food.doseName | category | name | word | 1 | — | ○ | FD-64, as ATT-63; only an assunzione's; the old form's field, now a tile typed where it is (W-42, PAT-13) |
| ATT-172 | OBJ-22 | caffeina in una dose (mg) | — | amount | name | word | 1 | — | ○ | FD-65; only an assunzione's; kept per 100; its limit is read on the entry (ATT-64), here a number on its tile (as ATT-118, R8; W-42) |
| ATT-173 | OBJ-22 | creatina in una dose (g) | — | amount | name | word | 1 | — | ○ | as ATT-172 |
| ATT-174 | OBJ-29 | link alla mappa | route.mapsUrl | category | name | word | 1 | — | ○ | the old form's field, now a tile typed where it is; only a Google Maps link (W-42, PAT-13) |
| ATT-175 | OBJ-22 | tipo (pasto, ingrediente) | — | category | name | word | 1 | — | ○ | FD-92, W-56; only one that was a typed pasto, or is one: its type changed on its tile |
| ATT-176 | OBJ-22 | origine (vegetale, animale, misto) | food.origin | category | name | word | 1 | — | ○ | FD-94; a choice on its tile after «Gruppo», each with its words (PAT-13); 117 foods have it (his 20 Dec export); nothing else reads it |
| ATT-177 | OBJ-23 | origine (del suo ingrediente) | — | category | name | word | 1 | — | ○ | as ATT-176, saved on the ingredient (as ATT-151) |
