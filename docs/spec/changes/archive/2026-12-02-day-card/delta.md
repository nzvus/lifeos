# Delta — the day's card (Q-227 (a) by his «yc», 2 Dec; merged into the spec at the archive)

## MODIFIED

- **FD-40** (domains/food.md) «vitamin D «dal cibo; il sole non è contato»» → and so **never
  counted among the day's «coperti»**: shown with its bar, its «cos'è» says why. «Today: built (AR
  only for A, C, folate, Ca, Fe)» → the row's colour, short of its target, is its zone's: under
  an AI «ok», a PRI pessimo only under its AR (the code gave pessimo under half of any target).
  [his 5 Dec, W-143: «ha senso mostrare la vitamina D? Mica si ingerisce… È sempre bassissima»;
  Q-408 (a)] Today: built (`NOT_COUNTED`, `microsOf`; test «short of an AI is never pessimo»).

- **FD-40** also (Q-486 (a), 12 Dec): the micros are sixteen — **vitamina E** (AI 13 / 11 mg, UL
  300 from all sources), **K1** (AI 70 µg), **colina** (AI 400 mg), **zinco** (PRI by the day's
  phytate: read at 900 mg, 14 / 11 mg, its AR 11 / 8,9; UL 25) join. [his W-143 «altri
  micronutrienti… se si può»; EFSA DRV summary 2017 tables 4–11; EFSA 2024 vitamin E UL] Today:
  built (`micros.ts`; test «the four added on 12 Dec»); his foods' values wait for his fill.

