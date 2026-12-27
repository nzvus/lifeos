# One grown part for marca, confezione, ricetta and stato (W-273 (3), PAT-13)

Drawn first in `from-lifeos/grown-tile/`; the user picked A, one thin line, 27 Dec.

## `VariantPart`, `ReadPart`, `PrepPart`
- Kind: Fact
- Asked: «a small tile grown in place with its values», «a tile that goes on into its part with a name to type»
- Found: GrownPart, ReadTile and useGrown used, they are the part; ChoiceList used, a line's tiles; VariantChip, VariantRow and PrepTiles used, the tiles it hangs from; PrepTilesWaiting passed over: the row while it is read; `.k-grownask.on` used, the same ink when on; MeasureNumber passed over: it types a number, a name is typed here too; FactRow passed over: its number is typed on the shut tile; InfoTile passed over: a second place beside the tile; AboutTile passed over: words on a ground of its own; EditTile passed over: a macro's cell, with a bar; WeatherCard passed over: one card for the weather; PartsBand passed over: the day's sticky band; DrawnTile passed over: a drawing with no words
- For: to read or mend one thing of a food, now and then: one tap to read, one more to type
- Shows: a marca its name, €/kg, the mean of all, its bin; a confezione its weight, price, bin; a stato its sentence; on a line all of it only read, with one key to its food
- Grows: the same tile, one level, its ground runs down into the row's width
- States: no price: «— €», typed; one alone: no key for the mean; a refused value: the old one back and the app's toast; a long name rolls; 320 px: the name gives way, the line stays one
- Also: a pasto's ricette take it with the same row; the gym's exercises are W-273 (5)
- Behind: the marca's €/kg follows the pack picked
- Goes: the price's own tile, the bin in the «+», `heldEditor`, the words under the stati, the lock's row of choices

## `ChoiceList.door`, `GrownPart.tint`, `VariantChip.icon`, `VariantChip.grow`, `VariantRow.still`, `.k-grownname`, `.k-growntype`, `.k-growntext`, `.k-grownkey`, `.k-grownkey.on`, `WORDS.composer.remove`
- Kind: Fact
- Asked: «a small tile grown in place with its values», «a tile that goes on into its part with a name to type»
- Found: GrownPart, ReadTile and useGrown used, they are the part; ChoiceList used, a line's tiles; VariantChip, VariantRow and PrepTiles used, the tiles it hangs from; PrepTilesWaiting passed over: the row while it is read; `.k-grownask.on` used, the same ink when on; MeasureNumber passed over: it types a number, a name is typed here too; FactRow passed over: its number is typed on the shut tile; InfoTile passed over: a second place beside the tile; AboutTile passed over: words on a ground of its own; EditTile passed over: a macro's cell, with a bar; WeatherCard passed over: one card for the weather; PartsBand passed over: the day's sticky band; DrawnTile passed over: a drawing with no words
- Goes: `VariantChip.renameLabel`, `VariantChip.onHeld`, `.k-variantprice`, `.k-variant.paired`, the bin's rules; for «Togli» icon passed over: why: the bin deletes a thing, this only takes a stato off the line, and the user saw the word drawn
