# Change 2026-12-04-stato — a cibo's stati (cooked, peeled…) and the info tiles

**Status:** asked (Q-303, Q-304). Branch `gaps-and-stato`, draft #455.
**Zoom:** Z2 (the model: a new type «stato», FD-09 and FD-95 merged) and Z3 (a pattern: the info tiles).
**ORCA cells:** objects Cibo, Riga, Stato (new); Cibo → Stato (its own numbers), Riga → Stato (many);
Stato's attributes (method, weight factor, factor per nutrient, source); action «crea stato».
**Premises checked:** «he weighs raw» — his words (W-67); «weight lost changes no nutrient» — the
arithmetic of §2; «cooked micros read raw today» — `lineEstimates` read, no `cooked` there; the
retention tables' content (USDA release 6) is **not yet read**: the build's first step.

## Why (the user's words)
- W-64 (4 Dec): «Si puo unificare il comportamento della cottura e della "parte non edibile"?… degli
  specie di tag che alterano le info di un nutriente a seconde del fattore del tag?»
- W-65 (4 Dec): «la cottura modifica anche alcuni valori dei micronutrienti… vitamine… termolabili».
- W-67 (4 Dec, chat; verbatim, whole): «Allora, per quanto riguarda sempre lo stato, il punto è che
  magari possiamo fare diversi tag. Oltre alle varie cotture, potremmo considerare anche le parti
  edibili. Inoltre, io tendenzialmente peso tutto da crudo, ma ovviamente molte cose da cotte, a
  seconda di come le cuoci, perdono molto del peso. Non le voglio ripesare così quando le inserisco.
  Facciamo che automaticamente i macro indicati riguardano comunque il peso da crudo, oppure diciamo
  che il peso è da crudo, ma magari io inserisco il peso da crudo, però viene automaticamente scalato
  a seconda dello stato. Come facciamo? Quindi che sia parte non edibile oppure eccetera, cose così.
  Poi ovviamente ogni tipo di stato, a seconda del tipo, può avere i suoi valori che magari vanno a
  toccare determinate parti, scalare solo determinate parti in modo diverso. Quindi deve essere anche
  modificabile e settabile, magari creare uno stato custom. Possiamo renderlo possibile. E quindi
  come facciamo che automaticamente gli stati si comportano in questo modo, cioè che non sei tu a
  settare il loro peso, ma tu setti il peso da crudo e poi lui fa automaticamente i suoi calcoli?
  Che ne dici? Però dobbiamo metterlo, magari mettiamo anche queste funzionalità anche con una tile
  informativa che informa di questa cosa insieme alle altre. Per ogni stato ci deve essere una tile
  che spiega che cosa significa e cosa va a toccare, come di altre cose tra l'altro, tipo i gruppi
  dei cibi, degli alimenti, magari spiegare quando si tocca quella tile, insomma cose così. Di
  cos'altro manca tra l'altro le tile informative? Dobbiamo vedere anche la copertura riguardo quello.»

- W-70 (4 Dec, chat; verbatim, whole): «Un ingrediente può avere anche due stati e può essere
  applicato a qualsiasi cosa, a qualsiasi confezione di qualsiasi marca. Dobbiamo permettere la
  visualizzazione sia nell'elenco, quindi con quelle opzioni. Immagino che ogni ingrediente debba
  avere il suo default di tutte le opzioni e quindi debba essere anche modificabile. Però come
  facciamo? Determinate cose sono già cotte, quindi se le cuoci non è che cambiano. Quindi come fai
  quando le compili a dire qual è il loro stato preconfigurato? Se non hanno uno stato, se hanno più
  stati, come facciamo? Ovviamente dobbiamo creare tutto il design di questa cosa pensando anche a
  questo.»

## 1. Read (4 Dec)
`core/food/edible.ts` (`asWeighed`: every nutrient × the share eaten; never price, NOVA);
`core/food/cooked.ts` (`cookedPer100`: the cibo's own cooked values, the rest ÷ the cooked/raw
weight); FD-09, FD-95; `lineEstimates` (a riga's micros read the cibo's estimates: nothing reads
`cooked` there — a cooked riga's vitamins are the raw ones today); kit `InfoTile` (VIS-111; `why`
links to «Come valutiamo»), used in 6 files; «Come valutiamo» explains the voto (model, criteria,
sources) only. His 30 Nov export: 0 cibi with `edible`; states kept as separate cibi («Ceci lessati»
×2, «Petto di pollo, crudo»); 9 cibi with cooked values after 0012.

## 2. The key fact (checked by the arithmetic, not a source)
He weighs raw. Water lost in the pan changes the **weight**, not the protein in it: 100 g of raw
chicken has the same protein as the ~75 g it becomes. So with the raw weight typed, the weight
factor (yield) changes **no nutrient**; only what cooking destroys or drains does — the
**retention** of each nutrient (vitamin C, B1, folate drop; fat drips from meat; minerals go into
boiling water). The yield is still useful: to show «≈ 75 g cotto» and the price a kg cooked, and
for the day he weighs something already cooked.

## 3. The plan (Claude's pick) → Q-303
- **Stato** is a type of thing in the Elenco (MOD-02), like a gruppo: a name, its **method**
  (lessato, al forno, in padella, al vapore, sbucciato…), its **weight factor** and its **factor per
  nutrient** (100 % when it changes nothing), each with its source. Built-in ones from USDA's
  Table of Nutrient Retention Factors (release 6, by nutrient and method) and USDA's food yields;
  he edits them and makes his own.
- **A cibo** may give a stato its own numbers (pasta's yield is not chicken's; a label's cooked
  values win) — the 0012 `cooked.*` values become the cibo's numbers for «cotto».
- **A riga** keeps its raw weight and its stati (several: «sbucciato + lessato»); its numbers =
  per 100 g raw × each stato's factor per nutrient; the shown cooked weight = raw × the yield.
  The parte edibile is a stato (the share eaten) — FD-09 and FD-95 become one rule.
- Each stato shows, as tiles, what it touches: «Vitamina C 75 %», «Grassi 90 %», «Peso 75 %».

## 3b. W-70: the starting state, defaults, two stati (Claude's pick, part of Q-303 (a))
- **Come comprato** (the starting state): what a label's values per 100 g are of — crudo, secco,
  già cotto, surgelato, con buccia. It belongs to the **marca · confezione** (its label: Lidl's
  ceci secchi and a tin of ceci lessati can be two marche of «Ceci»), the cibo's as its default.
  Filled when made: from the name and Open Food Facts' categories («lessati», «precotto», «in
  scatola» → già cotto; legumes and pasta sold dry → secco), else «crudo», shown as a tile he can
  change; a thing with none is «come comprato» = the label as it is.
- **A stato declares what it starts from**: «lessato» from crudo or secco; a thing già cotto is never
  offered «lessato» (cooking it again is not that change), only what applies to it («scaldato»,
  «scolato»). Two stati: one per **group** (preparazione: sbucciato, scolato; cottura: one method),
  so «sbucciato + al forno» yes, «lessato + al forno» no.
- **Defaults**: each cibo has its usual stati (his own, else the ones he logged most), every
  marca and confezione inherits them; a riga starts from them, changed in its choice («Cotto ·»
  tiles, FD-95, become these). In the Elenco: the cibo's box shows «come comprato» and its usual
  stati as tiles, each changeable, each with its «cos'è» (Q-304).
- **W-71** (4 Dec, chat; verbatim, whole): «Dobbiamo permettere la visualizzazione sia nell'elenco,
  ma anche nella selezione dei pasti o nella timeline quando seleziono una marca. Devo anche poter
  selezionare lo stato o gli stati.» → the stati are picked in **one place, the same piece**,
  wherever a marca · confezione is picked: a riga in the timeline, an ingredient of a pasto in the
  Elenco (`MealIngredients`, today with no stato at all), the cibo's own box. The marca's drop-down
  gets a second row of tiles under the marca · confezione ones: the stati that apply (by group,
  the current ones marked); a tap sets or clears one; «Cotto ·» tiles go away. A pasto's ingredient
  keeps its stati as a default, so a riga logged from it starts with them.
- **Design:** drawn as a round on his 30 Nov (rule 1, design.md) once Q-303 is answered: a cibo
  with no stato, one già cotto (Ceci lessati), one with two (Patate sbucciate al forno).

## 3c. W-72 (1)–(3): the guess, the tiles' look, water (Claude's pick)
- **The starting state is guessed from three sources, the strongest first, never from a whole
  dictionary:** (i) Open Food Facts' categories for a barcode (a shared taxonomy in many languages:
  «en:canned-chickpeas», «en:dried-pastas»); (ii) **the numbers themselves** — a reference table gives
  each food raw and cooked (CREA, USDA: pasta secca ~360 kcal and ~10 g water, cotta ~150 kcal and
  ~60 g), so a cibo's kcal and water per 100 g say which it is closest to; (iii) a short list of
  word stems in Italian and English («lessat», «cott», «precott», «secc», «surgel», «in scatola»,
  «boiled», «cooked», «dried», «canned», «frozen») — tens, not thousands, in the kit's one matcher
  (PAT-41, accents folded). The guess is shown as a «stima» tile he changes (PRD-22); measured on his
  150 cibi before it is trusted.
- **The tiles' look:** each thing a stato can change has its channel colour already in the app (the
  macros' colours, micros, kcal); a stato tile carries a strip of those colours, one band per thing it
  changes, long as the change (Vitamina C −25 % a short band in its colour); weight and water get
  their own colours; the info text (Q-304) says it in words. Drawn in the round, not decided here.
  **His W-73:** several designs proposed (bars, fills, the % each touches), as small as possible;
  shown open where he makes a pasto and picks a marca, folded elsewhere; a pasto's ingredient shows
  its stati only by a mark that takes no room (a tint behind, a border, a pattern, a small icon).
- **Water in food:** feasible and well sourced — CREA and USDA give water g/100 g for every food;
  EFSA counts ~20 % of a day's water from food. 105 of his 155 cibi already store «acqua» per 100 g (an estimate, CREA, CIQUAL, USDA; read by nothing yet): it becomes a declared field, the other 50 filled (sourced); cooking
  changes it through the weight (what a pan loses is almost all water: lost weight = lost water;
  pasta gains it); the day's water = drinks + food. An «absorption factor» per food: the evidence
  is thin (food water is absorbed about as drink water) — not modelled until a source says otherwise.