- **PAT-106** (patterns.md) adds: **a session not done with no working set yet** (put ahead by
  the Piano, or begun and left) opens as the same cube — every set the gym proposes for today
  dashed («planned hatched»), the last time behind, the record above; no score; its head says the
  expected minutes («≈ 53 min», the gym's own count of the time left); its «Volume · Voto» has no
  point for today until a working set is done. One box for every state: the bars fill as he
  trains. [his 5 Dec, W-139: «dovrebbe mostrare la scheda vera del giorno, non questa roba»;
  Q-407 (a)] Today: built (`drawnAsScheda`; tests «which sessions open as their scheda of the
  day», «a scheda of the day, no working serie yet»).

- **VIS-06** (visual.md, Z1) «with a mouse only the sideways rows show a thin one» → **no scrollbar,
  with a mouse either**: the wheel moves the sideways row it turns on (`SidewaysWheel`, as is) and every
  sideways row (doors, chips, the dock, tabs, the find bar) fades at the edge where more waits.
  [his 5 Dec, W-135: «su pc ci sia un bug di rendering dovuto alle barre»] Today: built
  (`kit.css` «scrollbars», test «scrollbars (VIS-06)»).

- **VIS-70** (visual.md) «Il giorno (0 four thin bars, 1 every nutrient)» → the day's card has
  **no levels**: what is tapped grows in place, as in a meal's box — a ring into its bar, the two
  energy bars into the hours, sleep into its text and its 8 nights, creatine into its 14 days'
  tank, the weather tile into its levels; a piece may keep levels of its own. The weather and the
  week keep VIS-70 as is. [his 2 Dec, round 3: «Togli i layer, semplicemente cosa tocchi si
  espande, come nelle schede del pasto»] Today: drawn (W-47 rounds 3–6), not built.

- **MOD-65** (model.md) adds: a signal that grows *by rate* keeps each part's **piece** (the
  kcal spese: base, day, steps, training, digest — the use bar's pieces); a piece's
  share with no hour runs with the clock, the base at the night's rate asleep, «giornata» the
  rest; WHEN the level is read by piece THEN the pieces add up to the level at every minute, and
  each to its piece of the bar at the frame's end. [fault 3: «the consumo by hour a total»]
  Today: built (`core/energy/hours.ts` `spentAt(m, tag)`, `DAY_TAGS`; test «the consumo's pieces
  by hour add up»).

- **PAT-15** *(Z3; ACT rows of an entry's status; his 5 Dec W-137, W-138, Q-396 (b) + (c), Q-397 (a), Q-398 (a), Q-399 (a))* **Done / Inizia, on the rail.** A box's size never depends on its state: no keys row (his «tile fantasma»). WHEN an entry is planned THEN its one key is a ring on its rail's bar under the hour, its mark saying what a tap does — a tick marks it done (time = now, MOD-13; toast with «Annulla», PAT-74), a play starts or resumes a session; a slide of the box to the right does the same, as the slide to the left deletes. No «Salta»: not doing it is deleting it; «saltato» is only what a past planned never done becomes (MOD-15), with «Ripristina». Kit: `Box` `railKey`, `dragShift` `both`. The same rule on the keys left (his «yc» 5 Dec, Q-402…Q-406 (a)): a planned meal's band has no tick and a planned session's open row no ✓ (the ring says it; a session is done only through the gym); a key that waits (the water's steps while a tap is saved) stays in place, dimmed; where a planned comes from is drawn when the first block writes an entry. Today: built (`entry-acts.ts` `railKey`, `EntryRow.tsx`, `WaterRow.tsx`, kit `BoxBand` `onTick?`, `BoxAct`/`PlanAction` `disabled`; tests `entry-acts.test.ts`, `rail-key.test.tsx`); «Ripeti nel Piano» keeps its row (**Parked 5 Dec:** Q-401); the strip under a session not done: W-139's round.
- **MOD-15** changes *(his 5 Dec W-139, Q-406 (a))*: a past planned never done no longer turns skipped by itself — it stays planned until he ticks or deletes it; the setting is «da confermare» (default) · «confermato». «Saltato» stays a stored status (MOD-10) nothing sets today, kept for the day a block counts its times. Today: built (`core/entries/timing.ts` `pastState`, `PAST_PLANNED`; tests `timing.test.ts`, `timing-read.test.ts`).
- **VIS-60** adds *(Z3; his 5 Dec)*: a planned's rail has two zones — the hour opens the clock, the ring (18 px, dashed, in the entry's colour, 7 px out into the page's margin; its zone 36 px wide, from under the hour to the row's end, never over the box) is its key; with «Orari» on, the type's own dashed ring is the key, a 12 px mark on its edge. Both zones are under 44 px: named exceptions (PRD-12), the slide being the wide way. «Sotto l'ora» (a bare ✓ in the rail's column) **Refused 5 Dec**.

- **VIS-75** (visual.md) the day's card «the sky and the weather's clouds behind the whole card» → the card stands on the app's box ground, no sky and no clouds behind; the sky's colours stay only as the weather tile's tint. **VIS-70** for this card, «the hours open at rest» → the card's first row is the verdict (the score's number, the day's balance on its use as the large number over a small scale of the goal's zones with the plan's target, the weather small); the hours are shut to their head until their «stima» tile is tapped; a ring's range is read in its bar once picked; a micro in order is dimmed; the facts stand two by two at rest. [his W-99, 4 Dec: «conformarci e uniformarci allo stile generale dell'app… non viene denotato bene né il voto né il deficit»; W-142, 5 Dec: «un po' troppo grossa»; Q-479 (b), his «yc» 12 Dec, over Q-240 (a)]

- **VIS-75** (visual.md) the weather grown «into the weather's own levels (the existing weather card)» → grown, the weather's compact card stands in its tile's place on the card's tile ground, so the sky and the degrees are said once; no level dots: a tap on it adds the hours' curve, the air's scale and the sun's arc, one more shuts it back into the tile. It stays compact: one head tile (the sky, the degrees, its word and the city, the range) and one row of small tiles for humidity, air and daylight; never a grid of large tiles. [his W-98, 4 Dec: «non dovrebbe permettermi di aprirlo solo tramite i puntini»; his 12 Dec: «diventa ridondante metterne due… vanno uniformate», then «mi piaceva come era compatto prima… non mi piaceva che si ripetessero più tile ridondanti»; then «tailifica meglio le scritte… una via di mezzo»]

- **VIS-50** (visual.md) the micros' skyline (`MicroSky`) → **the planned in a micro's bar**: WHEN a day still going holds planned THEN each micro's and composto's fill is the done and a hatch over it reaches where the planned take it, both in the colour of the day's end (VIS-22; FD-34 judges eaten + planned), its amount led by «→», the summary counting them; the day's score counts them too. **A limit reads as a limit**: sale, caffeine and taurina stand together and first, a gap, then the things to reach, in every box; in the day a limit's line is solid and the track over it hatched red, where a need's line is dashed; the week's mean of a limit (FD-36) is a dot on its bar. The card's last row is a **legend**, one thin tile: done · planned · fabbisogno · limite. [his W-142, 5 Dec: «le barre dei micronutrienti non tengono conto delle cose previste… un po' più una legenda… linee su grafici o forme o pattern»; W-143: «né il sale né la caffeina si capiscono che… sono dei limiti»; Q-480 (a), his «yc» 12 Dec] — Today: built (`micro-sky.ts`, `MicroSky.tsx`, `DayCard.tsx`, `features/day/nutrients.ts`; tests kit `micro-sky.test.tsx`, `nutrients.test.ts`).
- **PAT-102** (patterns.md) a whole's band at the top, «the card's two energy bars» (Q-257) → one row on the app's ground, no sky: the whole's score, then its eaten bar with the balance at its end, the meal in view lit; 41 px. [his W-142, 5 Dec: «la barra di sopra… va modificata completamente»; Q-481 (a), his «yc» 12 Dec, over Q-257] — Today: built (`PartsBand.tsx`; test kit `parts-band.test.tsx`).

- **FD-54** (domains/food.md) «distribuzione proteine = eaten meals with ≥ 0.3 g/kg protein» → WHEN the day is still going THEN its planned count with the eaten meals (FD-34); WHEN the day is over THEN only what was eaten; a skipped never. [his W-142, 5 Dec: «anche tipo i voti non tengono conto delle cose previste e dovrebbero, no?»; Q-482 (a), his «yc» 12 Dec] — Today: built (`features/day/day-score.ts` `proteinSpreadPart`; test `day-score.test.ts`).

- **MOD-43** (model.md) adds: **a named context, the «momento»** (his W-25, 29 Nov; Q-181 (a), his
  «yc» 1 Dec): a score mixes what a thing is (known in the Library) and what it is for (known only
  on a day). A model may name a moment in which some criteria are read their own way and some
  weigh their own way; those criteria say «rispetto al momento» with the moment's words. **A
  moment never lowers** (Q-484 (a), his «yc» 12 Dec): the thing takes the higher of its
  score alone and in the moment, and the moment's words show only where it counted. In the Library
  a thing shows its score alone and, for a moment he used it in ≥ 3 times and that reads it
  better, that score beside it as VIS-113's compare (hatched where higher, the key «prima di una
  sessione 66»; Q-485 (a), his «yc» 12 Dec). Meals first; an exercise, a route later.
  Today: built for a meal (`core/food/moment.ts`, `judgements/model.ts` `score` `scale`).
- **FD-51** (domains/food.md) adds: **the moment «prima di una sessione»** — a session, fatta or
  prevista, starts 0–90 minutes after the meal. There carbs quality = 1 − its own score
  (refined, little fibre = fast), sazietà = 1 − its fibre half (little fibre = light; protein
  does not count against), densità weighs half (30 → 15 before the shares). ISSN 2017 (nutrient
  timing: easily digested carbs, little fibre, in the hour before); Burdon 2017 (meta-analysis,
  19 studies: no clear benefit of a low-GI meal before exercise — so slow carbs are not worse,
  and the moment never lowers). FD-55's carbs floor 1–3 h before a session stays. Today: built
  (`moment.ts` `momentOf`, `inMoment`, `MOMENT_WEIGHT`; `lines-score.ts`; Today's meal;
  the Library's saved meal by `moment-read.ts` `readPreSessionUses`, `meal-box.ts`). [his W-25:
  «e il preworkout savoiardi? cioe, nella sua funzione non è ottimo?»; on his 11 Dec export, 450
  meals: 44 in the moment, 30 with a score — 18 rise (median +24), 12 keep theirs, none drops; the
  406 others unchanged]

## ADDED (IDs given at the archive)

- **The micros' skyline** (VIS-50's micros, his Q-236 (a) and Q-249 (a), 2 Dec: «mi piacciono di
  più gli Skyline che magari si scorrono orizzontalmente… etichetta quando toccato»): in every card
  (the day under the rings; a meal, an entry, a food when «micro» is picked) one tile of vertical
  bars, a symbol under each (A, C, D, B12, B9, Ca, Fe, Mg, K, I, Se, Caf, Cr), on the time charts'
  head (`ChartHead`: the micro icon, the day's «n su m coperti · stime» or a food's «% del
  fabbisogno»); thin bars in fixed 28 px columns, so the set runs past the tile and scrolls sideways, the last bar cut at the edge (his 2 Dec «si deve poter scorrere ti ricordo»).
  A food: each bar its share of the day's need, in its micro's colour (`microShade`), no verdict.
  The day: the scale to 150 %, 100 % a dashed line, the good zone a faint band, the bar in its
  zone's colour. **Sale** is the one limit there, in sodium's place (the same fact in mg, rule 03);
  sugars and saturi are the rings' red arcs only. Tapped, the label (family B, «% VNR») grows
  under it: symbol · amount · %, two columns where they fit; a food's amounts held to edit there
  (Q-239 (a)), their origin after the symbol. Replaces the micro rows, the three limit rows and
  «media della settimana»: sale keeps its week mean as a tick on its bar (FD-36); sugars' and
  saturi's means a tick across their ring's red arc (Q-254 (a), his 2 Dec «yc»). Today:
  built (`MicroSky`, `micro-sky.ts`, tests `micro-sky.test.tsx`).

