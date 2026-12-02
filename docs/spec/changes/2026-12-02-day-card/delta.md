# Delta — the day's card (Q-227 (a) by his «yc», 2 Dec; merged into the spec at the archive)

## MODIFIED

- **VIS-70** (visual.md) «Il giorno (0 four thin bars, 1 every nutrient)» → the day's card has
  **no levels**: what is tapped grows in place, as in a pasto's box — a ring into its bar, the two
  energy bars into the hours, sonno into its text and its 8 nights, creatina into its 14 days'
  tank, the weather tile into its levels; a piece may keep levels of its own. The weather and the
  week keep VIS-70 as is. [his 2 Dec, round 3: «Togli i layer, semplicemente cosa tocchi si
  espande, come nelle schede del pasto»] Today: drawn (W-47 rounds 3–6), not built.

- **MOD-65** (model.md) adds: a signal that grows *by rate* keeps each part's **piece** (the
  kcal spese: base, giornata, passi, allenamento, digerire — the consumo bar's pieces); a piece's
  share with no hour runs with the clock, the base at the night's rate asleep, «giornata» the
  rest; WHEN the level is read by piece THEN the pieces add up to the level at every minute, and
  each to its piece of the bar at the frame's end. [fault 3: «the consumo by hour a total»]
  Today: built (`core/energy/hours.ts` `spentAt(m, tag)`, `DAY_TAGS`; test «the consumo's pieces
  by hour add up»).

## ADDED (IDs given at the archive)

- **The energy element** (PRD-23, MOD-63, MOD-65): two bars in the band's macro look (VIS-50's
  `MacroBar` piece) — «mangiato» by pasto in the moments' colours, by macro when a ring is picked,
  the kcal zones under it; «consumato» by its parts in their families' colours with their icons
  (white, on parts ≥ 14 px), its ± under it; the balance after «mangiato» in its goal zone's
  colour (W-47 round 2, family 8 «Il righello delle zone»). Today: built as kit pieces (`EnergyBars`, `DayHours`, `SmallFacts`; gallery `#giorno-pezzi`), not in the card yet.
- **The hours** (VIS-64, VIS-103): cells — icon tiles at the left, the hours a thin tile on top,
  one tile with eaten above the axis and the consumo below (its parts), then the lanes sonno,
  movimento, caffè; the corner a button «ritmo» ↔ «saldo» (the same shapes morphed in 0,5 s,
  VIS-90, into running totals). Today: built as kit pieces (`EnergyBars`, `DayHours`, `SmallFacts`; gallery `#giorno-pezzi`), not in the card yet.
- **Small facts**: sonno the 24-hour circle, creatina only its fill, side by side; one piece in the
  card and the timeline. Today: built as kit pieces (`EnergyBars`, `DayHours`, `SmallFacts`; gallery `#giorno-pezzi`), not in the card yet.
- **A time chart's head** (VIS-115, his Q-250 (a) and 2 Dec «in alto a sinistra metti l'icona…
  in una tile piccola»): every time chart is the kit `Trend`, 64 px high, its window numbers turned
  in a narrow column at its left; over it always one row of the round-17 key tiles — the thing's icon
  in a small tile first (as wide as the column), its value · unit · arrow in its quality's colour when
  no other head says it, a tile per line when there are two or more (a tap keeps it alone), the one
  line's tile when there is neither. No legend inside the chart. One kit piece, `ChartHead`;
  `Andamento`'s words are its row over the tile (its line a tile of two lines at most). Today: built
  in `Trend` (esercizio, sessione, voce, the day card's grown facts), `Andamento` and `DayHours`
  (its reading a tile, «stima» a tile); `Chart` when the tracker page is redone (rule 12).

- **Units (VIS-11), his 2 Dec:** litres are written «L» everywhere `F` writes a unit (a lone «l» reads
  as a bar in Barlow); a unit shown alone goes through `F.unit`.
- **A shut fact (VIS-43's chip), his 2 Dec:** icon · number · arrow · word · its chart in a chip of
  35 % of the tile, the same in every fact; sonno's chip is tonight's thread on the nights' window
  (the dial goes where a night chart exists). The nights' window is fitted to the nights shown.
