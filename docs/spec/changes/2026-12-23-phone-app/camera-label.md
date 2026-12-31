# A photo does the typing: what the phone gives (W-285 (1), and (2) on paper), 31 Dec

**The user's words:** «la fotocamera può avere focus, maggior controllo e tipo caricamento delle immagini dalla galleria […] Modifica pure ritaglio, nitidezza» (27 Dec).
**Fixed:** nothing goes to a server; no number is written without a yes beside the photo; a wrong number is worse than a missing one.
**Marks:** [O] the first source was opened, 31 Dec. [L] lead only. [C] counted here. Nothing was tried on the user's phone.

## The picks
| | Pick | Why | Price |
|---|---|---|---|
| **A. photo** | The phone's own camera app and gallery, opened by the page (`<input type=file>`, with and without `capture`); our own crop on the page | The camera app has focus, zoom, flash and sharpening already. Works in Chrome and in the app | No new APK, no new permission, no library |
| **B. text** | PP-OCRv6 in the page (WebAssembly): tiny against small, with Tesseract as the floor; the trial picks | Open, runs in both places, sends nothing | 9 to 34 MB fetched once per phone; speed there unknown |
| **C. fields** | The «100 g» column found by its header, then checks; a doubt is marked, an unsure row stays empty | Checks alone miss 744 wrong digits of 1.755 [C] | The user still looks at every number |

## A. The photo
The app is a window on the site (`server.url`, Capacitor 9.2.1), not bundled pages. **Native plugins are still reachable** from it (`Band`, `Ring` are), but
each new one needs a new APK. A page change needs none.

