# The backlog before it was written again, 26 Dec 2026: its open part, word for word


Same sections as every repo (`~/Projects/fleet/GLOSSARY.md`; his «yc» on Q-28, 24 Nov). His loose
notes go first in the inbox, `~/Syncthing/Inbox/lifeos.md` (phone, ThinkPad, the bar); `/triage`
moves each line here, or into the open change's `proposal.md` when it belongs to it, quoted word
for word. Big work is a change folder (PRD-41); the plan by phases stays in `ROADMAP.md`. Ids stay:
**Q-nn** a question only he settles, **W-nn** his words waiting for a change. An answered or
moved item goes under **Done** with the date and where it went (W-06). Write under any item: an
answer, a change of mind, «do this first». The SessionStart hook prints the open ones.
The unit is the **macro session** (his 4 Dec, W-75): one zone of the app, its small changes done
together; since 22 Dec the zones stand in three **lanes** by the files they touch, listed at the head of
«Ready, in order» (`REFRAME.md`). A new item is placed in its lane and joins the older item on the same subject (`/triage`); `/triage tutto` sweeps the whole
file when «Needs you» passes 30 (Q-307 (a)).
**An open item (25 Dec, the user: «non credo sia fatto male il backlog, sia refinito male»):** a title, then one plain line for each thing
the user asked: `[not begun]`, `[half]` or `[done]`, `×N` when it was asked N times (these stand first), what is left, what it waits on. A new ask is a
new line, never folded in another. A thing that needs a study first says `study since <date>, by <who>` or `nobody, put off <date>: <why>`;
`check.py` fails 14 days after the later date with nobody on it. The user's words stay whole, in the archive the item names.

### Needs you

- **Q-670** *(24 Dec, W-219’s study. **Rests on:** `archive/2026-12-24-w219-timeline.md`, its numbers in `LIFEOS/review/2026-12-24/w219/study.md`: near pasti are common, a drag that starts on the card clashes with the hold that edits and with the scroll)* **How should a card be moved along the timeline, and two pasti joined?**
  - (a) **recommended:** the hour is the handle: you drag it and the card goes, taking an hour 5 minutes from the card it passed; «Unisci» and «Registra di nuovo» are keys of the open box. Scrolling no longer starts from the hour.
  - (b) everything by dragging: let go on a card to join, between two to move. A slip can join two pasti.
  - (c) keys only, no drag.
  **Answer:** «Q-670 a» (or another letter).
- **Q-671** *(24 Dec, W-219’s study. **Rests on:** `archive/2026-12-24-w219-timeline.md`, its numbers in `LIFEOS/review/2026-12-24/w219/study.md`: no pasto was ever joined, so no use to count)* **Two pasti become one: whose name and hour stay?**
  - (a) **recommended:** the earlier one’s.
  - (b) the bigger one’s.
  - (c) the app asks each time.
  **Answer:** «Q-671 a» (or another letter).
- **Q-672** *(24 Dec, W-219’s study. **Rests on:** `archive/2026-12-24-w219-timeline.md`, its numbers in `LIFEOS/review/2026-12-24/w219/study.md`: the same foods come back in a day hours later, seldom side by side)* **When you log a card again with one key, at what hour does the copy go?**
  - (a) **recommended:** now; on a past day, 5 minutes after the first.
  - (b) always right under the first.
  **Answer:** «Q-672 a» (or another letter).

### Ready, in order

### Version one: closed, 24 Dec (Q-681 (a))

These seven, in this order, and nothing else. **Work outside them stops**, but for a fault that loses data and the import of the band's past, part of the second. A new idea goes to the next list, or takes the place of one of the
seven: the user says which. It ends after a week of the user's own use, not at our ticks (`2026-12-24-one-app/proposal.md` §5). Then
the trial card of the week. A look not yet seen by the user still waits for their eyes.