## 4. The info tiles → Q-304
Today only the voto is explained («Come valutiamo», the `?` on a tile). He asks a tile for each
stato, each gruppo, «and what else is missing». Plan: every type and every value kind carries
a short text «cos'è · cosa tocca» declared once with it (like its fields, MOD-66); one kit piece
shows it in place when its tile is tapped (rule 05: no pop-up); a test lists every type, gruppo,
stato and misura with no text — the coverage, counted before any build and failing CI for a new one.
**Counted 4 Dec** (`LIFEOS/review/2026-12-04/coverage/`: `count.test.ts.txt` reads the code, `build.py`
joins his export of 30 Nov, every row read): 264 things declared, 178 he uses, 32 with a text (the
28 voto criteria; plan's `help` on 4 fields), 176 used with none. By family, used/with text: tipi
9/0, voci 11/0, gruppi 17/0 (word and icon only), misure 8/0, base values 9/0, macro kinds 16/0,
micro 12/0, composti 2/0, schemi 21/0, attrezzi 5/0, muscoli 17/0, other fields 45/4; stati none.
Found with it: 105 of his 155 cibi store `water` per 100 g, read by nothing (→ §3c). The order: Q-316.
**Q-316 (a), his «yc» 4 Dec:** the test and the first 60 texts (18 gruppi, 42 nutrients) built; 152 left in the baseline.

## 5. W-51 / Q-235 (a): the explained fact's tile (round, 4 Dec)
One kit piece for every explained fact: `InfoTile` with `explain` takes the look approved on the
voto's picked criterion (W-41) — shut, the title and one line; a tap shows the whole text and its
source in place (rule 05), a tap folds it; its «?» opens «Come valutiamo» at the criterion
(`#c-<key>`, ringed by `:target`). On «Come valutiamo» each criterion's text is the same tile,
whole from the start (W-51: «che si vedesse tutto il testo»; rule 04's two lines lifted there, named
in the code). The tile's off-scale values moved to the scale (padding and gap 12, title 14, source
12: `ui-check` 8 shapes off the scale on the two pages, as on main). The `about.ts` texts (§4) will
show in this tile. His word: Q-318 (a), «yc» 4 Dec; with it a criterion's colour is its place in
its model (`criterionNote` `place`), the same in the voto and on «Come valutiamo».

## 6. The texts shown in place (round, 4 Dec) → Q-319
One rule for every place (Q-304 (a): «shows it in place on a tap of its tile»): a tap on a thing's
tile shows its «cos'è · cosa tocca» right under it, in the explained fact's tile (§5); a hold
still changes the value (`useHold` swallows the click after a hold). The words are given once to
the page (kit `AboutWords` in the app layout, `ABOUT_FOR_KIT`: the kit's «fiber» and «sat» named
as `about.ts` names them); a piece asks by `<family>:<key>` (PAT-81: the kit knows no type).
Places drawn: a picked macro's (and the kcal's) «Nutrienti» panel; the micro label's rows (a
micro's key now reaches the label everywhere, not only in a cibo); the cibo's «Gruppo» fact.
Photos: `LIFEOS/review/2026-12-04/about/index.html`.
**Q-319 (a), his «yc» 4 Dec**, with his «errore di spaziamento»: inside a box's panel the Nutrients
stack takes the box's one gap (4), not the page's (12); a micro's whole line is its tap.
The macros' kinds (Q-319 (a)'s «then the kinds», round 4 Dec): a kind's whole cell in `MacroColumns`
is its tap; the cell takes the micro line's ring and its text shows under the kinds' section, in the
kind's shade (the kit asks `nutrient:<macro>_<kind>`, `ABOUT_FOR_KIT` names fibre's kinds both
ways). Four texts rewritten to read after «Conta in:». Photos `LIFEOS/review/2026-12-04/kinds/` → **Q-320 (a), his «yc» 4 Dec**.

