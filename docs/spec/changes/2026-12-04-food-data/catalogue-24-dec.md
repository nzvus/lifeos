# The repo's catalogue read against first sources, 24 Dec (W-201)

**Why:** «quindi tu hai scritto i valori a caso e quindi anche dei micronutrienti […] Cercali meglio. Questo vale
per tutti i dati allora.» and «semplicemente impedisci di mettere nomi e lettere ma solo numeri in quei campi».

**What was read:** the values the fill files of `scripts/data` leave, 2.308 on 142 foods and marche. Every number was
computed again from the row it cites (`scripts/food-values.ts`; USDA SR Legacy, ANSES-CIQUAL 2020, the USDA retention
factors). Then five Readers took all 142: is the row the right food, and does a second table (CREA first) agree?
A label typed by hand or an old value of the first app is not in the repo, so it was not read here: `audit-foods.ts`
finds those on an export.

**Mended by** `scripts/data/foods-fill-2026-12-24-w201.json` (311 writes), which the user starts. After it: 0 faults.

| Fault | Foods | Now → mended | Source |
|---|---|---|---|
| A guess under a cooked marca (81 values) | Carote, Broccoli, Lamponi, Zucchine, Carciofi, Cipolla, Patate, Mirtilli, Frutti di bosco › Cotte | artichoke vit. C 16 → 4,2, folate 28 → 88; onion iron 0 → 0,21 | the raw food's row × its retention factor; none for selenium and vit. D: the raw food's is read |
| US grated cheese, with fillers | Parmigiano; Formaggio grattugiato | calcium 853 → 1159 · 1165; folate 6 → 56 · 55 | CREA 166000; 162410 |
| A fortified drink powder | Whey | vit. A 872 → 0, C 34,9 → 0, K 46,5 → 0 | USDA 173180 |
| Dry chickpeas boiled, for a jar | Ceci lessati | folate 172 → 48, potassium 291 → 126, iron 2,89 → 1,07 | USDA 173800 |
| White US bread, for wheat and rye with seeds | Filone rustico | magnesium 26 → 78, folate 102 → 75 | USDA 168013; its label, Open Food Facts 4056489892632 |
| Another US recipe | Muffins, Waffle, Sbrisolona, Savoiardi, Pane grattugiato, Pesto, Sottilette, Farro, Crostatine | waffle B12 1,7 → 0,37; pesto calcium 306 → 150 | CIQUAL 23950, 23850, 24049, 24430, 7500, 11179, 12300; CREA 000025, 208500 |
| Flour, for starch | Amido di riso | fibre 2,4 → 0, selenium 15,1 → 2,8 | CIQUAL 96781; USDA 169698 as the nearest |
| One value far from the other tables | Aglio, Merluzzo, Fondente, Crema di nocciole, Passata, Maionese | calcium 181 → 15; selenium 136 → 33,1; iron 8 → 5; folate 73 → 14; iron 1,78 → 0,6; vit. E 3,3 → 20,3 | CREA 005000, 203020; USDA 171955, 168000; CIQUAL 20170, 11054 |
| More fat kinds than fat | Oats instant, Muffins, Panettone, Waffle, Panna fresca | 18,8 g of 14; the unsaturates now fill what the label's saturates leave | the same rows |
| US carbs, with the fibre in | Clementine, Arance, Pistacchi | 12,02 → 10,32; 12,54 → 10,34; 17,2 → 16,57 | their own USDA rows |
| «Whole» carbs where there is no starch | 14 foods (vinegar, honey, syrup, juice, jam, cheese, yogurt, whey, mint, melon), garlic, the caramel cream | taken out | CREA, CIQUAL: starch 0 |
| The wrong class | Crusca in bastoncini, Pane grattugiato, Pistacchi | sugars intrinsic → free; free → intrinsic; protein low → medium | their labels on Open Food Facts; Bailey 2020 |
| A label with no source | Uova, Noci Alesto, Salsa di soia Lidl | walnuts' protein 15,9 → 15,5 (712 kcal then holds) | photos of 29 Nov and 12 Dec; Open Food Facts 20005733 |

**Seen and left** (two tables apart, no reason to pick one): garlic's vit. C and folate, `Mozzarella proteica`'s calcium
(782 against CREA's 350, the pack decides), `Curry`'s starch, the gnocchi's protein class, raw against roasted for
pistachio cream and hazelnuts, a dish of farro with no vegetables counted. No label found: the caramel cream, the
protein dessert, `Sottilette proteiche`, the sformato. Every line: `LIFEOS/review/2026-12-24/w201-catalogue/`.
