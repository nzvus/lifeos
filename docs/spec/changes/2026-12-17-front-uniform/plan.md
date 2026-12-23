# The front end rebuilt once, in look 8, behind one switch

**Section 13 wins over 12, and 12 over the rest.** The user’s words, 23 Dec, about 21:35, dictated, whole: «No, no, non ci siamo affatto perché molti elementi devono essere comuni, è quello il punto. Quindi una volta che costruisci una cosa, costruisci tutto. Perciò dovresti costruire tutto, anche tipo l'app live, completa, praticamente subito completa, o no? O mi sbaglio? Cioè, non dico velocemente, ma nel senso che tutto deve essere unificato. Non devi utilizzare quello che abbiamo fatto fino adesso, il modus operandi, ma deve cioè, deve essere tutto ben costruito modularmente con i giusti pattern, giusti, insomma.» Approved by fleet’s master for the user the same evening; the look itself waits for the user’s eyes.

Read on 23 Dec 2026 in worktree `lead-23-dec-o`, whose branch other sessions changed meanwhile. Paths: `web/` = `shells/web/src/`, `kit/` = `packages/kit/src/`, `core/` = `packages/core/src/`. Scripts beside this file: `counts.py`, `uses.py`, `classes.py`, `wall.py`. «pick» = mine, open to change. Nothing is deleted, no data and no migration is touched.

**The numbers in the brief, checked**

| Brief | Found | By |
|---|---|---|
| kit.css 15,178 lines, 547 classes | the same; 373,434 bytes; 402 of the 547 are used by kit files only | `counts.py`, `classes.py` |
| 652 hand-written classes, 104 files | 695 in 105 files; without the `/kit` gallery **544 in 79** | `wall.py`; I count every `k-…` word in code, comments out |
| 24 of 35 pages obsolete | the same (`2026-12-17-front-uniform/proposal.md:113-122`); a 36th, `/prova-banda`, is being removed | the app folder |
| VIS-111: 833 places on 73 pages | **not reproduced**: the baseline file holds 1,777 entries, 680 when one page's widths and open states are joined, on 80 page keys | `e2e/conformity-baseline.json`; 833 is `docs/spec/visual.md:347`'s |

**The shape of it, in five lines.** (1) New pieces in a new package, `packages/face`; each owns its CSS module. (2) New pages in their own route tree, chosen by one cookie rule in `next.config.ts`. (3) Old and new share readers, verbs and hooks, never a drawing. (4) A box is already data: `planBox(type, given)` (`web/features/box/plan.ts:370`) answers what to show; only what draws it changes. (5) A page writes no class, colour or size: it names a frame and fills slots.
## 1. The pieces: 17, closed
An 18th needs a job none of these has. «Hold edits» = `useHold` (400 ms, `kit/hold.ts`) starts `useValueEdit` (`kit/value-edit.tsx`) over the value; nothing moves (PAT-13, W-251, W-262).