## 7. The stati's first round (4 Dec) → Q-323
Plan's head: **open** (a new look; the whole list read: product, model, patterns, domains/food.md).
Rests on: FD-09 «values stay per 100 g eaten, a line's are × it (never price, NOVA)»; §2 «the weight
factor (yield) changes **no nutrient**»; §3b «The marca's drop-down gets a second row of tiles under the
marca · confezione ones… «Cotto ·» tiles go away»; W-73 «il più compatto e piccolo possibile».
**Read:** USDA Retention Factors R6 (`retn06.txt`, 7 018 rows): vitamins and minerals only — no macro,
no vitamin D, iodine, selenium; by USDA group × method, so a built-in stato's factors are **per gruppo**
(`core/food/states.ts` `STATI`, the medians of `LIFEOS/review/2026-12-04/stato/retention.py`); a
gruppo with no row is not offered the stato. His 9 cibi with `cooked.*` (0012) used the same table, one
row each (Patate vitC 75 % = the tubers' median). Fat lost from meat and the weight factor come from
USDA's yields (meat 2012, AH-102 1975; downloaded, OCR'd, not yet read): not in this round.
**The start guessed** (§3c (iii)): `startFromName`, ~30 stems; on his 155 cibi 42 named, and of the 43
in gruppi that take a stato 42 right (miss: «farro alla mediterranea»); tuned on the same cibi.
**Drawn:** kit `StatoTiles` under `ChoiceList` (the riga's marca hold), three looks — strip, fill,
number — on his 30 Nov (Patate), photos `LIFEOS/review/2026-12-04/stato/index.html`. Round only: the
pick is held in `EntryRow`, not saved; the voto does not follow it yet.

## 8. His answer on the round (4 Dec) — Q-323 replaced
- **W-83** (4 Dec, chat; verbatim, whole): «Il voto cambia molto perché va a modificare le qualità dell'alimento, quindi cambia anche il voto. Su questo, in teoria, poi dovremo anche valutare se aggiungere altri criteri o modificare e aggiustare dei criteri per adattarsi a questo cambiamento, intendo i criteri di valutazione in generale nei cibi. Per quanto riguarda invece la buccia oppure la parte edibile, come la consideriamo? Perché tu adesso hai messo solo metodi di cottura, ma non hai messo non so. Dobbiamo tenere conto del cambiamento del voto, dell'acqua e dei micronutrienti. Possiamo utilizzare contemporaneamente più design, come il riempimento dello sfondo, delle barre, il colore del testo, il colore del contorno, il pattern o qualche icona, senza però sprecare ulteriore spazio, quindi in modo compatto. Proponimi vari stili e diverse combinazioni. Poi, tra l'altro, per quanto riguarda le cose sbucciate, va controllato se effettivamente quei macro si riferiscono all'alimento sbucciato o meno, oppure se si riferiscono al peso della parte edibile. Tipo, se io prendo la costata e prendo le macro della costata, considera anche il peso medio dell'osso? Nel peso medio considera l'osso? Insomma, vanno pensate queste cose meglio. Per quanto riguarda i dati di contesto, anche questo giro ne hai raccolto tantissimo e in fretta. Sei al 67%, non so se te ne rendi conto. È strano perché io vedo 226.000 token rispetto a 1 milione di contesto. Qual è il criterio? Perché compatti costantemente? Forse c'è un bug nella barra e sono io a vedere male?»
- **Read as (Claude):** (1) the voto, the water and the micros follow the stato (the voto is the
  food's, so a stato changes it); later, maybe the food criteria themselves adjusted (a study, with
  W-25); (2) preparazione stati — sbucciato, disossato, the edible part — beside the cotture, and
  first a check of what each source's values are per: the edible part or the weight as bought
  (bone, peel); (3) no single look: several channels at once (ground fill, bars, text colour,
  border, pattern, icon), compact — a sheet of styles and combinations, each named by what it
  says. Q-323 closed by these words (no pick of a, b, c).
- **The next round** (design.md 3: a sheet of families, each named): 6–8 combinations, in the
  same place (Patate's marca held, 30 Nov), the voto beside each tile recomputed with the stato,
  and «Sbucciato» drawn. **Before it, checked on sources, not memory:** (i) CREA's tables give
  values per 100 g of edible part with a «parte edibile» column; USDA SR per edible portion with
  «refuse %» (his Clementine: SR28 refuse 23 %, export of 4 Dec); EU Reg. 1169/2011 labels per
  100 g as sold — to open and quote, and the costata (bone) found in CREA and USDA; (ii) the
  water: USDA yields (`yields-meat.pdf`, `ah102.txt`) read for the weight a stato leaves.

## 9. The second round (4 Dec) → Q-324
Plan's head: **open** (a look, W-83). **Sources, opened and quoted** (`LIFEOS/review/2026-12-04/stato/sources/`):
- **CREA** (alimentinutrizione.it, «Presentazione dati», Dec 2019): «I dati vengono presentati sia per
  100g di parte edibile (percentuale dell'alimento che viene effettivamente consumata dopo aver
  allontanato lo scarto)». «Patate, crude» (006500): parte edibile 83 %, acqua 80.6 g; «Bovino adulto o
  vitellone, costata, crudo» (101150): parte edibile **100 %** — CREA's costata is the muscle, no bone.
- **USDA SR28** (`sr28_doc.pdf`): refuse is «inedible material (for example, seeds, bone, and skin)…
  expressed as a percentage of the total weight of the item as purchased»; nutrients are «per 100 g of
  the edible portion». «Beef, rib, whole (ribs 6-12)… raw»: refuse **16 % «Bone»**; Clementines 23 %
  «Peel and seeds»; Potatoes 25 % «Parings and trimmings»; Bananas 36 % «Skin».
- **EU 1169/2011** Art. 31(3): the declaration is «for the food as sold»; 31(2) allows «after
  preparation» with instructions. A label is per 100 g of what is in the pack.
- **His costata answered:** a table's values (CREA, USDA) are per 100 g of meat without bone; a
  costata weighed with its bone has ~16 % bone (USDA), so its riga needs the parte edibile (FD-09),
  else the day counts the bone as meat. A label of a packed bone-in cut is per 100 g as sold (bone
  in): its share stays 100 %.
- **Water: CREA Tabella C** «Peso cotto (g) di 100g di alimento crudo (p. edibile)… Yield Factor»: the
  weight a cottura leaves, by food. The lost weight is water: CREA's patate 80.6 g water raw; 100 g in
  padella → 64 g with the same 19.4 g of solids, 70 % water (CREA «arrosto» 65 g, oil added).
**Built (round):** `states.ts` — each cottura's grams per gruppo (`yieldG`, Tabella C medians:
lessato veg 90, tubers 93, legumes 247, meat 76, fish 86, grains 236; al forno meat 67, fish 74; in
padella veg 46, tubers 64, meat 91; alla griglia meat 88, fish 69; none known for fritto, scaldato),
water per 100 g as bought = water + (grams − 100), never below 0; `preparazioniFor` — «Sbucciato»
(or «Disossato» for meat, fish) is FD-09's share, offered only to a cibo with a parte edibile, on by
default (FD-09 applies it today); off = weighed already peeled, or the peel eaten. Each tile carries
the cibo's voto with that stato (`day-brands.ts`: label and estimated micros through `applyStati`).
Six looks (A–F, kit.css «stato looks»), photos `LIFEOS/review/2026-12-04/stato2/index.html`
(`round2.mjs`; Patate's 83 % set in the **local** database only). Measured: the row 36 px tall,
sideways (536 px in 278), the same at 320; the page findings are the first round's (12 a photo,
alike in every look: not the row).
**Critic:** the voto moves 1–2 points (65 → 63 lessato): a cottura touches micros only, and the
share eaten scales everything alike, so per 100 kcal it changes nothing — the voto's colour is the
same band on every tile; a change of 1 reads only as a number. Water's band shows only where
Tabella C has the gruppo.

## 10. His answer on round 2 (4 Dec) — Q-324 answered «F, with changes»
- **W-84** (4 Dec, chat; verbatim, whole): «Allora, io ti direi tutto, però certe cose non vanno bene. Ad esempio, "crudo" non ha senso metterlo, basta non selezionare o deselezionare i metodi di cottura. Inoltre, togliamo il fatto che non è simile agli altri perché è decentrato rispetto agli altri perché non ha la barra, quindi non mi piace. E poi c'è tutto, cosa può esserci oltre che sbucciato eccetera? Essiccato, cos'altro ci può essere? Congelato, queste cose, quali altre cose? Cercale. E poi non mi dispiacerebbe avere sullo sfondo di ognuno magari il loro disegnino, che dici? Un loro disegnino sullo sfondo. E poi cos'è che indicherebbero con le barre? Non ho capito. Non è molto intuitivo, sinceramente. Per quanto riguarda quello che dici riguardo alle ossa. Non sussistono perché non è compreso nella parte edibile. Non capisco quale sia il problema che ti poni, solo perché ti ho fatto l'esempio adesso vuoi separarlo? Ma che senso ha? Perché negli standard non sono riportate cose del genere?»
- **Read as (Claude):** look F («tutto»), changed: (1) no «Crudo» tile — no cottura picked is the raw
  state; the start stays as data (già cotto still offers only «scaldato»), corrected in the cibo's box
  (§3b), never a tile in the row; (2) every tile alike (Crudo was off-centre with no bar); (3) the other
  preparazioni, searched in the standards; (4) each stato's drawing in its tile's background; (5) the
  bars unclear — each band was one nutrient lost, as long as the loss: not readable without a key;
  (6) the bone is the parte edibile, nothing apart: **he is right** — CREA and USDA give one share
  (USDA's «refuse» names what it is: bone, peel, seeds), so one preparazione stato, not «Disossato»
  beside «Sbucciato». My «set by hand» meant only that the cibo needs its share filled, as FD-09 says.
- **The standards' list (searched 4 Dec):** EFSA FoodEx2, facet F28 «Process» (ZB MED OLS, FoodEx2
  maintenance 2021), the branches a person can do at home between buying and eating: «Removal of
  external layer» A07LC (peeling; FoodEx2's own example «clementine peeled»); «Drying (dehydration)»
  A07KG, «Semi-drying» A07KL; «Freezing» A07KQ (under «Lowering temperature» A07KN); «Soaking» A07MS,
  «Reconstitution from… dehydrated form» A07MR; «Marinating» A07JT; «Smoking» A07JV, «Preserving with
  salt» A07JP; «Fermentation» A0CQZ; «Juicing» A07LN, «Pulping / mashing» A0C6N, «Grinding» A07LA,
  slicing, dicing, grating (A07KS); «Blanching» A07GF; «Washing» A07JG. **Draining** is not an F28
  process (only in food names); USDA R6 has it in its rows («drained», 260 rows) and «frozen», «dried».
  No «thawing» term exists. Cutting, grating, grinding, washing change no value per 100 g: no stato.
- **On his data** (export 4 Dec, names read): fruit to peel 3 fresh (Clementine — the only cibo with a
  share, 77 % —, Melone, Prugne); things in tins or oil 3 (2 «Ceci lessati», «Tonno al naturale,
  sgocciolato»: their labels are per drained weight already); bought frozen 6 (a start, not a stato);
  dried legumes to soak 0; dried, smoked, fermented, marinated at home 0.
- **The tile, round 3 (his direction, no question):** no start tile; each stato its Tabler drawing in
  the background, faint (lessato `droplets`, al vapore `steam`, al forno `flame`, in padella
  `egg-fried`, fritto `flame`?, alla griglia `grill`, scaldato `microwave`, parte edibile `lemon`,
  congelato `snowflake`, essiccato `sun`, ammollato `bucket-droplet`, frullato `blender`); fill + border
  + the voto (F) without the bars; what each stato changes, in words, in its «cos'è» under the row on a
  tap (Q-319 (a), one rule for every explained thing). → Q-325 for the list.


## 11. Q-325 by his «yc», and W-85 on freezing (4 Dec)
- **Q-325 (a)** by his «yc» (4 Dec): «Parte edibile» now, one stato named by what the cibo loses
  («Sbucciato», «Senza osso»); **«Congelato» held** for Q-326, since W-85 changes what it means.
  Undo: `git revert` of the round-3 commit.
- **W-85** (4 Dec, chat; verbatim, whole): «Senti, ma se tipo alcuni pasti invece poi li congelo, che succede? Il congelamento fa anche altri effetti, tipo la cosa dell'amido resistente, no? C'è anche quella roba, che tra l'altro forse abbiamo hardcodato in certe cose, o sbaglio? È un po' curioso perché forse negli gnocchi abbiamo... non lo so, dimmi tu. Quindi questo vuol dire che si dovrebbe applicare tutto questo anche ai pasti? O come funziona? Vedo che devo poter comunque inserire più stadi per ingrediente, o nessuno. Uso congelato come congelato da pre-cottura o post-cottura? C'è differenza? Immagino di sì. Non lo so. Fai delle ricerche a riguardo se ti servono. Perché se non cambia posso semplicemente mettere congelato anche prima della cottura e poi se congelo anche qualcosa che da crudo non era stato congelato è uguale. Oppure magari cucino qualcosa che era già precotto e congelato e poi... oppure era congelato, insomma.»
- **Read as (Claude):** (1) a pasto he cooks and freezes: do the stati go on the pasto? (2) cooling
  makes resistant starch: is it in the model, or hardcoded (gnocchi)? (3) more stati per
  ingredient, or none; (4) frozen before or after cooking: is there a difference?
- **Checked:** (2) nothing in the code moves resistant starch: it is a fibre kind
  (`core/food/kinds.ts` «resistant»), stored per cibo. His export 4 Dec: «Gnocchi di patate»,
  «Gnocchi di patate freschi (Nonna Mia)», «Patate» carry the tag `fibreTypes = resistant_starch`
  (v1); «Hummus» 0.6 g and «Pane grattugiato» 0.9 g carry an amount (an estimate). So his memory
  is right: it is data, not a rule. (3) none is the default today; one per group, two groups.
- **Searched (4 Dec, abstracts through a web search, full texts not opened):** cooling cooked
  starch makes resistant starch: white rice 0.64 g/100 g fresh, 1.30 after 10 h at room
  temperature, 1.65 after 24 h at 4 °C and reheated (Sonia et al. 2015, PubMed 26693746); chilled
  and reheated potato meals 73–85 % more RS than fresh, in vitro (Proc Nutr Soc 2020 abstract);
  repeated heating and cooling raises it in cereals, legumes, tubers (PubMed 19562607). No source
  found for the freezer apart from the fridge. Freezing itself costs few vitamins ("minimal losses",
  UC review; broccoli 60 days at −18 °C: the loss is from blanching, PubMed 17995854); USDA R6
  has one row for freezing alone, «FRUITS, FROZEN» (vitamin C 70 %, folate 95 %, K 90 %).
- **So, before or after cooking:** before, freezing changes almost nothing that is sourced (fruit's
  vitamin C), and the cottura after it counts as from raw; after, it is a cooked food cooled, then
  «scaldato»: the cooling is what makes resistant starch, in starchy gruppi. → Q-326.

## 12. The third round (4 Dec, built from W-84 and Q-325 (a))
Plan's head: **decided** (W-84's direction, Q-325 (a), Q-319 (a) for the text in place).
**Built:** kit `StatoTiles` — no start tile (the start stays data in `StatiOf`), no bars, no number;
every tile alike: its Tabler drawing faint behind the word (`Glyph` `stato`, table `stati` in
`boards-tools/icons.json`, the build script reads it: lessato `soup`, al vapore `steam`, al forno
`temperature`, in padella `egg-fried`, fritto `flame`, alla griglia `grill`, scaldato `microwave`,
sbucciato `lemon`, senza osso `bone`), the fill to what is kept of the thing it changes most, border
and voto in the voto's band; a tap that sets a stato shows its «cos'è» under the row (`InfoTile`
`explain`: what it is, what it changes on this cibo per 100 g as bought, the source on a second
tap). `preparazioniFor` → one key `parteEdibile`, `refuse` «sbucciato» or «senzaOsso» (meat, fish).
Looks A–E removed with the strip (his «tutto» picked F; undo: revert). The fill needed three classes:
`.k-box.bands .k-chip` paints every chip's ground in a box.
**Seen** (`LIFEOS/review/2026-12-04/stato3/index.html`, `round3.mjs`, Patate on his 30 Nov): row 36 px,
tiles 32 px, sideways at 360 and 320; «Al forno»: «Cambia, su 100 g come comprato: A −5 %, C −20 %,
Folati −20 %». Page findings 11 a photo, the same shut and open (round 2: 12, the start tile gone).
**Critic:** the page's sticky «Ripristina» foot covers the source line until he scrolls (the foot's,
not the row's); patate al forno shows no water (Tabella C's «arrosto» 65 g is not in `yieldG` for
tubers: oil added, §9); «Congelato» waits for Q-326.

