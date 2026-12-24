# Change 2026-12-04-food-data — Cibi: i dati (macro session 1)

**Status:** §1 built and merged (#456, 4 Dec); §4 the marks' round answered (Q-313 (a), Q-314 (a), W-81); §5 merged (#457); §6 built 4 Dec. Branch `disusati-corpo`.
**Zoom:** Z3 (a pattern: a collection's chip that sets its rows apart, PAT-110) and Z4 (an
attribute computed on read: a catalog thing's «disusato», MOD-20).
**ORCA cells:** attributes of Ingrediente, Marca, Formato, Pasto salvato — «disusato» (derived,
never stored); no new object, relationship or action.
**Premises checked:** «the Elenco and the add are one collection» — `packages/kit/src/collection.ts`
`collect`, called by `Collection.tsx` 133 (the Elenco: `Library.tsx` 355; the add: `AddTile.tsx`
123) and `ChoiceList.tsx` 61; «uses are read in a window» — `core/food/catalog.ts`
`readFoodChoices` (`gte(entries.day, addDays(today, -days))`, 30 in the Elenco, 90 elsewhere), so
«never used» cannot be read from `uses` as it is; «the pasti are read wherever the cibi are» —
`library-data.ts` 79–84, `add-things.ts` 75; «disusato» grepped in `src`, `packages`,
`product.md`: 0, a new word; the counts below run on his 30 Nov export
(`LIFEOS/review/2026-12-04/disusati/rule.py`).

## Reading list (searched 4 Dec, all read)
BACKLOG W-63, Q-300 with his answer, W-65, W-66, W-68, Q-302, the session table; `model.md` MOD-20;
`changes/archive/2026-12-03-one-collection/delta.md` PAT-110, PAT-111, PAT-42; `.claude/rules/design.md`
(rules 0, 3, 6), `features.md`, `kit.md`; code `core/catalog/archive.ts`, `core/food/catalog.ts`
(`readFoodChoices`, `readRecipeChoices`), `core/food/choices.ts`, `core/things/things.ts`,
`oggi/add-things.ts`, `oggi/elenco/library-data.ts`, `features/library/Library.tsx`, `library.ts`,
`features/add/AddThings.tsx`, kit `collection.ts`, `Collection.tsx`, `AddTile.tsx`,
`ChoiceList.tsx`; `reads.db.test.ts` and `reads-baseline.json`; his export of 30 Nov; the page
`LIFEOS/review/2026-12-04/disusati/` (`list.py`).

## Why (the user's words)
- W-63 (4 Dec, chat; verbatim, whole): «Si... senti, robe come i muffin, e altre cose che ho usato
  quasi per nulla, puoi eliminarle dal db... o per lo meno dall elenco, cosi come marche e
  confezioni che ho usato pochissimo e o molto tempo fa»
- Q-300 (a), his answer 4 Dec (verbatim): «300 a» — «disusato» computed on read, nothing written:
  «a thing never used and made ≥ 30 days ago, or used ≤ 2 times with none in 60 days, leaves the
  Elenco's list and the add, found only by its name in a search or under a filter «Disusati»; it
  comes back by itself once logged; the thresholds one constant».
- W-65 (4 Dec): «Magari lascia le le gli ingredienti dei pasti.»

## §1 Q-300 (a) — «disusato» on read. The plan (4 Dec, `ap`)
**The lines it rests on.** MOD-20: «archivia · ripristina · elimina (only if unused, else archive).
Archived = out of pickers, kept in history» — «disusato» is a third, softer state: nothing written,
so nothing to restore. PAT-110: «one band of chips… the filters first, a thin line, then the sort
keys» and «A place is a preset of it» — the filter «Disusati» is a chip of that band, no new
piece. `collection.ts`: «A row is in when every chip on is its type or one of its chips».

**Options weighed.** (1) the rule in each caller (the Elenco filters its rows, the add its
things): two copies, and the search would not find them — against «one engine» (MOD-66, rule 01).
(2) **Picked:** the rule once in `core/catalog` (pure, type-blind), the fact on each row as a
chip, and the engine knows a chip can set its rows **apart**: out unless the chip is on or the
search names them. Every collection gets it; a caller only declares the chip. (3) archive them
(Q-300 (b)): refused by his answer.

**Counted on his 30 Nov export, the rule as of 4 Dec:** cibi 64 of 121 leave the first list (60
never used, 4 rare; 2 more are never used but in a pasto salvato: kept); pasti salvati 3 of 19
(«GP melone», «GP nocciola», «GP panna»); marche 28 + rare, confezioni 33 + 4.

**Decided by Claude (each with its undo):**
- *The types:* ingredienti (and assunzioni) and pasti salvati, in the Elenco and the add.
  Marche and confezioni inside a cibo's box and a riga's choice: **not built, counted first**
  (tasks.md 2): on his export a disusata marca would shorten 2 choices, a confezione 1. Esercizi, schede and percorsi **not**: his words
  are on food, session 1 is «Cibi: i dati», 44 of his 68 esercizi were never done and the gym waits
  for his directions (session 7). Undo: add the type's rows to `disusedKeys` in its reader.
- *Kept, never disusato:* an ingredient of a live pasto salvato (his W-65), one of his preferiti
  (a dock pin is his explicit will). Undo: drop the `kept` argument.
- *«None in 60 days»* = the last use is 60 days old or more; *«made»* = the day it was created.
- *«Found only by its name»* = the search matches its name (the matcher's 2 or more), not its
  other words (a marca under it, a name merged in).
- *The chip is drawn only where a list has a disusato* (rule 03: no chip for nothing), last of
  the filters.
- *No new read:* the all-time count and the last day ride on the two reads that count the uses
  (`count(*) filter (where day ≥ …)` keeps the windowed number as it was). The ceilings stay.
- *A sixth change folder* while Q-309 is open: the session table says «one row = one zone = one
  change when it starts». Undo: fold it where Q-309's answer says.

**Built 4 Dec (task 1; `ap`):** the rule `core/catalog/disused.ts` (`DISUSED`, `disused`,
`lifeOf`), which of his cibi and pasti `core/food/disused.ts` (`disusedFood`); the life (uses
ever, newest day, day made) on the two reads that count the uses — `/oggi` 39 and `/cibo/elenco`
19 reads, as before; the kit engine's chip set apart (`collection.ts` `collect` `apart`,
`Collection` chip `apart`, `AddTile` `filters`); the Elenco's lists, the add on Oggi and a riga's
add carry «Disusati». **Seen** on his 30 Nov export in the local app, today 4 Dec, at 360 and 320
(`LIFEOS/review/2026-12-04/disusati/see.mjs`, `q300-*.png`): Ingredienti 57 in the first list, 64
under «Disusati» (121 in all); Pasti salvati 14 and 5 (GP melone, nocciola, panna never logged; GP
burro d'arachidi and GP pistacchio once, over 60 days ago; «Gelato Proteico», never logged, stays:
it is a line of its figli); «cumino» typed finds Cumino; Esercizi: no chip, 68 rows as before;
the add's band ends its filters with «Disusati». **Not seen:** production (the PR is a draft).
**Critic pass (design.md rule 6), each with its resolution:** (1) «Disusati» is the band's first
chip (PAT-110: «the filters first») though it is the one he will use least, and at 320 it pushes
«Kcal» out of sight → Q-310; (2) under «Disusati» sorted by «Uso» every row says «0 volte» (rule
03) — left: the key is his pick and «Nome» is one tap away; (3) a disusato found by the search
carries no mark saying so — left: it needs none, logged once it is back (a mark would be a word
for a state that ends by itself); (4) the Elenco does not read his preferiti, so a preferito
never logged would be disusato there and not in the add — named, no case on his data (his
30 Nov export holds no pin: `settings.prefs.dock` is null); fixed with the first read that brings the pins to the Elenco; (5) the
add's «Cerca tra 230 cose» still counts the disusati — right: the search finds them.

## §2 W-77 — his receipts (4 Dec)
- **W-77** *(his 4 Dec, chat, while Q-300 was being built; verbatim, whole)* «comunque ho scaricato
  molti scontini lidl e esselunga.» **Read as (Claude):** the receipts the backlog waited for
  («Waiting for you: his Lidl Plus receipts», W-66, W-68) are on disk. **Placed:** session 1; joins
  W-66 («cerca di incrociare i dati con quello che trovi in quei supermercati»), W-68 (only what
  he eats often: Capsula Lavazza, Tahina, Star brodo, Italiamo passata) and Q-302 (a) («their
  confezione from his receipts when one matches»). **Found on disk, 4 Dec:** 27 images named
  `YYYY.MM.DD_<number>.png` — 26 in `~/Syncthing/` itself (1 Aug – 22 Nov; two are copies «(1)»)
  and 1 in `~/Syncthing/Inbox/` (29 Nov) — and 2 small PDFs `2026-12-04_11-05*.pdf`. Not read yet.
  **Formalized:** read every receipt once into one table (day, shop, line, price, quantity),
  kept beside his exports, never in the repo; match its lines to his cibi's marche and
  confezioni (name, price, size); what matches gives a price observation with its day and shop
  — written to his data only by a migration he runs (Q-302 (a)), never guessed (PRD-22).

**Read 4 Dec (`ap`; nothing written to his data, nothing in the repo):** the 27 images are 25
Lidl receipts (Matera 1–22 Aug, Milano 31 Aug – 29 Nov; two files are second copies) and the PDF
one Esselunga receipt (10 Nov, the two PDFs are the same). Read by OCR (`tesseract`, the one
language installed reads them) and `pdftotext`; **every receipt's lines add up to its own total**
(26 of 26; 4 slips of the OCR read on the image and corrected, named in `parse.py`): 266 lines,
763,93 €. Kept beside his exports, `LIFEOS/receipts/`: `receipts.json` (day, shop, line, price,
pieces, per kg), `ocr/` (the text down to the total — no payment slip), the tools (`ocr.py`,
`parse.py`, `match.py`). **Matched to his 30 Nov export** (`match.py`, each pair read by Claude on
both lists, `matches.json`): 141 lines are 42 of his things (40 with a confezione): the price is
the app's on 20, changed on 13, new on 3 (Passata Italiamo Ciliegino 0,89–0,99 €, Gran Brodo Star
2,49 €, Gusto Pronto farro 1,89 €), differs by over 30 % on 4 (gnocchetti 0,79 against 1,20 €;
Coca-Cola Zero, Yogurt greco, Doppio concentrato: likely another pack), and 2 cibi have no
confezione to hold it (the wings, the sformato); 39 lines have more than one answer (12
questions on the page, A–L); 39 lines are food not in his Elenco (36 names); 32 are not food.
**Not found in any receipt:** Capsula Caffè Lavazza, Tahina (W-68's other two). A size is on
no receipt line but where the name says it («PATATE 4KG»): the receipts give prices and days,
not the missing sizes. His page: `LIFEOS/review/2026-12-04/receipts/index.html`. Asked: Q-311.
Product.md §4 «Receipt reading: not now» stands: this is one reading outside the app.

## §3 W-78 — his answers on the receipts, and «preferiti» (4 Dec)
- **W-78** *(his 4 Dec, chat, after the run's report; verbatim, whole)* «Allora, per quanto riguarda le righe con più di una risposta: / - Le uova, prendi quelle più costose. / - Il tonno, prendi quello al naturale, senza olio, della Lidl. / - Il cioccolato fondente, prendi quello al 50% tutto. / - Per quanto riguarda gli gnocchi, prendi quelli da 1 kg grossi che costano 1 euro. / - I filetti di merluzzo, cerca di minimizzare le voci nell'elenco, di eliminarle e di insomma, tanto. / - Per i savoia, allora, alle volte la Lidl fa le versioni XXL delle marche che ci sono già, quindi confezioni più grosse a prezzo un po' minore. E quindi vale per i savoia, vale alle volte per i macinati, per esempio, o per le carote. / - Carote senza peso, alle volte le prendo quasi sempre in confezioni già fatte. / - Macinato, fammi vedere. Sì, macinato. / - La Coca-Cola Zero senza caffeina, prendi quella più costosa, anche la Coca Zero normale. / - Il pesto, tendenzialmente quasi sempre sì, ogni tanto quando compro alla Lidl prendo quello della Lidl, ma dovrebbe essere uguale. / - La crema alle nocciole è quella di Esselunga che costa leggermente di meno di quella che si vende un po' ovunque invece, che non mi ricordo come si chiama. Quella della stessa marca di tre cioccolata, non mi ricordo, vabbè, lasciamo perdere. / - Gli altri cibi non nell'elenco, lasciali perdere. Per quanto riguarda i disusati, a questo punto aggiungiamo anche un'altra cosa simile che sono i preferiti, che sostanzialmente sono lo stesso ma all'opposto, e quello invece ha priorità rispetto alla visualizzazione dei filtri. I loro settaggi devono essere configurabili dalle impostazioni. E come lo facciamo? Magari mettiamo una piccola stella o un segnalibro su determinati elementi. Questo può applicarsi a tutto, cioè i disusati e i preferiti deve essere applicato a tutti gli oggetti nell'elenco, anche riguardo il corpo. Magari mettiamo tipo un segnalibro o una di quelle icone in alto a sinistra, in alto a destra, non lo so, dove lo faresti? Provami i vari design. Magari non necessariamente un segnalibro, però penso che vorrei una cosa che non occupi spazio, una cosa sopra il design attuale, non che crei altro ingombro. E come dovremmo pensarla? Credo ci sia nel backlog un riferimento a questa cosa già. Per il resto, ok. Your call.»
  **Read as (Claude), the receipts' letters** (`matches.json` `ask`, the page's A–L):
  A uova — the other egg lines are his «Uova»; its price is the dearest seen (2,49 €) ·
  B tonno — the Lidl can «al naturale» is his tonno: its marca becomes «Lidl», price 1,49 € a can;
  the can's drained grams are on no receipt: read from the label or Lidl's page with its source
  before any write (PRD-22) · C cioccolato — every «CIOCC. FONDENTE» line is the **50 %**
  (0,85 € newest; 1,29 € in August) · D gnocchi — the 1 kg ones at about 1 €: the 1,39 € line of
  31 Aug writes no price · E merluzzo — no new confezione, the three lines dropped; fewer voci,
  not more (the other merluzzo things join his delete list) · F passate — not answered: nothing
  written · G, H carote, savoiardi, macinati — Lidl sells an **XXL** of a marca already there
  (bigger, a little cheaper): a second confezione «XXL» of the same marca; «CAROTE» 1,19 € is the
  1.250 g pack (same price as «CAROTE XXL 1250G»), «CAROTE SFUSE» stays per kg; the Savoiardi
  XXL's grams from the label first · I macinato misto — yes, «carne italiana · 500 g» ·
  J Coca-Cola — one «Coca-Cola Zero», with or without caffeine, at the dearest price seen ·
  K pesto — yes: Esselunga's is the one he nearly always buys, a marca «Esselunga» of «Pesto
  alla genovese» with Lidl's values («dovrebbe essere uguale») · L crema di nocciole — yes, it is
  Esselunga's: the marca named, 4,69 € · the food not in his Elenco: left.
  **«Per il resto, ok. Your call» → Q-310 (a), Q-311 (a)** (the chip first on the band, as built;
  every recognized line a price with its day and shop, in Q-302 (a)'s one migration — still
  dry-run first, still his «migrate v2»). Undo: write (b) or (c) in BACKLOG before the migration.
  **Read as, the new ask:** (1) **preferiti** are the disusati's opposite — things he uses most —
  and come **before** the filters in what a list shows; (2) both rules' settings (the thresholds)
  are his to set in Impostazioni; (3) both apply to **every** object of the Elenco, Corpo too
  (esercizi, schede, percorsi) — against Claude's pick in §1 («Esercizi, schede and percorsi
  not»), which his word overrides; (4) a preferito carries a **mark on the thing** that takes no
  room — a small star, a bookmark, an icon on a corner, over the look as it is; (5) «provami i
  vari design». **Placed:** joins W-24 and Q-289 (a) (3 Dec: «one flag, the dock's pins made it;
  first in «Adesso», a sort key «Preferiti» everywhere») and MOD-67 (`one-collection` delta: «WHEN
  he holds a thing and taps «Preferito»… come first in «Adesso»») — there a preferito is **set by
  him**; here he says «lo stesso ma all'opposto», so also **found by use**. Both can hold: one
  mark, set by his hold or reached by use (asked: Q-312). Session 4 holds MOD-67's build; the
  rule and its settings are this session's. **Formalized:** MOD-20's «disusato» gets its twin
  «preferito» in the same file and constant (`core/catalog/disused.ts`), both for every catalog
  type; a row's corner mark as a kit piece; the thresholds in Impostazioni. **A look he has not
  seen:** the mark is drawn first as one round on his data — the Elenco's row of a cibo, a pasto,
  an esercizio at 360, 6–8 families side by side (corner star, bookmark tab, a rim, a dot on the
  icon, the name's weight…), each named after its source — then his word, then the build.

- **W-79** *(his 4 Dec, chat, after W-78 was read back; verbatim, whole)* «A questo punto
  aggiungiamo una cosa simile anche ai disusasti per simmetria, oppure un altro tipo di tag di
  design, oppure lo applichiamo al design stesso.»
  **Read as (Claude):** a disusato shows on the thing too, as the preferito does — a twin mark,
  another kind of tag, or the row's own look saying it. It overrides §1's critic point («a
  disusato found by search has no mark»: left). **Placed:** joins W-78 and Q-312, one round for
  both states. **Formalized:** the round (tasks.md 3b) draws each family as a pair — preferito
  and disusato on the same rows — and one family is «the design itself» (the disusato's row
  dimmed, no mark added: Claude's pick, a second corner mark would compete with the preferito's
  and VIS-20 «never colour alone» is kept by the chip's word). Nothing built before his word.

- **W-80** *(his 4 Dec, chat, after W-79; verbatim, whole)* «Ovviamente per ogni cosa devo poter
  decidere manualmente se aggiungere nei preferiti o togliere, così come aggiungere o togliere
  dai bis usati. Quindi deve esserci anche la cosa manuale oltre che automatica. per il resto yc»
  **Read as (Claude):** on every thing, his hand puts it in or takes it out of preferiti and of
  disusati («bis usati» = disusati, a dictation slip); the rule by use stays beside it.
  **«per il resto yc» → Q-312 (a).** **Formalized (decided by Claude, under his «yc»):** each
  thing holds one stored choice of his, three values — preferito · disusato · none — and none
  means «as the rule says»; his choice always wins over the rule, both ways (a thing he took out
  of disusati stays out however little he uses it; one he took out of preferiti is not put back
  by use). One value, not two flags: a thing is never both. Set by the hold on the thing
  (MOD-67's «Preferito», with its twin «Disusato» and «Come da uso»). This changes Q-300 (a)'s
  «nothing written»: the rule is still computed on read, his choice is a column — a migration,
  its own PR, never auto-merged, he runs «migrate v2». Undo: before the migration, write the
  other reading here; after, the column is dropped by a second migration (no logged data in it
  but his marks). The hold's look and the marks are the round's (tasks.md 3b): not built
  before he has seen them.

## §4 The marks' round — preferito and disusato on the thing (4 Dec, `ap`)
**Reading list (searched, all read):** §3 above (W-78, W-79, W-80, whole); BACKLOG Q-312 with his
«yc»; `2026-12-03-one-collection/delta.md` MOD-66, MOD-67, PAT-41, PAT-42, PAT-110 (the rows);
`2026-11-29-add/delta.md` 30–38 (ACT-50, the word «preferito»); archive W-24, Q-289, Q-135;
PAT-99, PAT-13; design.md rules 0, 1, 3, 4, 6, VIS-20, VIS-21, VIS-22, VIS-41, VIS-85, VIS-110;
memories rule-02…05, rule-07, rule-10, `no-second-bar-in-a-box`, `photograph-every-piece`,
`fewer-photos`; kit `ThingBox.tsx` (`SHUT_ROW`), `Glyph.tsx` (its corner mark `k-tool`), `kit.css`
(`.k-shape`, `.k-shape.planned`, `.k-tool`), `collection.ts` (`setApart`, `FAV`); `core/catalog/
disused.ts`, `core/food/disused.ts`, `core/things/things.ts` (`rankNow`, `thingFacts`); his export
of 30 Nov; the earlier round's way (`review/2026-12-02/w48/shot.mjs`).

**The lines it rests on.** His W-78: «una piccola stella o un segnalibro… in alto a sinistra, in
alto a destra… una cosa che non occupi spazio, una cosa sopra il design attuale, non che crei
altro ingombro… Provami i vari design»; W-79: «una cosa simile anche ai disusati per simmetria,
oppure un altro tipo di tag di design, oppure lo applichiamo al design stesso»; W-80: «per ogni
cosa devo poter decidere manualmente se aggiungere nei preferiti o togliere». Q-312 (a): «the
mark drawn first as a round of 6–8 families on his rows (cibo, pasto, esercizio at 360), each
family a pair». design.md 3: «one sheet of 6–8 different families, each named after its source»;
1: «the real app… shown as photos of the real screen… with his data». VIS-22: «Previsto · fatto ·
saltato is the box's shape: outline + hatch» (so a faint rim already means «previsto»).
VIS-21: the dot is a voto's mark (so no dot family). `Glyph`: the icon's corner mark sits
bottom-right (`.k-tool`), counted on his three lists: 0 of 57 + 14 + 68 rows carry one today.

**Counted on his export** (`LIFEOS/review/2026-12-04/preferiti/count.py`, `keep.py`; today =
30 Nov): by Q-312 (a)'s rule (logged on 8 days or more of the last 28) the preferiti are 19 of
121 cibi, 4 of 19 pasti, **2 of 68 esercizi, 0 of 9 schede**, 0 percorsi — a gym thing comes
round every 4–5 days (14 session days in 28; 9 esercizi stand at 7 days). And the Elenco's
first list of cibi («Uso ↓», 10 rows) would carry the mark on **10 of 10** rows. The rule as
written fits neither end → Q-313. Disusati beyond food, by §1's rule: 45 of 68 esercizi (44
never used, the seed of 2 Oct), 6 of 9 schede, 0 of 5 percorsi.

**The round** (his page `LIFEOS/review/2026-12-04/preferiti/index.html`; tools beside it:
`round.mjs` draws each family on the live rows by CSS and one small element, the repo untouched,
`hand.mjs`, `sheet.py`, `tool.mjs`): eight families, each a pair, on his real rows at 360 —
Ingredienti (search «cioccolato»), Pasti salvati («g»), Esercizi («leg»), the one place a
preferito and a disusato meet (a search by name). A star on the icon's free corner · B bookmark
ribbon · C folded corner · D a notch on the left edge · E the rim · F the icon tile filled · G
the name's weight · H star for the preferito, the row dimmed for the disusato (Claude's pick,
as §3 said). Measured in every family at 360 and 320: rows as high as today (56 and 46 px), the
name tile where it was; only G moves a name's cut. His hand (W-80): two tiles on the open
box's own actions row (star · struck eye, before unisci · ? · elimina), lit when the thing is
in that state; five tiles in the row, 56 × 36 at 360, 48 × 36 at 320, nothing scrolls.

**The critic pass, each with what was done:** (1) 8 of 28 marks every row of the first list →
Q-313; (2) it marks 2 esercizi and no scheda → Q-313; (3) H's dimmed row greyed the voto —
fixed: the voto keeps its colour; (4) the star first made a row 15 px higher — fixed, measured
again; (5) «taking out» by hand had no value to live in (below). Named per family on the page:
E's faint rim is the «previsto» look (VIS-22), C sits on the voto's tile, F outweighs the voto
(VIS-110), G cuts the name sooner, A's struck eye is hard to read at 10 px.

**Decided by Claude (cheap, each undone by writing the other reading here before the
migration):** his stored choice has three values — preferito · disusato · **normale** — and no
value means «as the rule says»: W-80's «togliere» («one he took out of preferiti is not put
back by use») needs a value of its own, which «none = as the rule says» could not hold. The
dot family is not drawn (VIS-21: a dot is a voto's mark; the herb dot is «edited», VIS-86).
The mark in the add on Oggi and in a marca · confezione choice is not photographed in this
round: the same row (PAT-110), shot there with the build.

**Asked:** Q-313 (who is a preferito by use: the 5 most used of each type · 8 of 28 as written
· no mark by use) and Q-314 (the pair: H · his letters · none, with a reference). Nothing is
built before his word (design.md 3).

## §5 Q-302 (a), the code — a new riga starts on his usual marca · confezione (4 Dec, `ap`)
**Reading list (searched, all read):** BACKLOG Q-302 with W-65, W-66, W-68, Q-293, Q-298, Q-311;
§1–§3 above and tasks.md; `2026-12-03-one-collection/delta.md` PAT-111 («a marca's options»: «a
bare marca is never offered»), FD-95; code `core/things/log.ts` (`logThing`, `foodTap`),
`core/food/catalog.ts` (`readFoodChoices`, `readPacks`, `lineOnBrand`), `choices.ts`
(`foodChoices`, `usualQty`, `recipeChoices`), `meal.ts` (`checkMealLines`), `recipes.ts`
(`setRecipeFood`, `setRecipeFoodBrand`), `entries/check.ts` (`CheckedLine`), `oggi/[[...day]]/
actions.ts` (`addLine`, `setLineBrand`), `kin-actions.ts` (`pastoFood`, `newPasto`),
`MealIngredients.tsx` (`brandChoice`), `DayView.tsx` 356; tests `line-brand.db.test.ts`,
`log.db.test.ts`; his export of 30 Nov; memories `check-premise-on-export`, `shown-value-is-rounded`.

**The lines it rests on.** W-65: «deve essere impossibile poter utilizzare degli ingredienti
senza selezionare di default almeno una confezione e quindi una marca. Rendiamolo possibile,
però… evitiamo di farlo». Q-302 (a): «the add and a pasto's new ingredient preselect the marca ·
confezione he used most (else the only one), «Nessuna marca» last, never preselected
(PAT-111)». In the code: `foodTap` wrote `productId: null` for a cibo alone; a pasto's riga
took its ingredient's marca but **dropped its confezione** (`r.parts.map(p => ({ key,
quantity }))`: `format` not passed); `setRecipeFood` wrote a new ingredient as the key said.

**Counted on his export** (`LIFEOS/review/2026-12-04/q302/usual.py`): of 121 cibi, 37 have no
marca (they stay on the cibo); 70 have one marca with one confezione; 6 + 1 are settled by
«used most», 2 by the confezione used most, 1 marca has no confezione; **4 have two marche and
none ever used** (Macinato misto, Cuori di carciofo, Mirtilli surgelati, Noci) — there the
first made is taken. And a premise that did not hold: a cibo's «Di solito» (`usualQty`) read
**only its lines with no marca** — once new righe go on a marca it would stop learning, and
task 5's migration (236 righe moved onto a marca) would empty it. Read over all its lines
instead: 100 of 121 cibi unchanged, 6 change (Latte 70 → 275 ml, Cacao 10 → 8, Crema di
nocciole 15 → 10, Gallette 48 → 25, Marmellata 30 → 40, Mozzarella proteica 75 → 50 g), 15
that had none get one.

**Built** (no screen changed; tasks.md 4 with its Places): `core/food/usual-brand.ts` —
`usualBrand` (pure), `readPackUses`, `readUsualBrand`, `onUsualBrand`; `logThing`, `addLine`,
`setRecipeFood` call it; `foodTap` carries a part's pack; `packed` is the one snapshot of a
choice on a pack (`lineOnBrand` uses it too); `readPacks` in the order made; `LINE_VOCE`,
`USED_IN` the one join of a use (cpd 508 → 487).

**Seen on his data** (the local app with his export, `q302/see.mjs`, `voce.mjs`): «Fiocchi
d'avena» tapped in the add → its riga «500 g · Lidl», 60 g, a cost; «Carote» → «800 g · marca
non indicata» (its most used of two confezioni) — both as `usual.py` said; the two test voci
deleted after. **Not seen:** a pasto's new ingredient and a pasto logged, on the screen (covered
by the DB test `usual-brand.db.test.ts` only).

**Decided by Claude (cheap; undo: revert the commit):** (1) «used most» = most lines in the 90
days the app counts uses in, then ever, then the first made (§130's tie) — recent habit before
old habit (his tonno moved to Lidl); (2) a cibo with marche and none used still starts on one
(the first made): W-65's «impossibile… senza»; (3) a marca he named is kept, only its
confezione is filled; a confezione named by a pasto's ingredient is kept; (4) the default is
applied where the line is written (the server), so no row or choice on a screen changes — the
old drop-down still lists «Nessuna marca» first until slice 6 swaps it (session 4, PAT-111);
(5) «Di solito» over all a cibo's lines (MOD-51 in the delta), the six changes above;
(6) righe already logged are not touched: that is task 5's migration, his «migrate v2».
**Named for task 5:** his W-78 «gnocchi… quelli da 1 kg» is not what «used most» gives today
(Nonna Mia · gnocchetti): the migration's letters settle it, then the default follows his use.

## §6 W-78 (3) — «disusato» for esercizi, schede, percorsi (4 Dec, `ap`, the third run)
**Reading list (searched, all read):** §1 (the rule, its «Decided by Claude»), §3 (W-78 whole),
§4 (the counts) above; delta MOD-20, PAT-110; `one-collection/tasks.md` 6 («every place
swapped… the Elenco's head»); `core/catalog/disused.ts`, `core/food/disused.ts`, `catalog.ts`
(the life on the uses read); `core/training/read.ts`, `log.ts`, `history.ts`
(`HISTORY_DAYS`), `core/movement/routes.ts`; `oggi/elenco/library-data.ts`, `oggi/add-things.ts`,
`[area]/elenco/shelves.tsx`, `features/library/ShelfList.tsx`, `RouteShelf.tsx`,
`exercise-rows.ts`, kit `Collection.tsx`, `collection.ts`; `reads.db.test.ts`,
`reads-baseline.json`; `preferiti/keep.py` on his export; memories `reads-by-text`,
`pixel-compare-before-after`, `lint-before-push`.

**The lines it rests on.** His W-78: «i disusati e i preferiti deve essere applicato a tutti gli
oggetti nell'elenco, anche riguardo il corpo». Q-310 (a): the chip as built, first on the band.
MOD-20: «computed on read, nothing written». §1: «No new read: the all-time count and the last
day ride on the two reads that count the uses». W-65: «lascia… gli ingredienti dei pasti».
PAT-110: «one piece for every list of his things… A place is a preset of it».

**Found in the code, a premise that did not hold:** the Elenco's Schede and Percorsi were not
the one collection — `ShelfList` drew its own head and `SortChips` over `listRows`, with no
chips, so «the chip as built» had nowhere to go there. **Options:** (1) a second «apart» rule
inside `ShelfList` — a copy of the engine's (against MOD-66, rule 01); (2) **picked:**
`ShelfList` becomes a caller of kit `Collection` (one-collection task 6: «every place swapped»,
his «yc» on round 2), proven to change no pixel but the chip; (3) leave schede and percorsi
out — against his «a tutti gli oggetti».

**Built** (tasks.md 3b, with its Places): the one use read `core/catalog/uses.ts`
(`readItemUses`: the uses from a day on, every use ever, the newest's day; `lifeFrom`) — a
pasto's, a scheda's and a percorso's reads call it, no read added; an esercizio's life as two
columns of `readExercises`' own select (its done sessions with a work set, as
`readExerciseLog` counts them); `core/catalog/disused.ts` `disusedIds` (any type);
`core/training/disused.ts` `disusedTraining`; the rows marked in `library-data.ts` (esercizi),
`add-things.ts` (esercizi, schede, percorsi) and `shelves.tsx` (schede, percorsi);
`ShelfList` on `Collection`; `use-sort.ts` deleted (no caller left). Reads: `/oggi` 39,
`/cibo/elenco` 19, `/corpo/elenco` 6, as before; cpd 487, as before.

**Seen on his 30 Nov export in the local app, today 4 Dec, at 360 and 320**
(`LIFEOS/review/2026-12-04/disusati-corpo/`: `shelf.mjs`, `count.mjs`): Esercizi 23 in the
first list, **45** under «Disusati» (68; as `keep.py` counted); Schede 3 (Pull, Push, Legs) and
**6**; Percorsi 3 and **2** (the two «Comitato», never taken, made 3 Nov); «squat» typed finds
«Squat con bilanciere» and the other three; the add on Oggi under «Disusati»: 51 allenamenti
(45 + 6), 2 percorsi. The swap, pixel by pixel (before | after, 360): Schede and Percorsi
differ only in the band's row (the chip) and in the rows that left; the head and the three
rows that stay are equal; Esercizi only in the band's row. **Not seen:** production (the PR is
a draft until the end of the run).

**Decided by Claude (cheap; undo: revert the commit):** (1) an esercizio's use = a done
session with a work set of it (a warm-up alone is not one — the log's own rule); (2) *kept*: an
esercizio of a scheda that is not itself disusata (W-65's twin; 0 cases on his export today:
the three schede he trains hold only esercizi he does), and his preferiti (the dock's pins, in
the add); (3) a scheda of a live ciclo is **not** kept by that: it would cost a read, and on his
export the ciclo's three schede (Legs, Pull, Push) are not disusate by their own use (PRD-02) —
undo: pass the ciclo's schede as `keep`; (4) a percorso's life counts its previsti too, as its
90-day count always did; (5) the search of Schede and Percorsi is now the collection's matcher
(PAT-41), as every other list.

**Critic pass (design.md rule 6), each with its resolution:** (1) Esercizi's first list drops
from 68 to 23 rows with no word saying 45 are apart — the chip «Disusati» says it, first on the
band (Q-310 (a)); left; (2) under «Disusati» every scheda reads «0 volte» (rule 03) — left, as
§1's point (2): the key is his pick; (3) at 320 the band of Esercizi holds four tiles
(«Disusati · Uso ↓ · Voto · Nome») and scrolls sideways, «Nome» partly out — PAT-110's «never
wraps», the same as the cibi's band he approved (Q-310 (a)); (4) the gym's own lists (the
start page's schede, a sessione's «Aggiungi esercizio», a scheda's composer) still show all 68
— named in Places: they wait for the gym's redo (W-34) and slice 6; (5) Legs (4 sessions, the
last on 20 Oct) is not disusata though he has not trained it in 45 days — the rule's «≤ 2
uses»: right by Q-300 (a), and his hand will set it (W-80).

## §7 The marks built — a preferito's star, a disusato's dimmed row (4 Dec, `ap`, the third run)
**Reading list (searched, all read):** §3 (W-78, W-79, W-80), §4 (the round, its critic pass),
BACKLOG Q-312, Q-313, Q-314 whole with W-81 (his «yc»); `one-collection/delta.md` MOD-66, MOD-67,
PAT-110; `add/delta.md` (the word «preferito», ACT-50); design.md rules 3, 4, 6, VIS-20, VIS-21,
VIS-22; the round's photos `preferiti/fam-h-360.png`, `h-cibi-360.png`, `h-pasti-360.png`,
`h-esercizi-360.png` and its drawing `round.mjs` (family H's CSS); kit `Box.tsx` (the head, the
icon tile), `ThingBox.tsx` (`SHUT_ROW`, `ShutBox`), `Glyph.tsx` (`k-tool`), `kit.css`
(`.k-shape`, `.k-lead`, `.k-artclip`), `collection.ts` (`FAV`, `compareOn`); `core/things/
things.ts` (`rankNow`, `thingFacts`); `features/library/Library.tsx` (`row`), `route-box.tsx`,
`shelves.tsx`, `add-things.ts`; memories `build-against-the-round-photo`,
`kit-css-change-checklist`, `kit-shots-noise`, `photograph-every-piece`.

**The lines it rests on.** Q-313 (a): «the 5 most used of each type in the last 28 days (by
the days he logged it, 2 at least…)… the all-time count breaks the tie». Q-314 (a): «family H —
a star on the icon's free corner for the preferito, the row dimmed (its voto still in colour)
for the disusato». His W-78: «una cosa che non occupi spazio, una cosa sopra il design
attuale». design.md 6: «A build of a design he approved is first measured against the approved
round's photo… every piece's box from the DOM against the round's edges». design.md 3: «yc…
covers only the parts drawn in those photos».

**Built** (tasks.md 3b, with its Places): the rule `core/catalog/disused.ts` (`PREFERRED` =
5 · 28 days · 2 days at least, `preferredIds`, `preferredFrom`; a `Life` says the days of the
window, a cibo's marche joined, never counted twice); the days ride on the reads there are
(`recentDays`: one more column on the cibi's lines read, on `readItemUses`, on `readExercises`'
own select) — `/oggi` 39, `/cibo/elenco` 19, `/corpo/elenco` 6 reads, as before;
`core/food/disused.ts` `preferredFood`; the kit `Box` entry's `mark` (`fav`: `.k-favmark`, the
kit's own star «Preferito» on the icon tile's corner; `away`: the shut row dimmed) with its
word for a screen reader; the rows of the Elenco's five lists and of the add carry it
(`thingMark`); the gallery's `#collezione` shows both, its two CI photos rewritten (the other
sections pass as they were).