- **The energy element** (PRD-23, MOD-63, MOD-65): two bars in the band's macro look (VIS-50's
  `MacroBar` piece) — «mangiato» by meal in the moments' colours, by macro when a ring is picked,
  the kcal zones under it; «consumato» by its parts in their families' colours with their icons
  (white, on parts ≥ 14 px), its ± under it; the balance after «mangiato» in its goal zone's
  colour (W-47 round 2, family 8 «Il righello delle zone»). Today: built as kit pieces (`EnergyBars`, `DayHours`, `SmallFacts`; gallery `#giorno-pezzi`), not in the card yet.
- **The hours** (VIS-64, VIS-103): cells — icon tiles at the left, the hours a thin tile on top,
  one tile with eaten above the axis and the use below (its parts), then the lanes sleep,
  movimento, caffè; the corner a button «ritmo» ↔ «saldo» (the same shapes morphed in 0,5 s,
  VIS-90, into running totals). Today: built as kit pieces (`EnergyBars`, `DayHours`, `SmallFacts`; gallery `#giorno-pezzi`), not in the card yet.
- **Small facts**: sleep the 24-hour circle, creatine only its fill, side by side; one piece in the
  card and the timeline. Today: built as kit pieces (`EnergyBars`, `DayHours`, `SmallFacts`; gallery `#giorno-pezzi`), not in the card yet.