## 13. Q-326 (a) by his «yc» (4 Dec): «Raffreddato» built, then parked
**Sources read** (Europe PMC abstracts; PubMed refuses scripts): Sonia et al. 2015 (PMID 26693746),
white rice «0.64 g/100 g, 1.30 g/100 g, and 1.65 g/100 g» fresh, 10 h at room temperature, 24 h at
4 °C then reheated; Raatz et al. 2016 (PMID 27132853) abstract: «chilled potatoes had more RS than
either hot or reheated», no numbers — hot 3.00, chilled 4.27, reheated 3.45 g/100 g only as
reported by others, basis not said, the paper not open; Yadav 2009 (PMID 19562607): three autoclave
cycles, dry basis (legumes 4.18 → 8.16 %), not one cooling.
**Built** (branch `stato-raffreddato`, ea605ad0, tested): a stato «dopo» multiplying the cibo's own
`fibre_resistant` by a ratio (the basis cancels): rice ×2.58 (grains_refined), potatoes ×1.15
(tubers), the reheated value, the lower; the gain leaves `carbs` for `fibre`, kcal −2 a gram (EU
1169/2011 Annex XIV); only for a cibo bought cooked — a raw value is raw starch, and what cooking
does to it is not sourced.
**On his export (4 Dec, every tubers and grains cibo):** offered on 6 — Filone rustico, Gallette di
mais, Pan bauletto, Pane grattugiato, Pane rustico, Sformato di patate — 5 of them breads, where
rice's ratio does not apply; it changes 1 (Pane grattugiato, the only one with an amount, 0.9 g).
Gnocchi and Patate start «crudo» and carry the tag, no amount; his rice and pasta are bought dry.
So the premise of (a) fails on his data: parked, not in PR #470. → Q-327.

## 14. W-86 (4 Dec): resistant starch from the starch; every combination; frozen vs cooled
- **W-86** (4 Dec, chat; verbatim, whole): «Dipende dal tipo di carboidrato, perché solo gli amidi diventano resistant starch. Abbiamo già dei dati sulla percentuale di carboidrati che sono di quel livello qualitativo, quindi potremmo farlo. E tra l'altro quello influenza anche la sazietà, l'assorbimento e altre cose utili. Senti, non mi dispiacerebbe fare più ricerca su sta cosa per implementare la cosa del resistant starch, perché è molto positivo e dovrebbe impattare sui voti, perché è molto positiva come cosa. E poi ti chiederei di testare non solo i singoli ma anche tutte le varie combinazioni, se possibile, o impedire alcune che sono concettualmente impossibili. E se quello che ti dicevo prima ha senso, cioè congelato prima e dopo, se congelato quindi è diverso da raffreddato, immagino di sì, e poi riscaldato, che significa? Avrebbe senso? Forse no.»
- **Read as (Claude):** (1) resistant starch from the cibo's **starch**, not its own RS amount; (2) more
  research, and it should move the voto; (3) every combination tested, the impossible ones refused;
  (4) frozen ≠ cooled? and «riscaldato» after it.
- **Checked on his export (4 Dec):** starch = carbs − sugars (EU carbs exclude fibre) — all **15** of
  his starchy cibi have both (Patate 17.5 g, Gnocchi 32.7, Ceci lessati 13.8, Pane rustico 36.3…).
  So (1) works where the RS amount did not (1 of 15). **The voto already rises:** `core/food/score.ts`
  judges fibre per 100 kcal and carbs per gram of fibre; RS counts as fibre (EU 1169 Annex I), so
  moving grams from carbs to fibre lifts it with no new rule.
- **Searched (4 Dec, abstracts and reviews; full texts not opened):** fridge vs freezer — cooked rice
  stored at 4 °C retrogrades more than at −18 °C (crystallinity 12.1 → 17.2 % in 7 days, PMC13163673;
  digestion rate −32 % at 4 °C vs −17 % frozen at −80 °C), and fast freezing at −18 °C «retards
  retrogradation» (freezing-rates study); popular reports say the opposite — **so cooled ≠ frozen**,
  ~~frozen makes less~~ **corrected in §16: the full text measuring RS itself finds the freezer higher**. Frozen **before** cooking makes none: RS3 forms only from cooked (gelatinised)
  starch. **Reheated after cooling** is real (leftovers): potatoes chilled 4.27 → reheated 3.45 g/100 g,
  above hot 3.00 (Raatz 2016, second-hand); rice reheated kept 1.65. Potatoes fresh 0.82 % → cooled
  1.60 % (Englyst method, ileostomy study, via a review, PMC3823506). Pasta, bread: no primary number
  found. **Voto:** RS lowers the glucose after a meal (meta-analysis, acute −0.65, 14 studies, BJN);
  satiety and energy intake «inconsistent» (systematic review) — so no extra weight beyond fibre.
- **Built now (no choice needed):** every combination the row allows tested — 405 (9 gruppi × 4
  starts × with/without a parte edibile: 72 none, 234 single, 99 pairs; `states-combinations.test.ts`):
  finite, non-negative, never more than bought (water aside), price and NOVA kept, the impossible
  refused (no cottura on a cibo bought cooked; «scaldato» only on one). **It found a bug:** peeled then
  cooked, the cottura's water was added per 100 g eaten to values per 100 g weighed (Patate: 1/0.83
  too much), and the result hung on the tap order — `applyStati` now applies in his order (prima, then
  the cottura) and scales the water by the share eaten.

## 15. W-87, W-88 (4 Dec): the tag on raw cibi; factors shown and set in place; stati on pasti
- **W-87** (4 Dec, chat; verbatim, whole): «Quindi attualmente abbiamo hardcodato le resistant starch anche in alimenti/ingredienti crudi solo perché io poi li preparavo sempre così. Allora vuol dire che dobbiamo riaggiustarli appositamente, o sbaglio?»
- **Checked:** no amount was invented; «Patate», «Gnocchi di patate», «Gnocchi di patate freschi (Nonna
  Mia)» carry v1's tag `fibreTypes = resistant_starch` and no kinds, so `macroKinds` (`kinds.ts`)
  splits **all** their fibre as «resistant» (1.6, 1.3, 1.3 g) — the fibre's kinds shown
  (`features/day/nutrients.ts`, `core/food/day.ts`); the voto uses the total fibre and the protein's
  kinds only (`score.ts` 156–169), so it is not touched. Raw potato fibre is not that starch. Hummus
  0.6 g and Pane grattugiato 0.9 g are estimates of the food as bought: kept. → Q-329.
- **W-88** (4 Dec, chat; verbatim, whole): «Senti, però il problema è che nei pasti, quando creo i pasti e seleziono gli ingredienti, devo selezionare determinate cose. Nell'elenco degli ingredienti io devo poter settare anche i fattori di ogni singolo stato, cioè poterli modificare, perché dipendono, non me li puoi fare tu di volta in volta, devo poterli settare io, non possono essere nascosti. Quindi magari o con la selezione, quando seleziono in generale, mi si visualizzano su tutte le possibili tutti i nutrienti macro e micro. Mi si apre una piccola casella di percentuale in più o di fattore eccetera che riguarda quella singola cosa e mentre nella timeline è solo in visualizzazione o nei pasti è solo in visualizzazione, anzi nei pasti non si vedrebbe o sì, nei pasti magari è solo in visualizzazione e magari non in percentuale, ma in somma di qualcosa, non lo so, o magari semplicemente niente. Ecco, invece nell'elenco degli ingredienti mi comparirebbe una tabella che deve essere modificabile in place, quindi non è che mi compare tutta un'altra zona nuova per i fattori, ma proprio in place dove stanno già i numeri. Che dici? Richiederebbe tanto più spazio e disordinerebbe tutto? Spero di no, perché altrimenti dovremmo fare una zona apposita per tutti i fattori, il che magari potrebbe essere più semplice e più comodo, può essere. Però sarebbe ripetitivo perché magari poi dovremmo creare di nuovo tutte le tabelle apposite per ogni fattore e magari indicare a cosa si riferisce tramite gli stili, i colori, le icone, il che sarebbe ripetitivo perché ce l'abbiamo già da altre parti e vedremo anche il dinamismo di come cambiano le cose eccetera, quindi sarebbe più semplice immagino. E per quanto riguarda invece la questione dei pasti, raffreddato, riscaldato, congelato, cioè raffreddato in freezer o in frigo eccetera, queste cose riguardano anche i pasti, ma probabilmente anche altre cose, tipo alcuni pasti magari sono composti semplicemente da ingredienti crudi e io poi li cuocio o no, o magari evitiamo semplicemente perché potrei creare composizione, cioè pasti di elementi singoli cotti. Forse sarebbe più semplice consentire solo pochi stati ai pasti, ovvero quelli che riguardano la conservazione e non la cottura. Non saprei. Tu che dici?»
- **Read as (Claude):** (1) every factor a stato applies visible and settable by him, never hidden;
  (2) set in place, on the numbers of the ingredient list, not a zone apart (rule 03, rule 05);
  view only in the pasto and the timeline; (3) a pasto takes only the stati of keeping (frigo,
  freezer, scaldato), the cottura stays on each ingredient. → Q-330, then a round (a screen for doing).

## 16. Q-328 (a): the numbers, from the full texts (4 Dec)
- **Siminiuc et al. 2026, Foods 15:1472 (PMC13163673), full text read** (Englyst method, round-grain
  white rice, per 100 g as eaten): fresh «approximately 1.78%»; 12 h at 20 °C «3.35%»; «Under
  refrigeration conditions (4 °C), RS values remained within a relatively narrow range of approximately
  2.96–3.37%» (24–120 h); «In the case of freezing (−18 °C), the highest RS values were recorded…
  a maximum of 3.98% after 2160 h» (90 days). **Correction:** §14's «frozen makes less» came from
  a search summary of crystallinity and digestion speed, not of RS; RS itself is higher frozen.
