# lifeos — domain: food (Food)

Status: approved structure (ADR-0061); rules decided as cited.
Owns what is specific to food and drink: composition, food targets, bands, the meal score, micros,
caffeine and creatine, water, costs, food capture. Horizontal things are cited (PRD-, MOD-, PAT-).
IDs `FD-nn`. Sources: ledger IDs, phase 1 answers (`n04`, `c08`, `x06`: `audit-2026-11/needs.md`),
`v2/dossiers/*.md` §, `v2/engines.md`, ADRs. «Today» = audit of 6 Nov (`audit-2026-11/ledger-B.md`
+ spot checks in `src`).

## 1. Composition and value resolution
- **FD-01** Levels ingredient › brand › format (MOD-21 «levels»). Values resolve format › brand › ingredient,
  field by field, each with its provenance; meals, goals and scores use only the ingredient. One box holds the
  three (Q-134 (a), PAT-103): WHEN a pack is picked THEN its barcode, and the numbers and score its label
  changes, are shown, and a measure typed is saved on it where it differs from the brand's (Q-153 (a), Q-194 (a);
  `pack-label.ts`). [FOOD-17, HOME-02, ADR-0055, ADR-0060] — Today: built.
- **FD-02** A food with brands reads, field by field, its brands' mean weighted by his use (`brandMean`), its own value
  only where no brand holds the field; a line with no product reads that. [ADR-0068, Q-512 (a); over «no mean» (x06,
  c08)] — Today: built in the add and on view (`choices.ts`, `overBrands`; #567); not yet in the box (food-data §9 step 3).
  A saved meal with several ricette (MOD-21) reads the same mean (Q-567 (a)): voto, criteria, kcal, macros, micros and
  price, each ricetta weighted by its uses in 90 days, one never used counting once, one without the number left out;
  on read, never stored, the same in the Elenco and the add. — Today: built (`core/food/ways.ts` `waysMean`, `meanPortion`; web `meal-box.ts` `dishBox`; `ways.db.test.ts`).
- **FD-03** A barcode belongs to the format (GS1: new GTIN per net content); one that comes with no size stays on its marca. A format has its
  weight, and its name is that weight, a number and a unit, never a word (two things of one maker are two marche; a word stored before stays until its size is typed; W-201), and own values only where its label
  differs; no formats in meals (x06); a cooked version is a prep of the food's line (FD-96), never a brand (Q-294 (a)). [FOOD-48, objects §3–§4, ADR-0060, MOD-22] — Today: built.
- **FD-04** A food carries ~40 nutrients per 100 g/ml (MOD §8) plus: food group (~16 from EFSA FoodEx2 L1),
  DIAAS band (high ≥ 100, medium 75–99, low < 75; group default), leucine, fatty acids (SFA, MUFA, PUFA n-6,
  ALA, EPA+DHA, trans), free vs intrinsic sugars, whole/refined grain, GI when published, water, caffeine mg
  and creatine g per 100, NOVA (shown, never scored; picked among its four classes); each value with source and confidence (MOD-12).
  [FOOD-06, FOOD-08, FOOD-15, FOOD-24, kinds.md; FAO 2013, Atkinson 2021] — Today: partial (DIAAS as a
  high/medium/low stand-in; no GI, fibre types, origin).
- **FD-05** Two views of each macro: **kind** = the segments of its bar (protein by DIAAS band; carbs whole / refined /
  intrinsic sugars / free sugars; fat MUFA / PUFA n-6 / omega-3 / SFA / trans; fibre by type); **source** (food group,
  then the food) opens under the bar. No estimate: «tipo non noto». [FOOD-07, FOOD-28, FOOD-11] — Today: built.
- **FD-06** An empty field is unknown, never 0 (OFF's empty values too); unknowns are left out and named,
  never summed as 0. [FOOD-25, FOOD-41, PRD-22] — Today: built (a meal's box: «—»; some lines: «≥», Q-280, Q-282; where numbers are typed, each kind and micro with none is «—», typed there, W-56; a dish with a typed ricetta that lacks a number: «≥»; a day with a rough food of no kcal is «at least» for the energy).
- **FD-07** Snapshot specifics (MOD-11, ADR-0007): a food line copies the resolved values, compounds and `cents` (price per
  100 g/ml on the day eaten). Sodium = salt ÷ 2.5 (EU label rule). Its kinds, micros, compounds, water and group are read from its food on each view; WHEN a join would make it read another food THEN it keeps all it said, written on it (`est`, `food/kept-line.ts`; W-286). WHEN its food changes, or its marche differ, THEN, eaten, it keeps the values that would move, a macro's kinds together, or the share or group that moves them, and reads a missing one once it is filled in (`est.<field>`, `catalog/keep-past.ts`; Q-691 (a)); only planned, it reads its food until its tick. [FOOD-26, ranges §4, costs §4] — Today: built (#318).
- **FD-08** A value of an ingredient or a brand is never refused for how it sits with the others; a combination that
  cannot be is saved and marked **«da controllare»** with its reason, on the values it involves: sugars > carbs;
  saturi > fat; protein + carbs + fat + fibre + sale > 100 g per 100 g; kcal more than 15 % and 15 kcal off
  4·P + 4·C + 9·G + 2·F + 7·alcohol (Reg. 1169/2011 Annex XIV; certain; when that is ≥ 20 kcal; his data, 24 Nov: basil, lemon juice, capers were 6–10 kcal off);
  a vitamin or mineral above 10× its upper level (FD-40's UL) per 100 g. 0,5 g of
  label rounding is allowed on each sum. A macro's kinds from a source are no doubt: read as its shares (`macroKinds`; W-179). A kind typed by hand is grams, never a share: 2 g of pectine on 3 of fibre stay 2, the rest «tipo non noto», or shared among the kinds from a source (Q-689 (a), W-56); kinds typed that alone or summed are more than their macro are marked, naming both («pectine 9 g su 6 g di fibre»). A typed pasto and a rough food have no mark in their box: the save's toast says that one. NOVA and each value's own maximum stay hard limits (`checkFood`). | his §227
  (2), his pick §228 «Save, mark it», 21 Nov; Atwater factors (FAO 2003, fibre 2 kcal/g, Reg. 1169/2011 Annex XIV)
- **FD-09** Parte edibile: a food's or brand's share eaten of what he weighs, % with its source; values stay per 100 g eaten, a line's are × it (never price, NOVA). | Q-232 (a), `archive/2026-12-02-edible`
- **FD-96** **A line's preps, «come comprato → come mangiato»** (Q-303 (a), Q-332 (a); Z2; MOD-12, FD-09; round 2: Q-416 (a), Q-448 (a), Q-449 (a), Q-450 (a), Q-454 (a), Q-456 (a)). One per group, in his order: preparazione (FD-09's share) → cottura (boiled, in stewed, steamed, oven, pan, fried, grill) → conservazione (fridge, freezer) → reheated. «Lessato» is boiled and drained; «In umido» is cooked in its liquid, the liquid eaten (ragù, porridge, soup, risotto): minerals stay; no prep for the microwave — what decides is the water (with its liquid «In umido», with none «Al vapore»).
  **As bought.** What a food is when bought is a list of dry · frozen · già cooked (none = raw), his own over its name's guess; the chain starts from the cooked one first, then frozen, then dry. A prep can be off for one food (`stato.<key>.off`). No yield is typed per food (Q-454 (a)).
  WHEN a pick has a cottura on a food bought cooked, a conservazione with nothing cooked, or reheated with no conservazione THEN it is refused. A cottura is offered only where a source has a row for the group; it keeps each micro by the median of every source read for the group and the method (USDA R6, Bognár 2002, Lee 2018, Bureau 2015; one vote a source), its band their lowest and highest row or food, the sources named on the tile; WHEN a study measured the food itself (by the start of its name, fresh apart from frozen) THEN that food takes its factor; over both, the food's own `stato.<key>.<micro>`. Its water by CREA Tabella C. Keeping and warming are offered to every food with a group once it is cooked; WHEN no source has a row for its group THEN the prep changes no value («nessun dato») until he types his own factor. A conservazione moves a share of the starch to fibre («amido resistente», 2 kcal/g, EU 1169/2011), the group's or his own `stato.<key>.rs`; WHEN potatoes are kept, then warmed THEN «Scaldato» keeps 33 % of vitamin C and 87 % of folate (USDA R6 «boiled, stored, browned»). Numbers and sources: `core/food/states-factors.generated.ts`, generated by `LIFEOS/review/2026-12-11/stati-2/study/retention2.py`, never edited.
  A line's snapshot is as eaten after its preps, each a number of the line; one with none keeps the share only. FD-95 folded here (migration 0014). Shown by PAT-113. **A preset on a saved meal's own line** (Q-410 (a), W-146; `defaults.stati`, no column): WHEN the meal is put on a day, by a tap or the Piano, THEN each line starts as eaten after its preps, on the pack it names, else his usual one; that day's line is its own after (ADR-0007); the usual pick alone keeps nothing; one the chain no longer allows is written as weighed; a held meal's foods are set in that meal (MOD-23); the meal's values and voto read after them (`core/food/preset.ts`). Not built, by his word: a prep of his own (Q-460 (a)); a meal's cooked weight (Q-459 (a): with the ricette, W-159). [`archive/2026-12-04-stato`, `archive/2026-12-11-stati-2`] — Today: built (`core/food/states.ts` `PREPS`, `prepsFor`, `known`, `withOwn`, `measuredFor`, `BOUGHT`, `startOf`; tests `states.test.ts`, `states-combinations.test.ts`, `kinds.test.ts`).

## 2. Meals in time
- **FD-10** Role from the time when not chosen: lunch from 11:00, spuntino from 15:00, dinner from 18:30,
  else breakfast (day boundary 04:00, MOD-10); stored at save with source `auto` | `manual`; moving the
  bounds never rewrites the past; a meal moved to another hour takes the new hour's while its source is `auto`. A role is a name, not a container (MOD-60, PRD-24). [FOOD-23, FOOD-03,
  capture §4 §9.1, n04 (he chose a role 3 times in 55)] — Today: built.
- **FD-11** Meals sit on the timeline by time; meals of one role form a group only when neighbours (≤ 60 min
  apart, nothing between); a snack shows where its time is. [FOOD-35, capture §5] — Today: built
  (`features/day/meal-groups.ts`).
- **FD-12** Relation labels (MOD-60) carry their evidence hints: pre-workout carbs 0.5–1 g/kg 1–3 h before;
  post-workout protein 0.25–0.4 g/kg within 2 h; pre-sleep protein ≈ 0.4 g/kg; judged only through the
  score's «timing» part (FD-51). [FOOD-09, FOOD-34, c03, E5 «Slots»; ISSN 2017, Jäger
  doi:10.1186/s12970-017-0177-8] — Today: built (`food/moment.ts`).
- **FD-13** Never «colazione saltata» for an empty slot. Advice (MOD-52) only when the energy of a time band
  (a metric window, MOD-40) is under his usual for that band. [FOOD-34, FOOD-36, n04] — Today: not built (no
  band metric; the threshold is set by the change that builds it).

## 3. Targets of the day (goals, MOD-42)
- **FD-20** The day's food targets are Goals (MOD-42), dynamic: kcal = E(t) − deficit, never under the
  BMR (Mifflin–St Jeor) nor 1 200; E(t) and trend weight W from MOD-54. [E5, targets §5, PROD-45] — Today:
  built (three goals, `core/goals/food.ts`, read by `core/day/targets.ts` `dynamicTargets`; the 1 200 since 1 Jan 2027, a day's share too;
  «Rec»'s values copied by `drizzle/0008`, his numbers unchanged: 2211/167/61 on 19 Oct).
- **FD-21** Deficit from the weight goal's pace (% BW/week): lose 0.5–1.0, gain 0.10–0.25, recomposition 0.05–0.5 (never over
  500 kcal, Murphy & Koehler 2022), keep ±0.25; over 500 kcal a day, whatever the kind, Obiettivi says to expect to keep muscle, not to build it (same source, read as abstract; weak to fair; R-61); deficit = pace × W × ρ / 7; with no weight goal, the goal's own (Rec: 200 kcal).
  The day's gap is judged by that kind's range, the plan inside, never under the BMR; a goal changed in the week judges from its day,
  its kcal come on Monday (FD-23). [E5, v1 ADR-0045, targets §9.2, W-271; Helms 2014, Garthe 2011] — Today: built (`gapRange`).
- **FD-22** Protein = g/kg × W (Rec 2.2; band FD-31); fat = g/kg × W (Rec 0.8) and ≥ 20 % kcal and ≥ 0.6
  g/kg; carbs the rest; fibre 14 g/1 000 kcal, at least 25 g; limits as FD-31. Reference weight = W, the
  trend weight, confirmed by him 6 Nov (supersedes E5 «target weight» and ranges §8b «last 7 days' weigh-ins»). [E5, targets §5,
  FOOD-02] — Today: built (bands still read the 7-day weigh-ins; the least fat was 25 % of the kcal until 25 Dec).
- **FD-23** Estimated continuously, changed weekly: the week's targets are made on the first open of a day
  in it, from MOD-54 over the 56 days before its Monday, and kept 7 days; no «accetta»; «Ricalcola la
  settimana» remakes them. A day's own numbers are a Decision (MOD-44). The week's carry-over (±30 %, never
  under the BMR) is advice only. [targets §9.1 §9.3, v1 ADR-0047, MacroFactor help art. 222] — Today: built, the carry-over on no screen.
- **FD-24** No fixed day models (Rest, Run, Gym): no day types (MOD-32). A meal blocco's kcal and protein
  share is derived from the goal and only judges and advises (MOD-35); slot target = share × day targets.
  [x04, c04, E5 «Slots»] — Today: `slotTargets` written and tested, called by nothing (FD-55 judges a meal without it); old models in `templates` until phase 4.

## 4. Bands (MOD-41)
- **FD-30** Four levels: da evitare · pessimo · ok · ottimo. Score: 1 in ottimo; ok 1 → 0.5 to its far edge;
  pessimo 0.5 → 0; da evitare 0. Edges marked \* in FD-31 are the app's (1.5× and 2.5× the limit), said so
  in the «Perché?». A «≤» line is itself inside (400 mg of caffeine is ottimo); the day's own plan is never pessimo (R-61). [FOOD-02, ranges §5 §9.1] — Today: built (`engines/targets/ranges.ts`).
- **FD-31** Day bands (E = the day's kcal, W = FD-22). Today: built.

| Number | pessimo | ok | **ottimo** | ok | pessimo | da evitare | Source |
|---|---|---|---|---|---|---|---|
| kcal (T = the day's target) | < 0.9 T | 0.9–0.95 T | **0.95–1.05 T** | 1.05–1.1 T | > 1.1 T | > 1.25 T* | the app's edges (FD-30 «*»); his 15 Nov «la barra delle calorie dovrebbe colorarsi anche lei in base ai range»; `kcalRange` |
| protein g | < 0.83 W | 0.83–1.6 W | **1.6–2.2 W** (2.3–3.1 × lean mass), in whole grams as FD-22 plans them | > 2.2 W, its score lowest at 3.0 W; past it a tap says «l’utilità è poco dimostrata» | — | — | no harm seen in healthy adults (Devries 2018; against: Jhee 2020, observation; fair; not with kidney disease); EFSA 2012; Morton 2018 doi:10.1136/bjsports-2017-097608; Helms 2014 doi:10.1186/1550-2783-11-20 |
| fat g | < 15 % E | 15–20 % E | **20–35 % E** | 35–40 % E | > 40 % E | — | EFSA 2010 doi:10.2903/j.efsa.2010.1461 |
| carbs g | < 130 g*, never for what the app itself planned for the day | 130 g – 3 W (5 W with a session) | **3 W – 60 % E** (5 W, never past 45 % E, on a day with a sessione fatta or prevista: «yc» on Q-71 (a)) | 60–65 % E | > 65 % E | — | EFSA 2010 (130 g: the brain's need; as a line it is the app's); Thomas 2016 doi:10.1249/MSS.0000000000000852 (3–5 W is for performance); no less muscle under it at equal protein (Henselmans 2026, low certainty); «yc» 2 Jan 2027 |
| fibre g | < 10/1 000 E | 10–14/1 000 E | **≥ 14/1 000 E and ≥ 25** | > 60 g | — | — | EFSA 2010; IOM 2005; Reynolds 2019 |
| free sugars g | — | — | **< 5 % E** | 5–10 % E | > 10 % E | > 20 % E* | WHO 2015 |
| saturated g | — | — | **< 10 % E** | 10–12 % E | > 12 % E | — | WHO 2023 |
| trans g | — | — | **< 1 % E** | — | > 1 % E | — | WHO 2023 |
| salt g | — | — | **≤ 5** | 5–7.5* | > 7.5* | > 12.5* | WHO 2023; EFSA 2019 |
| caffeine mg/day | — | — | **≤ 400** | — | > 400 | > 600* | EFSA 2015 doi:10.2903/j.efsa.2015.4102 |
| inulin g | — | — | **≤ 10** | 10–20 | > 20 | — | Bonnema 2010 (26 people: weak) |
| FOS g | — | — | **≤ 5** | 5–10 | > 10 | — | Bonnema 2010 (26 people: weak) |
| alcohol g | — | — | **0** | up to the line: 24 men, 12 women and from 65, 0 under 18 | over the line | ≥ 60 | CREA 2018; WHO Europe 2023 |
| EPA+DHA mg, the week’s mean | — | < 250 | **≥ 250** | — | — | — | EFSA 2010 |

- **FD-33** Limits (salt, free sugars, saturated) are judged on the day and on the 7-day mean; the score uses
  the mean; the bar shows the week's mean as a tick. [ranges §5 §9.4, E5 «Week»] — Today: built.
- **FD-34** A day still going is judged on eaten + planned; an «at least» number is not called short before the day
  ends («giornata incompleta»). Fallbacks: no weight → protein 10–35 % E (EFSA/IOM); carbs' floor never past 45 % of
  E; salt without a sweat allowance (said on the bar). [ranges §7 §8b §9.3] — Today: built.
- **FD-35** A meal gets bands only where evidence is per meal: protein from 0.25 g/kg (0.25–0.4, ISSN 2017), leucine ≈
  2.5 g; the rest shows its share of the slot or day. [FOOD-02, ranges §5] — Today: partial (leucine not judged).
- **FD-36** Kinds judged: free sugars, SFA, trans, omega-3 ≥ 0.5 % E, omega-6 4–10 % E (EFSA 2010), inulin and FOS, each at its own line (a food’s inulin stored before R-61 may hold both, and stays as
  it is); the other kinds are shown, unjudged. No macro is judged by origin or absorption beyond DIAAS protein quality (x07). [ranges §8b, FOOD-30, n11] — Today: built.

## 5. Micros
- **FD-40** EFSA references by sex and age: pessimo < AR, ok AR–PRI (or < AI: an AI-only nutrient is never
  pessimo), ottimo PRI–UL, da evitare > UL only when the UL's scope is total intake (magnesium's is
  supplements); sodium 2 g upper aim; vitamin D «dal cibo; il sole non è contato», so shown and never counted
  among the day's «coperti» (Q-408 (a)). Sixteen micros (Q-486 (a)), E, K1, choline and zinc
  (at 900 mg of phytate a day) among them. [FOOD-02, FOOD-29, E5; IOM 2000 doi:10.17226/9956; EFSA DRV 2017, UL v11 2025] — Today: built (`micros.ts`; AR only for A, C, folate, Ca, Fe, Zn).
- **FD-41** Coverage (MOD-41, PRD-23): a micro is judged on a day only when the foods carrying a value for it make
  ≥ 80 % of the day's kcal, over a period when its judged days are ≥ 80 % of the logged (judged · logged · of shown);
  below, «non so»; the summary counts judged ones. [n11, FOOD-30, Q-620 (a)] — Today: the period's in `read/micros.ts`, drawn nowhere; Oggi judges any known value (not built).

## 6. The meal score (MOD-43)
- **FD-50** Scope: a meal (sum of its lines) or a food, on 100 kcal of it (food page, Library sort «Voto»). No score
  under 5 kcal («senza voto»: a coffee), for herbs and spices, for an intake, or without density (limits alone never
  make a good score). [FOOD-01, FOOD-03, meal-score §8] — Today: built (`core/food/score.ts`).
- **FD-51** Parts with fixed weights (adjustable: not now, x10). \* = the app's own numbers (FD-30), no source sets
  them: the voto says «dell'app*» (W-162; `registry.ts` `own`). [FOOD-01, meal-score §8 §9] — Today: built.
  **«Prima di una sessione»** (MOD-43's moment; Q-181 (a), Q-484 (a)): a session, done or planned, starts 0–90 minutes after
  the meal: carbs quality = 1 − its own score, satiety = 1 − its fibre half (protein not counted against), density weighs
  half. [ISSN 2017; Burdon 2017: no clear benefit of low GI, so never lowers] — Today: built (`moment.ts`).

| Part | Weight | 0 → 1 | Source |
|---|---|---|---|
| density | 30 | NR = mean share of daily reference per 100 kcal over the present nutrients (protein × quality 1 / 0.8 / 0.6, unknown 0.7; fibre, K, Ca, Fe, Mg, A, C, D, folate, omega-3), each ≤ 100 %; part = min(1, NR ÷ (4 × 100 / day kcal)); needs ≥ 6 of 11 | NRF9.3, Drewnowski 2009; the «4 ×» \* |
| limits | 20 (locked) | each of free sugars, sodium, SFA, trans vs the WHO daily limit shared by the meal's kcal (≥ 10 % of the day's limit): 1 at it, 0 at twice; the worst decides | WHO 2015/2023 |
| value | 10 | the density nutrients' shares of the day per €: 1 at the best fifth (80th percentile) of his own priced foods (Q-55 (a)), as the day's week keeps it (ADR-0068); priced lines ≥ 80 % of kcal | his usual: sources only rank foods (Drewnowski 2010 doi:10.3945/ajcn.2010.29300), none gives a line |
| portion | 14 | FD-55: kcal and the four macros against the meal's share of the day's ranges (model `food` v3; replaces «fit» 10 and «timing» 4, «yc» on Q-69 (a), 28 Nov) | the goal; ISSN 2017 |
| carbs quality | 8 | mean of whole/intrinsic share (≤ 30 % → 0, ≥ 75 % → 1) and carbs per g fibre (≥ 25 → 0, ≤ 10 → 1); from 5 g carbs | Liu 2023 (10:1 marks a whole-grain food); the edges \* |
| fat quality | 7 | unsaturated ÷ saturated (≤ 0.5 → 0, ≥ 2 → 1); from 3 g fat | AHA 2017 (the direction); the ratio \* |
| satiety | 7 | mean of protein (1 → 0, 6 g → 1) and fibre (0.3 → 0, 2 g → 1) per 100 kcal. Beside it, never counted (Q-700 (a)): **«ti tiene di più»**, a line of a pasto's open voto on Oggi, when its grams eaten per 100 kcal (after peel and cottura; a drink with no energy 0; a part of unknown weight: silent) are over 1.2 × the median of the user's pasti done that day or the 13 before, same ruolo, kcal within 15 %, three at least \*; why: more water, more fibre (by 0.1 g per 100 kcal \*), else its weight; not before a session (`keeps-longer.ts`) | Holt 1995 (the direction); the edges \* |
| variety | 4 | food groups with ≥ 10 % of kcal: 1 → 0.25, 2 → 0.6, 3 → 0.85, 4+ → 1; one-food meal: none | \* |

- **FD-52** A nutrient counts in a part only when the foods carrying it make ≥ 80 % of the meal's kcal; a
  part left out is named («senza: valore, porzione»). [meal-score §8, MOD-43] — Today: built.
- **FD-53** The composer shows «come sarà» and ranks «Pasti adatti» by score; the proposal engine (MOD-51)
  reads the same. [FOOD-01, FOOD-14] — Today: built in the composer.
- **FD-54** The day score's food parts: «obiettivi del giorno» (40) = the mean of each macro's and limit's
  band score with the micros as one item (FD-41 applies); «distribuzione proteine» (15) = eaten meals with
  ≥ 0.3 g/kg protein (25 g without a weight), three or more full, none with fewer than two meals (Areta
  2013); while the day goes its planned meals count too (FD-34, Q-482 (a)), a skipped one never. [ranges §5, meal-score §9 «DAY v2», FOOD-10] — Today: built (micros' coverage as FD-41 not).
- **FD-55** **«Porzione»: a meal's ranges in its day** (MOD-64; his §369, §371; Q-69…Q-71, Q-73, Q-74 (a), 28 Nov).
  A ruolo's meals of a day are one part, on the screen too: a meal's macro chevrons are its ruolo's. Share u =
  the median of the ruolo's share of the day's kcal over his last 8 days with it (≥ 1 200 kcal eaten; from 3,
  else 1 ÷ the day's ruoli). Centre c = T (FD-20; the week's, BD-31) − the day's other meals (done and
  planned, before and after; on a day still going, shared by u with the ruoli still to come), kept within
  0,75–1,5 × u × T, ≤ 0,2 × T in the 2 h before bed. Ranges: kcal ottimo ±15 % of c, ok ±40 %; each macro
  FD-31's zones × c ÷ T, protein and fibre the lower zones only; floors: protein 0,25 g/kg unless a spuntino,
  0,3 within 2 h after a session, carbs 0,5–1 g/kg 1–3 h before one (fatta or prevista). So FD-12's hints
  and FD-35's ranges are judged here, FD-24's slot share no more. Criterion = the mean zone score (FD-30) of kcal
  and the four macros; limiti and micro keep the meal's own kcal share. The numbers are the app's (FD-30 «*»);
  his usual share stays (Q-632 (a)): no source shares a day among meals (NNR 2023), and «Porzione» says so. —
  Today: built (`core/food/portion*.ts`, `FLOOR`; Today's score; `mealL0`); a meal's kcal verdict and its share of the spend (Q-72 (a)) wait for the band on top (W-17).

## 7. Caffeine, creatine and intakes
- **FD-60** A dose is the compound on the line (mg caffeine, g creatine per 100 × grams), never a name; a line with no
  time counts at noon; the day reads the 60 days before it. [FOOD-18, FOOD-21, compounds §4] — Today: built.
- **FD-61** Caffeine left(t) = Σ dose × ½^(h / 5 h). Bedtime = that evening's sleep, else the median of his
  last 14 nights, else 23:30 said «di solito». A personal half-life 3/5/7 h waits for BODY-11. [FOOD-40,
  compounds §5; EFSA 2015] — Today: built.
- **FD-62** Caffeine judged: day ≤ 400 mg (FD-31), one dose ≤ 200 mg; at bedtime < 50 mg ottimo, 50–100 ok, > 100 pessimo; last coffee = bedtime − 9 h (a dose > 150 mg: − 13 h). The pill shows only
  when one of these is off; the coffee's mg always. [FOOD-40, compounds §5 §9; Gardiner 2023 doi:10.1016/j.smrv.2023.101764; Drake 2013 doi:10.5664/jcsm.3170] — Today: built.
- **FD-63** Creatine stores: S_t = min(1, S_{t−1}(1 − k) + r × dose_t ÷ E_max), E_max = 0.35 g/kg × W (else
  last weigh-in, else 75 kg), k = 0.06/day, r = 0.5, S_0 = 0; shown daily once ever logged («scorte ≈ 83 % ·
  in calo da 3 giorni»), and on a session. Supersedes «days ≥ 3 g of 28» (FOOD-02, FOOD-18, ranges §5).
  [FOOD-40, compounds §5; Hultman 1996 doi:10.1152/jappl.1996.81.1.232; Kreider 2017
  doi:10.1186/s12970-017-0173-z] — Today: built; water note on early weigh-ins not built.
- **FD-64** *(Z5; OBJ-02, OBJ-22, ATT-13, ATT-63)* **An intake is a food taken at its dose** (Q-132 (a), Q-145 (a); his W-27 «spero non siano pasti registrati… ripensato da capo»): one food at an
  hour, no role, no score, no energy strip, no kcal on its row, judged by what it carries (FD-62, FD-63, FD-65); water keeps its type (FD-73). A food is taken by doses when it bears the mark «presa a
  dosi»: his yes or no, else proposed on when it carries a compound of FD-65 — never by its kcal, nor by a «Di solito» alone. Its dose is its «Di solito» (PAT-107), else the last amount used, with the
  dose's name when it has one. One tap logs dose × 1; counted in nutrients, compounds and fluids; inside a meal it stays a line. It has its compound's line on the day, «presa · non presa» and an
  optional daily goal (ATT-13, ATT-14, ATT-63, ATT-64); the Library lists it, «Assunzioni», in the food's box; no saved meal stands for it (over «yc» q2, 20 Nov). [FOOD-03, FOOD-05, FOOD-44] — Today:
  built (`core/food/intake.ts`, its test); the mark is set only on the old form (`/aggiungi/assunzione`): no tile on the food's box.
- **FD-65** **Composti**, a group beside Vitamine e Minerali, per 100 with its source, shown only where present: caffeine (mg), creatine (g), taurine (mg); another (beta-alanine, L-carnitine,
  glucuronolactone) joins only when a food of his carries it (PRD-02). Each is judged like a limit (FD-33): caffeine FD-62, creatine FD-63, taurine ≤ 3 g a day (the observed safe level, Shao &
  Hathcock 2008, Regul. Toxicol. Pharmacol. 50(3):376–399; EFSA 2009 doi:10.2903/j.efsa.2009.935). **Alcohol** (g; R-61, the user's «yc» of 2 Jan 2027): a unit is 12 g; the line of low risk is 2 units
  a day for men, 1 for women and from 65 years (CREA 2018), said «rischio basso, non nullo». 0 is best (no threshold for cancer, WHO Europe 2023: strong; on all deaths: disputed). It never earns
  points, and its line is never called «consigliato»: up to the line it has no grade, past it one that only lowers the day's. In a cooked dish it is not known (it boils off). **EPA+DHA** (mg): 250 a day, judged on the week's mean (EFSA 2010),
  beside ALA's 0.5 % of energy on `fat_n3`; where some food eaten does not say it, the mean is a floor and only «met» is judged. A food's own box asks a drink its alcohol, a fish or a food with
  omega-3 its EPA+DHA. Any compound taken by doses (caffeine, creatine, taurine) proposes an intake (FD-64); alcohol and EPA+DHA do not. [his «yc» on Q-30 (1)–(3), 24 Nov; proposal §246] — Today:
  built (`core/food/compounds.ts`, `features/day/nutrients.ts`); the barcode fills taurine.

## 8. Water
- **FD-70** Need = EFSA AI of total water, drinks and food (2.5 l men, 2.0 women) + sweat per session: 0.7 l/h with no intensity said (weights;
  PMID 4030189), else 0.5 / 1.0 / 1.5, + 0.05 l/h per °C apparent over 20 (0.5–2 l/h) + 0.05 l per °C of the day's highest apparent over 25.
  Advice with its reason (MOD-52). [E10; EFSA 2010; ACSM 2007] — Today: partial (`engines/hydration`): both heat terms wait for the weather (W-72).
- **FD-71** Intake = drinks + the food's water (grams × its water after its preps), one sum against the whole need; a food with no value is said, never 0. Food counts at least 20 % of the base by the
  hours awake (EFSA: 20–30 %; «circa») and at most what leaves **1.5 l to drink** (DGE «rund 1,5 Liter jeden Tag», a guide value). Habitual caffeine is fluid (Killer 2014). Weighed round a session:
  1.25–1.5 × the loss, only with another soon (NATA 2017). [E10] — Today: partial (`core/food/water.ts`): no place for the weighing (W-72).
- **FD-72** Water score (`water` v2): vs expected now 71 (drunk and in the food, against the need over the waking hours), spread 29 (doses ≤ 0,5 l,
  ≤ 0,3 l in the 2 h before bed: «dell'app*», W-162); none for the sweat drunk back in 2 h (NATA 2017: that fits two sessions a day). [E7] —
  Today: built, one function for the server and the device (`packages/app`); open, two numbers, drunk and food («≥» with a value missing), the rest at its «?».
- **FD-73** Water keeps its own type (ml), shown as an intake (same row and door, +250 / +500). [objects §9.5] — Today: built.
- **FD-74** A dish weighed once cooked: a ricetta takes one optional «Peso cotto», typed on a tile at the right of its name while its box is open, the grams of all its lines make (one «× 1»), held with what they weighed as they went in. Its voce copies both
  (ADR-0007): weighed again, no voce moves. On the day the grams on the plate stand in the place of the «× n», still what is stored (grams ÷ weight). Its water = its foods' raw water less the weight
  lost, never under 0, in place of the cotture's yields, never both. Lines changed since: the same share lost, its tile «cambiata». Refused: under its macros, over 50 kg; marked «da controllare»: past
  what any cottura does (CREA, 46–247 %). None for a dish holding a typed pasto. [W-159, Q-699 (a)] — Today: built (`core/food/dish-weight.ts`).

## 9. Costs
- **FD-80** Three numbers never mixed: **cost** of what is eaten (Food, always «≈»), **speso** (Money movements, exact), value at home (not now, x03).
  The score and the cost sit side by side, never merged (Rao 2013 doi:10.1136/bmjopen-2013-004277). [HOME-14, costs §1 §3] — Today: built for the
  cost.
- **FD-81** Price per kg: a format's = cents ÷ package size of its latest observation per shop up to the
  day (cheapest shop); a brand's = median of its formats; an ingredient line with no product = FD-02's product.
  Observations come from «Aggiorna prezzo» and purchases (the pantry survives only as this, x03); a price
  older than 180 days counts, said «prezzo di <mese>». [ADR-0055, MOD-22, costs §5 §9.4] — Today: partial
  (food = median of all its formats, same while ≤ 1 product; writing observations, 180-day words not built).
- **FD-82** Line cost = its own grams × its snapshot `cents` (never a price per gram reused on another
  quantity: the 16 Oct bug); entry = Σ lines × servings, or the entry's own price when eaten out (0 allowed,
  «offerto»); day = Σ done entries, planned apart («ancora da mangiare ≈ … · a fine giornata ≈ …»); week/month
  = Σ days, per day ÷ days with food. [HOME-14, costs §5 §7] — Today: partial (line, entry, day built #318;
  eaten-out price, week and month not).
- **FD-83** Coverage = kcal on priced lines ÷ kcal; a total shows only at ≥ 80 %, else «≈ 4,80 € · 2 senza
  prezzo»; water with no price costs 0 and is not missing; rounded to 0,10 € on totals, 0,01 € on a line.
  Shown in the open meal and in «Il giorno», never on the closed row nor in Body. [costs §5 §6 §9.1 §9.3,
  UI-52] — Today: built.
  In a meal's box it is one € tile: tapped, each ingredient's cost opens under it, or fills its row's tile where
  «Ingredienti» is open (Q-237 (a), Q-469 (S)); a saved meal by today's prices, one on the day by its snapshot.
- **FD-84** Value = cost per 1 000 kcal and per 100 g protein; Library sorts «Costo» (per 100 g) and
  «Valore»; Food · Progress «Costo» with «Speso in alimentari» on its own line. [costs §6, UI-09, KEEP-12;
  Carlson & Frazão 2012, USDA ERS EIB-96] — Today: not built.

## 10. Capture specifics (PAT-60…64)
- **FD-90** Barcode: his formats → Open Food Facts → new. A known code opens its food; an unknown one asks
  «È una marca di un tuo ingrediente?» → brand or format under it, else a new ingredient › brand › format. OFF
  fills every value it has (label, micros, caffeine, package size) and the brand, editable; «non trovato su
  OFF» ≠ «OFF non risponde». [FOOD-43, FOOD-48, HOME-03, objects §6] — Today: built.
- **FD-91** A label without a barcode is typed field by field (confidence 0.9, MOD-12); no photo or receipt reading
  (PRD-27, c10, x01). [HOME-06, FOOD-39] — Today: built.
- **FD-92** Estimate: a meal's totals, its weight if known, with every label field (kcal, protein, carbs, sugars, fat, saturated,
  fibre, salt) and servings, confidence 0.6, one 100 g line, optional «Quanto hai pagato?»; an unknown thing
  becomes an estimate at once (PAT-60, MOD-14). [FOOD-22, FOOD-32, FOOD-41, n01] — Today: partial (a name in the add; its
  numbers and price typed in its box, faint until then, its micros one line «+ micro» until one is known, W-56, PAT-103; no source or range yet). **A food added takes its place:** the typed numbers are set aside on the entry, counted nowhere, a dim tile under «Ingredienti» that puts them back; the last food out brings them back alone. **A name does not bind** (the user's 25 Dec): named as a kept pasto it stays on its day; «Nell'Elenco» draws that pasto with this as one more ricetta, made by the tick, left by the cross (W-56, W-159). **«Tipo»** on a kept one with its weight and its macros: pasto or ingrediente, there and back, no day moved (W-56; `food/turn.ts`).
- **FD-93** «× porzioni» multiplies every line (PAT-31); editing a logged meal's lines is a local copy marked as changed
  (MOD-11); composer search most eaten first with the last quantity (MOD-51); saved meals point at ingredients with an
  optional preferred product; an entry keeps the product and format used. [FOOD-20, FOOD-27, FOOD-31, FOOD-47,
  ADR-0055] — Today: built.
- **FD-94** v1's meal ratings, tags and food origin are kept as data (`rating:<factor>`, `tags`, `origin`), never deleted; the first two back in phase 4 as generic fields, no screen of their own. **The origin** is a tile «Origine» after «Gruppo» on every ingrediente: vegetale, animale, misto, «—» when not known, each with its words, picked as the group is (PAT-13; the user's 26 Dec). It is the food's, so a marca's box shows and changes its food's. WHEN it changes THEN nothing else moves: no voto, no drawing, no number reads it. Fibre tolerance by habit: not now. [FOOD-11, FOOD-14, FOOD-24; 6 Nov] — Today: the origin built (`nature-facts.ts`); ratings and tags imported, no UI.

## 11. Not now (his answers, 6 Nov; product.md §4)
The list is product.md §4's (x01, x02, x03, x07, x09, c10); food's own: formats inside meals (x06; the mean
across brands is FD-02's since ADR-0068) · adjustable score weights «Come valutiamo» (x10).