- **A time chart's head** (VIS-115, his Q-250 (a) and 2 Dec «in alto a sinistra metti l'icona…
  in una tile piccola»): every time chart is the kit `Trend`, 64 px high, its window numbers turned
  in a narrow column at its left; over it always one row of the round-17 key tiles — the thing's icon
  in a small tile first (as wide as the column), its value · unit · arrow in its quality's colour when
  no other head says it, a tile per line when there are two or more (a tap keeps it alone), the one
  line's tile when there is neither. No legend inside the chart. One kit piece, `ChartHead`;
  `Andamento`'s words are its row over the tile (its line a tile of two lines at most). Today: built
  in `Trend` (exercise, session, entry, the day card's grown facts), `Andamento` and `DayHours`
  (its reading a tile, «stima» a tile); `Chart` when the tracker page is redone (rule 12).

- **VIS-90, a named exception (W-152, Q-488 (f), his 12 Dec):** a day closed whole («Ho segnato tutto») is celebrated once on its tap, on its own clock of 1,5 s — its tile fills herb with a tick, the sun sets and the moon rises in it, coriandoli in the day's colours fly over the page and the band's score swells; the tile stays lit after. Nothing under `prefers-reduced-motion` but the lit tile. Kit `FestaTile`. Today: built.

- **Units (VIS-11), his 2 Dec:** litres are written «L» everywhere `F` writes a unit (a lone «l» reads
  as a bar in Barlow); a unit shown alone goes through `F.unit`.
- **A shut fact (VIS-43's chip), his 2 Dec:** icon · number · arrow · word · its chart in a chip of
  35 % of the tile, the same in every fact; sleep's chip is tonight's thread on the nights' window
  (the dial goes where a night chart exists). The nights' window is fitted to the nights shown.

- **BD-40, BD-43 — his usual steps beyond the spans (W-172, Q-478 (a), his «yc» 12 Dec):** on a day
  with spans on foot and no reading at or after the last one's end (5 min given: a total typed as
  the walk ends), the day's total adds his own steps beyond the spans — his rate by the hour awake
  × the hours from waking to the last span's end — marked an estimate («≈» before the steps in the
  dock). The rate: on each earlier day of the rows read (15 days) with a reading within 2 h after
  its last span, (reading − the spans begun before it) ÷ the hours from waking to it; the median
  of at least 3 such days, held inside 156–625 an hour (2.500–10.000 over 16 h awake, Tudor-Locke &
  Bassett 2004); fewer days, no estimate. A reading after the spans wins; a tap on the dock's step
  makes the estimate + the step a reading. This replaces BD-40's «never an assumed baseline» for
  this case only: the rate is his, learnt, never assumed. The energy prices the added steps as
  the incidental ones (BD-41). Today: built (`core/energy/day.ts` `offSpanRate`, `daySteps`
  `usual`; `DayDock` `guess`). [his W-172: «Conta quasi sempre 500 passi in più rispetto a quelli
  che conti tu con i percorsi»; his 11 Dec export: 113 · 308 · 336 · 484 · 485 an hour on 11, 10,
  9 Dec, 30 Nov, 1 Dec → 336]