- **Starch of the cooked food** (USDA SR Legacy, FDC API): rice, white, long-grain, cooked (168878):
  carbs by difference 28.2 g, fibre 0.4 → starch + sugars 27.8 g; potatoes boiled, flesh (170440):
  20.0 − 1.8 = 18.2 g.
- **As a share of the starch** (the basis cancels; computed): rice fridge (3.17 − 1.78) / 27.8 =
  **5.0 %** (Sonia 2015, 24 h at 4 °C and reheated: 1.01 / 27.8 = 3.6 %; band 3.6–5.0); rice freezer
  (3.98 − 1.78) / 27.8 = **7.9 %** (90 days; 30–60 days lower, figure only); potatoes fridge 0.78 /
  18.2 = **4.3 %** (fresh 0.82 → cooled 1.60, Englyst method via PMC3823506; Raatz 2016, second-hand,
  3.00 → 4.27: 7.0 % if as eaten; band 4.3–7.0); potatoes freezer: no number — not offered.
  Reheated after cooling: potatoes keep (3.45 − 3.00) / (4.27 − 3.00) = **35 %** of the gain (Raatz,
  second-hand); rice keeps it (Sonia: reheated still +1.01 g).
- **The rule:** gain = starch (carbs − sugars, as the values stand) × the share; carbs − gain, fibre
  + gain, kcal − 2 × gain (EU 1169/2011 Annex XIV); `fibre_resistant` + gain only on a cibo that has
  its fibre's kinds (they are grams: on one with none, a lone kind would claim all its fibre — W-87's
  cause). Only after a cottura or on a cibo bought cooked (RS3 forms from cooked starch).

## 17. His 4 Dec «valuta come va modificato il piano… uniformare… generalizzare» — the review
- **His words** (4 Dec, chat; verbatim, whole): «Si, valuta come va modificato il piano e se va modificato qualcosa di quello che abbiamo già fatto, come le informazioni su come valutiamo, i design o determinate funzionalità. Dobbiamo capire se possiamo uniformare di più e generalizzare altri comportamenti che magari abbiamo tralasciato. secondo te?» (W-89)
- **Read:** this proposal §3b («FD-09 and FD-95 become one rule»), FD-95 (one-collection delta, line
  37) and `core/food/cooked.ts`, `kinds.ts`, `score.ts`, `judgements.ts` (the criteria's texts), his
  export (kinds counted: partial only for fat, 7 cibi).
- **One model — «come comprato → come mangiato»** (rule 01): an ordered chain, prima (parte edibile)
  → cottura → conservazione (In frigo | In freezer) → Scaldato; each step a factor per value with a
  sourced default and its band, his override in place (Q-330). Today four things say parts of it:
  (1) FD-09's share — already a stato, its factor the cibo's own field; (2) the cottura stati —
  derived from raw; (3) **FD-95 «Cotto»** — the cibo's *measured* cooked values and ratio, offered as
  a second copy of every confezione («Lidl · Cotto») — **a twin of the cottura stato**; (4) the
  conservation stati (§16). **Change to what is built:** FD-95 folds into the cottura: a cibo with
  measured cooked values uses them as that cottura's factors (measured beats derived, MOD-12), and the
  second copy of each confezione goes → Q-331.
- **One pattern for a number he can override** (Q-330): a derived number shown with its source and
  band, set in place where the number is — the stato's factor, and the same for any estimate.
- **Compositions:** a stato on a pasto goes on each part (totals = parts); the same for any
  composition (a pasto saved as a piatto).
- **Come valutiamo:** the voto judges the food **as eaten** — after its stati; one sentence in its
  intro; «Sazietà» and «Qualità dei carboidrati» read fibre, which now gains the resistant starch:
  their texts say «fibra (amido resistente compreso)». No new criterion (satiety evidence mixed, §14).
- **Kinds are grams** (Hummus 4.8 + 0.6 + 0.6 = 6.0 g of fibre): `macroKinds` splits by proportion,
  so a partial set claims the whole macro; the remainder should go to «nessuno» — counted: fat on 7
  cibi (Filone rustico 6.1 of 7.8 g…), none elsewhere. Small fix, decided (the fat-quality voto of
  those 7 moves), undo by revert.
- **Left for later, named:** food's water in the day's water (W-72 (3); the stati already compute it).
- **The plan, revised (this change's order):** (1) his word on round 3 → #470 merged; (2) **one build
  of the chain**: FD-95 folded (Q-331), In frigo / In freezer / Scaldato by §16, the kinds remainder,
  the impossible combinations refused by one rule (`allowed`), all combinations tested; Come valutiamo's
  and the stati's texts in the same slice; (3) Q-329's data repair (dry-run, his «migrate v2»); (4)
  Q-330's round: the factor in place, the pasto's keeping row; (5) the picks saved (a migration).

## 18. Q-331 (a) by his word (4 Dec): FD-95 folded, the old cooking removed — the coverage count
- **W-90** (4 Dec, chat; verbatim, whole): «Sì, allora, semplicemente your call, nel senso che le cose deprecate che si riferivano alla cottura precedente vanno eliminate e bisogna applicare i nuovi stati, semplicemente questo. Quindi ok.»
- **Doors into FD-95 (code, counted):** `core/food/cooked.ts`, `choices.ts`, `catalog.ts` (147, 735),
  `app/(app)/oggi/day-brands.ts`, `features/day/details.ts`, `DayView.tsx`, `EntryRow.tsx`, `brands.ts`.
- **His data (export 4 Dec):** 9 cibi carry `cooked.*` (19 fields each, no `cookedRatio`): Carote,
  Patate, Broccoli surgelati, Cuori di carciofo surgelati, Cipolla, Zucchine fresche, Lamponi, Mirtilli,
  Frutti di bosco surgelati; 10 riga values `cooked = 1`. **None is measured:** each source is the raw
  value × one USDA R6 row, named — «BLD, DRAIND» (Carote), «POTATOES, BOI» (Patate), «VEG, OTHER, CKD»
  (Broccoli, Carciofi) → lessato; «VEG, OTHER, ST» (Zucchine) → al vapore; «VEG, ROOTS, SAU» (Cipolla)
  → in padella; «FRUITS, FRESH…» (the berries: the row read whole at the fold).
- **So the fold loses nothing:** each becomes that cibo's own factors for its cottura (finer than the
  gruppo's median — Q-330's override, per cibo); each `cooked = 1` riga gets that cottura; then the
  `cooked.*` fields, the «· Cotto» copies and `cooked.ts` go (a data migration: dry-run, his «migrate v2»).

## 19. His word on round 3 (4 Dec)
- **W-91** (4 Dec, chat; verbatim, whole): «round 3 ok, yc go on». Round 3's look approved
  (`stato3/index.html`); #470 marked ready and auto-merged (rule 6); the chain build (§17's order, step 2) starts.

## 20. The chain build, slice 1 (4 Dec, §17 step 2; decided: §16, §17, Q-328 (a))
- **Built** (`core/food/states.ts`): four groups in his order — preparazione → cottura →
  conservazione (`inFrigo`, `inFreezer`) → riscaldamento (`scaldato`, no longer a cottura). One rule,
  `allowed(pick, start)`: one stato per group; no cottura on a cibo bought cooked; a conservazione
  only on cooked food; scaldato on a cibo bought cooked, or after a cottura only with a conservazione.
  `toggled` (a tap that breaks the chain takes what depended on it) and `offered` (the row shows only
  what may join) read it; the row grows as he picks (Lessato → In frigo → Scaldato).
- **Resistant starch** (§16's rule): gain = (carbs − sugars) × share — tubers 4.3 % in frigo; the
  gruppo `grains_refined` rice's 5.0 % in frigo, 7.9 % in freezer (its only measured food; potatoes
  no freezer); carbs − gain, fibre + gain, kcal − 2 × gain; `fibre_resistant` + gain only on a cibo
  whose fibre has its kinds in grams; scaldato after it keeps 35 % on tubers, all on rice. No sugars
  value → no gain (PRD-22). Tested on every combination (`states-combinations.test.ts`: the refusals
  checked against the rule, carbs + fibre conserved, 2 kcal a gram).
- **Texts:** the stati's «cos'è»; Come valutiamo's food intro («Giudica il cibo come lo mangi, dopo i
  suoi stati») and «(amido resistente compreso)» in Qualità dei carboidrati and Sazietà. Drawings:
  In frigo `fridge`, In freezer `snowflake` (`icons.json`, «raffreddato» replaced).
- **Dropped, with its reason — §17's «kinds remainder → nessuno»:** counted on the 4 Dec export
  (every cibo with kinds): protein 95, carbs 94 (one over: Cuori di carciofo 7.8 of 3.0), fibre 40
  equal; fat 85 equal, 17 over, **12 short** (not 7) — and short is the norm for fat: its kinds are
  fatty acids, and total fat also holds glycerol (fatty-acid factors ≈ 0.72–0.96 by food, lowest in
  cereals: Filone rustico 6.09 of 7.8 g). «Nessuno» for the rest would call most fatty cibi partly
  unknown; the share split stays. Two look like gaps in the data, not glycerol: Alesto (9.9 of
  69.1 g), Teriyaki (0.4 of 2.4 g) — fixed at their next edit. Undo: write the remainder back.
- **Seen** (`LIFEOS/review/2026-12-04/chain/`, `chain.mjs <w>`, Patate on his 30 Nov, 360 and 320):
  row 36 px, sideways; shut 5 tiles → Lessato 6 (In frigo) → In frigo 7 (Scaldato); Lessato off → 5.
  Page findings 8 a photo, the same shut as open (none from the row).
- **Critic:** (1) In frigo and Scaldato show no voto: alone they are not allowed, and the voto per
  stato judges one stato (W-83 (1)) — fixed in Q-330's round, where the pick is judged whole;
  (2) Scaldato's fill (35 %) says the starch kept, not a micro: the «cos'è» says it; (3) bread,
  gallette and rice starch get rice's numbers by gruppo (no study of theirs; rice is the gruppo's
  only measure), named in the source; (4) the picks are not saved yet (step 5).