**Measured against the round's photo, 360** (`LIFEOS/review/2026-12-04/disusati-corpo/`:
`mark.mjs`, `build-h-360.png`; the round's `h-*-360.png`): the star's box 15 × 15 at 31, 1 of
its row's box, as the round drew it, at 360 and 320 and on every list; rows 56 and 46 px high,
as today. Pixel by pixel: **cibi, 0 pixels differ** from the round's photo; pasti differ only
by the fifth star («Gnocchi al tonno»: Q-313 (a) came after the round) and below the last row
(the page's bar); esercizi only in the band (the chip «Disusati», §6). Two differences found
and fixed on the way: the star first sat on the row's right edge (the icon tile is not the
row's anchor), then under the corner drawing's layer (it is now beside the tile, over it).
**Who carries the star, against a count made apart from the app** (`fav.py` on his export,
today 4 Dec): cibi Latte, Creatina, Pesto, Cipolla, Cioccolato fondente 50 % · pasti Porridge,
Preworkout Savoiardi, Merluzzo, Gnocchi alla sorrentina, Gnocchi al tonno · esercizi Hanging
folded legs raises, Upper abdominal machine, Cable biceps curl, Cable triceps pushdown, Incline
db press · schede Pull, Push · percorsi none — the same rows on the screen, all five lists.
Q-313's own line named «Crema di nocciole» fifth among the cibi and «Casa-Uni» among the
percorsi: counted on 30 Nov; by 4 Dec, with no day logged after the export, the window moved
(Casa-Uni: one day left of the 28). `ui-check` at 390: the same totals as before the marks (567
targets, 25 under 44 px, 143 shapes); at 320 on the five lists: only the head's own 36 px tiles,
none from a mark. **Not seen:** production; his phone.

**Decided by Claude (cheap; undo: revert the commit):** (1) *the window* is the last 28 days
with today among them; (2) *assunzioni count among the cibi* (Q-313's own five name Creatina);
(3) *the order is not touched*: a preferito by use is already at the head under «Uso», and
under «Nome», «Voto», «Kcal» the key he tapped wins — «first in every list» (Q-312 (a)) is
kept for the ones his hand sets (MOD-67, W-80's column), where an order of his own exists; no
photo of the round drew an order (design.md 3); undo: give the row its `fav` place in
`collectionRows`; (4) *the dock's pins* give no star yet: the Elenco does not read them (§1's
critic point 4), and W-80's column is where his hand will live — one truth then, not a star in
the add and none in the Elenco; (5) *a disusato's box open* reads at full strength, only the
shut row is dimmed; the star shows where the icon tile shows (shut, in the Elenco); (6) *a
marca · confezione choice* carries no mark: tasks.md 2 dropped their «disusato», counted;
(7) *the free-text measure skips `.k-sr`* (`e2e/layout.ts` `FREE_OK`): CI's conformity test
named the mark's word («, preferito») as free text, though it is clipped to 1 px and never on
the screen; VIS-111 is about what he sees. Found red in CI on the first push (only
`kit.spec.ts` had been run here, not `layout.spec.ts`); the whole suite passes now, 16 of 16;
undo: take `.k-sr` out of `FREE_OK`.

**Critic pass (design.md rule 6), each with its resolution:** (1) under «Uso ↓» the first rows
of a list are its preferiti, so the star repeats the order there (rule 03) — named in the
round, his Q-313 (a) took it; the star earns its place under the other keys and in a search;
left; (2) nine esercizi are level for the last three places (6 days, 20 sessions ever each; `fav.py`):
the name breaks it, so «Cable biceps curl», «Cable triceps pushdown» and «Incline db press»
have the star and the six others do not — Q-313 (a)'s named limit
(«in the gym his hand counts more»): W-80; (3) a dimmed row says «disusato» by look alone; its
word is the chip's and, for a screen reader, in the row (VIS-20) — fixed: the word added;
(4) the star's reason («by use») is said nowhere — left: the «n volte» tile beside it is the
reason; (5) the numbers 5 · 28 · 2 and 30 · 2 · 60 cannot be set by him yet → Q-315.

**Not built, and why:** *his hand* — the two tiles on the open box (star · struck eye, the
round's `hand-360.png`) need W-80's column: with task 5's migration, its own PR. *The numbers
in Impostazioni* — built, §8.

## §8 His numbers in Impostazioni — Q-315 (a) (4 Dec, his «yc» after the third run)
**His words:** «yc» on Q-315, shown whole with its pick (a): «now, as one small section
«Preferiti e disusati» on the Impostazioni page as it is (five numbers, each changed in place,
kept in his settings — no migration); the page's redo later moves it as it is».

**Reading list (searched, all read):** §7 (the rule, its decisions); his W-78 («I loro
settaggi devono essere configurabili dalle impostazioni»); `core/catalog/disused.ts` and every
caller of it (grep, 3 pages' readers); `core/entries/timing.ts` + `core/account/timing.ts`
(the one setting already kept in `prefs`: the model); `core/day/read.ts` `readClock` and
`app/_server/clock.ts` (the settings read every page makes once); `shells/web/src/app/(app)/profilo/`
(page, actions), `features/account/SettingsForm.tsx`; kit `Field` (stepper);
`reads-baseline.json`; `.claude/rules/features.md` (no new raw form, the baseline only shrinks).

**The lines it rests on.** `clock.ts`: «pages and the core readers they call share it instead
of reading the settings again (2026-10-24…)» — so the numbers ride on `readClock`, no read
added. `timing.ts`: «Kept in `settings.prefs.timing`, so they need no column; read with
defaults». PRD-55 (an old page is never patched) — his answer (a) is the one exception, for
this section only.

**Built:** `UseRule` (top · days · neverDays · rareUses · rareDays), `USE_RULE` the defaults,
`USE_RANGE`, `useRuleOf(prefs)` in `core/catalog/disused.ts`; `disused`, `disusedIds`,
`preferredIds`, `disusedFood`, `preferredFood`, `disusedTraining` take the rule; `readClock`
gives `use`; `core/account/use-rule.ts` (`checkUseRule`, `saveUseRule`) on a shared
`core/account/prefs.ts` `savePref` (the timing's save uses it too); the section on `/profilo`
(`UseRuleForm`, the page's own form shell shared with `SettingsForm`; five kit steppers,
«Salva»). The readers collect a thing's days over the widest window a rule may ask (90 days)
and the rule cuts them to his: a number changed needs no other read.

**Seen** (the local app on his export, today 4 Dec, 360; `LIFEOS/review/2026-12-04/
impostazioni/set.mjs`, `section-360.png`): the section opens on 5 · 28 · 30 · 2 · 60; saved as
3 preferiti in 7 days, the cibi's stars go from five (Latte, Pesto, Cipolla, Cioccolato
fondente 50 %, Creatina) to three (Latte, Capsula Caffè Lavazza, Creatina); «mai usato» 7
days saved; «99» preferiti is refused with its range in words; the defaults saved back, the
five stars are back. Reads: `/oggi` 39, `/cibo/elenco` 19, `/corpo/elenco` 6, as before.
**Not seen:** production; his phone; 320 (the section is the page's own fields).

**Decided by Claude (cheap; undo: revert the commit):** (1) *five numbers, not six*: «two
days at least» stays fixed (one day is no habit; Q-313 (a)'s own words); (2) *the ranges*:
0–20 preferiti (0 = no star), 7–90 days for the window, 7–365 for the two «disusato» days,
0–20 uses; (3) *one «Salva» for the five*, as every field of this page — «each changed in
place» waits for the page's redo (PRD-55: the old page gets no new pattern); (4) *an empty
field takes its default*; (5) `formOf` moved to `app/_server/form.ts`, shared by this page's
and a voce's actions (the duplicate count stays at its baseline).

**Critic pass, each with its resolution:** (1) the section has help lines under its fields —
free text (rule 04): the old page's form as it is, redone whole with the page (session 8);
left; (2) «Usato poco: al massimo» and «…e non negli ultimi» are one condition in two fields,
read only together — the second's help says so; a look for the redo; (3) nothing shows how
many things a change moves before he saves — left: he sees it in the Elenco at once, and a
change is undone by typing the old number; (4) the page shows the section between «Tracker e
tipi» and «Il tempo», far from the Elenco it changes — left: his words asked for Impostazioni;
(5) a window over 28 days makes the star slower to follow a new habit — his to choose.

## §8 Q-302 (a), the gaps' premise recounted (4 Dec, «yc»)

**Why:** the handoff's step 1: W-65's counts were made inline (30 Nov export) and the saved
`gaps.py` did not give them back (93 · 77 against 65 · 51). Recounted with written definitions
before any SQL (memory `check-premise-on-export`). Tools: `LIFEOS/review/2026-12-04/q302/gaps.py`
(the old one kept as `gaps-v1.py`), `variants.py` (which definition gives which number).

**Where W-65's numbers came from:** live pasti only give 65 ingredients (49 without a
confezione, W-65 said 51); the righe without a marca are 332 (W-65: 236 + 17 + 82 = 335). The
small gaps were not chased further: the definitions below are settled on purpose instead.

**Definitions (Claude's, «yc»; undo: change them in `gaps.py` before the SQL):**
- *pasti*: every pasto not deleted, **live and archived** (an archived one can come back:
  `disusati/list.py`'s rule); its cibo not deleted.
- *righe*: every riga of a voce not deleted, done and planned, of a cibo not deleted.
- *one answer* (filled): the cibo's only live marca, or the only one he ever used (done righe);
  then the confezione the same way under it; a marca with no confezione is filled alone.
  Two used, or several and none used: **his pick**, never guessed (Q-302 (a)).

**Counted on his 4 Dec export** (`lifeos-2026-12-04-1357.json`, every row read):
- pasto ingredients: 93, 77 without a confezione — **72 filled**, 5 left: 3 Gnocchi di patate
  (Nonna Mia: «gnocchetti» 500 g used 15 times, «gnocchi» 1 kg 13 times), Tahina in «Purè»
  and Acqua in «Lamponi, biscotti» (archived), both with no marca (W-68: Tahina waits for its
  price; Acqua stays without, Q-302 (a)).
- righe without a marca: 379 (all done) — **280 filled** (236 only marca + only confezione,
  29 only confezione used, 15 only marca used), 99 left: Capsula Lavazza 35, Acqua 32, Tahina
  12 (no marca: Lavazza and Tahina wait for his prices, W-66, W-68), Noci 12, Gnocchi 3, and
  4 rare ones on the delete list (W-68: wings 2, mozzarella, sformato, filone).
- **Noci, settled by his receipts:** two marche, neither ever picked (Fruttabella 500 g,
  Alesto 200 g); his receipts show «NOCI SGUSCIATE» 2,65 € at Lidl Milano on 19 and 29 Nov,
  matched to Alesto 200 g (`receipts/matches.json`); his 12 righe run from 20 Nov to 3 Dec,
  all after the first purchase → Q-317's pick.

**Asked:** Q-317 (the Noci and the Gnocchi, the only picks left). Next: the SQL (the 352 fills,
Q-311's prices, task 3c's column), a dry-run on the 4 Dec export, its own PR, his «migrate v2».

**His «yc» → Q-317 (a) (a).** Checked against W-78 (D) («prendi quelli da 1 kg grossi»): that
answer named the confezione of the receipts' «GNOCCHI» lines (about 1 €), not his righe; his
receipts of Oct–Nov hold 18 packs of «gnocchetti» and 2 of the 1 kg, and the 3 righe (7, 21, 24
Nov) all follow a «gnocchetti» purchase — the pick stands.

**Built 4 Dec: `drizzle/0013_data_repair_gaps.sql`** (data only, idempotent; test in
`core/db/data-repair.test.ts` citing Q-302, Q-317, Q-311). **Dry-run on his 4 Dec export**
(loaded with main's code in a worktree, then only 0013 applied, as «migrate v2» will; loader kept as
`q302/dry-load.ts`), run twice, the second changing nothing: righe without a marca 379 → 84
(Lavazza 35, Acqua 32, Tahina 12, the 5 rare ones: exactly those left on purpose); pasto
ingredients without a confezione 77 → 2 (Tahina, Acqua); prices 93 → 199 (106 new; 12 already
stored the same day at the same price); riga values 24.563 → 24.563 (no number of his days moves).
**Caught by the dry-run:** Nonna Mia has 40 righe without a confezione, not 3 — the older ones
0012 left on purpose (both confezioni used then); the first SQL would have set all 40 to
«gnocchetti»; it now touches only the righe this migration gives a marca.
**Not in it, and why:** the prices of Passata Italiamo (8) and Gusto Pronto farro (1) — their
confezione has no size, so a price per 100 g cannot be read (PRD-22: the grams from the label
first); the receipts' letters that make or rename things (B Lidl tonno, G/H the XXL confezioni,
K Esselunga pesto, L the crema's marca) and those that pick a price among several (A, C, D, I, J)
— the next slice of this PR, each from W-78's answer; the 4 «da controllare» (Q-311 (a)).
**W-80's column (task 3c), decided by Claude («yc»):** not in this migration. His hand's tiles are
a look he has not seen (task 3b's last box); the stored choice is made with them, as a **new
table** (safe in any merge order, memory `migration-merge-order`), not a column on
`catalog_items`. Undo: write «column in 0013» here before «migrate v2».

**The receipts' letters, added to 0013 (his «yc», 4 Dec; W-78 as read in §3):** A the 2,49 € egg
line → Uova · Naturelle · 300 g; C the ten «CIOCC. FONDENTE» days → the 50 % (1,29 € in Aug–Sep,
0,85 € since 25 Sep); G «CAROTE» 1,19 € on 19 Nov → the 1.250 g pack; I 4,99 € on 4 Nov →
«carne italiana» 500 g; J the caffeine-free Coca-Cola Zero, 1,95 € at Esselunga on 10 Nov → his
1,5 l (the two Lidl prices 2,49 and 3,69 € stay out: over 30 % from the app's, likely another
pack — Q-311 (a)); L the crema's marca «marca non indicata» → «Esselunga», 4,69 € on 10 Nov
(«marca non indicata» is only a default name in the code, `brand-of.ts`: nothing reads it).
Not written: B, H, K — no grams for the can, the XXL, the pesto (BACKLOG «Waiting for you»); D,
E, F — nothing to write. **Dry-run again** (same export, `q302/dry-apply.ts`), twice: prices
93 → 214 (106 + 15; the letters' confezioni +16, one of them Uova's 4 Nov price from part 3), the
crema's marca «Esselunga», every other count as above; the second run changed nothing.

## §9 A cibo's values against its marche — Q-512 (a), ADR-0068 (13 Dec, planned)
**His words:** W-188 and his answer (BACKLOG Done, Q-512). **Reading list** (searched: «marca»,
«product», «lineEstimates», «per100», ADR-0055, FD-01, FD-07, FD-08, memory cibo-box-two-branches,
micros-computed-on-read, value-where-the-line-reads): ADR-0055 «The rules» («Values resolve format ›
product › food, field by field»); FD-07 («a food line copies the resolved values»: kcal and macros a
snapshot); `core/food/kinds.ts` `lineEstimates` («its marca's own for each field it has, else its
cibo's»); `core/food/catalog.ts` `estimateRows`, `readFoodEstimates`, `readEstimateSources`,
`readFoodChoices`, `packed`; `core/verbs` `readValues`; `core/catalog/item-values.ts`.
**Found 13 Dec:** the add already applies the rule — `readFoodChoices` → `choices.ts` `brandMean`
(weighted by his use, ADR-0060), so a cibo logged with no marca takes its marche's mean; FD-02's old
«dormant» was stale. The flaw is the other readers, which read the cibo's own stored value.
**Plan:** (1) no new function: `brandMean` everywhere; a test on the milk (cibo 2.000, one marca 120 →
120) and a random-input test, each reader against `choices.ts`'s result on the same items (floors 5).
The weights: from the choices a page already holds (Oggi and the Elenco read them), never a new read;
a reader with none is named. (2) each reader above adds its foods' marche to the rows it already selects (the
same statement, `parent_id` in the asked ids) and applies (1) — no new query. (3) the cibo's box:
«media di n marche» (n > 1), a field a marca holds read-only there. (4) **floors, his condition:**
before and after on his export, one script (`LIFEOS/review/2026-12-13/marche/`): each reader's
statements (equal: the ceiling in `reads.db.test.ts`), rows and bytes read, ms median of 10 warm
runs; a page's bytes sent. A row that grows is a gap named, with its next cut (the mean inside SQL).
(5) the righe that move: their micros per day, before | after, listed in the PR (the 38 without a
marca and every riga where a cibo's own differed). **Not decided by this:** C (one level for one
marca) stays ADR-0055's tripwire, unasked.
**Built 13 Dec, slice 1 (#567):** `overBrands` (`core/food/brands.ts`, pure; the milk test and a
random-input test of 300 cibi) inside `estimateRows`: `readFoodEstimates` and `readEstimateSources`
take the page's `choices` (each marca, its cibo, its uses = the weight, as the add's), so the
statement is the same one as before and no read is added; `/voce/<id>` has no choices and passes
none (its cibi read their own; rule 12, session 11). **On his export** (`lifeos-2026-12-13.json`,
`LIFEOS/review/2026-12-13/marche/`, `compare.py`, before5 | after11): Oggi's estimate read, 203 ids,
**8,5 → 8,1 ms** median of 10 warm runs (PGlite), one statement both, 4.311 rows both, 55.841 →
55.840 bytes; 3 fields on 3 cibi moved (**the milk's Ca 2.000 → 120**, a vitC 17,6 → 23, a fat_n3
9,6 → 9,9); **0 of 1.804 righe** moved (every riga on those cibi carries its marca). Two tries
dropped, each measured: the marche by a second test in SQL (the parent on the join +2,4 ms; as a
subquery +1,8). **Twin named (not built):** the add's mean (`choices.ts`) still counts his no-marca
righe as one more marca and covers kcal and macros only — on his export 1 of 82 cibi with marche
has no-marca uses in 90 days and no macro of it differs: nothing moves today; next cut, `foodChoices`
through the same rule. **Next:** step 3, the cibo's box («media di n marche», a field a marca holds
read-only), its photos before | after (Stop B). Built with slice 1: `originWord` says «media di n
marche» for a field read from n marche (his Q-512 (a) words).
**Step 3 built 13 Dec (#567, draft):** the kit's `nextPick` (`PlanBox.tsx`): a tap on the lit marca
shows the cibo's own, its marche's mean, as a tap on the lit confezione shows its marca (Q-194 (a);
one rule for both rows); on that view the fields its marche hold (`held`: kcal and the label's
values, and each estimate a marca holds) refuse an edit with «È la media delle marche: si cambia su
una marca.». Shot on his Noci (`LIFEOS/review/2026-12-13/marche/box/`). Not seen: the refusal on
screen (tests do not reach the box's savers). **Q-513 (c)** (his 13 Dec, after (a) was built: «quando deseleziono una marca compare la media e
basta»): no tile and no word; the un-pick tap shows the mean. **Refused:** the «Media» tile. Seen on
his Noci: the mean at 713 kcal with no marca lit (`marche/box/media-Noci-360.png`), and a held field
refused there — NOVA and the protein typed, kept in their field with «È la media delle marche: si
cambia su una marca.» (`held-refused-360.png`).

## Not in this change (yet)
Q-302 (a) the gaps' migration (its own §, his «migrate v2»); the delete list (his numbers).

## Stop
No stop A (his «300 a» is the answer). Stop B: the Elenco and the add at 360 with the chip, shown
as photos before | after on his data; the PR stays a draft until then (design.md rule 3).
