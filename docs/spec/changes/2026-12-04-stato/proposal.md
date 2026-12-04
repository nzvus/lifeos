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

## 4. The info tiles → Q-304
Today only the voto is explained («Come valutiamo», the `?` on a tile). He asks a tile for each
stato, each gruppo, «and what else is missing». Plan: every type and every value kind carries
a short text «cos'è · cosa tocca» declared once with it (like its fields, MOD-66); one kit piece
shows it in place when its tile is tapped (rule 05: no pop-up); a test lists every type, gruppo,
stato and misura with no text — the coverage, counted before any build and failing CI for a new one.

## Questions — in BACKLOG «Needs your answer»: Q-303, Q-304 (Q-301 folded into Q-303).