- **Order changed (Claude, cheap):** step 3 (each `cooked = 1` riga → its cottura) needs a riga to
  hold a stato, which is step 5 (the picks saved): the two become one migration PR — the picks'
  storage, FD-95's per-cibo factors (`stato.<key>.<field>` catalog values from `cooked.*`, source
  the R6 row), the righe, `cooked.*` removed. Undo: split them again.

## 21. Q-332 (a) by his «yc» (4 Dec): the picks saved, FD-95 folded, the old cooking removed
- **His word:** «yc» (4 Dec, chat), on Q-332 shown with (a) recommended.
- **Built (FD-96):** a tap on a stato saves the riga (`setLineBrand` with its stati, the toast with
  «Annulla»): its snapshot as eaten after them (`eatenWith`), each stato a number («stato.lessato» = 1,
  the parte edibile its share, 100 when off); a marca changed keeps them. Micros are read from the cibo
  on each view, so `lineEstimates` applies the riga's saved stati too (`statiOfLine`); the resistant
  starch is in the snapshot's fibre, split there by the kinds' shares. A cibo's own factors
  («stato.<key>.<micro>», source its R6 row) win over its gruppo's (`withOwn`); its source shows in
  the «cos'è». Removed: `core/food/cooked.ts` and its test, `cooked` in `choices.ts`, `catalog.ts`
  (147, 735), `day-brands.ts`, `details.ts`, `DayView.tsx`, `EntryRow.tsx` (the «Cotto ·» twins),
  `brands.ts`, the word «Cotto» — the 8 doors §18 counted, each swapped (grep: no caller left).
- **Migration 0014** (data only, idempotent): each `cooked.<micro>`'s R6 % → `stato.<key>.<micro>`
  (STEWED, BOILED, BLD → lessato; SAUTEED, STIR FRY → in padella; STEAMED → al vapore; 100 % not
  written); each `cooked = 1` riga → its cottura (and its share when its cibo has one); `cooked`,
  `cooked.*`, `cookedRatio` deleted; Q-329's tag (`fibreTypes = resistant_starch` alone) deleted. A
  cibo with no R6 row named keeps everything (no loss).
- **Dry run on his 4 Dec export** (`LIFEOS/review/2026-12-04/stati-migration/`, loaded with main's
  code, then migrated): `cooked.*` 171 → 0 on 9 cibi; own factors 0 → 48 on the 9 (Patate lessato C
  75, Folati 75…; Cipolla and Zucchine in padella); righe `cooked` 10 → 0, `stato.*` 0 → 10 (all
  Carote, lessato); the tag 3 → 0; catalog values 5923 − 171 + 48 − 3 = 5797 ✓; a second run: the same.
  **Correction to §18:** Zucchine's row is «STIR FRY» → in padella, not al vapore.
- **Seen** (local, his 30 Nov, `chain/saved.mjs`): Carote opens with «Lessato» on (from 0014); a tap on
  «Al vapore» saves («Carote: Al vapore · Annulla»), kept after a reload; no «Cotto ·» tile.
