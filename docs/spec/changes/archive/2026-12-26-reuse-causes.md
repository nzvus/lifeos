# Why new pieces keep being made: 17 cases, 26 Dec 2026 (W-207, W-220)

Four Readers (sonnet) read the makers' transcripts; the lead (30bef6bc) counted, and checked in git the claims of cases 4, 5, 8, 9, 10, 11, 13, 14, 15a, 16.
One main cause a case. The limit: the makers of 5, 6 and 8 worked on the laptop, whose transcripts are not here, so there «was a search made» is **not seen**.

## The count

| Main cause                                                                                                 | Cases             | N of 17 |
| ---------------------------------------------------------------------------------------------------------- | ----------------- | ------- |
| **A. The app or the spec holds two ways for one job, and the work followed one of them**                   | 1, 2, 3, 6, 13, 16 | **6**   |
| **B. The right piece was met, and a second way was made beside it**, no reason weighed against the piece   | 5, 8, 11, 12, 14  | **5**   |
| **C. Never looked for by its job** (no search, or a false «there is none»)                                 | 9, 10, 15a        | **3**   |
| D. The right piece used, its look lost in the new place                                                    | 15b               | 1       |
| E. Built from words, no picture before the build                                                           | 4                 | 1       |
| F. New because it was asked and approved so                                                                | 7                 | 1       |

The cause is proven in 15 (in 3, 12 and 16 what happened is proven, why it happened is guessed), guessed in 2 (5, 14).

**What it says of the leads the job began with.** «Nobody searches» is the small part: 3 of 17. In 9 cases a search, or a reading of the right
files, is seen in the maker's work (1, 3, 4, 7, 11, 12, 13, 15b, 16). Rules against it were already written, and in several cases loaded. So one
more rule, or a gate that asks only «did you search?», would have stopped little. The big part is A + B, 11 of 17: **the app has several ways of
doing one thing, each approved on its day, and nothing says which one is the way**; and whoever finds the piece is free to make another. The
refusal of 26 Dec on «Origine» is of that kind: the drawing copied exactly the behaviour approved on 5 Dec (Q-393 (a), `FactRow`).

**What was added is seldom a new component.** It is a new option on a kit piece (11, 12, 15a, 16), a new class or selector in `kit.css` (5, 8, 15a,
16), a new component, hook or package (5, 7, 9, 13, 14), a pasted window in a drawing (3), a key with a word (4, 10). In 1, 2 and 6 that work
added nothing in code: only a law «one job, one way» can meet them.

## What the gate built that day stops, played back on them

`scripts/reuse.mjs`, `docs/spec/reuse/README.md`. **10 of 17 stopped:** 1, 2, 3, 4, 5, 8, 9, 10, 12, 13; of these 1, 3 and 12 were drawings, so they rest
on the Stop hook and on a block filled in truly. **5 asked, the right piece not shown** (11, 14, 15a, 15b, 16): the maker has to weigh the pieces of the kind, no more.
1 asked, and rightly made (7). 1 not seen (6: two rules of the spec). The search, with questions written blind by an agent that did not know the answers: the right piece among
the answers in 7 of 10 cases. On the last 40 merges that touched the front end it asks 12 for a block, 4 of them for nothing the user would see (0619db68, 0801b642, 44b22f2b, f07e1733).
A blind pre-mortem (opus) made 12 finds: 9 mended, 3 left (a reason is not judged by a script; a pull request already green is not asked; two branches that meet: the later answers).

## The cases

| #   | What                                             | Made in                                                                | What stood already                                                              | What a script could have seen                                        |
| --- | ------------------------------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1   | «Origine»: the choices open beside the tile      | a drawing, 26 Dec                                                      | the same way in `FactRow`, approved 5 Dec; `InfoTile` `explain` grows           | nothing new: two ways for a tap that shows more                      |
| 2   | two shapes of information tile                   | 4807a714, 4 Dec                                                        | `InfoTile`'s plain form, `<b>name</b>: text` (795ad54c)                         | two render branches; `AboutTile` with and without `title`            |
| 3   | a small window for a new scheda                  | a drawing, 26 Dec; `.k-findwin` copied from the pasto's «+»            | `MakeInPlace`'s other branch: name, «+», the thing's own box opens              | two flows in one file (`kind === "pasto"`)                           |
| 4   | «È una ricetta di…», «Stima» as word keys        | d6151368, b3903533                                                     | the pieces were reused; a key is an icon                                        | a key with a word and no icon                                        |
| 5   | a pasto's figli as a list down                   | 3bf76a27                                                               | the Elenco's shut row; `KinRows`' chips                                         | `down.ts`, `LineCells`, `.k-kinline`                                 |
| 6   | «non so» in a row                                | the proposal in W-241                                                  | PAT-98 («–», never a word) against PAT-55                                       | nothing in code: two rules of the spec                               |
| 7   | look 8                                           | 2761e398, `packages/face`                                              | the whole kit                                                                   | a new package of pieces                                              |
| 8   | held things light in different ways              | 0cc04663, 7bb2d280, f74b30c5                                           | `.k-hold.holding`, the edge of `.editable`                                      | a new selector that draws a held state                               |
| 9   | a second long press, four «tap outside»          | 27b4e502 (transcript) in `Cube.tsx`; `hold-away.ts` 3349d5c9           | `useHold` (27a8f851)                                                            | a second exported `use*Hold*`                                        |
| 10  | «Nell'Elenco» as a word                          | 8172d274                                                               | the Elenco's icon, `NavBar.tsx:26`                                              | a key with a word and no icon                                        |
| 11  | the tile «Media · n marche»                      | c1d338a0                                                               | a tap that takes the pick off, `nextPick`                                       | a new option of `PlanBox`, one user                                  |
| 12  | four tall tiles for a choice of four             | the round of 11 Dec                                                    | a tap goes to the next of up to four (PAT-13)                                   | a new option of `StatoTiles`; `ChoiceList` for four                  |
| 13  | the gym's «+» on the old search                  | d5afe4cf                                                               | `AddTile`, on Oggi and in the Elenco; PAT-41 still said `Find`                  | an importer of a replaced piece: seen since 5 Dec, `replaced.mjs`    |
| 14  | four new heads for the gym                       | bd2c70b7 (transcript), `GymStudy.tsx`                                  | `LiveStrip`, on the screen that day                                             | a new component with its own CSS                                     |
| 15a | a stato's factors in a row of their own          | 87c7bc03                                                               | `MicroSky`, the micro columns                                                   | a new option, `.k-factnote`                                          |
| 15b | `StatoTiles` without its fill and voto           | b112228d, 676c1c2e                                                     | the same piece on a riga                                                        | `piecesOff` in `round-lib`, made after it                            |
| 16  | the nota typed in its band                       | 35c45750                                                               | `HoldHead`; `InPlace` was the old page's                                        | new options `edit` and `rest`, two classes                           |

## What the gate must therefore do

1. **One way per job, written once and held:** the kinds and the law of touch of the map (`2026-12-26-front-map/kinds.md`) are that text; its
   check is a list of the jobs that have two ways today, which only shrinks. This meets A.
2. **What was found must be answered:** the first answers of the search are each named, used or passed over with a reason. This meets B; «did you
   search» does not.
3. **It fires on an option, a class, a hook and a word key too:** new components, hooks and packages alone are 5 of 17 (5, 7, 9, 13, 14).
4. **The index says what is replaced,** and is asked by the job, not by the name one has in mind (9, 10, 13, 15a): `node scripts/pieces.mjs <job>`.
