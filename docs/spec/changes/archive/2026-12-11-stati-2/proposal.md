# Change 2026-12-11-stati-2 — the stati, round 2 (macro session 3)

**Status:** **closed 11 Dec** — Q-459 (a), Q-460 (a) by his «yc»; the delta merged into PAT-113, MOD-23, FD-96. Before that: slices 1 and 2 built (the pasto's keeping row gone; D1: an archived genitore is let go, Q-447 (a)); the study done 11 Dec («The study» below); Q-448 (a), Q-449 (a), Q-450 (a) taken by his «yc» and built 11 Dec («The build of the three answers» at the end); screen 1 of the looks approved and built (Q-452 (a)); **screen 2 refused 11 Dec (W-166, W-167); Q-456 (a): each kind one home — place 1, the cibo's box, redrawn → Q-457**; then screen 3 (a pasto's cooked weight). Branch `stati-2`.
**Zoom:** Z3 (PAT-113: a stato tile's places) now; Z2 (FD-96's model: which cibi take which
stati, the start as bought, his own stati) with the study.
**ORCA cells:** none now (a stato is a number of a riga, FD-96; no row of `orca/` names the
keeping row — grep «keeping», «stat» in `orca/`: only ATT-140, a voce's stato); the study names
its own (the start as bought as an attribute of OBJ cibo, a stato of his own).
**Premises checked:**
- «the pasto's keeping row is built on Oggi and in the Elenco» — seen 11 Dec, local copy of his
  10 Dec export, 360: «Purè e Ragù» (30 Nov) `k-zones > In frigo[dim] | Scaldato`; «Merluzzo al
  sugo» in the Elenco `k-zones > Scaldato` (`LIFEOS/review/2026-12-11/stati-2/keep-before.txt`).
- «keeping and warming are picked riga by riga, where a riga's own row already holds them»
  (W-102's «Read as») — `features/box/stati-row.ts` `statiTiles` (`offered`); seen on Patate in
  «Purè e Ragù»: at rest «Lessato · Al forno · Fritto · Alla griglia»; Lessato on → «In frigo»
  joins; In frigo on → «Scaldato» joins (`riga.mjs`, picks put back).
- **D2's premise does not hold on a riga** (W-141 (c), 6 Dec: «a dead tile… his "non mi dice che
  posso scaldarlo"», read from the code, not seen): a riga's row shows only what the pick allows
  (`statiTiles`: `on.includes(o.key) || offered(…)`), so «Scaldato» is never drawn on Fiocchi
  d'avena there. It is drawn only on the cibo's own box in the Elenco, a lens («every stato of
  its gruppo… the chain is a riga's», stato §26). Counted on his 10 Dec export with the app's
  `statiFor` and `allowed` (114 live cibi, 34 offered some stato): hiding the stati no pick can
  reach takes «Scaldato» off 23 of them (Fiocchi d'avena, Oats, Crusca; every raw veg, fruit,
  meat, fish and egg) and nothing else. His words ask the opposite — to be able to warm and cool
  the porridge. So D2 is not a defect to hide: it is M1 (Q-416 (a): a conservazione offered to
  every cooked cibo, «nessun dato» where no study has a number), which makes «Scaldato»
  reachable. Tried and undone on 11 Dec (not committed).
- **D1's cause is not the one read on 6 Dec** (W-141 (d): «a genitore's riga gets no row»). Seen
  11 Dec on the local copy of his 10 Dec export, the app's own export read back (`d1/local.mjs`):
  the genitore «Porridge Proteico» is **archived** (5 Dec 17:21 UTC, the evening before his
  inbox line), and «Porridge Proteico: Lamponi, Cioccolato, Nocciola» still stores it as riga 0
  × 1. The reader gives the figlio its foods all the same (`core/food/catalog.ts`
  `readRecipeChoices`: «an archived parent still gives its figli its foods (MOD-23)») but the
  kinship is made among the live pasti only (`features/library/kin.ts` `pastoKin`), so its box
  has an empty «Genitori» row and draws Fiocchi d'avena and the latte as its own — with their row
  of stati — while the server finds no such own line and refuses: a tap on «Lessato» posts and
  returns `false`, the tile stays off, no word (`setRecipeFoodStati` → `ownLines`); taking the
  riga out is refused the same way (`setRecipeFood`). On a day the riga is a copy: his «dalla
  timeline sì». Counted on his export: 15 stored genitore lines, 9 on live pasti, **1** with an
  archived genitore — this one. A live genitore's riga (the six «GP …» of «Gelato Proteico»,
  «Purè e Ragù») opens no row by design (`MealIngredients.tsx` `brandChoice`; `preset.ts`: «a
  genitore's food changes in the genitore»): no word of his asks otherwise, and W-159 restudies
  kinship — left as it is. A look built for it on 11 Dec (the row saved on the genitore) was
  undone, not committed. → Q-447.
- **The study's table** (task 3's first piece): `LIFEOS/review/2026-12-11/stati-2/table.md` —
  his 114 live cibi × gruppo × start × stati offered × his own factors × righe logged. 34 are
  offered a stato; 80 none: dairy 12 (361 righe), sauces 14 (396), sweets 11 (305), nuts 16
  (207), supplements 5 (152), drinks 4 (118), herbs 16, oils 1, no gruppo 1.

## Why (his words)
- W-102, his inbox 6 Dec: «non ha senso che i pasti abbiano degli stati generali. Anche gli
  stati "riscaldato" e "in frigo" devono essere singoli degli ingredienti… Quindi possiamo
  togliere quelli generali dai pasti, però quelli degli ingredienti dei pasti vanno mantenuti
  ovviamente e vanno aggiunti anche altrove.»
- W-141, 5–9 Dec (whole in BACKLOG, session 3): «i fiocchi d'avena non riesco a selezionare
  lessati… nel porridge»; «Con quale criterio vengono selezionati alimenti, cibi e pasti per cui
  mettere gli stati o no?»; «dovremmo poter anche aggiungere degli stati custom con dei fattori
  custom»; «io cucino il porridge al microonde»; «scrivere i grammi dei pasti»; «molti dei
  fattori sono configurati male… vitamina C».

## What
1. **The pasto's keeping row goes** (W-102), on Oggi and in the Elenco; its later words win over
   W-88 (3), W-94, Q-343 (a), Q-412 (a). What he gives up, named: one tap for the whole pasto
   becomes one tap per riga.
2. **D1**: a figlio whose genitore is archived can be changed again — Q-447 (a), his «yc» of 11
   Dec: archiving lets the genitore go as deleting does; one archived before the rule is let go
   at the first change of one of its righe (no migration, his data changed only by his tap).
3. **The study** (M1–M9 of W-141): `states.ts` against sources (`deep-research` for the
   microwave, cooling and freezing, the vitamin C a boil takes), the table every cibo × gruppo ×
   start × stati × source, then its questions.

## Not in this change
Water from food in the day's water, satiety and hydration as day signals (W-72 (3)–(5): session
6); the «cos'è» tile's defect (W-131: session 12, a kit fix); a barcode's categories as the
start's source (leftover (i): session 4).

## Stop
A: his word on Q-447 and on the study's questions. B: the photos of each build after it.

## The study (11 Dec; M1–M9 of W-141)
**Reading list (searched, read):** this proposal; BACKLOG W-141 whole, Q-416 (a), W-72, W-159, W-102;
`archive/2026-12-04-stato/proposal.md` §3b, §3c, §11–§16; FD-96; `core/food/states.ts` whole;
`stati-2/table.md`; the first round's `retn06.txt` (USDA R6) and `retention.py`; his 10 Dec export.
**Sources** (`LIFEOS/review/2026-12-11/stati-2/study/`; `deep-research`, five researchers in two rounds, the report
`reports/Retention factors microwave cooling boiling.md`, each number marked full text · abstract ·
snippet): USDA R6 (the data file, read whole, here), Bognár 2002 (BFE-R-02-03, the PDF read whole),
EuroFIR D2.2.9, Lee et al. 2018 (7 fresh vegetables, true retention), Bureau et al. 2015 (13 frozen
vegetables). **Not reached** (paywalls): Williams 1996's tables, McKillop 2002, Bouzari 2015 and Li
2017 per food, Murphy 2008 and Patterson 2020 (resistant starch), McCance & Widdowson.
**Counted on his export** (`picks-on-export.txt`): 55 of 2598 righe carry a stato (29 Nov – 10 Dec);
52 are «Lessato» — **42 of them in a ragù or a porridge** (Carote 18, Macinato 8, Cipolla 8, Fiocchi
d'avena 4, Lamponi 4), where the liquid is eaten; 10 are boiled and drained (Patate 7, Gnocchi 3).
7 righe are «Lessato · In frigo · Scaldato» (Patate 6, Gnocchi 1 without Scaldato).

**What the sources say, by M:**
- **M5, the microwave.** No table has a microwave row (USDA R6: none; Bognár pools «microwave stew»
  into «stew», «microwave boil» into «boil»). Measured, vegetables only: with no water a microwave
  keeps vitamin C like steaming or better (Lee 2018: median 92 % against 70,5 % steamed, 52,9 %
  boiled, n = 7; Bureau 2015: 88 · 88 · 45 %, n = 11); with water it falls toward boiling. Porridge:
  never measured. **What decides is the water, not the oven:** whether it was added, and whether it
  is eaten. Both tables have that row and the first round left it out (`retention.py` skips «WATER
  USED», «W/DRIP»): USDA R6 «BEEF,GROUND,SIMMERED,W/DRIPPINGS» keeps every mineral 100 % (drained:
  K 55, Mg 65), B12 75 (60); «FLOUR/MEAL,BOILED,STEAMED» and «RICE… WATER USED» keep K 95–100, folate
  70; «VEG,ROOTS… WATER USED» C 75, folate 80, minerals 100 (`usda-liquid-kept.txt`); Bognár's «B»
  columns say the same (minerals 1,00; cereals folate 0,80). The app's «Lessato» is the drained row —
  so his ragù and porridge lose minerals no source takes from them. → **Q-448.**
- **M9, the factors one by one.** The flat values are the top of what was measured. Vitamin C,
  vegetables boiled and drained: the app 70 %; Bognár 0,40 (roots, leaves) – 0,65 (broccoli, zucchini,
  beans); Lee 2018 fresh 0–63,7 %, median 52,9 (broccoli 52,9, carrot 55,3, spinach 40,1, zucchini
  63,7); Bureau 2015 frozen 0–85 % (broccoli 45, zucchini 56, carrot 0), median 45. Folate: the app
  68 %; Bognár 0,50; measured 6–82 %. Potassium: USDA 90, Bognár 0,45–0,50. Tubers' 75 % of C is
  inside the span (50–97 %); peeled against in its skin moves folate (0,50 · 0,90 Bognár; 75 · 90
  USDA). Fruit's 70 % of C holds only with the liquid kept (drained 0,40). His «o sbaglio?» of 9
  Dec: he is right — 30 % is too little for boiled, drained broccoli; about half is lost. Frozen
  against fresh: no paired test, no sign of a smaller loss. → **Q-449.**
- **M7, cooling and freezing.** Thin. Fridge: one review's abstract (Williams 1996: vitamin C and
  folate can lose more than 30 % after 24 h at 3 °C and reheating, catering), and one row of the
  app's own table, never used: USDA R6 «POTATOES,BOILED,STORED,BROWNED» keeps **25 %** of vitamin C
  and 65 % of folate (boiled and drained: 75 · 75) — the app keeps 71 % on his «Lessato · In frigo ·
  Scaldato» patate. Freezer: no cooked-dish study; blanched broccoli lost under 12 % of C in 165
  days, the thaw moved it more. Resistant starch beyond rice and potatoes: chickpea pasta 1,83 →
  3,43 g/100 g cooled; **oats, wheat pasta, bread, gnocchi: no data** (his porridge «raffreddarlo»:
  no number exists; one trial found no glucose difference). Bought-frozen fruit: mostly as fresh;
  raspberries' C falls 33–55 % over 12 months at −20 °C (abstract). **His «non si vanno a
  riformare, sbaglio?»: no study of a second freeze exists**; the one cycle study (blueberry juice,
  anthocyanins −9,7 · −17,5 · −33,7 % over three freeze–thaws) shows losses adding up, not stopping.
  The app takes nothing for freezing today, so nothing is counted twice. → **Q-450.**
- **M6, the pairs** (his first words: a stato that counts only after another, by kind of cibo).
  Found: cooked starch → cooled → resistant starch, warmed keeps part (built); **water added →
  eaten or thrown** decides every mineral and half the vitamin loss (Q-448); **peel on while
  boiling** keeps a potato's folate (a preparazione × cottura pair: `parteEdibile` off + «Lessato»);
  cooked → kept → warmed takes vitamin C far more than warming alone (Q-450); the thaw's way after
  the freezer (no number for cooked food). Time and cut size matter inside one cottura (legumes'
  folate 60 · 45 · 30 % at 20 min · 1 h · 2 h, USDA R6): a band, not a new stato.
- **M1** (Q-416 (a), decided): the conservazione offered to every cooked cibo; where the study
  found no number — most gruppi — the tile says «nessun dato». **M2** (the start as bought, shown
  and locked), **M3** (the yield and a stato on or off per cibo), **M8** (his «scrivere i grammi
  dei pasti»: a pasto's cooked weight typed, its real yield and water): his words decide them; what
  is open is their look — one round, drawn on real markup before any build. **M4** (his own stati):
  asked after Q-448 is built — with a cottura for the liquid eaten and every factor typed per cibo,
  what is left of the need is seen then.

**The model step as a picture, on his 8 Dec** (`study/picture/index.html`, `build.py`,
`numbers.txt`; blocks A porridge · B ragù · C purè): with the sources' rows that day's righe keep
**+418 mg potassium** (1.211 → 1.629), +25 mg magnesium, +16 µg folate, +0,6 µg B12 — and **−31 mg
vitamin C** (57 → 26: the purè kept and warmed, 49 → 17 mg).

**Questions** (whole in BACKLOG «Needs your answer»): Q-448 a cottura for the liquid eaten; Q-449
every factor from all the sources, as a value and a band; Q-450 what keeping and warming take.

## The build of the three answers (11 Dec; his «yc» on Q-448, Q-449, Q-450; task 5a)
**Decided step** (every choice an ID: Q-448 (a), Q-449 (a), Q-450 (a), FD-96, Q-331 (a) his own
factors win, Q-330 (a) the bands): read by grep, with `states.ts` whole, the report whole, Bognár's
tables in the PDF's text, Bureau's table 2 in the PDF, Lee's table 2 again on PMC.
**How a factor is made** (`study/retention2.py`, its rows in `retention2.txt`): per stato, gruppo
and micro, each source gives its median (USDA R6: its rows for the gruppo and the method; Bognár:
the gruppo's tables, column «A» for the solid part, «B» for the dish with its liquid; Lee and
Bureau: their foods, vitamin C and folate of vegetables and tubers, boiled and steamed); the value
is the median of those, the band the lowest and highest row or food, over 100 counted as 100.
**What round 1 had filed wrong, found on the way:** «pasta, boiled, not drained», a pilaf and
stewed fruit sat under «Lessato» with the drained rows, and so did «potatoes, boiled, stored,
browned» — the very row Q-450 rests on.
**Answers, logs and undo:** whole in BACKLOG «Done», under each Q. **The effect on his export:**
`LIFEOS/review/2026-12-11/stati-2/build/export-before.txt`, `export-after.txt` (the app's own
`lineEstimates` on his 51 live righe with a stato, main against the branch).
**Open after it:** his eye on the ladle and on «In umido» as a word (the round); his 39 righe of
ragù and porridge are still «Lessato» — he changes them, or asks for a script (his data: his word).

## The looks' round, screen 1: the stati row (11 Dec; task 4) → Q-452
Plan's head: **open** (a look). **Reading list (searched, read):** this proposal whole; BACKLOG W-141
whole, Q-416, Q-448…Q-450 under «Done»; `archive/2026-12-04-stato/proposal.md` §3b, §8–§12, §22–§26;
PAT-108, PAT-112, PAT-113; `states.ts` whole, `stati-row.ts`, kit `StatoTiles`, `day-brands.ts`
`ciboStati`, kit.css «a riga's stati»; `.claude/rules/design.md`; memory options-as-css-over-real-markup,
combined-looks-not-split-questions, rule-10, build-against-the-round-photo, usability-study-before-a-screen.
**The lines it rests on:** his W-84 (4 Dec) «"crudo" non ha senso metterlo, basta non selezionare» and
«non è simile agli altri… quindi non mi piace» — so never a «Crudo» tile, and a start tile is a tile
like the others; his W-141 (6 Dec) «mettere uno stato surgelato e locarlo»; Q-416 (a) «the tile says
"nessun dato" and changes nothing until he types his own factor»; Q-413 (A) and `StatoTiles`: «never a
row that scrolls»; design.md 2 «one screen at a time» and 3 «open choices that land on one piece are
one question… unlike things stay one question each» — so the handoff's «whole looks together, one
question» holds for the row (M1, M2's tile, the ladle), and the weights (M3's yield, M8) and where the
start and a stato's on/off are set (M2, M3) are the next screen: other pieces.
**Built for the photos** (uncommitted look = the kit's default; the other look in
`LIFEOS/review/2026-12-11/stati-2/round/options.css`, `html[data-r18]`):
- `statiFor`: keeping and warming offered to every gruppo; `known` says whether a source has its row
  (Q-416 (a), Q-450 (a)'s other half); `withOwn`: his own factor on such a stato stands over «keeps
  everything»; `ciboStati` drops what no pick reaches and marks `nodata`.
- `statiTiles`: the start as bought, when not raw, is the first tile (`locked`: on, filled whole, a
  tap shows only its «cos'è»; never saved, never in the riga's second line); **the row is the chain's
  next step** — once a cottura, a keeping or a warming is on (in a lens: lit) the other cotture fold
  away, a second tap on it brings them back. **Why, measured:** a raw vegetable now has 6 cotture + 3:
  nine squares with one open are 309 px in a riga's 266 (360) and cannot fit 226 (320: 8 × 28 + the
  open 53 + 32 of gaps = 309).
- kit `StatoTiles`: `locked` (a 9 px lock in the corner, `Glyph` `ui.lock`), `nodata` (no fill, the
  border dashed — the kit's «empty»); drawings `surgelato` snowflake, `secco` grain, `giàCotto` cooker
  (`boards-tools/icons.json`, rebuilt).
**Seen** (`LIFEOS/review/2026-12-11/stati-2/round/index.html`, `round.mjs <w> <a|b>`, the rows' tiles
and widths in `round-a-360.txt`, `round-a-320.txt`, `round-b-360.txt`; local copy of his 10 Dec export):
Lamponi surgelati in the Elenco (Surgelato locked · five cotture; In umido lit → Surgelato · In umido ·
In frigo · In freezer · Scaldato); Carote in «Purè e Ragù», 30 Nov (as saved: «Lessato · In frigo · In
freezer», three tiles, so with their names; none on: six cotture; In umido + In frigo); Doppio
concentrato («Già cotto» locked · In frigo · In freezer · Scaldato). Every row `scroll = client` at 360
and 320; every pick put back («same pick: true»).
**Critic** (design.md 6): (1) changing a cottura is two taps, not one (the fold) — no other way fits
320: in Q-452; (2) «Surgelato» and «In freezer» share the snowflake — kept: the same thing done twice;
the lock and the dashes tell them apart; (3) a «nessun dato» tile has no fill: PAT-113's gallery
compare names it («no --kept») — by design; the build adds a `nodata` and a `locked` sample to the
gallery and to PAT-113; (4) the «cos'è» cut the new texts at «non…» — fixed: the first sentence says it
(«Nessun dato: non cambia nulla.»); (5) where the start is changed is not drawn (today the name's
guess: «Doppio concentrato» is «già cotto» by its stem) — the next screen, with a stato off per cibo,
the yield and a pasto's cooked weight. On main too: a riga's tile is 28 px against the gallery's 32
(session 12). **Not counted:** how many of his cibi gain a row. **Not seen:** on his phone.

## His word on screen 1 (11 Dec): Q-452 (a) by «yc», and W-165
- **His word** (11 Dec, chat): «yc», with W-165 — verbatim, whole, in BACKLOG session 3: every field
  changeable though it starts empty, a barcode's cibo too; «gli stati lockati devono poter essere
  modificati… forse tenendo premuto»; «non abbiamo fatto capire che cosa significa il lucchetto… Lo
  facciamo comparire negli indizi?».
- **Q-452 (a) taken** (logged with its undo in BACKLOG «Done»): look A is the build — the code the
  photos were taken on; added after them only the gallery's `locked` and `nodata` samples (kit
  photos `stato-390`, `stato-320`, the only two that changed) and the delta's lines for PAT-113 and
  FD-96.
- **Checked for W-165 (1), on the code, not on the screen:** a barcode's cibo gets no gruppo
  (`off.ts`), and with no gruppo no stati row is drawn, not even its start — until he picks «Gruppo»
  on its fact tile. **Screen 2 gains:** the locked tile changed by a hold (the four starts in
  place), its «cos'è» saying so, and a cibo with no gruppo saying what is missing.

## The looks' round, screen 2: the cibo's own box (11 Dec; task 4) → Q-453, Q-454
Plan's head: **open** (a look; a model step — where the start is kept). **Reading list (searched,
read):** this proposal whole; BACKLOG W-165, W-141 whole (his 6 and 8 Dec lines), Q-452, Q-416,
Q-383, W-159, W-163 (edit-engine proposal), W-72; `archive/2026-12-04-stato/proposal.md` §3b, §9,
§25, §26; `product.md`, `model.md`, `patterns.md` whole, FD-96, design.md; `states.ts` (`applyStati`,
`withOwn`, `ownFactorOf`), `start-name.ts`, `stati-row.ts`, `day-brands.ts` `ciboStati`, `boxes.tsx`
`facts`, `box.ts`, `plan.ts`, kit `StatoTiles`, `FactRow`, `ChoiceList`, `hold.ts`; the photos of the
cibo's box as it is (`round2/before-*.png`).
**The lines it rests on:** his W-165 «gli stati lockati devono poter essere modificati. Non so
come, forse tenendo premuto», «non abbiamo fatto capire che cosa significa il lucchetto… Lo facciamo
comparire negli indizi?»; his W-163 «lo stesso meccanismo che si usa altrove, ovvero tab prolungato»;
his W-141 «Alcuni stati dovrebbero essere probabilmente bloccati da configurazione», «configurabili
ognuno di loro, modificabili da elenco i parametri che modificano»; W-84 «"crudo" non ha senso
metterlo»; PAT-13 «a choice of up to four states: a tap goes to the next and saves»; PAT-108 «a word
that is a choice → a `FactRow` tile»; PRD-11 «edit where you read»; PRD-29 «nothing twice»; stato §3b
(Q-303 (a)): «"crudo", shown as a tile he can change».
**One screen, not two** (design.md 2): this round is the cibo's box; a pasto's cooked weight (M8) is
the pasto's box, the next screen.
**Options weighed, on the photos:** look A, the start as a fact «Comprato» beside «Gruppo» (PAT-108's
own piece, a tap cycles the four, PAT-13) — but at 360 the row of values already holds four tiles and
the fifth starts at 301 px of 327: he must scroll sideways to find it, and the start is then said
twice in the box (the lock and the fact, PRD-29). Look B, his own idea: the lock held opens the four
starts under the row (the kit's `ChoiceList`, as a long choice opens under its field) — changed where
it is read (PRD-11), said once; its cost: a cibo bought raw has no tile to hold (W-84), so in the
Elenco only its row starts with a small empty lock. **Pick: B.**
**Built for the photos** (the code is look B; look A by `html[data-r19="a"]`, read in `boxes.tsx` —
one of the two is deleted after his word):
- **The start kept on the cibo** (`core/food/states.ts` `START_FIELD`, `startOf`: his own, else the
  name's, else «crudo»): a text value of the ingrediente, declared in the registry (`catalog.ts`
  `START`), read with the drawing fields (`choices.ts`) and with a riga's estimates (`catalog.ts`,
  `kinds.ts`), so a riga's numbers follow it; saved through the one verb (`verbs.editValue`), no
  migration (a catalog value). ATT-163, ATT-164 in `orca/attributes.md`.
- **A stato off for this cibo** (M3): `stato.<key>.off` among the cibo's own fields (`OFF_OWN`); in
  the Elenco its tile is held — dimmed (the kit's `off` look), its «cos'è» says so, held again it is
  on; a riga's row no longer offers it, one already picked stays (`statiTiles`). Why it matters: a
  raw vegetable has six cotture and he uses two.
- **The lock's words** (W-165): the action first, because the tile shows one line («Tieni premuto
  per cambiarlo. È come lo compri…»; look A: «Si cambia in «Comprato», qui sotto…»).
- **No gruppo** (a barcode's cibo): `ciboStati` no longer gives nothing — the row is its start and a
  dimmed tile «Senza gruppo» whose «cos'è» says to pick «Gruppo» among the values.
- kit `StatoTiles`: a tile's `onHold` (`useHold`), `choose` (held: `ChoiceList` under the row),
  `bare` (no drawing; a raw start is only its lock); the gallery has the three samples.
**Seen** (`LIFEOS/review/2026-12-11/stati-2/round2/index.html`; `round.mjs <w> <a|b>`, measures in
`round-b-360.txt`, `round-b-320.txt`, `round-a-360.txt`; local copy of his 10 Dec export): Lamponi
surgelati — the lock tapped, held, «Crudo» picked (the row becomes a raw cibo's), put back; Patate —
the empty lock, «Fritto» held off and on again; a cibo with no gruppo made for the photo («Pizza
surgelata prova», local data only). Every row `scroll = client` at 360 and 320 (254 in 254).
**Not seen:** a riga on Oggi without the stato turned off (a test says it: `stati-row.test.ts`); on
his phone; a real barcode's cibo.
**The yield (M3's other half) is not drawn — found on the way:** a cottura's yield (`yieldG`, CREA
Tabella C) changes one value only, the cibo's water (`applyStati`), and nothing reads a cibo's water
(grep `src/`: the import alone). A yield typed per cibo would change no number on any screen; what
he can weigh is the cooked pasto (M8), which gives the real yield. → Q-454.
**Critic** (design.md 6): (1) an empty lock leads every raw cibo's row in the Elenco, a mark with no
word until tapped — look B's cost, in Q-453; (2) the hold is not announced on a stato's tile (only
the lock's words and an off tile's say «tieni premuto»): the same gap as every held tile in the app —
W-148 (4)'s study, not this round; (3) the «cos'è» cuts its text after one line at 320 — fixed: the
action is the first sentence in all four new texts; (4) the start set back to what its name says
stays stored (equal, harmless); taking it away is the toast's «Annulla» only — named, a later
«come dal nome» choice if he wants it; (5) look A's fifth tile off the row's edge at 360 — why B is
the pick. The page findings the photos print («tiles touching», «gaps» in `k-section`) are the save
toast over the list, there on main too.

## His word on screen 2 (11 Dec): refused — the study → Q-455
- **His word** (W-166, verbatim, whole, in BACKLOG session 3): «B non mi piace per niente… non è
  malvagia l'idea… queste tile grosse e lunghe che occupano tutto questo spazio non mi piacciono.
  Preferisco i chip con le icone… può essere sia crudo e surgelato… precotto e congelato… Devi prima
  pensarla e progettarla questa cosa.»
- **Reading list (searched, read):** W-166, W-165, W-141 (his 6 Dec «mettere uno stato surgelato e
  locarlo… quelle due parti che si sono già perse col surgelamento… non si vanno a riformare»), W-163
  («tab prolungato e si aprono i chip lateralmente»), W-84, Q-452 (a), Q-413 (A) (squares, never a row
  that scrolls); `states.ts` `STARTS`, `Stato.from`, `allowed`; `start-name.ts`; his 10 Dec export.
- **What he does, counted** (the export, the app's own name stems; names only — a name does not say
  whether a frozen vegetable was blanched): 114 live cibi; by name 6 frozen, 8 cooked, 8 dry, 92 raw;
  0 say two at once; 0 store a start. So the start is set **rarely, once a cibo, mostly never** (the
  name is right): it must cost no space at rest.
- **What was wrong in the round:** (1) the look — a column of four 44 px tiles for a thing set once
  (rule 02, rule 10: his approved piece for the stati is the icon square); (2) the model — `Start` is
  one of four, so «già cotto e surgelato» cannot be said; the round drew a choice of one because the
  code has one.
- **The idea the study rests on:** «how it is bought» is no different in kind from the chain — it is
  the stati **already done when he buys it**. «Surgelato» = the freezer's tile, done by the maker;
  «Già cotto» = a cottura done; «Secco» = a drying, a tile the chain lacks. His own first words say it
  («mettere uno stato surgelato e locarlo»). Then two at once is two locked tiles, and the lock is
  one mark with one meaning: «done before you bought it, on every riga».
- **Options** (whole in Q-455): (a) **pick** — locked stati on the one row; a square held opens two
  icon chips beside it, in the row (his W-163 mechanism): lock, off; (b) a row of its own for the
  start, three toggles — he weighed and dropped it; (c) the model kept, the list replaced by four
  icon chips — does not answer his (3).
- **What (a) changes, named before any build:** FD-96 — `Start` becomes what the locked stati say
  (cooked, kept, dried), `Stato.from` and `allowed` read that; a cottura locked with its method
  unknown needs a tile «Già cotto» in the cottura group; the name's guess becomes a default lock;
  `startOf` and the stored `start` of this round are replaced; PAT-113 — the lock on any tile, the
  two chips of a held square. A riga's numbers: a locked «In freezer» has «nessun dato» today
  (Q-450), a locked cottura must not take its factors twice from a label already cooked — the
  study's next count, on his 8 cooked cibi. **Nothing built; the round's code stays on the draft.**

## The stati by place: the study (11 Dec; his W-167) → Q-456
- **His word** (W-167, verbatim, whole, in BACKLOG session 3): «va ripensato anche in generale la
  cosa degli stati… è carino adesso ma forse è poco funzionale… qui in sola visualizzazione o
  editing per quanto riguarda i valori fissi, ma visualizzazione per quelli di cottura… nella
  timeline oppure nella composizione dei pasti, che in realtà in futuro saranno ricette… sarà diverso».
- **Reading list (searched, read):** W-167, W-166, W-165, W-141, W-102, W-159, W-93 (4 Dec: «la
  modifica… per i singoli ingredienti deve avvenire solo nei singoli ingredienti»), stato §3b, §25,
  §26; PAT-113; `stati-row.ts` `statiTiles` (the `lens`); the export.
- **What he does, counted on his 10 Dec export:** 55 of 2598 righe on his days carry a stato (2 %):
  48 a cottura alone, 1 cottura + keeping, 6 cottura + keeping + warming (all 7–10 Dec, his purè);
  42 of the 52 «Lessato» are in a ragù or a porridge — the same pasto each time, the same pick
  tapped again each day; of the 308 righe of his saved pasti 11 hold a preset (7 a cottura, 3 the
  three, 1 a warming); 0 cibi store a start. **Read:** the cottura is a fact of the recipe, tapped
  day after day because the recipe does not hold it by habit; keeping and warming are facts of a
  day; how it is bought a fact of the cibo, set never.
- **What is wrong today, in one line:** one row with every group is drawn in every place (PAT-113),
  so the Elenco's cibo offers picks that pick nothing (a lens), and a riga carries up to nine squares.
- **The model (the pick): each group has one home.** *Cibo (Elenco)* — as bought: set, locked
  elsewhere, two can hold together (Q-455 (a)'s idea); the cotture, keeping and warming: looked at,
  his factors typed; a stato never offered to it: off. *Pasto, the ricetta (Elenco)* — each riga's
  cottura, set once. *Day (timeline)* — the riga arrives as the ricetta says (changed for the day
  by a tap), and the day sets keeping and warming. A row then offers one group, at most two.
- **What it changes, named before any build:** PAT-113 (what a row offers, by place; the tile's
  look stays), FD-96 (the start as locked stati), a pasto's preset as the rule and not the
  exception (`presetStati`), the fold of Q-452 (a) (less needed: fewer squares) — and it must hold
  for W-159's ricette, where a ricetta's righe are these. **Not decided here:** keeping and warming
  per riga or for the whole portion on the day (his W-102 said per riga; the count shows he taps
  them together, 6 of 7) — asked only once the day's screen is drawn.
- **Nothing built.** Next, after his letter: the three places as photos, the cibo first.

## The stati by place, place 1: the cibo's box (11 Dec; his «yc» on Q-456 (a), Q-454 (a)) → Q-457
Plan's head: **open** (a look). Reading list: the two studies above (their lists stand), the kit
`StatoTiles` and `stati-row.ts` whole, the row's CSS, `day-brands.ts` `ciboStati`.
- **Decided by his «yc»** (logged in BACKLOG «Done», each with its undo): Q-456 (a) each kind one
  home; Q-454 (a) no yield typed per cibo.
- **What the cibo's box is for** (Q-456 (a)): what it is when bought is set here; its cotture are
  looked at, never picked — the lens of Q-336 (a), kept as it is (its fold too, Q-452 (a)).
- **The model built** (FD-96): what a cibo is when bought is a **list** (`states.ts` `BOUGHT` =
  secco · surgelato · già cotto, `boughtOf`, `boughtText`; stored in the same `start` value, a
  list, «crudo» = none said by him); `startOf` reads it for the chain — cooked first, so no cottura
  follows a cibo bought cooked and frozen. No migration. A cottura locked by its method («bought
  lessato») is **not** built: «Già cotto» has the same numbers (no factor is taken from a label
  already of the cooked food — checked: `statiFor(group, "giàCotto")` gives no cottura).
- **The look built** (PAT-113; kit `StatoTiles` `chips`): the lock held, the **row itself** becomes
  the three chips — the stato tile's own look, icon and name, on = lit with its lock —; a tap
  switches one and the row comes back; held again it shuts. Each one on is a locked square, on a
  riga too. Nothing opens under the row but one line of «cos'è» («Come lo compri: tocca quello
  che è già quando lo compri: possono essere due»). Bought raw: the dashed lock, in the Elenco only.
  A stato held = off for this cibo, and «Senza gruppo»: as in the refused round (he said nothing
  of them), shown again for his word.
- **Taken out** (both refused looks of Q-453): the `ChoiceList` under the row, the «Comprato» fact,
  its ATT-163/164 rows, `html[data-r19]`.
- **Seen** (`LIFEOS/review/2026-12-11/stati-2/round3/index.html`, `round.mjs <w>`, measures in
  `round-360.txt`, `round-320.txt`): Lamponi surgelati — lock tapped, held (three chips), «Già
  cotto» on (two locks, then frigo · freezer · scaldato), put back; Patate — the dashed lock, held,
  shut, «Fritto» off and on; the cibo with no gruppo. Every row `scroll = client` (294, 254).
  **Not seen:** his phone; a riga on Oggi with two locks (a test: `stati-row.test.ts`).
- **Critic** (design.md 6): (1) the dashed lock on every raw cibo is a mark with no word at rest
  → option (b) of Q-457 removes it, at the cost of the stato's hold; (2) the hold is announced only
  in the lock's «cos'è» — the app-wide gap of W-148 (4), not this round; (3) an unset chip is a
  stato tile with no fill, a look the gallery has not («one piece, two looks», round-lib): it is
  the kit's off tile of a pick, named, no new style; (4) «Secco» and «Surgelato» can both be on —
  not refused by the rule (0 cases on his data), named; (5) after a tap the row comes back with the
  first lock open and its «cos'è» — one line, cut at «È come lo…» at 360: its second tap shows it
  whole (Q-319). The other printed findings (2 looks in a row, column off, k-variant) are on main.

## The stati by place, place 2: the pasto's box (11 Dec; Q-456 (a)) → Q-458
Plan's head: **open** (a look). **Reading list (searched, read):** this proposal whole; BACKLOG
W-167, W-166, W-141, W-102, W-159, Q-383, Q-456; `stati-row.ts` whole, `MealIngredients.tsx` whole,
`preset.ts`, `states.ts` `offered`, `allowed`, `presetStati`; design.md; his 10 Dec export.
- **The lines it rests on:** Q-456 (a) «the pasto (the ricetta), in the Elenco: how each ingredient
  is cooked is set here once… a riga shows only the cotture»; his W-167 «nella composizione dei
  pasti, che in realtà in futuro saranno ricette… sarà diverso»; Q-452 (a)'s fold («nine squares do
  not fit a riga's row») and its critic (1) «changing a cottura is two taps»; Q-410 (a) (a riga's
  preset, `defaults.stati`).
- **Counted on his 10 Dec export** (`catalog_parts.defaults.stati`): 11 of 308 righe hold a preset
  — 7 a cottura alone (Ragù (2) × 3, Dolce Avena × 2, Frittata, Gnocchi's Cipolla), **4 with a
  keeping or a warming** (Patate in Purè and in Purè (2), Gnocchi di patate: «Lessato · In frigo ·
  Scaldato»; Tonno in Gnocchi al tonno: «Scaldato»). He set them himself: the dishes he cooks
  once and eats warmed.
- **Seen before** (`round4/1b-before-saved-360.png`): Carote in «Ragù (2)» — «Lessato» on, then
  «In frigo · In freezer» offered: two kinds on one row.
- **Built for the photos** (`stati-row.ts` `RICETTA`, `statiTiles` `only`; `MealIngredients.tsx`):
  a saved pasto's riga offers the parte edibile and the cotture only; a keeping or a warming saved
  before **stays, lit**, a tap takes it off and it is not offered there again (his data is not
  rewritten: no migration); a pasto put on a day still starts each riga as its preset says.
  **Two looks on the one row:** A — the fold of Q-452 (a), as on a day: the cottura on fills the
  row, changing it is two taps; **B (the pick, the code)** — no fold in a ricetta: with keeping
  gone six cotture fit (254 px in 254 at 320, 294 in 294 at 360), every cottura stays in view and
  one tap changes it. No new piece, no new style: the stato tile as approved.
- **Seen** (`LIFEOS/review/2026-12-11/stati-2/round4/index.html`, `round.mjs <w> <before|after|b>`,
  measures in `round-b-360.txt`, `round-b-320.txt`, `round-after-360.txt`; local copy of his 10 Dec
  export): Carote in «Ragù (2)» — as saved, «In umido» tapped (saved, the «cos'è» under it), put
  back to «Lessato»; Patate in «Purè (2)» — five cotture, «In frigo» and «Scaldato» lit, no «In
  freezer»; Tonno in «Gnocchi al tonno» — the lock, «Scaldato» lit. **Not seen:** his phone; a
  frozen cibo with a parte edibile in a pasto (eight squares: 8 × 28 + 7 × 4 = 252 in 254 at rest,
  not measured on the screen — none on his data).
- **Critic** (design.md 6): (1) the cost of Q-456 (a) on his own habits — his purè and gnocchi are
  always kept and warmed, and a new such pasto can no longer hold that: he taps it on the day →
  option (c) of Q-458 keeps it in the ricetta; place 3 (the day) is drawn next and decides how
  much that costs (one tap for the portion, or one per riga); (2) a keeping taken off by mistake
  in a pasto cannot be put back there — named in Q-458; the day sets it; (3) look B: one row, two
  behaviours (a day folds, a ricetta does not) — the reason is the width, said in the code; (4) the
  cottura on is an icon square with no name until tapped (the kit's rule past three tiles): its
  drawing is in the riga's second line too; (5) a genitore's riga still opens no row (by design,
  W-159's study). The page findings the photos print (`.k-stato` 28 against 32, «gaps 1/4», «column
  off 10 px») are on main too.
- **His word (11 Dec, chat):** «yc» → **Q-458 (b)**: look B is the build (logged in BACKLOG «Done» with its undo).
- **After his word, found on the next build (the pairs, below):** «Al vapore» joined the tubers, so
  Patate in «Purè (2)» would hold eight squares (six cotture and its saved «In frigo», «Scaldato»):
  252 px at rest but 284 in 254 with one open at 320. **Fixed:** the ricetta's row folds again past
  seven squares (`UNFOLDED`), so that riga reads «Lessato · In frigo · Scaldato» as on a day — a
  difference from the photo he approved, named; the page's photo retaken (`round4/2b-b-*.png`).

## The stati by place, place 3: the day (11 Dec) — nothing to draw
- **Decided step** (Q-456 (a), Q-452 (a)). The day's riga already is what Q-456 (a) says: it arrives
  as the ricetta says (`recipeLines`, the preset), its cottura folded — a tap changes it for the
  day — and the row then offers keeping, and warming after it. **Seen** on screen 1's round, the
  look he approved (`round/round-a-360.txt`: Carote in «Purè e Ragù», 30 Nov — «Lessato[on] · In
  frigo · In freezer»; none on: six cotture; «In umido · In frigo · In freezer · Scaldato»). A cibo
  put on a day alone has no ricetta: its cottura is picked there, as today. No code changed.
- **Keeping and warming per riga or for the whole portion:** not asked. One tap for the whole
  pasto is the row he took away on 6 Dec (W-102: «non ha senso che i pasti abbiano degli stati
  generali»); the «6 of 7 together» of the study were his three presets arriving, not taps
  (counted: the 4 righe of «place 2»). It comes back only if he asks.

## Task 5b: the pairs Bognár has and the app did not offer (11 Dec)
- **Decided step** (FD-96 «a cottura is offered only where a source has a row», Q-449 (a)).
  `retention2.py` `OFFER` gains **eggs × Lessato** (Bognár tab. 2: minerals 100 %, vitamin C,
  folate, B12 80 %), **tubers × Al vapore** (tab. 31 and Lee 2018's two foods: C 76 %, folate 75 %,
  K 90 %) and **meat × Al vapore** (tab. 4–16: K 50 %, B12 60 %); the file regenerated, never
  edited; Lee's potato and sweet potato gain their own steamed vitamin C (59 · 84 %). No weight:
  CREA's Tabella C has no row for them. **On his export:** 7 cibi gain a tile (Uova, Tuorlo
  d'uovo · Patate, Gnocchi di patate · the two macinati, Petto di pollo); no riga logged changes
  (a new option only). Tests: `states.test.ts` (FD-96, Q-449 (a)). **Seen** at 360 and 320: Uova in
  «Frittata» «Lessato · Al forno[on] · Fritto»; Patate's «Al vapore» (`round4/round-b-*.txt`).

## M8, a pasto's cooked weight: the study (11 Dec) → Q-459; M4 → Q-460
- **His words** (8 Dec, whole under W-141): «la possibilità di scrivere i grammi dei pasti… quanti
  grammi di pasto che non sono ovviamente data la cottura, non corrisponde a quella totale degli
  ingredienti. E così… il contenuto di acqua rimanente per poi fare quelle cose di idratazione».
- **Counted on his 10 Dec export:** his 79 pasti hold **one portion, raw** (Ragù (2): six righe,
  321,5 g; Purè (2): 468 g); 360 voci come from a saved pasto — 124 as saved, 4 scaled whole, 171
  with a riga changed; 110 of 492 voci carry a × other than 1 (0,25 … 5); a pasto stores no value
  but role, notes, dish; 4 «batch» voci (6 Oct) carry «portions».
- **What would read it today:** nothing. The water is read by no screen or engine (Q-454's
  finding; hydration is session 6); a portion typed in cooked grams («250 g di ragù») is Q-383's
  «porzioni», parked by him on 5 Dec, and W-159's ricette (session 4, «say, do not build»).
- **Pick:** it joins that study — a thing with named amounts, one model (memory rule 01) — and
  screen 3 leaves this change. → Q-459. **M4** (his own stati): with «In umido», every factor typed
  per cibo and a stato off per cibo, no case on his data is left that needs a new named stato → Q-460.
- **His word (11 Dec, chat):** «yc» → **Q-459 (a)** (the cooked weight joins W-159's study) and **Q-460 (a)** (no stato of his own now); logged in BACKLOG «Done».