- **PL-44** (plan.md) → **«Ripeti» on an entry of the day**, back in another form (his 24 Dec: «ogni
  mattina mi mangio … nella timeline c'ho già pianificato una cosa così, a quell'orario o quella
  fascia oraria e quindi posso semplicemente cliccare ok invece di aggiungerlo ogni volta col più»;
  over the removal below for this key only; the word row and the page stay gone). WHEN an entry of
  foods, an intake or a session of a routine is open THEN its actions row has an icon key that opens,
  in place (PAT-100), the weekdays (all of them on), an hour (its own) or a part of the day
  (Mattina · Pomeriggio · Sera), so two taps repeat it. From the day after, that day's first opening
  writes it planned (PL-40); its ring says done with the usual amounts. Deleted while planned: that
  day only. Its hour moved: that day only, still planned until ticked. The same key on any of its
  rows changes it (the amounts only when asked) or stops it: what was done stays, the row still
  planned goes; so does the one still planned on a weekday taken off. An entry that fulfils the row
  of a blocco by weekdays, or daily, that holds this one thing opens on that blocco and changes or
  stops it, so nothing is planned twice; so does one, of any day, at that blocco's hour or in its
  part of the day: the same thing at the same hour or part is one repeat, at another a second one,
  and one moved to where another stands becomes it, with these days (25 Dec). Any other blocco (a type's, a rotation, a ciclo's) is left
  as it is and the entry makes its own. One left untapped on a day gone stays planned, whatever the setting of MOD-15, and
  counts in no total, score or count (PL-41, PL-42); a day never opened holds nothing of it. For a
  part of the day no hour is made up (PRD-22): its tick gives it one. Storage: the blocco (MOD-36),
  its kind with the foods as its parts. **Drawn on two lines, no word** (the user, 24 Dec, over the
  first five rows: «le chips dei giorni potrebbero scorrere tranquillamente su un'unica riga e
  iniziare la riga con una piccola icona […] sotto a l'icona della scelta dell'orario […] sono tutte
  scritte […] i testi non mi piacciono»; of three drawings, this one: «ripeti»): the days slide on
  one line after the plan's icon, which holds the whole week as seven dots; under it, after the
  clock's icon, the hour (a tap on the lit one opens the one clock below, VIS-86), the three parts by
  their sun, and one tick. An hour
  before the day's boundary is that day's night, on a coming day's page too (25 Dec). What is chosen
  wears the previsto's hatch (VIS-22). The tick saves what is
  new or changed; lit, it repeats as shown and a tap stops it; «con le quantità di qui» is a key of
  the days' line only where they differ. It shuts once saved, «Annulla» in the toast. What is chosen
  and not saved is there again when the key or the box is opened again, till the day is left. A save
  whose answer never came says it is not known, and is asked again by its id (ADR-0070): the same
  choice is stored once, and «Annulla» goes back before the first. What is chosen while a save is on
  its way stays, the block open with it; an «Annulla» with the block open reads it again (25 Dec). While how it repeats is read the
  block waits at its own height; a read that failed says so, never that something was not saved. A
  blocco made of foods is named by as many whole ones as fit. A finger begun on it never moves the row or the
  page (VIS-86 below). Today: built (`core/plans/repeat.ts`, `repeat-lines.ts`, kit `Repeat`,
  `features/day/repeat.tsx`, `repeat-row.ts`; tests `repeat.db.test.ts`, `repeat-row.test.ts`, kit
  `finger.test.tsx`).
