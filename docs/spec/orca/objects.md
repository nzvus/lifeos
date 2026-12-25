# orca — objects (schema: README.md; rows from round 1, ADR-0064; counts on his 27 Nov export)

| ID | Name | What it is | Form | Class | Key | Status | Source |
|---|---|---|---|---|---|---|---|
| OBJ-01 | pasto | a meal eaten or planned, with a role and its lines | entry | intake | meal | ✓ | FD-10, MOD-10; 362 in his data |
| OBJ-02 | assunzione | a food taken at its dose: one line, no role, no score | entry | intake | intake | ✓ | FD-60, FD-50, FD-64, Q-132 (a); 95 |
| OBJ-03 | acqua | a drink of water, in ml | entry | intake | water | ✓ | FD-70…73; 100 |
| OBJ-04 | cucinato | a batch cooked, in portions | entry | exchange | batch | ◐ | builtins.ts; no spec ID; 4; put away (Q-85 (a), 29 Nov) |
| OBJ-05 | sessione | a gym visit, made of its exercises | entry | activity | session | ✓ | TR-01; 49 |
| OBJ-06 | esercizio della sessione | one exercise inside a session, with its set | part | activity | session_exercise | ✓ | TR-01, TR-05; 352 |
| OBJ-07 | serie | reps, load, RIR, warm-up, side, time | part | activity | — | ✓ | TR-01, TR-04; 1125 |
| OBJ-08 | tragitto | a trip along a route | entry | activity | trip | ✓ | BD-43; 7 |
| OBJ-09 | passi | a reading of the phone's step count at an hour; the last of the day is its total | entry | activity | steps | ✓ | BD-40…44, MOD-65; 50 |
| OBJ-10 | pesata | a weighing, with its conditions | entry | measurement | weigh_in | ✓ | BD-01…06; 38 |
| OBJ-11 | misure | body measures alone | entry | measurement | measurements | ◐ | BD-70; 0 (they ride on weigh-in) |
| OBJ-12 | sonno | a night, bed → wake, from its pieces | entry | state | sleep | ✓ | BD-50…57; 47 |
| OBJ-13 | riposo | a nap | entry | state | nap | ◐ | BD-54; 0 |
| OBJ-14 | come stai | mood, energy, stress at an instant | entry | measurement | checkin | ✓ | DT-51; 19 |
| OBJ-15 | diario | a note | entry | note | journal | ◐ | builtins.ts; 2 |
| OBJ-16 | attività | a span of work, study, leisure… | entry | activity | activity | ◐ | builtins.ts; 0; put away (Q-85 (a), 29 Nov) |
| OBJ-17 | lettura | a reading span of a libro | entry | activity | reading | ◐ | builtins.ts; 0; put away (Q-85 (a), 29 Nov) |
| OBJ-18 | faccenda | a chore done | entry | activity | chore | ◐ | builtins.ts; 0; put away (Q-85 (a), 29 Nov) |
| OBJ-19 | uscita · entrata | money out or in, named by its sign | entry | exchange | movement | ◐ | DT-50, his «yc» q5 20 Nov; 2; put away (Q-85 (a), 29 Nov) |
| OBJ-20 | spesa | what a shopping trip brought in | entry | exchange | purchase | ◐ | MOD-22, product.md §4; 0; put away (Q-85 (a), 29 Nov) |
| OBJ-21 | scorta | a count of what is at home | entry | exchange | stock_count | ◐ | product.md §4; 0; put away (Q-85 (a), 29 Nov) |
| OBJ-22 | ingrediente | a food, its nutrients per 100 | object | intake | food | ✓ | FD-01…07; 148 |
| OBJ-23 | marca | a brand of an ingredient | object | intake | product | ✓ | FD-01, FD-02, his «yc» q3 20 Nov; 92 |
| OBJ-24 | confezione | a package of a brand: size, price, €/kg, barcode | object | intake | format | ✓ | FD-01, FD-03, Q-144 (a); 91 |
| OBJ-25 | pasto salvato | a meal kept to log again: made in one or more ricette (OBJ-88), able to hold others as lines (MOD-23) | object | intake | recipe | ✓ | MOD-20, FD-53; 27 |
| OBJ-26 | assunzione salvata | a food marked «presa a dosi»: a mark on OBJ-22, no saved meal and no row of its own | object | intake | intake_item | ◐ | FD-64, Q-132 (a), Q-145 (a) |
| OBJ-27 | esercizio | a gym movement, with its facts and variants | object | activity | exercise | ✓ | TR-01…37, proposal §62; 70 |
| OBJ-28 | scheda | the exercises of a session, a model | object | activity | routine | ✓ | product.md §3; 9 |
| OBJ-29 | percorso | a named route to repeat a trip — its box in the Library: shut, its name and its uses (ATT-113); open, way · km · duration · a feet as tiles changed in place (PAT-13), one actions row with its map; made on the old page until step 5 (his W-26) | object | activity | route | ✓ | BD-43, his «yc» q4 20 Nov; 5 |
| OBJ-30 | ritmo | what repeats: an entry due, a time to hit, an amount to reach (stored as a blocco) | object | — | block | ◐ | product.md §3, target.md §6, MOD-30; 3 |
| OBJ-31 | ciclo | blocks that advance step by step | object | — | cycle | ✓ | MOD-31, PL-30…33; 6 |
| OBJ-32 | giornata tipo | a step of a cycle with its lines (rest = none) | part | — | — | ✓ | PL-30, delta MOD-30…32; 34 steps |
| OBJ-33 | tracker | a type of his own, ≤ 6 fields | object | — | tracker | ◐ | MOD-01, DT-52; 0; put away (Q-85 (a), 29 Nov) |
| OBJ-34 | categoria di spesa | a money category, nested | object | exchange | money_category | ✓ | DT-50; 51; put away (Q-85 (a), 29 Nov) |
| OBJ-35 | libro | what a lettura reads | object | activity | book | ○ | builtins.ts (ref only); 0; put away (Q-85 (a), 29 Nov) |
| OBJ-36 | progetto | what an attività is for | object | activity | project | ○ | builtins.ts (ref only); 0; put away (Q-85 (a), 29 Nov) |
| OBJ-37 | etichetta | a tag on an ingredient: shop, frozen, lactose-free | object | — | — | ◐ | FD-94; 6, on 51 ingredients |
| OBJ-38 | prezzo | a price seen: format, shop, day, cents | part | exchange | — | ✓ | MOD-22, FD-81; 65 |
| OBJ-39 | riga | an ingredient with a quantity, inside a meal, intake, saved meal or day plan | part | intake | — | ✓ | MOD-11, FD-07; 1938 |
| OBJ-40 | nutriente | kcal, a macro and its kinds, a limit, a micro | part | intake | — | ✓ | FD-04, FD-05, FD-40 |
| OBJ-41 | voto | a 0–100 judgement from its criteria | signal | — | — | ✓ | MOD-43, PAT-52, VIS-43 |
| OBJ-42 | criterio | one part of a score: a measure, its band, a weight | part | — | — | ✓ | MOD-43, FD-51, TR-50 |
| OBJ-43 | energia | expenditure learnt, with the day's pieces | signal | — | — | ✓ | MOD-54, BD-20…24 |
| OBJ-44 | trend del peso | the weight line without water | signal | — | weight_trend | ✓ | BD-01; parts declared Q-541 (a) |
| OBJ-45 | progresso | an exercise against its past: e1RM, trend | signal | — | — | ◐ | MOD-50, TR-20…24 |
| OBJ-46 | caffeina rimasta | caffeine left, halving every 5 h | signal | — | caffeine_left | ◐ | FD-61, FD-62 |
| OBJ-47 | scorte di creatina | creatine stores, 0–100 % | signal | — | creatine_stores | ✓ | FD-63 |
| OBJ-48 | movimento | in moto · fermo · non so through the day, from sessions, trips and the steps between two readings | signal | — | motion | ◐ | MOD-65, BD-45, reframe §12, his W-20 |
| OBJ-49 | meteo | the weather of his city, live | signal | context | weather | ✓ | BD-61, VIS-75 |
| OBJ-50 | luce del giorno | sun and moon, the sky bands | signal | context | daylight | ✓ | VIS-61 |
| OBJ-51 | volume per muscolo | working set per muscle per week | signal | — | — | ✓ | TR-25 |
| OBJ-52 | costo | the € of a line, a meal, a day | signal | — | — | ✓ | FD-80…84 |
| OBJ-53 | serie di giorni | consecutive days meeting a target | signal | — | — | ◐ | DT-13, bars-study §19.1 |
| OBJ-54 | aderenza | planned done out of planned | signal | — | — | ◐ | PL-21, DT-02 |
| OBJ-55 | copertura | how much of a window has data; «non so» below it | signal | — | — | ◐ | MOD-41, PRD-23, FD-41 |
| OBJ-56 | consiglio | a fix when off band or pace: a tile on the thing, one tap; its reason in «Perché?», never a sentence (VIS-111 wins, his 27 Nov §357) | signal | — | — | ◐ | MOD-52, PRD-25 |
| OBJ-57 | contesto | one line beside an entry: «a digiuno», «pre-allenamento» | signal | — | — | ✓ | MOD-53, PAT-33 |
| OBJ-58 | obiettivo | a measure, a window, a bound or a date to reach | reference | — | — | ✓ | MOD-42; 9 |
| OBJ-59 | target del giorno | kcal and grams for the day, fixed per week | reference | — | — | ✓ | FD-20…24, BD-30 |
| OBJ-60 | fascia | a range with its source: da evitare · pessimo · ok · ottimo | reference | — | — | ✓ | FD-30, FD-31, VIS-52 |
| OBJ-61 | media della settimana | the 7-day mean a day is read against | reference | — | — | ✓ | FD-33, FD-36 |
| OBJ-62 | l'ultima volta | the past self: same exercise, position, hour | reference | — | — | ◐ | MOD-50, TR-20 |
| OBJ-63 | record | the best ever of an exercise | reference | — | — | ◐ | TR-23 |
| OBJ-64 | decisione | what formulas must not rewrite: a closed day, a frozen target, a skip | reference | — | — | ✓ | MOD-44; 61 |
| OBJ-65 | impostazioni | his body, day boundary, meal times, slack, past planned | object | — | — | ✓ | DT-01, reframe §11; 1 |
| OBJ-66 | giorno | the logical day, 04:00 to 04:00, closed or open | frame | — | — | ✓ | DT-01, MOD-56; 59 days |
| OBJ-67 | parte del giorno | morning · afternoon · evening · night | frame | — | — | ✓ | VIS-61, MOD-60 |
| OBJ-68 | periodo | a week, a month, 7 · 30 · 90 days | frame | — | — | ✓ | DT-03, PAT-54, MOD-56 |
| OBJ-69 | il tempo | one timeline: window and position are actions | place | — | — | ○ | reframe §3, §14 |
| OBJ-70 | le cose | the catalog at frame own | place | — | — | ○ | reframe §3 |
| OBJ-71 | Oggi | time, now, a day | place | — | — | ✓ | ADR-0063, design.md (current) |
| OBJ-72 | Piano | time, the future (the rail's right side) | place | — | — | ◐ | PAT-97, reframe §14 |
| OBJ-73 | Elenco | things | place | — | — | ✓ | ADR-0063, design.md (current) |
| OBJ-74 | Andamento | time, a week or more | place | — | — | ◐ | ADR-0063, reframe §3 |
| OBJ-75 | Obiettivi | time with the goals | place | — | — | ◐ | ADR-0063, reframe §3 |
| OBJ-76 | Come valutiamo | a score opened all the way | place | — | — | ✓ | PAT-51, design.md (current) |
| OBJ-77 | Palestra | a session live: the whole screen in three parts — over, the session's advancement and the way out; the ground, the session's own Box (cube with the lit set ringed, chips, score, the lowest criterion's tile); under, fixed, the lit set's step tiles and the key that is the clock; no form | place | — | — | ◐ | PAT-63; Q-101 (a), his «yc» 29 Nov; his words of 29–30 Nov (gym proposal §9–§18), Q-119 (a) |
| OBJ-78 | Aggiungi | ⊕ and its page | place | — | — | ✗ | his 20 Nov, proposal §112–§113 |
| OBJ-79 | voce (ogni voce) | what every entry has, whatever its type: prep, note, estimate, origine, context; drawn by the shared Box head | entry | — | — | ◐ | his «yc» 27 Nov, proposal §357 |
| OBJ-80 | kcal mangiate | what he ate so far, hour by hour, with the macros, limits, micros and cost of the same lines | signal | — | kcal_eaten | ◐ | MOD-65; count-of-day `tables.md` §3; 349 of 360 meals placed; parts declared (meal, intake; «pasti» the meals), no lane yet, Q-541 (a) |
| OBJ-81 | acqua del giorno | what he drank so far, and the water in the food, against the need by this hour | signal | — | water_day | ◐ | MOD-65, FD-72 (its own formula today); 97 of 100 placed; parts declared Q-541 (a) |
| OBJ-82 | bilancio | kcal mangiate less kcal spese, hour by hour | signal | — | — | ○ | MOD-65, W-14, ATT-131 |
| OBJ-83 | passi | the day's steps, by reading | signal | — | steps_day | ◐ | MOD-65, BD-40; parts declared, no lane yet, Q-541 (a) |
| OBJ-84 | allenamento | the sessions he trained | signal | — | sessions_done | ◐ | MOD-65, TR-01; parts declared, no lane yet, Q-541 (a) |
| OBJ-85 | sonno della notte | tonight's sleep: a state that starts from 18:00 | signal | — | night_sleep | ◐ | MOD-65, MOD-57; parts declared, no lane yet, Q-541 (a) |
| OBJ-86 | scorta del cibo | what he has of a food: a purchase brings some in, a count (OBJ-21) sets it | signal | — | food_stock | ◐ | MOD-65; the pantry put away (PROD-40); parts declared, no lane, Q-542 (a) |
| OBJ-87 | attesa | how long a page load, a move or a tap made him wait, timed on his phone: the app's own record, kept for the floors | entry | measurement | — | ✓ | DT-64, ADR-0067; Q-552 (a), his 15 Dec (the name Claude's, «attesa», unless he gives one) |
| OBJ-88 | ricetta | one way of making a saved meal: its own name, its own whole lines | object | intake | recipe_way | ◐ | MOD-21; Q-565 (b), Q-566 (a) (18 Dec); the dish's own row is its first way; made, renamed and binned from the dish's box, out of another pasto or a voce (PAT-103, R1 of 25 Dec) |
| OBJ-89 | vitals | the body's day as the band measured it: heart rate, stress, blood oxygen; one a day, never typed | entry | measurement | vitals | ○ | W-233, BD-44, Q-624 (a); the reader and its verb built (`core/band`), nothing calls it yet, on no screen; «parametri vitali», Q-658 (a) |