| Piece | For | Props | Edit or hold | Behaviour reused |
|---|---|---|---|---|
| Page | the column, gaps, safe areas | children, foot | none | `SidewaysWheel`, `RollText`, `keys.ts` |
| Head | page or thing title, back, two keys at most | title, sub, back, keys, glyph | hold the name: rename | `nameEditor` |
| Nav | the bottom bar and the area row | at, areas | none | `web/features/shell/AppNav.tsx` |
| Days | move through time: day, week, month | day, scores, href | none | `calendar.ts`, `Swipe.tsx`'s `useSideMove` |
| Plate | the cut shape and its tie | role main/side/facts, tie, title, hue | none: it holds others | none |
| Tile | one touchable group: glyph, word, value | glyph, word, value, opens | hold = its value | `hold.ts`, `leave.ts` |
| Fact | one label and value, read or edited | label, value, unit, level?, edit? | hold edits in place | `useValueEdit`, `field-save.ts` |
| Level | a value on a scale, with its band | value, max, band, hue, live | none: its Fact is held | `nutrient-rows.ts`, `macro-rings.ts`, `balance.ts` |
| Chart | many values: columns, line, lanes, parts | kind, data, band, now, pick | tap a point: its Fact | `chartGeometry` (`Chart.tsx`), `day-hours.ts`, `micro-sky.ts`, `cube` data |
| Choice | one or some of a few; filters; sort | options, value, many?, onPick | tap picks | `chosen.ts`, `collection.ts` |
| Row | a thing shut on one line, on a time or not | entry, time, mark, opens | hold the name: rename; hold the time: clock; swipe left: delete | `swipe-axis.ts`, `row-slide.ts`, `web/features/day/entry-acts.ts` |
| Actions | the keys of a thing, or pinned at the foot | actions, place row/foot | hold a stepped value: type it | order rule of `PlanBox.tsx:177` |
| Field | text, number with − +, time, date, code | kind, value, unit, save | it is the edit | `numberEditor`, `timeEditor`, `form.ts`, `timer.ts` |
| Sheet | what opens **in place** under its key | open, title, onClose | none | `shut-outside.ts`, `inplace.ts` |
| Notice | saved with «Annulla», refused, a warning | text, undo, alt | none | `toast.ts` `useToast`, `useUndos` |
| Blank | empty, loading, error, «non so» | why, action? | none | none |
| Glyph | an icon from data | of, size | none | `glyph.ts`, `icons.generated.ts` |

Sheet is never a pop-up (rule 05); the camera is the one full-screen case. **States, once.** `face/state.ts` turns flags into one word, `data-s`; `face/state.module.css` is the only file that says what the word looks like. When two hold, the first of this list wins. Drawn from kit8 `out/states-blue2.png` and NOTES; «busy» and «error» are mine, not drawn there.

| State | Edge | Ground | Words |
|---|---|---|---|
| error | 3 px `bad` | none | `bad`, with a reason |
| busy | 1.2 px `accentDim`, moving stripe | none | `muted`, not tappable, keeps its place |
| off | 1.2 px `off` | none | `muted` |
| pressed | 3 px `accent` | none | `accent` |
| held | 3 px `accent` | `held` | `accent` |
| needs you | none | solid `warn` | `on` |
| chosen | none | solid `accent` | `on` |
| rest | 1.2 px `accentDim` | none | `accent` |

A finger landing to scroll is «pressed» at once: that changes the edge only, never size or place.
## 2. The frames: 7
A frame = slots + pieces. The page gives data; the frame picks the piece from the registry and the table.