- **VIS-86** (visual.md; edit-engine's delta, «the one clock is a ruler of his day») adds *(24 Dec)*:
  **a finger on the clock is the clock's, or the page's, never the row's.** WHEN it goes up or down
  from anywhere on the ruler THEN the page scrolls and the time stays (it jumped as the finger
  landed). WHEN it goes sideways, 4 px, THEN the time follows it, and no row slides, nothing is
  deleted, no day turns, wherever the clock stands. A tap jumps there, as it lifts; one on the time
  types it. ← → on the ruler move the time, not the day. Its right end is the day's last five
  minutes, never its start again. What is typed and is no time leaves the field open, edged as any
  refused field; left so, the old time is back and the toast says why (PAT-13), and the key pressed to
  leave it does nothing else (the lit tick stopped the repeat). A finger that lands within
  12 px of the block or the clock, on any side, is nobody's: no row slides, no day turns, even where
  the clock stands under the box (25 Dec; it deleted the meal from the gap above the clock). Today: built (kit
  `ClockPicker`, `swipe-axis.ts` `OWN_FINGER`, `nearOwn`; test `finger.test.tsx`).
- **PAT-13** (patterns.md) adds *(24 Dec)*: **what a tap outside shuts, shuts after that tap has had
  its click**: a step open that shut as the finger landed moved its row, and the click fell on
  «Elimina». **A word that must outlive the piece that says it is the page's** (25 Dec): one toast by
  the shell (`sayPage`), so a clock shut by the tap that left a bad hour still says why. Today:
  built (kit `away.ts`, `Toast.tsx` `PageSaid`; tests `away.test.ts`, `finger.test.tsx`).
- **PL-40** adds *(24 Dec)*: a routine's session is written with its exercises, as one started from it
  (the gym opened empty). Today: built (`write-day.ts` `writePlannedSession`).

## REMOVED
- **PL-44** (plan.md) **«Ripeti» on any logged entry** and **ACT-38** (orca/actions.md, «on any voce's
  card: Ripeti…») — the key «Ripeti nel Piano» is gone from every place it was drawn: a done
  entry's row on Today (`entryActs`), the old entry sheet (`EntrySheet` `planHref`), a logged meal's
  old page (`Composer` `planHref`), with the form seeded from an entry (`/oggi/blocco/nuovo?voce=`,
  `createBlockFromVoce`, the word `plan.block.repeat`). Kept: `core/plans` `blockSeedOf`, which
  «Salva come giornata tipo» reads (`day-type.ts`; its test still cites PL-44 until the archive);
  «Registra di nuovo oggi» on a logged meal's old page. [his W-164, 11 Dec: «non vedi che "ripeti
  nel piano" è una cosa deprecata?… elimina questi tasti»; over Q-401's park of 5 Dec]

