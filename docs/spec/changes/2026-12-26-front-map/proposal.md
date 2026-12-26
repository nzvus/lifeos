# Change 2026-12-26-front-map — the map before the front end is made again (W-207)

**Status:** a study, 26 Dec. **No app code.** The page (`from-lifeos/front-map/index.html`) is answered; a second one, `from-lifeos/time-map/`, comes before any build. It joins `2026-12-24-one-app` (facts, road, slices),
`archive/2026-12-23-studies/tiles.md` (7 jobs) and `2026-12-17-front-uniform` (reach); where the order differs, § 5 here is the newer one, once approved.
**Zoom:** Z3 (PAT-13, PAT-30, PAT-102, PAT-103, PAT-108, VIS-111). **ORCA cells:** none added.
**Premises checked:** § 1's tables against the code, by the script; `calendar.md`'s claims in `repeat-row.ts`, `core/plans/repeat.ts`, `exercise-box.tsx`, `DateNav.tsx`.

## The user's words
26 Dec (whole: BACKLOG W-207 and the inbox): «ci devono essere pochi tipi di tile che hanno determinate azioni e le azioni devono essere quasi sempre le stesse, se hanno più o
meno lo stesso scopo. […] prima di rifare il front-end dovrei prima analizzare tutto e definire tutto e solo quello che andrà fatto. […] per mappare le funzionalità e tutto quello
che ci serve mostrare, per unificare e bonificare il codice, astrarre. Però questo te l'ho detto mille, mille, mille volte.»

## The answers, 26 Dec 2026
The user: «Your call per le tre domande». The master's picks: **1a** the law of touch with the six kinds · **2a** line, week, month, with the line scrolling through the whole history · **3a** money (the month, the expenses) leaves
the app, its data stay in the backup. Undo: edit this folder; nothing is built.

**The user, 26 Dec, on the page** (dictated, whole; a sample of the need, not a specification): «Senti, le cose sembrano andare bene. Your call per le tre domande. Più che altro controlla bene i design. Mi piace quella cosa che hai creato, la con- la tile e la sua estensione informativa o quello che è, come abbiamo fatto sul sul PC con la barra. Però non mi fa impazzire che i tasti che eventualmente compaiono sulla cosa abbiano delle tile e poi il testo libero no, e anche il testo stesso della cioè si crea un po' una cosa strana, però non so come risolverla quella cosa perché di per sé mi va bene che venga unito tutta l'area. Quindi boh, non saprei. E non mi piace nemmeno il testo libero. Quindi capisco, non so. Per il resto, per quanto riguarda invece, eh, controlla meglio il calendario, le palestre, le schede e poi anche il calendario per i passi, le cose. Cosa significa toccare le azioni, aggiungere, togliere la pianificazione o no? Creare una regularità, perché tipo nella timeline abbiamo creato la regularità, nel senso i cicli, quelle cose, no? Come si può fare? Come si minimizza? Si minimizza senza toccare per sbaglio altro, o meglio, senza annullare o confermare, cioè creare cose per sbaglio. Insomma, evitare di creare conflitti tra le azioni, eccetera. Insomma, ce ne sono tante cose che vanno studiate. Ogni volta che crei delle azioni devi studiare i conflitti, cosa indagare come si combinano tra di loro le varie cose. E comunque sì, vorrei preferirei che si aprisse a più livelli, cioè prima quella della settimana dei 7 giorni futuri, poi magari del mese, eccetera. Beh, oddio, no, non necessariamente. No, perché magari io voglio vedere lo storico, quindi magari tipo una cosa a scorrimento orizzontale fino a un certo punto, credo, cioè tutto lo storico, non lo so, magari metti, ah, metti degli tile all'inizio e alla fine della cosa con più tot, come come facciamo già per l'elenco. Ecco, è già è una lista, un elenco, una lista di cose. Come nell'elenco c'abbiamo il più, cos'è, più 10, più 5, non lo so, dovremmo averlo anche qui e in tutti gli altri tipi di elenchi di cose, no? Di visualizzazione anche penso dopo dopo un un tot dovrebbero comparire. Questo è un altro esempio di unificare che non hai colto. cosa altro non hai colto?»

**Second study, the same day.** Job 2, the days of one thing, its touches and conflicts: done, `calendar.md` and `days.tsv`. Job 1 (the grown tile with no loose text, three ways), job 3 (the row through the whole
history) and job 4 (the lists that hide something): done, `tasks.md` 5 to 7.

**The second page answered, 26 Dec:** the user's «Yc», through the master. **1b:** the grown tile is all tiles: every text in its own, dark ones are read, light ones are touched, the area stays one (the file
`modo-a.png` is the page's B). **2a:** one thing's calendar has two levels, the row and the month. The opened day (`r-vuoto.png`, `r-previsto.png`) is drawn again so. Undo: another letter, before its build here; after it, `git revert`.