| Frame | Slots, top to bottom | Fed by |
|---|---|---|
| Day | Head · Days · Plate main (score, energy, hours) · Plates side (macros, facts) · Rows on time · Rows with no time · Actions foot (dock) | `loadDay` (PR #650); entry's `head`, `hue`, `domain` |
| List | Head · Choice (lists) · search + sort · «+» · Rows · twins, when there are | object's `list.search`, `list.sort`, `aliases`, `name`, `area`, `away` |
| Thing | Head · Plate main · Plates side · Sheet (parts) · Actions | `boxPlan(type)`, `planBox`, `actionsOf(type)`; used open in a Row **and** as a page |
| Chart page | Head · Choice (period) · Plate main (Chart) · Facts · Rows (sources) | signal's `source`, `parts`, `from`; field's `question`, `band`, `unit` |
| Form | Head · Fields · advised · Actions foot | `fields[]` (`type`, `unit`, `min`, `max`, `required`, `choices`, `catalog`, `scale`), `capture`, `advised`; `internal` ones skipped |
| Settings | Head · per section a Plate of Facts and Choices | `readSettings`, no registry |
| Run (gym) | Head · Plate main (exercise, sets) · Chart cube · Actions foot | `gym-control.ts`, `gym-keys.ts` |

**Which piece draws a field**, from `question` through `instrumentOf` (`core/engines/view`):

| Question | Piece | | Question | Piece |
|---|---|---|---|---|
| reach, stock | Level | | rhythm, trend, prediction, spread, comparison | Chart line or lanes |
| name | Fact (Choice when it has `choices`) | | verdict, composition | Chart parts |
| yes/no | Choice of two, or the Row's mark | | source | Rows |

**Slots:** `boxPlan` gives each a level. 0 = shut Row and Plate main (`verdict` and the registry's `head` field largest); 1 = Plates side; 2 = Sheet. **Which keys show:** `actionsOf(type)` (`core/verbs/table.ts:234`), today read for one key only (`entry-acts.ts`). A new `face/actions.ts` is `Record<Action, {glyph, order, danger}>` over the table's `ACTIONS`, so an action with no face fails the typecheck. Icons, not words (W-156). Confirm stays the Row's mark; un-confirm is the Actions tick (Q-561 (a)); «salta» is not offered (W-137).
## 3. The tokens
One file, `face/tokens.css`, on `:root` of the new tree only. Names as `Theme.qml`, in CSS form (`cutK` → `--cut-k`). Sizes come from `band-rows/page.js`, which draws its size × 1.1.

| Job | Tokens, px |
|---|---|
| cuts, lines | `cutK` .749 (every slope), `cutBig` 40, `cutKey` 8; `lineMain` 3, `lineSide` 1.6, `lineIn` 1.2, `linePoint` 3, `tieW` 13 |
| type, Saira Condensed Medium | `tiny` 16.5 · `textBody` 18.7 · `large` 22 · `title` 24.2 · `textNumber` 27.5 · `textSecond` 37.4 (new) · `textHero` 59.4 |
| space | `spXS` 4 · `spS` 8 · `spM` 12 · `spL` 16 · `tileGap` 2 · page margin 18 · inner 14 · under a slant 26 |
| heights | `headKeyH` 48 · foot key 48 · shut row 64 · every target at least 44 (PRD-12; the shell's `chipH` 28 and `cellH` 34 are drawn sizes, their touch area is 44) |
| motion | `motionLive` 70 · `Quick` 120 · `Base` 180 · `Move` 240 · `Long` 450; off with reduced motion |

| Width | Main shape | Side shapes | What changes |
|---|---|---|---|
| 360 | 324 | 154 + 16 + 154 | nothing |
| 320 | 284 | 134 + 16 + 134 | same type; a label may take two lines («Ossigeno / nel sangue»), a choice drops to `tiny` |

Contrast, computed from oklch: on the ground `#030303`, then the lower of two dark tints I tried. The real picture varies by place, so CI must measure it.

| Colour | Hex | Ground | Tints | Use |
|---|---|---|---|---|
| `fg` / `muted` | #f3e9e2 / #c0b1a7 | 17.3 / 9.9 | 11.6 / 6.6 | words |
| `accent` | #84dbe3 | 13.0 | 8.7 | touchable words and edges |
| `head` | #f5af7d | 11.1 | 7.5 | titles |
| `good` / `warn` / `bad` | #97ce98 / #eec55e / #f47b72 | 11.4 / 12.6 / 7.8 | 7.7 / 8.4 / 5.2 | judgement |
| ten family hues, four macros | l .75–.81 | 9.2 at least | 6.2 at least | Level, Chart, names |
| `on` over accent / warn / bad | #020e0f | 12.4 / 12.0 / 7.4 | – | words on a solid |
| `frame` / `tie` | #d68a52 / #b26d39 | 7.5 / 5.1 | 5.0 / 3.4 | lines, never words |
| `accentDim` | #509398 | 5.8 | **3.9** | edges, never words |
| `frameDim` / `off` | #8e5b36 / #5e5652 | 3.6 / **2.9** | 2.4 / 1.9 | hairlines and the off edge only; off words use `muted` |

Dark only: look 8 has no light form, so the theme choice shows only in the old look. The blurred picture can cost little: at 240 px wide it is 1,784 bytes as WebP, against 95,717 now (I made both). The font is 96,240 bytes as TTF; its cut-down WOFF2 is not measured (no tool here).
## 4. What replaces the 547 classes
Whole list with uses: `classes.tsv`. The sorting is by name rules in `classes.py`, not by looking at each on screen: a Builder moves a line when it is wrong.

| Goes to | n | What it was | | Goes to | n | What it was |
|---|---|---|---|---|---|---|
| Chart | 107 | cube, voto, hours, micro sky, weather, trend | | Days | 11 | week, month, day swipe |
| Level | 68 | bars, rings, nutrient cells, gauges | | Notice | 10 | toast, banner, refusal |
| Field | 58 | stepper, clock, barcode, search | | Glyph | 10 | icon sizes and places |
| Actions | 49 | dock, live keys, buttons | | Page | 8 | section, stack, line, grid |
| Row | 42 | box head, rail, ingredient row | | Blank | 8 | empty, skeleton, unknown |
| Choice | 35 | chips, brands, preps, sort | | Nav | 7 | bar, tabs, areas |
| Sheet | 24 | doors, folds, sheets | | **gone** | 68 | 42 with no use in code, 17 old drawings (silhouettes, ribbons, skies), 9 trials |
| Fact | 24 | numbers, units, small facts | | | | |
| Head | 18 | page head, day band | | **total** | **547** | |
## 5. Every page
Doors are from W-207's text; its tables (`reach.tsv`, `verbs.tsv`) were not where it says, so I could not reopen them. «Same address» = the new tree draws that URL. No address stops working.

| Page | Now | Frame | No frame holds, or where its actions go |
|---|---|---|---|
| `/oggi/[[...day]]`, `/[area]/[[...day]]` | current | Day | the weather opened; «Chiudi la giornata»; the Piano's steps of the day |
| `/[area]/elenco` | current | List | the barcode camera; Dispensa is put away |
| `/oggi/andamento/come-valutiamo` | current | Chart page | sliders of the weights: a Field with its range |
| `/[area]/sessione/[id]` | current; finished view old | Run, then Thing | wake lock, push at the end of the rest |
| `/`, `/oggi/elenco`, `/[area]/ciclo/[id]` | redirects | none | W-207 counts the last as obsolete |
| `/oggi/[type]/[id]`, `/[area]/[type]/[id]` | obsolete | Thing, same address | restore 16 rows, «parti da» 7, archive 5: **no other door** → Thing's Actions, so also in the Elenco |
| their two `/componi` | obsolete | Thing, lines open | `saveBlockWhat`, `saveCycleSteps`: **no other door** → the block's and cycle's Thing |
| `/oggi/andamento`, `/[area]/andamento`, its `/[tracker]` and `/legami` | obsolete | Chart page | they only read |
| `/oggi/piano`, `/[area]/piano` | obsolete | List of blocks and cycles | `chooseStep`, `moveStep`: **no other door** → the cycle's Thing; `skipStep` is on Oggi already |
| `/oggi/andamento/obiettivi`, `/nuovo` | obsolete | List, «+» | `createGoal`: **no other door** → that «+» |
| `/aggiungi`, its `/pasto`, `/assunzione`, `/assunzione/nuova` | obsolete | Form | logging is on Oggi's add (`AddThings`); `setIntake`: **no other door** → Elenco › Assunzioni «+» |
| `/aggiungi/spesa` | obsolete | Form | `createMovement`, `updateMovement`: **no other door** → Oggi's add and the spesa's Thing; `logPurchase`, `logCount` stay put away |
| `/[area]/elenco/doppioni` | obsolete | List, twins | `mergeItems`, `makeBrandOf`, `addNotTwins`: **no other door** → twins at the head of the Elenco |
| `/[area]/percorso/nuovo` | obsolete | Form | `createRoute`: **no other door** → Elenco › Percorsi «+» |
| `/palestra` | obsolete | List of routines | `startGym` is also on `/corpo` (two routines only) → also on a routine's Thing |
| `/profilo` | obsolete, rows live (Q-661) | Settings | `saveSettings`, `saveTiming`, `saveRack`, `saveUseRule`, `savePlace`: **no other door**; stays |
| `/profilo/cestino` | obsolete | List | restore an entry after the toast: **no other door**; stays |
| `/voce/[id]` | obsolete | Thing | `updateEntry` for what the row does not edit: **no other door** → the entry's Thing |
| `/sign-in`, `/sign-up` | sign-in | Form | none |
| `/kit`, `/kit/oggetto` | gallery | stay old | a new `/m/kit` shows the 17 pieces in 8 states |

Route handlers (`api/*`, `profilo/csv`, `profilo/esporta`, `device/*`) draw nothing and stay. Verbs with no door at all are left so: `moveEntry`, `reorderExercises`, `savePref`, `joinPack`, `recomputeWeekTargets`.
## 6. The switch
- **One place:** `beforeFiles` rewrites in `next.config.ts`: with the cookie `look=magi`, any page address goes to the same address under `/m`. The pattern leaves out `_next`, `api`, `device`, `/m`, files, the two download routes. Next 16.3.7's own docs allow a cookie condition and say rewrites also hold for client moves (`rewrites.md`). **Not tried here: job 1 proves it first.** Undo: delete the rule. Fallback: `proxy.ts`, which runs code on each request.
- **Nobody else chooses.** Server page or client component, each belongs to one tree. No `if (look)` in any piece. Identity stays in `requireOwner` in every page, never in the switch.
- **CSS and JS kept apart.** Next says it does not remove a stylesheet when you move between pages (`11-css.md:294`), so one shared root layout would leak. Today the root imports `kit.css` for all (`web/app/layout.tsx`). So: two root layouts, which force a full load between trees (`route-groups.md:30`). `(app)` and `(auth)` each become a root through one shared `RootHtml`, `app/page.tsx` moves into `(app)`, and `app/(magi)/m/layout.tsx` imports only `face`. CSS modules make the new names private. The kit exports one index only (`packages/kit/package.json`). Add `"./use/*": "./src/*"` so new pieces import a hook without the old drawings.
- **Cost when off:** target 0 B on first load, measured by `scripts/floors` before and after. One exception, named: a link row on `/profilo`, server markup only.
- **Turning it on, on one phone:** a small route, `/aspetto?look=magi`, sets the cookie for a year and goes to `/oggi`; `?look=earlier` clears it. The phone app has its own cookies and no address bar (`capacitor.config.json` points at the site), hence the row in Impostazioni › Aspetto. The new Impostazioni has the row back.
## 7. The wall
`wall.py` becomes `scripts/wall.py`, in `npm run lint`. It counts, in page code, tests out:

| Start, 23 Dec | className | `k-` words | `style=` | hex | colour fn | `var(--` | px in a string | raw HTML tags | sum |
|---|---|---|---|---|---|---|---|---|---|
| old pages | 546 | 544 | 17 | 4 | 1 | 23 | 3 | 605 | **1,743** |
| gallery | 153 | 151 | 7 | 0 | 7 | 40 | 1 | 214 | 573 |
| new tree | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0, always** |

One `className="k-…"` counts as several marks (attribute, word, tag): a gauge, not a number of faults.
- **New tree:** any hit fails, no baseline; the VIS-111 check too starts from an empty one, at 320 and 360. It may import only `@lifeos/face`, hooks and readers; an ESLint boundary forbids `@lifeos/kit`'s index there and `face` from importing a page or a type's name. `face` itself may write colour and size only in `tokens.css` and `state.module.css`.
- **Old tree:** frozen per file, may only shrink. It reaches 0 by being removed after the user approves, not by being cleaned.
## 8. The seams
Outside the gallery 92 files draw, 60 in `features`; 61 of the 92 (13,273 lines) also hold state or reads. The big ones:

| File | Mixes | Split |
|---|---|---|
| `oggi/day-page.tsx` 768 | reads and page | **already done in open PR #650**: `loadDay`, 577 lines, leaves 319 of page. Merge it first; never write a second loader |
| `day/DayView.tsx` 797 | 12 async functions (saves, undo), filters, toast, rows | `use-day.ts` answers rows, parts, filters, saves; both looks draw it |
| `day/EntryRow.tsx` 797, `WaterRow.tsx` 277, `DayDock.tsx` 402 | facts, keys, clock, swipe, row | `use-entry.ts` answers the `planBox` input and `PlanAction[]`; the water and dock hooks move out |
| `library/Library.tsx` 525, `boxes.tsx` 799, `MealIngredients.tsx` 298 | data shaping and boxes | `use-library.ts`, `food-facts.ts`; the shaping functions move as they are |
| `objects/use-object-verbs.tsx` 401 | verbs, but answers drawn nodes | gets `draw` (below) |
| `training/Gym.tsx` 800 | state machine and screen | `use-gym-run.ts`; `gym-control.ts` and `gym-keys.ts` are clean already |
| `elenco/shelves.tsx` 318, `andamento/page.tsx` 514, `[tracker]` 241, `come-valutiamo` 278, `profilo` 297 | reads and page | a reader each in `web/app/_read/`, answering data only |

Three ties hold behaviour to the old look:
1. **Hooks that answer drawn nodes**, about 15 places (`opened`, `panel`, `node`, `finding`, `ingredients`). Each such hook takes one required argument, `draw = {clock, merge, add, table, shut}`; the old page passes the old pieces, the new page the new ones. No copy.
2. **Hooks that find old classes**: `value-place.ts:11-13` (12 class names), `RollText.tsx:34`, `EntryRow.tsx:459,503`, `DayDock.tsx:118`. They look for `data-value`, `data-name`, `data-dock`; the old pieces get the attribute beside their class.
3. **Server actions** are imported as they are. 65 of their 79 refreshes are `revalidatePath("/", "layout")` and reach the new tree. 14 name an old path (13 `/corpo/sessione`, 1 `/profilo/cestino`) and would not: one helper refreshes both addresses.

**Tests:** 192 test files; 52 render something, 5 search by a `k-` selector. Verb, data and hook tests hold for both looks unchanged. No old test is edited to pass a split.
## 9. The order of work
Three lanes; one owner per file. A split of old code is its own commit, before its new page.

| # | Job | Owns | Waits for | Proof |
|---|---|---|---|---|
| 0 | Merge #650 (a draft; its last check on a phone is not mine to judge) and #674 | theirs | the lead | `main` green |
| 1 | The switch: two roots, rewrite, `/aspetto`, one empty new page | `next.config.ts`, the layouts, `app/(magi)/m/layout.tsx` | 0 | cookie on and off; a client move, a save and «Annulla» under the rewrite; 0 B on old pages; old pages pixel-equal |
| 2 | Tokens, states, Plate, Tile, Fact, Level, Glyph, Page, Head | `packages/face/` base | nothing | `/m/kit` at 320 and 360; contrast on the real picture |
| 3 | The wall, the import boundary | `scripts/wall.py`, `eslint/` | nothing | fails on a planted class |
| 4 | Row, Actions, Field, Sheet, Notice + the attribute seam | those files; `value-place.ts`, `RollText.tsx` | 2 | hold, type, swipe, undo by touch script in both looks |
| 5 | Chart, Choice, Days, Nav, Blank | those files | 2 | `/m/kit` |
| 6 | Split the day, water, dock, `draw` | `features/day`, `features/objects` | 0 | replay on a sample equal, tests untouched |
| 7 | Split the Elenco and boxes | `features/library`, `elenco/` | 6 (`draw`) | the same |
| 8 | Thing and Day | `face/frames`, `m/oggi`, `m/[area]` | 1, 4, 5, 6 | the 12 entry types in the local data, open and shut |
| 9 | List and Elenco | `m/…/elenco` | 7, 8 | each list, each key of `actionsOf` |
| 10 | Settings, Form, trash, sign-in | `m/profilo`, `m/aggiungi`, `m/(auth)` | 4, 5 | the five settings verbs saved and undone |
| 11 | Chart pages, goals, Piano, come-valutiamo | `m/…/andamento`, `m/…/piano` | 5, 8 | each page beside the old one, same numbers |
| 12 | Split the gym, then Run | `features/training`, `m/…/sessione` | 4, 5, 8 | a whole made-up session at 360 × 649 |
| 13 | The whole: every route has a new page; floors rows; the row in `/profilo` | the ledger files | all | section 5's table with no gap |

Lanes: A = 1, 6, 8, 12 · B = 2, 4, 7, 9 · C = 3, 5, 10, 11. The lead does 0 and 13, and alone writes the shared ledgers (`floors.json`, `map.md`, `page-states.json`, both baselines).

**By 24 Dec 09:00.** Now 21:30, so 11.5 h. What I can count: my guess of 8,500 new or moved lines (17 pieces, 7 frames, thin pages) at some 12 tokens each is about 102,000 tokens, 12 minutes of writing at 7.25 s per 1,000. One CI run is 5.6 minutes at the median, 12.3 at worst (50 green of the last 58 finished). So neither sets the pace: finding and fixing what is wrong does, one busy laptop does the measuring, and I have no measured time for either.
- **Can stand:** jobs 1 to 5 and the Day, on a draft branch, on made-up data, in photos at 320 and 360. Then, in order, as far as they get: 9, 10, 11. **Do not promise:** every page; the gym (12), the hardest to prove without a real session; floors at «none».
- **Cannot stand:** anything approved or merged as a look. What is drawn of lifeos in look 8 is three rows (Q-662, open) and one meal as a sample, and an unseen design is never merged (CLAUDE.md, rule 6). The user turning it on for their phone also waits for that word.
## 10. How this fails
| # | Way | What the plan does |
|---|---|---|
| 1 | The cookie rewrite breaks a client move, a save or the back key on Vercel | job 1 is first and alone proves it; fallback `proxy.ts`; pages do not depend on which |
| 2 | Splitting `DayView` and `EntryRow` breaks the look that is live | moves only, own commits, replay equal, no test edited; #650 first |
| 3 | Pieces grow options per page until it is the old kit again | 17 closed; a new prop needs two types that use it; `face` knows no type; the wall |
| 4 | It is beautiful on three rows and too tall, or too slow, on a real day: the open rows are 634–730 px and the phone shows 705, 649 in Chrome | job 8 is drawn on a full day before 9–12 start; shapes are CSS cuts, no script measuring; bytes per page against the old page |
| 5 | It stays half done and two looks are kept for months | one switch, no per-page mix; section 5's gap count is the only progress number; old pages get fixes, no new design |
## 11. The user's choices
1. **Q-662, still open:** Passi, Sonno and Parametri opened as drawn, beside today's time rail (a), or full width with no rail (b)? **Pick (a)**: the day keeps its hours. The Day frame waits on this.
2. **The picture inside the shapes, on the phone too?** **Pick: yes**, the small one, about 2 KB, still, not moving with the scroll. Without it the look is plain dark tints.
3. **Obsolete pages in the new look: redrawn at their address, or only their actions moved?** **Pick: redrawn**, since a frame makes them thin and no link breaks; then the user drops those they never open. Expensive to reverse only if we drop first.
4. **Once approved, how long does the old look stay?** **Pick: 14 days after the last page is approved**, then it is removed in one PR, on the user's yes.
## 12. The lead's changes to this plan (they win over the text above)
1. Obsolete pages are **not redrawn** (the user's direction, through the master): section 11's choice 3 is settled so. What is drawn: the current pages (Day, Elenco, a thing opened, «Come valutiamo», the gym's session), the places the bottom bar leads to (one Chart page for Andamento, one List for Piano and Obiettivi), Impostazioni, sign-in. Every other obsolete address: its actions get the door named in section 5 in one of those pages; the address keeps the old page until the user has seen the list.
2. **#650 is not merged for this**: it waits for the user's try on the phone. Only its split `loadDay` (reads apart from drawing) is taken, as a commit of its own, proven equal.
3. Q-662 does not stop the Day frame: it is drawn as (a), and (b) is one prop of the frame.
## 13. After the blind reader (wins over everything above; the lead, 23 Dec)
**What the reader proved wrong.** The registry does not say what to draw (87 of 120 box slots have no field there; `planBox` returns what each type's builder hands it), so «new pages drawn from the registry» would be per-type code again.
**What the code offers instead** (`closure.py`). The kit already takes data: one `PlanBox` draws every type's box from 8 places; about 50 pieces in all are what the current pages use, by the same props everywhere. The pages reached by the bottom bar, Impostazioni and the gym hold **357 hand-written classes in 46 files**; the rest of the 544 are in obsolete pages.
So:
1. **One code for every page, two drawings while both live.** `packages/face` answers the kit's own props (types imported from the kit, erased at the build). No second set of pages, no `loadDay` split needed, no copied hook. Section 8's seams 1 and the `draw` argument go.
2. **The seam is one place inside the kit**: each public piece asks once «is there a new drawing of me?» (a context on the client; on the server a mark of the request, chosen by the package's `react-server` condition). The files in `features` and `app` do not choose, ever. Gone with the old kit.
3. **`/m/<address>` is the same page module**, exported again under a root of its own with the new css alone and the same running parts (HeldKeep, AppGo, BandStart, DeviceStart, Keys, timers: one shared `Shell`). The rewrite is a list of the addresses drawn, one file, tested against the app folder; any other address stays old, and nothing in the new look links to it (counted, line 0).
4. **The hand-written classes become pieces in the page code itself**, once, the live look pixel-equal: 357 → 0 on the current pages. That is the wall's number; the obsolete pages' marks are frozen.
5. **The closed list, mended: 16 pieces.** Tile and Fact are one (a Fact with a glyph). Row gains value, level, a Choice under it, children, a move. Choice's options are things (value, tint, edit, remove), nested once. Chart's kinds are listed and closed: columns, line, lanes, spans, parts, cells, scale (upright, with leads). A mark `planned` on Row, Level, Chart, Fact.
6. **Links between pieces**: one `Pick` (what is touched, what it lights, by how much) read by Fact, Level, Chart, Row; two marks, `lit` and `dim`, beside the state. Tone (good, warn, bad) is a mark too, not a state.
7. **Layouts of an open thing: four, by a rule** on what it holds, never by type: `one` (main, then rows of facts), `foot` (main, one wide shape in its foot), `over` (two shapes over a turned main), `sides` (main and two sides). Each drawn full, half empty, at 320.
8. **One hold**: one file may call the hold hook; a table «every hold today → value typed · the thing's verbs · nothing».
9. **The shapes are painted behind the words** (two layers under the content), so nothing cuts a field, a focus ring or a tie; no script measures. First trial: 40 rows, 3 open, scrolled, frames counted.
10. **Gates on the Day, before the other pages are called drawn**: a full day of 19 to 27 entries: height shut and open, facts per 100 px, first-load bytes, time from tap to open, each beside today's. The shut row keeps its score and its macros. Worse → the pieces change.
11. **«Build one, build all» is proven**: a made-up type appears whole with no new drawing file; and a count, «files that name a type and draw», line 0 in `packages/face`.

**Lanes now** (base branch `face`, one owner a file): **A** the switch, the seam, `Shell`, the list of addresses. **B** `packages/face`: tokens, states, Plate, Level, Fact, Glyph, Head, Actions, Row, Thing, then the charts with a second Builder once those hold. **W** the 357 marks → pieces in `features` and `app`, pixel-equal; the wall. The lead: the contract, the ledgers, the gates.
12. **The props do not inherit the old shape** (the master, 23 Dec). `packages/face/props.md` lists every prop only the old drawing needs and every prop the new pieces take and do not use, kept as they are found. They and the seam go with the old look, in its last PR, and a check fails if they stay. A prop that would force a piece to draw what look 8 does not want is changed in both, never worked round. If the seam fails on the server's pieces: stop, tell the master, no second road.