- **Critic:** (1) the toast names the stati, not what changed (the «cos'è» does); (2) a pasto's
  ingredients in the Elenco take no stati yet (W-71's third place; Q-330's round); (3) the start
  is the cibo's (from its name), the same for each of its marche, so a marca change never breaks the
  chain; (4) In frigo's voto, as §20.

## 22. Q-330's round (4 Dec): the factors in place, the voto of the whole pick — plan
- **Read:** §15 (W-88 whole), §16, §17 («one pattern for a number he can override: a derived number
  shown with its source and band, set in place where the number is»), §20 critic (1) («In frigo and
  Scaldato show no voto… fixed in Q-330's round, where the pick is judged whole»), §21; Q-330 (a)
  and his note «riguarda sia nutrienti che micronutrienti e calorie»; rule 03, 04, 05, 10;
  `.claude/rules/design.md` 1–6; `stati-row.ts`, `StatoTiles.tsx`, `FactRow.tsx` (PAT-30, PAT-13:
  «a thing's other values as one sideways row of tiles… each one he can change edited where it
  is»), `IngredientTable.tsx`, `MealIngredients.tsx`, `day-brands.ts`, `states.ts` `touches`.
- **Where the numbers are today:** a stato's numbers live only in its «cos'è», as a sentence
  under the row («Cambia, su 100 g come comprato: A −5 %, C −20 %, Folati −20 %») — free text
  (rule 04), and not settable. The ingredient list's rows hold only the grams.
- **Plan (one screen, design.md 2):** the «cos'è» keeps its title and one line of what the stato
  is; the sentence of changes becomes the kit's `FactRow` (rule 10: the approved fact tiles, the
  same hold-to-edit `MisuraNumber`), one tile per value the stato changes: its name, the factor
  («×0,75»), under it the band of the studies («0,25–0,75 · 7 righe»; `bands.py`: min–max of the
  USDA rows behind each median, `LIFEOS/review/2026-12-04/q330/`); a hold types his own; his value
  says «tuo · fonte ×0,75». In frigo's tile: «Amido resistente 4,3 %», band 4,3–7,0 (§16).
  The source stays on the «cos'è»'s tap. Each stato tile's voto = the cibo's voto **after the tap**
  (the whole pick), so In frigo and Scaldato get one (§20 critic (1)).
- **Not in this round** (each its own, design.md 2): the pasto's keeping row; W-71's stati on a
  pasto's ingredients in the Elenco. **Not built until his word:** saving his factor on the riga
  (`stato.<key>.<field>` in the riga's values, as a cibo's own: no migration).

- **Built for the photos** (branch `stato-factors`): `BANDS` in `states-bands.generated.ts` (generated by
  `q330/bands-ts.py`, min–max of the rows behind each median), `touches` with its band; `picksOf`
  and `pickKey` (every allowed pick judged in `day-brands.ts`, `votoOf`); In frigo's `moves`
  (carbs, fibre, kcal on 100 g as bought, from `applyStati`); kit `Fact.note`, `MisuraNumber`
  `digits` (a factor opens as «0,75», not «0,8»); `factorsOf` in `stati-row.ts`. His factor is held
  on the screen only: not saved, not applied to the numbers.
- **Seen** (`LIFEOS/review/2026-12-04/q330/`, `q330.mjs <w>`, Patate on his 30 Nov, 360 and 320):
  Lessato → 8 tiles (C ×0,75 0,25–0,75 · Folati ×0,75 0,65–0,90 · Ca, Fe, Mg, Na ×0,95 7 cibi · K
  ×0,90 0,90–0,95 · Peso ×0,93); a hold on C → field «0,75»; typed 0,6 → «×0,60 tuo · fonte ×0,75»;
  In frigo → voto 65 (none before), Amido resistente 4,3 % (4,3–7 %), Carboidrati −0,8 g, Fibra
  +0,8 g, kcal −1,5. Measured (`gaps.mjs`): 4 px above, below and between the tiles, edges the
  «cos'è»'s, every tile 48 px.
- **Critic** (design.md 6): (1) 8 tiles at 320 show 2 whole — fixed: the band's note shortened
  («· 7 cibi» only when the band is one value); the rest scroll sideways (rule 05); grouping equal
  factors is Q-333 (b). (2) The open field makes the row 24 px taller (`MisuraNumber`'s field, the
  same in every `FactRow`) — fixed in the build: the field the value line's height. (3) The tiles
  say factors, not the riga's grams — the riga's numbers are in the box's Nutrienti (rule 03);
  Q-333 (c) if he wants them here. (4) The page check's new lines: «tiles touching» is the save
  toast over the next box (on every tap, not this row); «gaps 4/6/7 in k-box»: not these rows
  (4 px measured), not located. (5) A riga with no band (Peso: CREA's median alone) says its
  source in place of a band.

## 23. His word on the round (4 Dec): refused — the factors go in the micro columns
- **W-92** (4 Dec, chat; verbatim, whole): «No, ma non era quello che intendevo. Noi abbiamo già le colonne dei micro che mostrano le loro quantità. Perché non far estendere quella parte dei micro e far apparire i fattori lì, a fianco a ogni micro a cui si riferisce? Lo stesso vale per i nutrienti, fare una cosa simile. Così non mi fa impazzire, è un po' bruttino e poi senza colori, senza uniformità, è meno comprensibile, senza icone, senza disegni. Poi è grosso, occupa ulteriore spazio e io vorrei evitare di occupare ulteriore spazio.Cioè è tremendo che quando provo a modificare il fattore diventa anche più grosso e rompe la grafica. Orribile, questa cosa non dovrebbe mai accadere.Comunque mi sembra di notare delle inconsistenze nelle spaziature. Non so se sono volute o altro, ma vabbè.»
- **Read as (Claude):** (1) no new row: each factor beside the micro it changes, in the box's micro
  columns (`MicroSky`: the bars, and the «Etichetta» they open — symbol · amount · % of need), with
  their colours and drawings; (2) the same for the macros (the Nutrienti rows); (3) a field never
  changes a tile's size — anywhere (`MisuraNumber`; a rule, not this spot); (4) the spacing measured
  and made even. §22's `FactRow` in the «cos'è» goes; the bands, `picksOf`, the voto after the tap,
  `moves` stay (data, not look).
- **Study** (the base photographed: `q330/study/`, Patate on his 30 Nov): the Etichetta is a grid of
  12 cells (2 a line at 360), the pasto's totals; lighting a riga (A4, `part-light`) lights its share
  in the box's bars but not in the Etichetta. → Q-334.

## 24. Q-334 A by his «yc» (4 Dec): the round of the micro columns
- **His word:** «yc» (4 Dec, chat), on Q-334 shown with (A) recommended. Undo: revert the round's
  commit. It picks what to draw; the look is his at this round's stop (design.md 3).
- **Built for the photos:** `NutrientsData.foods[].micros` (each riga's micros as eaten, after its
  saved stati; `mealFoods`); `part-light` carries `LitFactors` (the box holds them, `PlanBox`); the
  lit riga publishes its stati's factors (`IngredientTable` → `factorsBy` in `StatoTiles`: one stato
  its band, two on one micro their product), open list or not; `MicroSky` with a lit food shows it
  alone (no cell for a micro it has none of; sale from its sodium), a dashed top on each bar (its
  height as bought = eaten ÷ factor), the factor in the share's place in the micro's colour, a hold
  types his own; while the field is open the band shows in the amount's place. `MisuraNumber`'s
  field takes the number's measured box (`.k-misin.fit`): every hold-opened field, everywhere. The
  Etichetta two a line from 320 (`minmax(104px)`; measured: no cell spills, his pasto and Patate),
  a lone last cell fills its line. §22's `FactRow` in the «cos'è» removed; its sentence of changes
  goes when the box shows the factors (rule 03). His factor still on screen only (not saved/applied).
- **Seen** (`q330/r2/index.html`, `r2.mjs <w>`, Patate on his 30 Nov, 360 and 320): the Etichetta
  9 cells (C 32 mg ×0,75 · B9 44 µg ×0,75 · Ca, Fe, Mg ×0,95 · K ×0,90 · Sale 0 g · I · Se); C's cell
  131 × 28 (360) and 111 × 28 (320) before, with its field, after; the day card's Etichetta 14 cells,
  none spilling, unchanged. Page findings: the same as the unlit Etichetta's, plus the save toast.
- **Critic:** (1) the macros (In frigo: carbs → fibre) are not drawn yet — the next round, the
  Nutrienti rows; (2) the Etichetta sits at the box's top, the stati row low in it: after a tap the
  dashed tops are out of view at 649 px (his phone) — fixed? no: Q-335 (b); (3) the toast covers the
  box's lower rows for 5 s after each stato tap (every save, not this round); (4) Sale on Patate:
  «0 g», no factor (a factor of nothing says nothing); (5) the other hold-opened fields (a cibo's
  amounts in its Etichetta, the gym's facts) take the new fit unphotographed — photos in the build.

## 25. His word on round 2 (4 Dec): view only in the pasto, edits on the food; smaller numbers
- **W-93** (4 Dec, chat; verbatim, whole): «È un po' complesso perché i micronutrienti indicati riguardano solo l'elemento selezionato e quindi anche i fattori, oppure tutto il pasto? Ci sono sia gli estratti dei pasti che gli estratti dei singoli ingredienti dei pasti, quindi deve funzionare tramite selezione e la visualizzazione e la modifica devono essere molto intelligenti. La modifica non deve avvenire dai pasti, deve avvenire solo quella generale del pasto, mentre per i singoli ingredienti la modifica deve avvenire solo nei singoli ingredienti. Per quanto riguarda la visualizzazione, sì, quella può avvenire per singoli ingredienti e anche nei pasti, però solo tramite visualizzazione, quindi semplicemente devi togliere la dotted line sotto e evitare che si possa modificare. E poi ti direi anche di diminuire il carattere, mi sembra un po' troppo grosso. È vero che poi entreremmo probabilmente in conflitto con l'uniformità generale perché probabilmente gli elementi di modifica hanno tutti lo stesso carattere e stessa dimensione minima, non lo so. Però come vedi è un po' troppo grosso, quindi non saprei. Quali altri problemi ritrovi, pensi? Perché ci sono le percentuali anche nella day card? Ah, vabbè, non riguardano, non so cosa riguardano. Vabbè, semplicemente rispetto al fabbisogno giornaliero. Ecco, anche lì dovrebbero essere un po' più piccole secondo me i font, delle percentuali intendo.»
- **Read as (Claude):** (1) a pasto shows a lit ingredient's factors **only to see** (no dotted line,
  no hold); in a pasto only the pasto's own stati are changed (its keeping row, a later round);
  (2) an ingredient's factors are changed **only on the ingredient** — the cibo's own factors
  (`stato.<key>.<micro>`, `withOwn`, Q-331 (a)), not the riga: this replaces Q-330 (a)'s «your change
  stays on that riga»; (3) the factor and the Etichetta's % (the day card too) smaller.
- **Done (round 3):** the factor plain text in `MicroSky`; the riga-level own factors removed
  (`useStatiRows`, `onFactor`, `LitFactors.save`, the band while typing); `.k-msky-pct` 14 px (was
  the display size; every Etichetta: the pasto's, the cibo's, the day card's); the head says whose
  columns they are («Patate · come mangiato»); sale under a gram two decimals («0,04 g», was «0 g»
  beside «1%»). Kept: `MisuraNumber`'s field in the number's box (W-92). Seen: `q330/r3/index.html`,
  360 and 320; no Etichetta cell spills (day card 14, Patate 9); page findings as before plus the toast.
- **Critic (his «quali altri problemi?»):** (1) in a lit Etichetta one column holds factors (×0,75)
  and shares (2%) — told apart by «×» and the micro's colour; kept; (2) on his phone the stati row
  and the columns are not on screen together — Q-336 (b); (3) the save toast covers the box's lower
  rows 5 s after each tap (every save) — a later fix, named; (4) the macros not drawn yet — the
  next round; (5) where the food's own factors are changed is not drawn — the next round (the
  cibo's box in Elenco: its stati row and its Etichetta, a hold types its factor).

## 26. Q-336 (a) and his «yc» on §25's critic (4 Dec): the cibo's own box
- **His word** (4 Dec, chat; verbatim, whole): «Q-336 a e yc per i punti critici che hai trovato. procedi»
- **Read as (Claude):** (a) = round 3 kept as shown, and now the food's box in Elenco: its stati
  row and its Etichetta, a hold types the cibo's own factor. «yc» on §25's critic = each pick
  taken: (1) one column for factors and shares, kept; (2) not taken (he chose (a), not (b));
  (3) the toast after a stato tap — removed (below); (4) the macros — the next round, as picked;
  (5) = this round. Undo: revert this round's commit.
- **Built (Claude's picks, logged):** the cibo's stati come from one builder, `ciboStati`
  (`day-brands.ts`), the riga's and the Elenco's (`library-data` `boxOf` → `FoodView.food.stati`);
  `stati-row.ts` moved to `features/box` (shared by day and library, no cross-slice import).
  PlanBox takes a `stati` slot, drawn under marche · confezioni as on a riga (W-71, rule 07),
  whose `lit` factors it puts in the box's light. On the cibo the row is a **lens, not a pick**
  (`statiTiles(…, lens)`): one stato at a time, every stato of its gruppo (In frigo too, the chain
  is a riga's), no Parte edibile (its fact tile is there). A tap: the micro columns are the cibo
  per 100 g after that stato («Patate · Lessato»; `MicroSky` `scaled`), each factor beside its
  micro; a hold types it (`MisuraNumber`, the band in the amount's place while typing, his own
  underlined) and saves `stato.<key>.<micro>` on the cibo (`setEstimate`, a cibo only, 0 < % ≤
  200); its marche read it. The label's amounts are not held while a stato is lit (they are as
  eaten then). In a pasto still only shown (W-93).
- **Critic (3) done:** a stato tap on a riga saves with no toast (`rebrand` `quiet`): the tile
  says it, a second tap undoes it; a marca pick keeps its toast.
- **Seen** (`LIFEOS/review/2026-12-04/q336/index.html`, `r4.mjs <w> [save]`, Patate, 360 and 320):
  the row «Lessato 63 · Al forno 64 · Fritto 64 · Alla griglia 64 · In frigo · Scaldato»;
  Lessato lit: C 14 mg ×0,75 · B9 20 µg ×0,75 · Ca, Fe, Mg ×0,95 · K ×0,90 · Sale ×0,95; C's
  field 145 × 26 (360), 125 × 26 (320), the band «0,25–0,75»; no new page finding. Saved:
  ×0,60 typed, reload → «C 11 mg ×0,60», `factor own`; put back to 0,75 (local preview data).
  Toast: Patate's Lessato tapped on his 30 Nov, no `.k-toast`.
- **Critic:** (1) the box's voto stays as bought (65) while a stato is lit; the tile says the
  voto after it (63) — kept: the box is the cibo as bought; (2) In frigo, Scaldato on Patate
  change no micro: a tap lights nothing beside the head — they change the starch (the macros'
  round); (3) a value typed equal to the gruppo's stays as his own (underlined) — kept: his word;
  (4) the macros not drawn yet — the next round (§25 (4)).

- **His word on it** (4 Dec, chat; verbatim, whole): «Però scusami, non mi pare che tu stia utilizzando lo stesso stile delle tile degli stati che abbiamo usato nei pasti. Erano tanto carini con tutti quegli stili, perché non utilizzi lo stesso elemento? Ogni volta che stai per creare una tile, pensa prima: esiste già da qualche altra parte rispetto a questo argomento? Vale la pena riutilizzarlo? È una regola che dovrebbe essere ovvia, scontata. Per il resto va bene, cambia giusto quello e dovrebbe andare tutto bene.»
- **Fixed (the cause):** the component was `StatoTiles` already; the box's rule for its own rows
  (`.k-zones > .k-hrow:not(.k-actrow) > *`, seven copies in kit.css) took the tiles' fill, voto
  border and height. The stati row is out of it (`:not(.k-actrow, .k-statorow)`), and flush with
  the box's rows. Measured against the pasto's row (Patate, Al forno): border rgb(236,166,107),
  the fill gradient, 32 px — the same; edges 33–327 at 360, 33–287 at 320, gaps 4/4.
  `RULES_LOG` Open (rule 4's third case), memory reused-piece-same-look.

## 27. «Your call» on Q-337 (4 Dec): the macros after a stato
- **His word** (4 Dec, chat; verbatim, whole): «Ti direi che a 320 sborda un po' dalla tile, l'evidenziamento eccetera. Però diciamo che il 3/20 non lo utilizzo, quindi sti cazzi. Probabilmente ci sono molti controlli che non ti ho detto di fare meglio sul rendering perché non entrano, son brutti, ma sti cazzi. Ti direi anche di abbandonare completamente la creazione del 3/20, però dai, continuiamo a farla. Per il resto, your call, continuiamo.»
- **Read as (Claude):** «your call» = Q-337 (a) (logged; undo: revert the round's commit). 320:
  a spill of the highlight at 320 seen by him — **parked** by his word (he does not use 320); the
  320 photos stay (rule 09 unchanged, his «continuiamo a farla»).
- **Built (the macros the same way, Q-335 (a)'s plan):** no new piece. `LitFactors.moves` (the
  stato's `moves`, stato §16) and `movesNote`; `Nutrients` reads the box's light as `MicroSky`
  does and draws a cibo's macros after the lit stato (`withMoves`, kit `nutrient-rows`): carbs lose
  the grams from their starch kinds in proportion, fibre gains them as its own kind «amido
  resistente» with «4,3 % dell'amido» beside it (its `origins` note), kcal 2 a gram; the label's
  numbers not held while it is lit (as the micros' amounts).
- **Seen** (`LIFEOS/review/2026-12-04/q337/index.html`, `r5.mjs <w>`, Patate, 360 and 320): In
  frigo: 88 → 87 kcal, carbs 18 → 17 g; Fibre: «amido resistente · 4,3 % dell'amido 0,8» +
  «senza stima 1,6»; Carboidrati: «amidi raffinati e tuberi» 17,1 → 16,3, fruit sugars 0,9 kept;
  no page finding.
- **Critic:** (1) the fibre ring says 2 g before and after (1,6 → 2,4 rounds to whole grams) —
  the rows say it; kept; (2) the share is shown, not typed yet: his own share would be a new own
  field (`stato.<key>.rs`) — Q-338; (3) on the cibo In frigo reads the label as if cooked (a lens:
  what the stato does to it); (4) the 320 spill, parked (his word).

## 28. Q-338 (a) by his «yc» (4 Dec): his own share of resistant starch
- **His word:** «yc» (4 Dec, chat), on Q-338 shown with (a) recommended. Undo: revert the commit.
- **Built:** a cibo's own share per stato, `stato.<key>.rs` (% of the starch; `RS_OWN`), among
  `OWN_FACTOR_FIELDS` only for the stati that make some (In frigo, In freezer); read by `ownOf` and
  `choices` beside the micros' kept; `withOwn` puts it in place of the gruppo's `rsShare`, so the
  cibo's box, a riga's snapshot (`eatenWith`) and a pasto's reads (`statiOfLine`) all use it. In the
  box, fibre's «amido resistente · 4,3 % dell'amido» is held to type it (`ColumnRow.originEdit`,
  `MisuraNumber` in the note); his own underlined. While it can be typed, that row's name is plain
  (no field inside the «cos'è» button); unlit, its «cos'è» is back.
- **Seen** (`LIFEOS/review/2026-12-04/q337/`, `r6.mjs <w> [save]`, Patate, In frigo, 360 and 320):
  the field 79 × 14 in the note's place; 10 typed, reload → «10 % dell'amido 1,8», `own`; the box
  85 kcal, carbs 16 g, fibre 3 g; no page finding. Local preview data keeps Patate's 10 %.
- **Critic:** (1) the field is 14 px tall (the note's size, W-92: a field never resizes its tile) —
  a small target; the hold starts on the whole note; (2) the row's «cos'è» is not reachable while
  the stato is lit; (3) the pasto's keeping row (In frigo on a pasto, W-88 (3)) is not built —
  parked to its own change, named in the handoff.

## 29. The pasto's keeping row (4 Dec; task 10, W-88 (3)) → Q-339
- **His word for it** (W-88, §15): «Forse sarebbe più semplice consentire solo pochi stati ai pasti,
  ovvero quelli che riguardano la conservazione e non la cottura»; W-93 (§25): «La modifica non deve
  avvenire dai pasti, deve avvenire solo quella generale del pasto». §17: «a stato on a pasto goes
  on each part (totals = parts)». His word on §26: «Ogni volta che stai per creare una tile, pensa
  prima: esiste già da qualche altra parte…?» (memory reused-piece-same-look).
- **Plan, built for the photos (Claude's picks):** no new piece — the `PlanBox` `stati` slot (the
  cibo's, §26) on the pasto's `MealBox`, the same `StatoTiles`. Its tiles: the stati of keeping and
  warming (conservazione, riscaldamento) some riga can take by the chain (`offered`); on when every
  riga that can take it has it. A tap sets it on each such riga (`toggled`, so In freezer replaces
  In frigo, and Scaldato goes when its conservazione goes), each saved as its own row's tap
  (`onBrand`, quiet, one after another); each riga's own row shows it at once (one state,
  `useStatiRows().keeping`). Its «cos'è» names the righe first («Vale per Patate. Cotto, poi…»).
  No tile fill (a pasto's righe change different things); no voto yet (Q-339). Raw righe are not
  touched (no conservazione without a cottura, W-86).
- **Seen** (`LIFEOS/review/2026-12-04/q339/index.html`, `r7.mjs <w>`, his 30 Nov «Purè e Ragù»,
  360 and 320): the row «In frigo · Scaldato» under the title; In frigo → «Vale per Patate»,
  487 → 479 kcal, carbs 55 → 52 g, fibre 7 → 11 g (Patate's own 10 % in the local data:
  271 g × ≈45 g starch × 10 % ≈ 4,5 g, 2 kcal a gram); Patate's own row «In frigo» on; a second tap
  puts it back. Scaldato before any tap reaches «Doppio concentrato» (bought cooked,
  `scald.mjs`). Page findings: the 5 the page had without the row (`base.mjs`, stashed), none new.
- **Critic:** (1) the tiles carry no voto (a riga's do) — Q-339; (2) one tap = one save per riga
  reached, one after another (here 1; a pasto of 6 cooked righe, 6) — kept for the round; one
  server call if he finds it slow; (3) a pasto with some righe kept and some not shows the tile off,
  and a tap sets it on the rest — kept (the tile says «all of them»); (4) Scaldato on «Doppio
  concentrato» alone is true by the chain (bought cooked) — kept; (5) the «cos'è» shows one line
  until tapped — fixed: the righe it reaches first.

## 30. His word on §29 (4 Dec): refused — one look for every stato, the pasto's too
- **W-94** (4 Dec, chat; verbatim, whole): «Ancora una volta non hai utilizzato i design che ti avevo detto. Perché non utilizzi sempre gli stessi design anche per frigo e scaldato? Non ha senso. Se non esistono, creali e uniformali a quelli delle altre stati e usali anche per i pasti.»
- **Read as (Claude):** a stato tile has three marks — its fill (`--kept`, what is kept of what it
  changes most, in that thing's colour), its voto's border and number (`--vtone`) — and §29's
  pasto tiles had none; In frigo and In freezer had no fill anywhere (their resistant starch was
  «a gain, said in words: not a fill», `statiTiles`). The cause is the data each tile gets, not the
  piece (`StatoTiles` was reused): every stato gets every mark, wherever it is.
- **Built:** `tileTouches` (`stati-row.ts`) — one mapping for every tile: the resistant starch fills
  as the starch that stays starch (100 − share), in the fibre's colour (Patate In frigo: 95,7 %;
  his own 10 % in the local data: 90 %). The pasto's tiles: the fill of what the stato changes on
  the righe it reaches (the worst kept, as a riga's), and the pasto's voto after its tap —
  `keepingVoti` (`day-brands.ts`): each riga reached read again as eaten after its new pick (its
  snapshot scaled by what the pick changes, `eatenWith` before and after; its `stato.*` said, so the
  micros follow by `lineEstimates`), the pasto judged by `mealScore`; a tile on shows the pasto as
  it is (as a riga's on tile, §22). The keeping rule moved to `core/food/states.ts` (`keepTakes`,
  `keepingKeys`, `keepingOn`, `keepingNext`): one rule for the client's taps and the server's voti.
- **Seen** (`q339/index.html`, `r7.mjs <w>`, 360 and 320): the pasto 59; «In frigo 61» fill 90 %
  fibre, «Scaldato 59» fill 95 % vitamins (Doppio concentrato), both border in the voto's band,
  32 px as a riga's; In frigo on → «In frigo 61 ON», Scaldato now 59 with fill 35 % (the starch
  gained that warming leaves on Patate); Patate's own row: «In frigo 66 ON» with its fill, beside
  Fritto 67, Alla griglia 67 — one look. Page findings: the pasto's photos the 5 the page had
  before; Patate's opened row adds 3 («2 looks in one row» ×2, gaps 4/6/8) — not compared with main.
- **Critic:** (1) the fill of In frigo is nearly full (90–96 %): it says «most of the starch stays»,
  as Lessato's 75 % says «three quarters of the C stays» — kept, one meaning for every fill; Q-340 (b)
  if he wants the share drawn instead; (2) the pasto's tile takes its fill from one riga when one is
  reached (Patate), the worst of them when several — kept (a riga's rule); (3) Patate's opened row's
  3 findings: the on tiles' ink look beside the off tiles' voto look is the approved «on» (two looks
  on purpose) — not checked against main; (4) one tap, one save per riga (§29 (2)), kept.

## 31. Q-340 (a) by his «yc» (4 Dec): the PR finished
- **His word:** «yc» (4 Dec, chat), on Q-340 shown with (a) recommended. Undo: revert #474's commits.
- **Done:** `keepingVoti` tested on a fixture (`day-brands.test.ts`: In frigo reaches the cooked
  Patate only and raises the pasto's fibre; a tile on shows the pasto as it is; Scaldato then reaches
  Patate, keeping 35 % of the gain); PR #474 ready, merged when `check` is green (no migration).

## 32. /tune-rules (4 Dec, his «yc»): a twin found — the cibo's box had In frigo, Scaldato with no voto
- The new gallery compare (`round-lib` `piecesOff`, design.md 4) on its first run, today's code:
  Patate's own box in Elenco «In frigo» and «Scaldato» «no --vtone, no .k-statovoto» — a lens on a
  raw cibo reads each stato alone, and In frigo alone is no pick the chain allows, so no voto was
  judged. The same remark as W-94 («uniformali»), so fixed in the same run: `ciboStati` judges each
  stato alone too (the label as if cooked, §27 (3)). Seen (`q336/r4.mjs 360`): «In frigo 68»,
  «Scaldato 65», no «one piece» line at 360 and 320.

## Questions
- **Q-339** (§29) — **Refused 4 Dec** (W-94), replaced by Q-340.
- **Q-340** (§30) — answered 4 Dec by his «yc»: (a) (§31).