| Way | Focus, zoom, torch | Still | Gallery, crop, sharpness | New APK · permission | Licence, upkeep |
|---|---|---|---|---|---|
| **File input + `capture`** | the camera app's own | the camera app's own | gallery without `capture`; no crop | no · camera, which the app already asks | the web's own. Capacitor opens the camera only if `accept` holds exactly `image/*` [O, its code] |
| Live video (`getUserMedia`, today's reader) | tap, continuous, zoom, torch, where offered | a video frame, 1920 × 1080 asked | none | no · camera | ours |
| `ImageCapture.takePhoto` | the same | the camera's highest [O, Chrome 59+]; in Chromium's code, with no size asked, the first size the phone lists [O] | none | no · camera | in the web view: not found |
| `@capacitor/camera` 9.0.2 | the camera app's own | the same | Android's photo picker; in-app editor | **yes** · none, unless it saves to the gallery [O] | MIT, 22 Dec 2026 |
| ML Kit document scanner 16.0.0 | Google's screen | JPEG | gallery, crop, filters, shadows and stains off [O] | **yes** · none, +300 KB; the rest comes by Play services [O] | closed; sends usage figures (B) |

- **Pixels:** ML Kit wants 16 px a character, no gain over 24 [O]. EU print has an x-height of 1,2 mm or more on normal packs [O]. A label 80 mm wide on
  1.080 px gives 16 px [C]: at the edge. On 3.000 px it gives 45. So a label wants a still, not a video frame.
- **Sharpening:** no slice. No source found that it helps these readers; a crop and a second photo come first. The camera app sharpens by itself (guess).
- **For the barcode at once:** a third key, «the phone's camera», beside «Scansiona» and «Da una foto»; `readPhoto` reads its file as it is. Today's photo
  key has no `capture`; on Android 14 and 15 Chrome's picker may lack the camera (a report on video inputs) [L].

## B. The text, read on the phone
| Reader | Size | Speed | Accuracy | In the web view · in Chrome | Sends |
|---|---|---|---|---|---|
| **PP-OCRv6 tiny** | 1,8 + 4,5 MB [O], runtime 2,8 MB packed [C] | 0,35 s an image on an Apple M4, ONNX [O]; phone unknown | print, English 88,4 %; text found in tables 94,7 % (its makers' own test) [O] | should, both (plain WebAssembly); not tried | nothing |
| **PP-OCRv6 small** | 9,9 + 21,2 MB [O], same runtime | 1,29 s on the same [O] | 93,3 %; 95,6 % [O] | the same | nothing |
| Tesseract.js 7.0.0 | core 2,9 MB, Italian 1,7 MB [C] | phone unknown | see below | the same | nothing |
| ML Kit v2 | about 4 MB in the app, or 260 KB with Play services [O] | «real-time on most devices» [O]; Lose It! reads labels in under 1 s «in most cases» [O, Google's own page] | no figure found | app only, **new APK** | **usage figures** |
| The phone's «extract text», pasted | 0 | by hand | not found | Samsung's S22 page: open the photo, the icon, tap the text [O] | not found |

- Chrome's own `TextDetector`: **no.** Behind a flag, desktop 168; Android and web view blank [O, chromestatus].
- All are free. Paddle and Tesseract.js are Apache-2.0. PP-OCRv6 dates from June 2026; its small tier covers 46 Latin-script languages [O]: a likely
  match for the «OCR leggeri», though the reel was not found.
- **ML Kit is not «nothing sent»:** the photo and its text stay on the phone, but it sends Google «metrics about the performance and utilization», with
  device data and an id per install [O]. No official switch found [L].
- **The opposite claim:** on 113 packaging photos Tesseract beat PaddleOCR (character error 0,91 against 0,99) and took 0,58 s against 6,24 [O]. Both are bad:
  whole packs, not cropped, the older v5. So the crop matters, and the paper picks no winner.
- Ente (a photo app) refused ML Kit for its closed code and runs PaddleOCR v5 on Android phones [O]: proof it can run, in an app and not in a page.
- `@paddleocr/paddleocr-js` 0.4.2 is the ready wrapper [O], but it brings OpenCV (10 MB unpacked [C]). Models must be served from our site, never from its default address. Threads need two headers (COOP, COEP) the site does not set: one thread first.

## C. From text to fields
1. **The column:** keep each word's box. Take the column under «100 g» or «100 ml». No such header read: **no number is proposed**. Per 100 is required by
   law, per portion is an extra (Reg. 1169/2011, art. 32, 33) [O].
2. **The row:** by its Italian word, in the law's order (energy, fat, of which saturates, carbohydrate, of which sugars, fibre, protein, salt; Annex XV) [O].
   «di cui» belongs to the row above it. A row not read stays empty, never 0.
3. **The number:** comma as decimal; «kJ» and «kcal» told apart by unit, then by their ratio. «<0,1» is shown as written; what is saved for it is a choice for the picture (slice 4).
4. **The checks:** energy from the parts, in kJ and kcal (17/17/37/8 and 4/4/9/2; Annex XIV [O]); kJ against kcal; saturates ≤ fat, sugars ≤ carbohydrate; sum ≤ 100;
   the decimals the EU guidance keeps (table 3: from 10 g none, under 10 g one, salt under 1 g two) [O]; the portion column × its grams, when read.

**Counted [C]:** 10 made-up labels, each digit changed to each other digit, slack = rounding only:
| Error | Caught | Not caught |
|---|---|---|
| one wrong digit, 100 g column alone | **1.011 of 1.755** (58 %) | salt 169 of 234, saturates 117 of 171, sugars 114 of 162, fibre 78 of 144 |
| the same, portion column read too (9 labels of 10) | **1.584 of 1.755** (90 %) | 111 too small to see past the rounding; 60 on the one label with a single column |
| the same, by today's `plausible.ts` | 407 of 1.755 | it is loose on purpose: it judges typed food |
| a comma lost | 30 of 40 | salt 7, sugars 3 |
| two rows swapped · one row from the portion column | 57 of 70 · 43 of 67 | |
| **the whole portion column taken as per 100** | **0 of 9** | all: every check scales with it. Only the header tells |

- No missed digit in fat, carbohydrate, protein or fibre moves the energy by more than 10 kcal per 100 g. Salt, saturates and sugars have no such guard: with one column read, **these three always ask for the eye.**
- Not counted: which digits a reader really confuses (all taken as equal), and how often a **right** label is marked, since makers may declare within tolerances and polyols or alcohol add energy. The trial counts both.

## D. The trial: 20 real labels
- **Photographed by the user:** the 20 foods of `LIFEOS/review/2026-12-26/w201/packs-to-read.md` (W-201 (1); on the other PC, not opened here). Per pack: the nutrition table, filling the picture,
  with the phone's camera; one more of the same on 5 of them, in worse light or on a curve. The photos stay in LIFEOS, never in the repo.
- **Truth:** typed from the photo twice, apart; where the two differ, the pack is looked at again. Readers run only after.
- **Scored by field,** 8 a label (kcal, fat, saturates, carbohydrate, sugars, fibre, protein, salt), up to 160: right · empty · wrong and marked · **wrong and not marked**. Then seconds on the user's phone, and yes included against typing.
- **Passes** with 0 wrong and not marked, and 8 of 10 fields right or more (guess for the bar). Even 0 of 160 only says «under about 2 %» (3 ÷ 160): so the yes stays for good.

## The build, in order
| | Slice | APK · permission | The user sees first |
|---|---|---|---|
| 1 | One photo piece: phone's camera, gallery, crop; the barcode uses it at once | no · no | yes: the third key and the crop |
| 2 | The trial: three readers on the 20 photos on the PC, then the best one's seconds on the phone | no · no | the 20 photos are theirs; the table of results |
| 3 | The rules of C in `packages/core`, pure, tested on the trial's texts | no · no | no |
| 4 | The picture: photo and numbers side by side, doubts marked, one yes (W-285 (3)) | no · no | **yes, before any build** |
| 5 | The build of 4, the reader fetched only when a label is opened | no · no | on production |
| 6 | Only if 2 fails: ML Kit through a small hand of ours, like `Band.java` | **yes** · no | question 1 again |

## The spec's lines, as proposed text (none changed now)
- **FD-91** «A label is typed field by field, or proposed from a photo read on the phone: the numbers beside the photo, doubts marked, an unsure one empty, written only after a yes (confidence 0.9, MOD-12). The photo is sent nowhere. No receipt reading.»
- **PRD-27** «No AI assistant in the app for now. Sources are deterministic (barcode, OFF), and a text reader that runs on the phone may propose what a label says (FD-91); it never writes alone.»
- **PAT-64** «Scanner: one photo piece (live, the phone's camera, gallery, crop) for every type with a barcode or a label.»
- **KEEP-13** is a line of the archived ledger: it stays, and the delta says that FD-91 reopens it.

**Not known:** speed and memory of any reader on the S22 · whether the web view has `BarcodeDetector` and `takePhoto` · accuracy on Italian labels of any reader · ML Kit's own accuracy · whether Samsung's text button sends anything.

## Question for the user (one)
**1. May the reader be Google's, if the open one fails the trial?** It reads on the phone and the photo never leaves, but it tells Google how it is used (speed, device, an id of the install). It needs a new file to install.
**(a) No, only a reader that sends nothing (recommended):** if the open ones fail, labels stay typed. **(b) Yes, as the second choice.** Rests on: Google's terms and data page, opened 31 Dec. Slices 1 to 5 are the same either way.