## 1. Every function
Read from the code by `scripts/front-map.mjs`; the words and kinds are a judgement (five Readers, the Lead). Nothing was seen on a screen for these tables.
| Table | Holds | Count |
|---|---|---|
| [screens.tsv](screens.tsv) | each page, what it shows, which acts it reaches, where it goes | 33 of 33: 6 in use, 1 the device's, 21 old, 3 sign-in, 2 gallery |
| [acts.tsv](acts.tsv) | each act that writes or reads on a touch, its kind, page and caller | 116 of 116; 29 only on an old page |
| [touches.tsv](touches.tsv) | each touch: gesture, purpose, kind; on an old page, its twin on a page in use | 890 of 890 read: 447 real on pages in use, 230 on old ones (69 of these with no twin judged), the rest only hand one on |
| [facts.tsv](facts.tsv) | each fact shown, its kind, its drawing, its pages | 129: the 121 of 24 Dec, 8 added from the specs, not counted again |
| [pieces.tsv](pieces.tsv) | each drawing file, its kind, what becomes of it, its lines | 249 of 249 |

**What the touches say** (pages in use): at least 25 touches open something *beside* or under what was touched, which the user refused. A value is typed by a tap in some tiles, by a
hold in others, by both in a third group. A thing is taken off in five ways (a swipe, a bin, a cross, a word, a hold and then a bin); done is said in four (the ring, a swipe,
a tick, the band). A hold means four things: type, show the verbs, show the options, pick a serie. A «+» is three pieces, «join» two.

**Only on an old page, so to be placed first** (107 touches, more among the 69): a new thing to measure; goals; money; a new scheda; settings, theme, place, rack, exports, the Cestino's «restore»; every trend, its period, «Legami»;
twins («are different», «a marca of»); «bought», «I have»; blocks and cycles; an empty session. Their new places: `2026-12-24-one-app/tasks.md`, last table, and `screens.tsv`.

## 2. The kinds: [kinds.md](kinds.md) · 4. The calendar: [calendar.md](calendar.md) · 6. The rule: [rounds.md](rounds.md)

## 3. What each kind replaces
Components and lines of `pieces.tsv` (30,873 lines of drawing files, `core` and the gallery out). «Joins»: the lines that the kind's one piece takes the place of, not a promise of how many are saved.
| Kind | Joins | Drawings kept inside it | Goes, with its old page or its double |
|---|---|---|---|
| Thing | 33 files, 5,907 lines (+ 5 that only hand data, 1,240) | — | 54, 4,844 |
| Fact | 19, 1,866 | 24, 4,898 | 6, 639 |
| Choice | 7, 646 | — | — |
| Key | 10, 2,049 | — | 3, 144 |
| Add | 13, 1,402 | — | — |
| Time | 12, 2,548 | — | 8, 865 |
| Frame | stays: 51 files | — | 4, 413 |
So 94 files become the six kinds and 75 go (6,905 lines). `kit.css` (14,818 lines) is counted at each step, not guessed here.

## 5. The order
Version one ends first, and the leads on the food box and the gym land first (Q-681 (a)). Then by kind, never by page, each step live alone. A step is done when: its kind has one piece, the files it joins are gone **in the same
step**, its touches follow the law everywhere (read again in `touches.tsv`), nothing on a day changes but what the page showed the user, and the user has looked.
| Step | What goes live | What leaves |
|---|---|---|
| 1. Fact | every fact and information tile grows in place, one way to write it, tap and hold as the law | the tiles beside; the «cos'è» of its own |
| 2. Choice and Key | one look of «chosen», one of «does»; join grows | the drop-downs on the pages in use |
| 3. Thing and Add | one box; to make a thing is the thing empty, the scheda first | the composers of food and scheda, `MergeSheet`, `/aggiungi/pasto`, the twins' page, the object pages but for blocks and cycles |
| 4. Time, of one thing | the calendar in scheda and esercizio, then pasto, cibo, assunzione, percorso | the date chips |
| 5. Time, of everything | the day, the week, the month in Oggi's head; the days not closed (W-267); the days ahead | the Piano's pages, blocks' and cycles' object pages, `Recurrence` |
| 6. The wide view | Andamento and Obiettivi as the same Facts over more days; Soldi's month and a spesa leave (3a) | their pages, `RangeNav`, `/aggiungi/spesa`, `/voce` |
| 7. The rest | the gym's end and past in the sessione; Profilo and Cestino written new | the last old pages, 21 → 0 |
**Against `one-app` §5:** its slices 0 to 7 went by page; here the kinds come first (steps 1 to 3), its slice 5 moves up into step 3, its trial of the wide card opens step 6, its slice 4 is step 5. Its «Q-680 (a), in this app» holds.

## Decided by Claude (undo: edit this folder)
Six kinds, not the 7 jobs or 11 pieces: a voto and a drawing are Facts, the 11 are what is drawn inside. · The blind critic (opus, 26 Dec): 14 finds, all taken; 0 of 15 acts wrong, 4 of 25 touches (all «reached», counted again). · A picked marca is a Thing, not a Choice. · A tap that types stays only where the fact has nothing more to say. ·
The check warns until the user's yes, then fails. · No year view, no «every N days».

## Not done
A finger on a phone; the facts counted again whole after 24 Dec; the live gym and the food box as their leads leave them (read again before step 1).