| # | What | Owner | What is left |
|---|---|---|---|
| 1 | What repeats is on the day, one tap (PL-40, PL-44) | done 25 Dec (#696) | the user's look on their phone; the key on the Oggi the device draws, built 26 Dec on the local branch `park-device-repeat` (2ba12de8), not merged: a thing of one name repeated on two sides before they meet sets the phone's repeat aside, with a note typed on it; it wants a join rule by name in `sync/rebase.ts` `twins()` first; two new messages to read («Nessuna risposta: non so se è salvato. Riprova.», «Non riesco a leggere come si ripete. Riprova.») |
| 2 | The band in Oggi, today too (W-233) | built; the user | the row «Smartband» reads a newer file at each opening and says up to which hour (`BandBox.tsx`, read 26 Dec); the past is written (Q-684, 25 Dec). Left: the user's look on their phone, 7 mornings of use |
| 3 | A rough kcal total for a day not closed | done 25 Dec (#690) | the day's own bar, a range pulled with two handles (BD-46); migration 0020 run on production first (run 51746966433). Left: the user's look on their phone; the calendar's mark is on the next list (W-267) |
| 4 | Adding never opens an old page (W-42) | done 25 Dec (#697) | left: the schede's «+», drawn 26 Dec (`from-lifeos/one-food-5`), not built, waits for the user's look; the user's look on their phone |
| 5 | From the day to the Elenco with one icon (W-159, W-56) | done 25 Dec (#726, #728, #731, #732) | the light at every entry's edge is #727, the user's «yc» of 25 Dec; left: one food (W-56, Q-685) |
| 6 | Food values to trust (W-201, W-246) | the user, then a script | the fill ran on 25 Dec (174 values); left: the milk's and four other labels, the sizes of six packs called «confezione», then a named source for 1.290 values of the first app, the most eaten first |
| 7 | The app opens and changes day without waiting (W-237) | built 25 Dec (#650, #677, #724, #725); the user | Oggi drawn on the device is off for everybody until the user opens the link that turns it on, in Chrome on their phone; then a week of their use, and their answer: does something jump at the opening, is the small sign of what waits clear, is it faster in the morning. Its real times on the phone are not seen |

**The next list** is everything below this line, in the three lanes and in «Later»; near its top, asked again by the user on 25 Dec, the signals through the day (W-268, W-269, W-72, W-154). With it: the steps hour by hour and all the
band gives (N of M); the calendar's mark for days not closed; the gym's save page; writing with no network (`a3-oggi-writes`);
#678; the holds, the copy of a voce, the gym (W-216, W-219, W-34, W-211); the one app's slices 0 to 7. Nothing there starts before version one ends.

Three lanes side by side, one job after the other in each; `REFRAME.md` (22 Dec) says each item's files,
what it comes after and how it is judged. **B1 lands first**, then `kit.css` is lane C's and `features/day`
lane A's. Tonight: C1, B1. The zones' old numbers («session 7») stay in the items as names: 1 food's data ·
3 stati · 4 the add · 5 speed and phone · 6 the day · 7 the gym · 8 old forms · 9 stime · 10 Piano ·
11 Andamento, goals · 12 usability · 13 process.

### Lane A · The app on the device

- **W-237** **The app on the device** *(words whole: `archive/2026-12-25-backlog-words.md` § W-237)*
  - [half] **×6** The app as a real one, installed on phone and computer, that works by itself without the network (22 Dec): the switch turned on, its start (484 ms against 258), the gym and the library on the device, the phone shell; waits on the user's week of trial in Chrome on the phone, then the next steps
  - [half] **×5** The app starts at once and changes day without waiting (24 Dec): the fast start is behind the switch that is off; not seen on the user's phone; waits on the user's trial with the switch on
  **Left:** (1) the week on the user’s phone, their real times and their eyes on the icon. During it: no dump put back, no data script outside the app’s own door, no migration on production without a look at the device’s copy. (2) more than two days kept for the start. (3) How the phone app turns it on (no address bar there). (4) Emptying the device for a new owner. (5) **A4** the phone shell’s trial, Capacitor on the deployed page (Q-626 (a)); on the PC too (it changes Q-585 (a)). (6) done 26 Dec (70668266). (7) The count of the water kept on the phone (`2026-12-18-acqua-local`, task 9) is taken with the week of (1), not by itself.
- **W-233** **The band in the app** *(words whole: `archive/2026-12-25-backlog-words.md` § W-233)*
  - [half] **×4** The band's sleep and steps go into the app by themselves (20 Dec): seen to work every morning on the user's phone; the other activities are not taken; waits on the user's use for 7 mornings
  - [half] **×3** Everything else the band measures (heart, stress, oxygen, workouts) is in the app too (23 Dec): their drawing; the workouts; a table of all the band gives against what is taken
  - [half] **×2** Today's band data shows during the day, not only when the day is over (24 Dec): seen only on a simulated phone; the settings row says up to which hour; waits on the user's look on the phone
  - [half] **×2** See how the steps grow through the hours of the day, not one total (24 Dec): drawn on no screen
  - [not begun] What the band is good at is shown, what it guesses is said so (24 Dec), research's line: [from a research session, archlinux] research R-36, the band (W-233, W-264, BD-44): show the steps; the resting pulse as a trend, a change marked from 4 beats; the hours of sleep as rough. Not stress, SpO2, calories, minutes awake. (1) band/read.ts keeps a night from into bed to awake, so the awake minutes count as sleep: say «a letto», or take the band's awake minutes off. (2) Deep, light and REM are decided for the opened Sonno (the user's Yc, 23 Dec) and that stands, but a sleep lab found them right 44 % of the time on the Band 5: when the new pictures are shown, offer beside them a night without phases, or with «stima del braccialetto». (3) Minutes awake stay out of the sleep score after 29 Dec too: such bands miss about two thirds of them. (4) VITALS_SHOWN: one switch for each number, not one for all. Whole: research studies/2026-12-24-band-trust/report.md
  - [done] The days before, already in the band's own app, are in the app too (24 Dec): written 25 Dec (Q-684)
  - [not begun] Our own things on the band itself, with their own logo (22 Dec): nothing on the wrist is built; waits on the band's first weeks of use
  - [done] The band's data comes in every so often without slowing the app or using up its database; A review of how everything was designed, with the coming ecosystem of apps and devices in mind.
  **Left:** what the lines above say, in that order.
- **W-266** **A day said roughly** *(words whole: `archive/2026-12-25-backlog-words.md` § W-266)*
  - [done] Say roughly how many calories were eaten in a day that was not closed, those already logged included.
  **Left:** the toast over the day's bar for 5 s; the arrow after Enter on the tick; the scale's numbers at 320 (whole in the archive); then the look on the phone.

### Lane B · Ricette and food

- **W-207** **One set of pieces for the whole app** *(words whole: `archive/2026-12-25-backlog-words.md` § W-207)*
  - [half] **×2** Few kinds of tile, each with the same few actions; everything mapped before the front end is redone (26 Dec): the map is a lead's of 26 Dec; the tile that grows is in build with W-56
  - [not begun] One calendar with the plan in it, past and to come, a tile that grows by levels, for a scheda and for every thing of the library that can go on the timeline (26 Dec): everything; the user: «non è una cosa impellente», with the front end's redo
  **26 Dec:** the map before the redo, whole: change `2026-12-26-front-map` (six kinds of tile, one law of touch, one calendar, seven steps). Waits for the user's yes on its page; nothing is built before.
  - [half] **×7** The whole app is made of one set of pieces: every type looks and works the same way (15 Dec): who decides the keys of each box; 24 old pages; the one app's slices 0 to 7
  - [half] **×4** Any tile that shows a stored value can be changed right there (25 Nov): text and many-choice tiles (muscles, guide); any value still not editable is not counted
  - [half] **×3** Every common action (change, delete, close...) is an icon, never a word, as a rule (9 Dec): the gym session never walked; words on the old forms; no check that holds the rule; nobody on it
  - [half] **×3** Every kind of entry on the day has the same tick on the left to say it is done (5 Dec): 58 of 229 pairs never seen on a screen
  - [half] **×2** All the old code and old pages are deleted in the end (15 Dec): 24 of 35 pages are old
  - [not begun] Taking back a «done» is one gesture in one place for every kind of entry (7 Dec): answered 18 Dec (one place, the actions row), never built; today two places
  - [done] A study of how easy each function is to see and reach, on the screens and in the code; Making things uniform never makes the app slower or heavier; The key that keeps a meal in the library is an icon, not words; Know what is still to do, in what order, what is big and what is small; Search every remark ever made on the quick bar and rebuild it from them; A food's vitamins and minerals can be typed even when they are zero or missing; Pictures to judge reach both the phone and the computer.
  **Left:** (1) the keys of every box from the verbs’ table (Q-559 (a)): the Elenco’s after B2, the day’s after A3; with them, answered and never built: one tick that un-confirms, in the actions row (Q-561 (a)), a note on every type, a scheda’s four actions, «Parti da» (Q-560 (a)), the «↺» in a tile’s lower left corner (Q-394 (c)); (2) every word key made an icon, with a check (counted 22 Dec, `archive/2026-12-22-studies/keys.md`: in the boxes walked only «Nell'Elenco»; the gym session not walked); (3) a known number is typed two ways, a price by a tap and the rings by a hold (the critic of #726, 25 Dec); the text tile edited in place, and any stored value still not editable counted; the types’ list declared once (`2026-12-03-one-collection` tasks 3, 6).
- **W-42** **Adding never opens an old page** *(words whole: `archive/2026-12-25-backlog-words.md` § W-42)*
  - [half] **×3** Adding anything never opens the old settings page (1 Dec): the «+» of the workout plans; the old page of one entry from the scores page; nobody on it
  - [done] The add itself looks and works like the rest of the app.
  **Left:** the schede's «+» (`features/training`); `/voce/<id>` from «Con quali dati» on Come valutiamo, with Andamento. In the add, the sort keys come after seven type chips, none in view at 360 (W-145’s rest).
- **W-201** **Food values to trust** *(words whole: `archive/2026-12-25-backlog-words.md` § W-201)*
  - [half] **×2** The weight fields hold only numbers, never a word (14 Dec): six packs called «confezione» need their size from the pack; waits on the user reads six sizes on the packs
  - [half] Nonna Mia gnocchi and gnocchetti are two brands, each with its pack and weight (14 Dec): not seen in the app
  - [not begun] A pack can be given a name of its own and it can be changed (parked by the user) (14 Dec): parked by the user the same day: «per ora parcheggiavo la come idea… Poi in futuro vedremo»; waits on the user, who parked it
  - [half] Find and fix every incoherent value in the food data (14 Dec): calcium of the protein milk and the mozzarella, four labels, six packs; waits on the user reads the labels
  - [half] Every food value comes from a named source, not made up (14 Dec): 1,290 values that name no source, the most eaten first; nobody on it
  - [half] The barcodes, labels and prices of the photos go into the foods already there (12 Dec): four labels still unread; waits on the user reads four labels
  - [done] Know why the gnocchi dish has 4 grams of salt and what to cut to lower it; Oranges are a proper food, with their vitamins and minerals; The photos of receipts and barcodes are sorted into folders or deleted.
  **Left:** what the lines above say, in that order.
- **W-159** **One dish, its ricette** *(words whole: `archive/2026-12-25-backlog-words.md` § W-159)*
  - [not begun] Type how much a dish weighs once cooked, so a portion can be weighed on the plate (8 Dec): everything; it is also the base for the water left in the food; nobody on it
  - [half] The edge of an open entry stays inside its box and fades, with the same shapes as elsewhere (25 Dec): the lighter edge is in an open pull request; waits on the user's look
  - [done] One dish holds its different ways of being made, instead of «porridge 1, 2, 3, 4»; Meals and ingredients are added to a dish from one search, with no «add parent» or «add child» key; A meal inside another shows more of its values, and a tap takes to it; The list's name covers both foods and meals (ingredients, foods, recipe...); Settle whether the recipes of one dish must share some ingredients; Settle which score a dish with several recipes shows.
  **Left:** the user's own GP pasti joined as ricette by their hand; some code comments still say parents and children. Claude’s guesses to confirm: in the add the other ricette show only in the search; the day’s title is the ricetta’s own name.

- **W-268** **Satiety through the day** *(split from W-72 on 25 Dec; words whole: `archive/2026-12-25-backlog-words.md` § W-72)*
  - [not begun] **×3** See fullness as a line through the day, moved by food, training, caffeine and water (4 Dec): the hint «ti tiene di più» on a meal, the user's yes of 25 Dec; no line by the hour (#729: no model holds, a rating moves more than a meal does)
  **Left:** ready after version one, on the food's water (branch `worktree-water-mend`): `archive/2026-12-25-studies/signals.md` §4. (1) FD-51's satiety part (7 of the voto) = the mean of protein (1 → 0, 6 g → 1), fibre (0.3 → 0, 2 g → 1) **and the meal's weight: grams eaten per 100 kcal, its water in it** (Holt 1995, per kcal: weight r 0.66, water 0.64, fibre 0.46, protein 0.37, fat − 0.43); weight and water are one thing said twice, so one term. Holt gives the direction, no edges: the two edges of the weight are the app's, marked \*, chosen from the spread of the kept meals. Before a session its share is not counted against, as protein (Q-484 (a)). (2) The hint: against the user's own usual pasto of the same ruolo, at the same kcal, with its reason («ti tiene di più: più acqua e fibre»); never hours, never a state of the body. (3) Meals' voti change: a count before and after and a picture, the user's word first.

### Lane C · One touch, and the gym

- **W-251** **What shows while something opens** *(words whole: `archive/2026-12-25-backlog-words.md` § W-251)*
  - [half] **×3** The scores are split by their criteria and by the parts that make them (22 Dec): a session's score by exercise and by muscle
  - [not begun] **×2** Tiles have one style, or one style for each category of thing (22 Dec): options were to be shown first; none was, today's look stays
  - [half] What shows while something opens or loads is right: no jump, no empty flash (22 Dec): every page waits with the same shape; the day card’s drop at 320 mended 26 Dec (W-261); nobody on the rest
  - [done] Names, brands, grams, prices and weights are changed where they stand, nothing around moves; A long press edits, everywhere, on phone and computer; Vitamins and minerals can be changed from the computer; In a tile made of parts, the part pressed is the one edited.
  **Left:** (1) the user’s touch: «per ora per l'usabilità va bene» (23 Dec); (2) done 23 Dec: all 43 fields measured, €/kg, starch share, long choice and yes/no at 0 px; a line’s marca (64 px) opens under it, its preps wait on the question; scripts and data in `~/.cache/w251-finish/`, deleted when this closes; (3) mended 23 Dec: the 6 px at 320 were a long line rolling by itself, it now waits; (4) done 23 Dec: the lock’s row, held, has no text under it (it pushed 52 px; its words are in the lock’s own «cos’è»; undo `git revert`); a line’s cooking waits on its question; (5) against the gestures’ table: mended 23 Dec, one press in `hold.ts`: right click on the gym’s chips and sets, the mouse off a small piece, a held prep. Then Q-651’s bars. Seen beside it: `loading.tsx` has one shape for every page; in Oggi's compact view an hour opens the clock; a marca's pick reads the whole catalogue.
- **W-216** **The long press** *(words whole: `archive/2026-12-25-backlog-words.md` § W-216)*
  - [half] **×3** A long press works every time: not too short, not too long, never undone by itself (18 Dec): a finger that drifts loses it; the mend is built on a branch, not merged
  - [done] Holding a brand never opens the keyboard and the bin at the same time.
  **Left:** sort those failures (the 16 px ones, a hold then slid: `PageSwipe` never asks `holdDown()`), a build, then merge; the address that stays the sessione’s after its delete; then one try on the S22. The sign of a hold cut short: its own question, once the look of one touch is chosen. After a fast flick a tap on «Annulla» about 1 s later sometimes gives no click, and once the line stayed over 6 s with the toast up (B1's trials, 22 Dec; not tried on the phone).
- **W-214** **Usability of the whole app** *(words whole: `archive/2026-12-25-backlog-words.md` § W-214)*
  - [half] **×2** Denser screens: more information, drawings and functions in the same space (17 Dec): no measure of it anywhere, no job of its own; nobody on it
  - [not begun] **×2** A review of the whole app: is it easy to use, what comes first, given what I use most (4 Dec): the count of what is used most, then the review; study since 2026-12-04, nobody, put off 2026-12-25: version one first
  - [not begun] **×2** From an open thing, one key puts it among the favourites or takes it out (5 Dec): the stored choice does not exist; nobody on it; study since 2026-12-05, nobody, put off 2026-12-25: version one first
  - [not begun] **×2** Unused things and the bin are one place, and its foods are easy to open (5 Dec): the first bin archives a used thing, but unused by the rule and binned are still two ideas; study since 2026-12-05, nobody, put off 2026-12-25: version one first
  - [half] Small things are chips; touched, they open in place with the whole name and more values, everywhere (22 Dec): packs and sessions have nothing more to open; other rows
  - [half] A meal's row shows its protein, carbs and fat beside score and calories, drawn as elsewhere (22 Dec): not checked against the words on a screen
  - [not begun] More levels of folding, and some things made bigger or smaller, where it helps (4 Dec): inside the review, not begun; study since 2026-12-04, nobody, put off 2026-12-25: version one first
  - [done] Design rules first: when a list goes sideways and when down, by what it holds; A brand touched shows more values, such as its price; Messages and the add menu no longer break or run off the page while scrolling; It is clear at a glance which choices are on and which are off; A food's state drawings sit on the line of portion and brand; long lines scroll, the name glows; A brand of a food can be deleted; After a barcode adds a brand, the «brand added» tile goes away; A pack's price can be changed; A price is centred when it has no bar, and is shown only once on a food.
  **Left:** **C3** the one piece for the five places drawn on 22 Dec, `VariantChip` in `VariantRow`, built 22 Dec on branch `c3-one-touch`, four places on real data, the ricette in the gallery (517 taps right; photos `LIFEOS/review/2026-12-22/c3/`); touched by the user on 22 Dec, «Mi piace, mi piace», merged with #647; now each ask merged here checked against it, by its words above: W-148 (glow, not size; elsewhere too), W-149 (preferito, bin), W-200, W-130 (the add menu’s scroll fault), W-74 (what is used most, counted). Drawings behind a tile (W-127) and jobs (3) to (5) wait for the one look of every app.

### Beside the lanes, at night

- **W-183** **The database's traffic and the floors** *(words whole: `archive/2026-12-25-backlog-words.md` § W-183)*
  - [half] **×3** The database's monthly traffic is as low as can be proven, with no more alerts (13 Dec): the month's share read once on the site by the user; waits on the user reads one number
  - [half] **×2** Proof that every page, add and change is as fast as it can be, not only one (12 Dec): 157 open, each with its next cut; waits on the app on the device, step by step
  - [half] Claude's own sessions cost as little as possible for what they give, with a proof (12 Dec): followed in fleet, not here; waits on fleet
  - [half] Files and folders are shown to be well ordered, general and not repeated, also as the app grows (12 Dec): files touched per change counted again 26 Dec, the same way: 3 at the median (5 on 13 Dec), 11 at the 90th percentile (13), three zones or more in 26 % (43 %), `kit.css` in 19 % (47 %); left: a rule a script holds on it; nobody on it
  **Left:** Neon’s share of the month read once by the user; then each step of the local app measures its rows again with `scripts/floors/run.mjs`. **Measured 22 Dec (W-185):** 159 of 159 rows, 1 at the bound, 1 his choice, 157 open, the next cut in each row; on this PC with no network, so not yet Neon’s ms. From W-184: a session’s cost is fleet’s P-080. **Done 24 Dec:** 7b, the page rows’ `seen` (export of 20 Dec; `floors/seen.mjs` on the next).
- **W-257** **The water row in the add** *(words whole: `archive/2026-12-25-backlog-words.md` § W-257)*
  - [half] The water row in the add shows the last glass made, whatever the order of the rows (23 Dec): 430 of 430 seen on the laptop; waits on the laptop
  **Left:** 430 of 430, with `a1/mend/mixed-two.mts` on x1yoga; a kind a device writes: the row skips the device’s entry, the tap does not.
- **W-250** **What the speed run found** *(words whole: `archive/2026-12-25-backlog-words.md` § W-250)*
  - [half] What the speed run found: ending or removing a gym session sends too much (22 Dec): 185 → 79,4 KB ending and 145,2 → 65,5 removing, with Oggi held (26 Dec); left, the add's scores: 20 KB for 265 numbers that changed
  **Measured again 26 Dec, main 44041046, the data of 20 Dec:** ending 736,7 → 523,8 KB back, 541,3 → 185 with Oggi held; removing 701,1 → 488,4, 500,7 → 145,2 (22 Dec → now; compressed 91,6 and 86,1).
  **Left:** split the 185 and 145 KB by part, then cut: the session's row sent whole, the day card's hours. The test that failed by luck, 26 Dec: it leaned on the order of a read with no ORDER BY, now written by hand (`equal-q609.db.test.ts`); the red itself not reproduced, 5 of 5 tries gave the same order.
- **W-243** **The house in order** *(words whole: `archive/2026-12-25-backlog-words.md` § W-243)*
  - [half] The house in order: folders archived, guards that do not hang, old branches looked at (22 Dec): merged branches deleted on the user's word; waits on the user's word for the branches
  **Left:** `send-changed` archived after W-183's medians; the merged branches deleted, on the user's word.
- **W-253** **Texts too faint** *(words whole: `archive/2026-12-25-backlog-words.md` § W-253)*
  - [not begun] Texts too faint to read are mended (23 Dec): 45 under a contrast of 3, one by one; waits on the new look's colours; but that look was refused on 23 Dec
  **Left:** the 45 under 3 opened one by one, large text apart; the mend goes with the new look’s colours, and a check in the kit photos holds it.

### Later

- **W-275** **Said by voice to the phone** (25 Dec; the older plan inside the app is ADR-0018)
  - [not begun] **×4** Say to the phone what was eaten or done, without opening the app, and it is written (25 Dec)
  - [from a fleet session, x1yoga] The user, 25 Dec, whole: «Senti, ma quanto è fattibile, cioè quando è che potremo integrare Google AI, Gemini o altre cose, assistenti all'app? Cioè se io tipo gli dico "inserisci questo, inserisci quello, inserisci questa stima calorica, questo importo, oppure questa cosa questo pasto, oppure confermami quella cosa pianificata, non lo so, questo genere di cose. Oppure aggiungimi questa cosa all'elenco, bla bla bla. Modificamela, eccetera."» The master's reading: outside version one's seven, for after it, till the user says otherwise. Pick: one door (a remote MCP server with sign-in) over the core's verbs, the AI stays outside the app (PRD-27 holds; ADR-0018 is the older plan, in-app). Read 25 Dec at the source: Gemini custom apps = 18+, in the US, English only, confirms each write (support.google.com/gemini/answer/17209137); Claude custom connectors = all plans, work in the mobile apps, added from web or desktop (support.claude.com/en/articles/11175166). Not checked: Claude's voice mode with connectors; AppFunctions from Gemini in Europe.
  - [from a fleet session, x1yoga] The user, 25 Dec, on the assistant (the line before): «Sì, ma io non voglio spendere nulla di chiave o cose e non voglio utilizzare le cose del mio piano di Claude.» So: no paid key, nothing on their Claude plan. Read 25 Dec: Mistral's free mode takes a custom MCP connector, the account owner is its administrator, write functions asked one by one (docs.mistral.ai/vibe/work/connectors/mcp-connectors), its app is on Android (mistral.ai/news/le-chat-mcp-connectors-memories); not checked: its free daily limits, a custom connector from the phone app, its use of the data. Gemini API's free quota inside the app is out: in the EEA only Paid Services for clients given to users, and «not for consumer use» (ai.google.dev/gemini-api/terms, 23 Mar 2026). Also free: a line in the app read by rules, no AI («pizza 900»), with the keyboard's dictation; a model on the desktop (only while it is on). ChatGPT: writing through one's own connector looks kept to business plans (second-hand).
  - [from a fleet session, x1yoga] The user, 25 Dec 08:0x, corrects the master on the assistant: «No, non hai capito, io voglio fare tutto senza aprire l'iPos. Cioè io sto sul telefono, dico ehi Google questo qua e mi dico guarda ho mangiato questo, ho mangiato quello e lui agisce secondo queste sue azioni. Io non voglio necessariamente che sia in modo diretto, ma tramite magari vari intermediari, li creiamo noi questi intermediari, queste automazioni, questi listener, non lo so.» («l'iPos» read as «lifeos».) So the smart line inside the app is not the answer; the road to try: «Hey Google» → Gemini writes a line in Google Tasks → a small script in the user's own Google account reads it → lifeos.
  - [from a fleet session, x1yoga] The user, 25 Dec 08:1x, on the voice road (Gemini → Google Tasks → a script in their Google account → lifeos): «Sì, ma quali sono i lati negativi, eccetera, tutte le cose. E cerchiamo di risolverli.» The master's design rules, to be proven when built: the task's id is the key (never written twice); the task's own words are kept beside the entry; the script's key can only hand in lines, not read or delete anything, and is revoked with one tap; clear lines go in with a mark «a voce» and Annulla, unclear ones wait and tell the phone; nothing is deleted by voice; a line typed by hand in Google Tasks works the same (Gemini down); opening lifeos asks for the waiting lines at once; a line that stays unread over an hour is said; the key never in the public repo. First the user's voice test of two lines.
  **Left:** the user's voice test of two lines («Hey Google», a line in Google Tasks); then a study of the road and its faults, with the rules above; nothing built.
  **Waits on:** version one's end.
- **W-276** **The learnt energy use, on a thin day** (24 Dec, research R-35 and R-37; engines/body/filter.ts, energy/week.ts)
  - [not begun] A diet's low days are not read as days half written (24 Dec)
  - [from a research session, archlinux] research R-37, the learnt energy use (engines/body/filter.ts, energy/week.ts): the method is right; one rule leans. A day not closed under 60 % of the formula's cost (COMPLETE_SHARE) is raised to the mean of the days near it, so in a diet whole low days are read as higher: the learnt use comes out 46 to 191 kcal a day too high at 8 weeks (made-up people; the same leans from your real code). Best first: (1) on a thin day ask «was this all?», one tap closes it whole or as «something is missing»; (2) only for days nobody answered, under 55 % of the person's own median in place of the 60 %, better with up to 1 half-logged day in 10, worse from about 3; (3) WINDOW_DAYS 56, while ADR-0041 line 60 says the estimator reads 84: 15 to 25 kcal better; (4) say «still settling» in the first 4 weeks of a new diet. Show nothing learnt before 3 to 4 weeks of closed days. Try each on the user's own past first. Whole: research studies/2026-12-24-energy-from-weight/report.md
  - [from a research session, archlinux] research R-35, for W-266 / draft #690 (rough day): it may go live as built; its levels fit the study. Watch: «Abbuffata» is about 2.25 times a usual day; on a day that was really 1.5 it leans the learnt use about 100 kcal too high, so keep the kcal range beside the word. The gain is only there if the empty days are mostly the big ones (about 90 kcal a day too low without, 11 with; simulation). Apart from it: filter.ts line 79 cites Wansink & Chandon 2006, a retracted paper, and Urban 2011, which is about restaurants' own figures; Block 2013 (guesses 21 % too low, factor 1.26) can hold K_PRIOR 1.15 ± 0.15. Whole: research studies/2026-12-24-rough-day-calories/report.md
  **Left:** each of the four tried on the user's own past before any build; `filter.ts` cites a retracted paper (Wansink & Chandon 2006): Block 2013 opened, then its line; ADR-0041 says 84 days, the code 56 (`energy/week.ts`): one of them mended.
  **Waits on:** version one's end.
- **W-277** **Two checks on the drawn page, a list of the kit** (24 Dec; joins W-253)
  - [not begun] The check sees faint and tiny text on the page as it is drawn (24 Dec)
  - [from a fleet session, archlinux] Two things from research's trials of the reels' tools (research studies/2026-12-24-tools-from-reels/report.md, rows 2 and 5, with the steps and the undo): (1) scripts/ui-check.mjs gains two checks on the drawn page, contrast under 4.5 and drawn text under 12 px: on 5 gallery samples Impeccable found 17 real faults and css-check.py can see 1 of them; the two causes are in kit.css (no ::placeholder rule; a bare <small>). (2) a look-up of the kit's pieces, scripts/kit.mjs, made from each file's head comment (Astryx's idea): 50 of the kit's 113 files are named in no list. And a fault: .claude/skills/verify/SKILL.md line 27 says git stash push -u and no step puts it back, while the stash is shared between worktrees. Checked: tried by research on 24 Dec; the stash line read by fleet. Pages: Hints/instagram/2026-12-11 dariofontanel.ai Dg0Y4qVhL8u.md
  **Left:** (1) and (2) of the line; its fault in the `verify` skill is mended (26 Dec).
  **Waits on:** version one's end.
- **W-279** **What the data faults' twins left** (26 Dec, found by the Builders, read in code)
  - [not begun] The last small ways to lose or misread what was typed (26 Dec)
  **Left:** `DayDock.tsx`: «1.000» as the size of the steps' «+» becomes 100; the gym's rest, setup and reps, «Vale come adesso» and «Confezioni» read «1.000» as 1; money refuses «1.234,50»; `field-save.ts` drops a typed number on «back»; a gym session finished with a set not saved drops it (a warning wants a word: the user's); a RIR stepped while a save fails; `sync/load.ts` has its own copy of `oneMoment`. Counted 26 Dec: 37 places await a save and said nothing when it throws, 8 mended, 29 left: 6 forms (`SettingsForm`, `TrackerForm`, `FoodForm`, `CycleComposer`, `BlockComposer`, `RoutineComposer`: `useSaved` in `features/posted.ts` serves them), 13 plain forms (`doppioni`, `palestra`, `cestino`, `day-drawn`, `profilo`, `WeightsForm`, `PantryActions`), 10 taps (`StartButton`, `ThisTime`, `AddThings`, `WaterRow`, `DayView`'s «Annulla», `way-of`). A new meal or movement sent again after a lost answer may be stored twice (its form makes no id); a movement whose category is archived loses it on a save; over 40 foods the refusal shows only on an empty list.
  **Waits on:** version one's end.
- **W-278** **Two things the user settled about their data** (24 Dec)
  - [not begun] The goal's change and two past gym rows, written as the user said (24 Dec): their words stay in the inbox's Done, this repository is public
  **Left:** the rows: a dry run, a dump, then the user's own line; the goal: the day the user says they are back.
  **Waits on:** the user says they are back in the gym.
  **Not asked:** they said they will tell the day themselves, 24 Dec, until 20 Jan 2027.

- **W-269** **Hydration through the day** *(split from W-72 on 25 Dec; words whole: `archive/2026-12-25-backlog-words.md` § W-72)*
  - [not begun] Weighing before and after 3 to 5 gym sessions, the user's yes of 25 Dec: today the numbers go in the phone's notes, never as two weigh-ins: each would move the trend, the expenditure read from it and the goal's pace. Missing: before, after, drunk between and urine on the session itself, read by no weight, for `afterTraining` and an own rate in place of 0.7 l/h
  - [half] **×5** See hydration as a line through the day, falling with exercise and heat (4 Dec): #729: a line of the water drunk and due, and the heat in the need; no dehydration by the hour; study since 2026-12-04, by #729, 25 Dec
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-56** **Rough foods and estimates** *(words whole: `archive/2026-12-25-backlog-words.md` § W-56)*
  - [half] **×4** An estimate takes every value of a food, vitamins and minerals too (3 Dec): the change `2026-12-25-one-food`, S2
  - [half] **×3** Planning: what repeats is already on the day, to be confirmed with one tap (3 Dec): the plan of days to come and its pages
  - [not begun] **×2** The day's top, with calendar and week, is redone (3 Dec): no redo found since; the user said «ci pensiamo dopo»
  - [not begun] A single food in the library can be put on the day from there, as a meal can (3 Dec): only meals and supplements have it; nobody on it
  - [not begun] An estimate can be made straight in the library (3 Dec): a new meal in the library asks for a first ingredient; after S2 of `2026-12-25-one-food`
  - [half] An estimate can be put in a meal beside real ingredients, making a proper meal (3 Dec): on the day, a food takes the estimate's place, its numbers set aside, one tap back (S1, 25 Dec); the library's way not seen
  - [not begun] A meal can hold ingredients that are not listed in the library (3 Dec): on the day, yes (S1); in a saved meal, nothing
  - [half] Each value of an estimate says where it comes from (3 Dec): S6 of `2026-12-25-one-food`: the column is on production (#747) and each number keeps its source when written again; waits on the user's look at the pictures, then the tap that writes it
  - [done] From the day, one key keeps an estimate so it can be used again; An estimate's name can be changed after it is written; An estimate can repeat by itself in the plan; One key on every food of the day copies it into the library, whatever it is; Foods added by hand on the day become one meal in the library, already filled in; An estimate has a price.
  **Found 25 Dec** (local branch `label-asks`, unfinished; `2026-12-24-recipe-rough/proposal.md`, «For the one food»):
  (1) a number a rough meal does not say counts as 0 in the day's macros, limits, voto and Andamento; only the micros' drawing is right.
  (2) drawn on paper: zuccheri and saturi dashed on the rings, Sale dashed with the micros.
  **Left:** what the lines above say, in that order.
  **Waits on:** its slices S2 to S6, in build (the change `one-food`, its tasks).
- **W-219** **The hour, the drag, the join on the timeline** *(words whole: `archive/2026-12-25-backlog-words.md` § W-219)*
  - [not begun] **×3** An entry's hour is changed on the timeline itself, where it stands (17 Dec): today a clock opens under the entry; waits on the user's answers to Q-670, Q-671, Q-672
  - [not begun] Cards are dragged along the day to move or swap them, with quick nice motion (18 Dec): everything; waits on the user's answers to Q-670, Q-671, Q-672
  - [not begun] A card dropped somewhere takes its hour from the cards around it (18 Dec): everything; waits on the user's answers to Q-670, Q-671, Q-672
  - [not begun] Two meals close in time can be joined into one (18 Dec): everything on the day (dishes in the library can be joined); waits on the user's answers to Q-670, Q-671, Q-672
  - [not begun] A quick touch makes a copy of an entry right under it, without the «+» (18 Dec): everything; waits on the user's answers to Q-670, Q-671, Q-672
  - [not begun] Two equal meals joined become the same meal times two (an idea left open by the user) (18 Dec): everything; the user: «poi ci pensiamo»; waits on the user's answers to Q-670, Q-671, Q-672
  **Left:** what the lines above say, in that order.
  **Waits on:** Q-670, Q-671, Q-672.
- **W-72** **Water in food, weather, sensors** *(words whole: `archive/2026-12-25-backlog-words.md` § W-72)*
  - [not begun] **×3** The app uses the phone's own sensors (movement, temperature) (4 Dec): named by no Left; waits on the phone app
  - [half] **×2** The water in food counts with what I drink, and cooking changes it (4 Dec): the mend is #734 (Q-687 (a)); the heat stays out till the warm months
  - [not begun] How much of the water in each kind of food the body really takes, also after cooking (4 Dec): the cooking yields were not read by #729; study since 2026-12-04, nobody, put off 2026-12-25: version one first
  - [not begun] The weather changes what the day asks for: calories burnt when it is cold, and more (4 Dec): heat in #729; cold was not read by it; study since 2026-12-04, by #729, 25 Dec
  - [done] A food's starting state (raw, dry, frozen) is guessed from its name, in Italian and English; A state's tile shows by its colour what it changes: macros, vitamins, weight, water, fullness.
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-271** **A goal on any measure** *(split from W-154 on 25 Dec; words whole: `archive/2026-12-25-backlog-words.md` § W-154)*
  - [not begun] **×3** Set a goal on any measure of any thing in the app (8 Dec): only weight, steps and study can have one; study since 2026-12-08, nobody, put off 2026-12-25: version one first
  - [not begun] A sleep goal: go to bed at a set hour, or sleep a set time (8 Dec); study since 2026-12-08, nobody, put off 2026-12-25: version one first
  - [not begun] A goal of reaching the advised hydration (8 Dec): as above; it needs the hydration signal first; study since 2026-12-08, nobody, put off 2026-12-25: version one first
  - [half] A steps goal with the advised number (8 Dec): the number is not advised; study since 2026-12-08, nobody, put off 2026-12-25: version one first
  - [not begun] A goal on exercises, such as reaching a number of reps (8 Dec); study since 2026-12-08, nobody, put off 2026-12-25: version one first
  - [not begun] A goal of just measuring oneself often enough (8 Dec); study since 2026-12-08, nobody, put off 2026-12-25: version one first
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-272** **Rests, pace, warm-up and the score of a session** *(split from W-34 on 25 Dec; words whole: `archive/2026-12-25-backlog-words.md` § W-34)*
  - [not begun] **×3** A session's score and bars are split by exercise and by muscle group (2 Dec): six criteria, none by exercise; by muscle needs a model first; study since 2026-12-20, nobody, put off 2026-12-25: version one first
  - [not begun] **×2** See how the rests of one exercise change over the weeks (30 Nov): no line of the rests over time
  - [not begun] **×2** The app says when sets or reps are done too fast (30 Nov): the rule is written, nothing calls it (paceVerdict)
  - [half] **×2** Rest and pace advice comes from studies on each exercise, not only from my past (30 Nov): by kind of exercise it exists but does not judge
  - [half] A guide on how many warm-up sets to do and why (30 Nov): not how many nor why these loads
  - [not begun] The seconds spent lifting in a set are shown and followed (30 Nov): shown only while lifting, gone after
  - [half] The app says when a rest is too long or too short for that exercise (30 Nov): too long is not, by an answer of 5 Dec; one band for all exercises
  - [done] The rests are measured and drawn in the graph; Rests differ by exercise and for warm-up sets; Warm-up sets can be added, with ready reps, loads and rests; The set-up time of each exercise is there and can be changed.
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-263** **No loose text, nothing out of line** *(words whole: `archive/2026-12-25-backlog-words.md` § W-263)*
  - [half] **×2** No page has loose text or things out of line (23 Dec): 833 cases on 73 pages, 1.777 entries in the list
  - [done] The band's row in the settings is made of tiles like the rest.
  **Left:** 833 cases on 73 of 78 pages, frozen, each page named in `band-row/count.txt` (860 before the rows; 3 of them seen by CI’s Chromium alone): 96 on `/oggi/andamento`, 62 peso, 61 sonno, 52 acqua. On the pages the user approved: the box’s drawing under words, about 32; the hatched half beside the plain one, 24; columns a few px off, 19; the gym’s number over its icon, 6. Two plain defects: the cost tile on Oggi is cut («≈ 0,90 € · 7 senza pre…», 3 pages); `InfoTile` is 48 px high where its own comment says a cell, 36 (its padding is added on top), everywhere it is used.
  **Waits on:** the new look the user picks with fleet’s master: an approved piece is not redrawn before it.
  **Not asked:** the looks are closed, today’s stays and is mended by piece (W-265); asked again with a picture when its piece is drawn, until 20 Jan 2027.
- **W-34** **The gym session** *(words whole: `archive/2026-12-25-backlog-words.md` § W-34)*
  - [half] **×2** The gym's control panel is good to use (30 Nov): a message covers the last tiles for 5 seconds after each set
  - [not begun] **×2** The order of the exercises can be changed during a session (30 Nov): the core can do it, no screen calls it
  - [not begun] **×2** Advice on which exercises to do first (30 Nov): no word about the order
  - [half] **×2** The gym's numbers are simple and clear at a glance (10 Dec): 28 numbers for 6 sets and 5 rests; only the user can say
  - [not begun] A tap on a gym graph makes it bigger (30 Nov): a tap changes nothing on three graphs
  - [half] It is clear how to add or change an exercise, from a «+» in the exercises' row (30 Nov): the change is behind a hold that nothing announces
  - [half] The gym's things are bigger, better spaced, none hidden (30 Nov): the second view's «today» is out of reach on the phone
  - [half] Alerts designed with colour, light, movement and sound (30 Nov): the study of the alerts was planned on 30 Nov and never made; study since 2026-11-30, nobody, put off 2026-12-25: version one first
  - [half] One-side-at-a-time exercises can be set and counted by side (30 Nov): the setting is only in the library, the gym neither says nor changes it
  - [half] For two dumbbells lifted together, it is clear whether the weight is of one or both (30 Nov): the tile does not say it; the bar shows the double
  - [half] Bodyweight exercises are handled properly, also with added weight (30 Nov): 1 kg added drops the bar from 82 to 7 %
  - [half] Changing reps or sets moves the graphs at once (2 Dec): a set already done and the number of sets wait for the server; a mend is on a parked branch
  - [half] No gym button makes me wait (2 Dec): removing and adding an exercise wait 0.35 s or more
  - [not begun] The three keys of the graph's legend light their line (2 Dec): built 2 Dec on the old drawing, lost in the new one
  - [half] «Planned» and «last time» are easy to tell apart (2 Dec): hardly apart on a planned bar
  - [done] The gym screen uses all its space; The gym's controls can be scrolled or need no scrolling; A steady feedback on how each set goes; Why the hanging leg raises are so low in the graph, and is it too little; The gym fills the whole screen with the day's own drawings; A study of all the gym's problems, with research, a plan and other faults found; Choices about one drawing are shown together as whole looks; The numbers against the last time say it with colour.
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-80** **Favourites and unused, by hand** *(words whole: `archive/2026-12-25-backlog-words.md` § W-80)*
  - [not begun] **×2** By hand, put anything among the favourites or take it out (4 Dec): only the automatic rule exists; it needs a small database change; nobody on it
  - [not begun] **×2** By hand, mark anything as no longer used or take the mark away (4 Dec): as the favourites; nobody on it
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-154** **The main goal and the trends** *(words whole: `archive/2026-12-25-backlog-words.md` § W-154)*
  - [half] **×2** The main goal (lose, gain muscle, keep) sets the advised value of all the others (8 Dec): sleep, water, steps, exercises; study since 2026-12-08, nobody, put off 2026-12-25: version one first
  - [not begun] **×2** The day's calorie gap is judged by the goal: the good range changes with it (16 Dec): to build with the goals; how it is judged today was not checked; study since 2026-12-16, nobody, put off 2026-12-25: version one first
  - [not begun] **×2** The drawing of the calorie gap is nicer (16 Dec): after the goals, the user said «dopo»
  - [half] **×2** Everything on the day has its history and its graph in the trends (12 Dec): all from the same pieces, by the one app
  - [not begun] **×2** Trends also show a forecast (12 Dec): a dashed end of the line, in the one app's plan
  - [half] I can change the goal myself, for example to keeping my weight (16 Dec): no key in the app; nobody on it
  - [half] See the average of vitamins and minerals over the days (12 Dec): no screen shows it
  - [half] What is planned counts in the scores, hatched, as in the macro bars (12 Dec): the hatch on the bars
  - [done] If I really burn less than shown, the app corrects itself; Advice on which meals or foods would fill the vitamins I miss.
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-270** **Thirst through the day** *(split from W-72 on 25 Dec; words whole: `archive/2026-12-25-backlog-words.md` § W-72)*
  - [not begun] **×2** See thirst through the day, from what I drink and how it is absorbed (4 Dec): #729: never from logs; the user asked it twice, so it is told to them before it is dropped; study since 2026-12-04, by #729, 25 Dec
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-273** **What a tap opens, lights and says** *(split from W-214 on 25 Dec; words whole: `archive/2026-12-25-backlog-words.md` § W-214)*
  - [not begun] **×2** When something opens in place, it is clear what belongs to what and what opened it (5 Dec): the study of every in-place opening; nothing built for it; study since 2026-12-05, nobody, put off 2026-12-25: version one first
  - [not begun] **×2** Each tile's look says what a tap does: pick, open, change or act (5 Dec): the study, with the one above; study since 2026-12-05, nobody, put off 2026-12-25: version one first
  - [not begun] Every tile with a drawing has the same look: the drawing faint behind, the tile coloured (5 Dec): the study of every tile with a drawing; study since 2026-12-05, nobody, put off 2026-12-25: version one first
  - [not begun] The messages and pop-ups of the whole app are rethought: when they come, how, with what actions (5 Dec): the study of all that comes and goes, each caller counted; study since 2026-12-05, nobody, put off 2026-12-25: version one first
  - [not begun] A choice lights up the values it changes (amounts line, score) (5 Dec): inside the same study; study since 2026-12-05, nobody, put off 2026-12-25: version one first
  - [half] A tap on a vitamin or mineral opens it with its explanation (14 Dec): a tap on one bar does not open that one; study since 2026-12-14, nobody, put off 2026-12-25: version one first
  - [half] In a meal, a tap on a nutrient shows which foods it comes from, the biggest first (14 Dec): for vitamins and minerals; study since 2026-12-14, nobody, put off 2026-12-25: version one first
  - [not begun] The nutrients section works one way whatever is tapped, also with the cost bar (14 Dec): the study was started and stopped the same hour on 22 Dec; study since 2026-12-14, nobody, put off 2026-12-25: version one first
  - [not begun] The vitamins keep their bars when opened, with number and percent written on them (14 Dec): opened, a list grows under the bars; study since 2026-12-14, nobody, put off 2026-12-25: version one first
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-267** **A day not closed, in the calendar** *(words whole: `archive/2026-12-25-backlog-words.md` § W-267)*
  - [not begun] In the calendar, a day not closed has its own drawing (24 Dec): everything; the user put it off to the front end's redo
  **Left:** what the lines above say, in that order.
  **Waits on:** the one app's page of the day and its calendar.
- **W-265** **Today's look, its faults mended** *(words whole: `archive/2026-12-25-backlog-words.md` § W-265)*
  - [half] Today's look stays, and each of its faults and ugly things is mended (23 Dec): most of 81 causes; the user said on 24 Dec not to work on the trends page now
  - [half] Everything moves more smoothly (23 Dec): not merged; its report says no gain was shown yet; waits on whole pictures, then the user's look
  - [half] The app's design keeps improving by itself: find faults, judge again, redo (23 Dec): the list goes down only in slices; read too wide, stopped by the user
  **Left:** what the lines above say, in that order.
  **Waits on:** `mend-smooth`’s (#678) whole pictures, then the user’s look.
  **Not asked:** those pictures are not taken yet, until 2026-12-31.
- **W-264** **The band's tiles open their graph** *(words whole: `archive/2026-12-25-backlog-words.md` § W-264)*
  - [half] A tap on the band's steps, sleep or heart opens its graph on the day (23 Dec): the drawing; heart is off
  **Left:** (1) the look, the ORCA rows of OBJ-89 with `BOX_PLAN.vitals` (`deviceHead`’s fallback goes), the vitals’ fill (the pulse over its 28 days’ highest is nearly always full), `DayView.tsx` and `EntryRow.tsx` split first (797 of 800 lines), an `href` in the kit’s `Fact`; (2) `VITALS_SHOWN` (`core/band/shown.ts`) goes on with the look, and its tile’s link with it; (3) in today’s look the opened Passi and «Senza orario» break VIS-111 in 6 places (no made-up day had them): mended by the new look.
  **Waits on:** W-265’s one head, then new pictures in today’s look (the first were in the refused one). The data and the link are built.
- **W-258** **One language of gestures** *(words whole: `archive/2026-12-25-backlog-words.md` § W-258)*
  - [half] One language of gestures across the user's apps (23 Dec): states by a tap, a meal moved by the hour; eleven trials; waits on Q-670 and a look that was refused, so the wait is out of date
  **Left:** one at a time: (5) waits for the new look: a tile with a few states names the next one, its hold shows all the states with «cos’è» first (`FactRow.tsx`, `ChoiceHold`; changes PAT-13, W-124); (6) done 23 Dec: one number for a slide, 72 (`DRAG` in `swipe-axis.ts`), the strips of the week and of a period ask the axis first, seen in tests, not on the S22, undo `git revert`; (7) done 23 Dec: F2, Del, Alt ↑ ↓, Ctrl+Z (PAT-13), seen in a browser, undo `git revert`; in the dock not tried; (8) comes with W-219’s study, after A3: a meal moved by the hour beside it, a held line still edits: the first twenty moves on the S22, more than one wrong and on the phone moving stays in «⋯». Trials: G06, G07, G14 to G16, G23 to G25, G27, G28.
  **Waits on:** the new look (5), and W-219 (8).
  **Not asked:** the looks are closed, today’s stays and is mended by piece (W-265); asked again with a picture when its piece is drawn, until 20 Jan 2027.
- **W-262** **One held state** *(words whole: `archive/2026-12-25-backlog-words.md` § W-262)*
  - [half] Whatever is held to be changed lights up in the same way everywhere (23 Dec): not merged, pictures not whole; waits on whole pictures, then the user's look
  **Left:** (1) a table of every place that is held: what lights up (edge, fill, selection, nothing) and which component draws it; (2) one state, drawn by one shared part from tokens; (3) a check that fails when a place draws its own.
  **Waits on:** the look the user picks (fleet’s R-19), and the band first.
  **Not asked:** the user said «magari lo faremo dopo», 23 Dec; the look is asked by fleet, until 20 Jan 2027.
- **W-254** **A skill made shorter** *(words whole: `archive/2026-12-25-backlog-words.md` § W-254)*
  - [not begun] A Claude skill shortened to what fleet does not already say (22 Dec): waits its reread; waits on 17 Jan 2027
  **Left:** what the lines above say, in that order.
  **Waits on:** its reread of 17 Jan 2027 (the cost of a commit), which needs it as it is.
- **W-33** **A run** *(words whole: `archive/2026-12-25-backlog-words.md` § W-33)*
  - [not begun] A run is written once, with its real minutes (29 Nov): decided 29 Nov, never built; a treadmill run has no way in; nobody on it
  - [not begun] A run holds more data, like the highest point reached, as running apps do (29 Nov): height is named nowhere in the plan; effort and heart said «not now»; nobody on it
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-211** **The gym says why** *(words whole: `archive/2026-12-25-backlog-words.md` § W-211)*
  - [not begun] The gym says why a set asks for that weight and those reps (16 Dec): the reason exists in the engine, no screen says it; a parked branch, not reviewed
  - [done] Is it right that progress sometimes adds only reps and no weight?.
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-150** **The «?» that says it twice** *(words whole: `archive/2026-12-25-backlog-words.md` § W-150)*
  - [not begun] The «?» key that goes to «How we score» is gone where the tile already explains itself (5 Dec): decided 22 Dec (Q-649), the key still in six places; nobody on it
  - [done] The explaining tiles are complete and their faults mended.
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-25** **A thing judged by its moment** *(words whole: `archive/2026-12-25-backlog-words.md` § W-25)*
  - [not begun] The same for single foods, exercises and routes: judged by when they are used (29 Nov): a food's moment, an exercise's, a route's; nobody on it
  - [not begun] Sleep and creatine on the timeline look the same as on the day's card (2 Dec): as the Left says; not seen on a screen
  - [not begun] The eating curve of the day is smooth, not in steps (dropped by the user's word) (2 Dec): stays a sketch marked as an estimate; the user left it to Claude on 22 Dec, who dropped it; waits on nothing: dropped 22 Dec
  - [done] Is it right that the porridge scores so much more than the mash and ragù?; A pre-workout eaten at the right time gets a better score on the day; The library shows the score a thing can reach at its best moment.
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-160** **An export of a part** *(words whole: `archive/2026-12-25-backlog-words.md` § W-160)*
  - [not begun] Export only the days between two dates (10 Dec): the sheet by type has no dates; nobody on it
  - [half] Export only the history of workouts or of exercises, with their sets (10 Dec): the workouts' sheet holds no exercise and no set; nobody on it
  - [done] The old exports are deleted.
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-221** **Exercises that tire the same muscle** *(words whole: `archive/2026-12-25-backlog-words.md` § W-221)*
  - [done] Is it normal that two exercises for the same muscle hurt each other when I swap them?; The proposed weight takes into account what was trained just before.
  **Left:** the six weeks and the rows looked at again by the same replay.
  **Waits on:** 2 Feb 2027 (six weeks of new sessions).
- **W-213** **Exercises kept twice** *(words whole: `archive/2026-12-25-backlog-words.md` § W-213)*
  - [done] No duplicate exercises, or ones oddly without a history.
  **Left:** 12 archived with `mergedInto`, 9 parts moved, no entry changed, the other names found by the search; then the job, the script and its tests go.
  **Waits on:** the next export of the user (the last one was made before the merges).
- **W-241** **The score in the Elenco's pasti** *(words whole: `archive/2026-12-25-backlog-words.md` § W-241)*
  - [half] Every saved meal shows its score in the library (22 Dec): the four meals' scores not seen yet; waits on the user's next export
  - [half] Never words like «don't know» where a number or drawing stands (22 Dec): one kit piece still writes it where a drawing would be; nobody on it
  **Left:** the 16 fields and a voto on the 4 pasti, seen in the export. (2) is built.
  **Waits on:** the next export of the user (the last one was made before the write).
- **W-247** **The page that saves a session** *(words whole: `archive/2026-12-25-backlog-words.md` § W-247)*
  - [not begun] The page that saves a finished workout is redone in today's look (15 Dec): «te l'ho detto mille volte»: only this one time is written down
  **Left:** what the lines above say, in that order.
  **Waits on:** version one's end.
- **W-248** **Guessed origins and water values** *(words whole: `archive/2026-12-25-backlog-words.md` § W-248)*
  - [not begun] Four guessed origins and the water values a script cannot write, and six archived foods (22 Dec): counted again, then written or dropped; waits on the laptop's newest export
  **Left:** counted again on the newest export; then written by a script he runs, or a line that says it is not worth doing.
  **Waits on:** the laptop, where the newest export is.
- **PL-44, the hour's clock and the sideways rows** (25 Dec, the lead of `ripeti`): (1) a scroll begun on a sideways row (the day's filters, a box's actions, its halves) does nothing on Chrome 159: try `overscroll-behavior-y: auto` in the shared rule, on the phone against the §241 stretch; «Ripeti»'s days are mended. (2) At 320 a drink's ruler is 114 px with a 52 px time on it. (3) Kit photos pass a change under 1 %: small marks can go unseen (the seven dots did). (4) Other toasts of the day say «Non è stato salvato» when only the answer is lost. (5) «Ripeti»'s statements rose (read 6→7, save 25→32, stop 12→14): the six reads that look for a blocco already planning the thing, to one. (6) `e2e/kit.spec.ts:111` «every target takes its own tap» is unstable, on main's code too (2 of 24 runs; 6 of 48 with «Ripeti»): gallery fields still open when it measures, cause not proven. (7) A day turned while a save is on its way (2,5 s) shows no toast and no «Annulla» on the new day; a slow delete too, so it is the day's shared toast.
  **Waits on:** version one's end.

