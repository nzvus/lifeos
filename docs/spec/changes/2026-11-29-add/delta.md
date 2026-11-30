# Delta — adding, redone whole

Written 30 Nov after stop A (his «yc» on Q-129…Q-136, proposal §7) and his words on the add
tile (§8). Each row cites its zoom and ORCA cell. «Today» lines say what is built now; the
rounds (tasks 3–5) turn them to «built» with a test citing the ID.
**The word «confezione»** (his «yc» on Q-144 (a), 30 Nov): one idea had two names — the glossary
said **formato**, the screen «Confezione» (`i18n/food.ts`, 7 strings). It is **confezione**
now; the spec's 84 «formato» are renamed when this delta is merged (task 6).

## ADDED

- **PAT-109** (patterns.md §6, Z3; ACT-01, ACT-24, ACT-30, ACT-31) **The add tile** — one kit
  piece for every add (his 30 Nov, §8: «un tipo generale per le tile di aggiunta… tile di +
  che si trasforma in tile di ricerca con tile di risultati»). Shut, a «+» tile at the head of
  what it adds to (never at the end, VIS-110); a tap turns it, in place, into a search tile
  with the result tiles under it — each result the type's own closed box (PAT-30), the
  type chips above them when more than one type can come (PAT-43), sorted «Adesso» first
  (PAT-42); the last result «+ Nuovo …» makes the thing in place (PAT-11). A tap on a
  result adds it (PAT-60). The same piece in the Elenco's head, the dock open (PAT-99), a
  pasto's righe, a marca's confezioni, and the gym's row of esercizi when its change comes
  (W-34). [his §8; Q-130 (a), Q-131 (a)] Kit: ✗ (round 2, the gallery first).
- **ATT-161** | OBJ-22 | presa a dosi, la dose e il suo nome («1 capsula · 7,2 g», «3,4 g») |
  food.intake, food.dose, food.doseName | done, amount | yes/no, name | word | 0 | — | ◐ |
  FD-64, his «yc» on Q-132 (a) and Q-145 (a) — a tile on the ingrediente's box: the mark,
  proposed on by a compound; the dose is its «Di solito» (PAT-107), one number, not two;
  a marked ingrediente is listed in Assunzioni.
- **ATT-162** | OBJ-22, OBJ-25, OBJ-27, OBJ-28, OBJ-29 | preferito | settings.dock | done |
  yes/no | word | 0 | — | ○ | his W-24, «yc» on Q-135 (a) — one mark, set by the hold as
  every action (PAT-13); it is what is pinned in the dock (PAT-99).
- **ACT-50** | OBJ-22 | preferito | held, as every action of the thing (PAT-13): «Preferito ·
  Togli dai preferiti» | Q-135 (a) — the same on OBJ-25, OBJ-27, OBJ-28, OBJ-29.
- **ACT-51** | OBJ-02 | change | its chip in the dock, held: the dose as a field; what he
  types is his «Di solito» (PAT-107) | Q-131 (a), his W-26 «modificare la quantità che
  apporta quel bottone».
- **product.md §3** — a row: a thing marked to reach first | **preferito** | «le cose che
  usi di più, prima» | — (his W-24, Q-135 (a)).

## MODIFIED

- **PAT-10** (patterns.md §2, Z3; ACT-01, ACT-02) | Aggiungi | taps where the thing will
  show (PAT-100): a gap or «adesso» on the rail, the head of a list, the dock | the add tile
  opens there (PAT-109), ranked «Adesso»; a tap on a result puts it there (PAT-60) | Kit ✗
  `AddTile` (round 2); today `AddPanel` (features/add) on Oggi's head and its empty times,
  and a pasto still opens its page.
- **PAT-60** (patterns.md §6, Z3; ACT-01…03, ACT-09, ACT-18) **Adding in place**: nothing
  covers the page; what appears pushes the rest down or slides sideways. **One way, for
  every type** (Q-129 (a)): a pick → the voce is on the rail at once, at the spot's hour
  (MOD-15: now or before fatto, later previsto) → its own box open there, changed in
  place (PAT-13); the toast says it with «Annulla». No form, no composer, no page, no
  «Salva». A pasto salvato comes with its righe at his «Di solito» (MOD-51), its box on
  «Ingredienti»; an ingrediente alone is a pasto of one riga; an ingrediente with a dose
  is an assunzione (FD-64); a percorso is its tragitto (BD-43). A riga is added at the head
  of its card's righe, an object at the head of its list (PAT-109). An unknown thing
  becomes a stima object at once (FD-92). [his 20 Nov «on place negli stessi posti…»; his
  W-16, W-26; Q-129 (a)] — Today: partial — a previsto's tick, the water, a scheda's start
  and a percorso are in place; a pasto and an assunzione still open `/aggiungi/*`.
- **PAT-99** (patterns.md §6, Z3; ACT-08, ACT-51) **The dock is the add, shut** (Q-131 (a),
  VIS-70): one strip stuck above the bar on Oggi. Shut, its chips are the first results
  of the add (PAT-109) for now: his preferiti (PAT-42, ATT-162) in his order, then the
  rank «Adesso»; any thing can be a chip — an assunzione, a pasto, a percorso, a scheda,
  the passi, the water. Every chip says its amount («Creatina 3,4 g», «Porridge × 1»,
  «Acqua 250 ml», «Passi +500»); one tap logs (PAT-60), held the amount is a field and
  what he types is his «Di solito» (PAT-107). A chip leaves when its thing is done for the
  day (MOD-51's standard, as before; the passi stay). Open — its «+» chip, held at the
  strip's right edge outside the sideways row (VIS-110) — it is the add tile whole, with
  its search and «+ Nuovo» (his W-26: «una ricerca anche lì e un'aggiunta anche lì»). The
  edit of 29 Nov (Q-98 (a): «‹ · nome · ×» in the strip) stays for the order of the
  preferiti. Kit: `Dock` ✓ (to extend). — Today: the dock of 29 Nov
  (`packages/kit/src/Dock.tsx`, `features/day/DayDock.tsx`, `core/account/dock-row.ts`);
  amounts fixed but the passi, no search.
- **PAT-100** (patterns.md §6, Z3) **One grammar, three spots**: on the thing's card —
  change, skip, start from, merge, archive, drill, compare, why, preferito; where it will
  show — at a time on the rail, at the head of a list or of a card's parts (never at the
  end, VIS-110), always the add tile (PAT-109); **one** named shortcut, the dock, which is
  the add shut (PAT-99) — the «+» in the day's head goes (Q-131 (a)) — and Palestra
  (PAT-63). No ⊕, no page for an action; `orca/actions` lists each action's spot and
  `check.py` refuses ⊕ there. Kit: ✗.
- **PAT-42** (patterns.md §4, Z3) — the text stands, and adds (Q-130 (a), Q-135 (a)): a list
  opened to add, and the Elenco's lists, have one key more, first: **Adesso** — his
  preferiti first, then what he logs at this hour (± 90 min), then use (MOD-51; the
  replay of 29 Nov: the saved pasto he picked in the first 8 77 %, proposal §2). Adesso
  has no way to turn. Kit `SortChips` ✓ (a key more).
- **FD-64** (domains/food.md §7, Z5; OBJ-02, OBJ-22, ATT-13, ATT-63, ATT-161) **An
  assunzione is an ingrediente taken at its dose** (Q-132 (a); his W-27 «spero non siano
  pasti registrati… ripensato da capo»): one family «what you take in» — ingredienti ×
  amounts at an hour; a pasto has several righe, a ruolo, a voto; an assunzione one
  ingrediente at its dose, no ruolo, no voto, judged by what it carries (FD-62, FD-63,
  FD-65); the water keeps its type for the ml (FD-73). An ingrediente is taken by doses
  when it bears the mark «presa a dosi» (ATT-161; Q-145 (a), 30 Nov: a «Di solito» alone
  never makes one — Noci), proposed on when it carries a compound of FD-65, always
  editable; the kcal rule (≤ 4/100) no longer names one. Its dose is its «Di solito»
  (PAT-107), else his usual (MOD-51). One
  tap logs dose × 1; counted in nutrients, compounds and fluids; inside a pasto it stays a
  riga. It lacks a role, a voto, the energy strip and kcal on its row; it has its
  compound's line on the day, «presa · non presa» per day and an optional daily goal
  (ATT-13, ATT-14, ATT-63, ATT-64). The Elenco lists them: **Assunzioni**, the
  ingrediente's own box with the dose first. Supersedes «an assunzione refers to a pasto
  salvato» (his «yc» q2 20 Nov, Q-30 24 Nov). [FOOD-03, FOOD-05, FOOD-44; Q-132 (a), 29
  Nov] — Today: the mark and the compound's proposal built, the kcal guess gone
  (`core/food/intake.ts` `intakeOf`, its test); his data moved into one shape by
  `intake:dose` (he ran it 30 Nov); the Elenco's «Assunzioni» built (`shelves.tsx`), its
  box the ingrediente's as it is (the dose tile first: round 2).
- **FD-01** (domains/food.md §1, Z5; OBJ-22…24) — the levels and the resolve stand; adds the
  box (Q-134 (a), his W-23 «se tutto dipende dalla marca… dovrebbe avere la priorità come
  selezione»): **one box, three levels** — the ingrediente's head holds its name, gruppo,
  voto, «Usato in»; the marca is a tile of the head, chips only from two up; each confezione
  one tile: size · price · €/kg · its barcode. A confezione with no size asks «? g», never a
  word in place of the size. A marca and a confezione get the actions of every thing, held
  (archivia · elimina, PAT-19, PAT-20). «Usato in» names the confezione only where there is
  more than one. — Today: built (levels); the box is the old one (marca as a row and a pick).
- **OBJ-02** | assunzione | an ingrediente taken at its dose: one riga, no role, no voto |
  voce | intake | intake | ◐ | FD-64, Q-132 (a); 99 in his data (52 → a pasto salvato, 47
  → the ingrediente, 5 logged as pasti)
- **OBJ-24** | confezione | a package of a marca: size, price, €/kg, barcode — a tile in the
  ingrediente's one box | object | intake | format | ✓ | FD-01, FD-03, Q-134 (a); 2 split
  in two (Macinato di suino › Lidl, Doppio concentrato › Campo Largo)
- **OBJ-26** | assunzione salvata | an ingrediente marked «presa a dosi» (ATT-161); no pasto
  salvato stands for it | object | intake | intake_item | ◐ | FD-64, Q-132 (a), Q-145 (a)
- **ACT-01** | OBJ-01 | log | the add tile at its hour on the rail, or the dock; a pick is
  on the rail with its box open (PAT-60) | Q-129 (a)
- **ACT-08** | OBJ-02 | log | a dock chip, one tap, its dose × 1 | proposal §113, Q-131 (a)
- **ACT-09** | OBJ-02 | log | the add tile at its hour, as every voce (PAT-60) | Q-129 (a)
- **ACT-24** | OBJ-22 | log | Elenco: the add tile at the head of the list, «+ Nuovo» made in
  place (PAT-109) | his W-26, Q-130 (a)
- **ACT-30** | OBJ-23 | log | inside its ingrediente's box, the add tile at the head of the
  marche | FD-01, Q-134 (a)
- **ACT-31** | OBJ-24 | log | inside its ingrediente's box, the add tile at the head of the
  marca's confezioni | FD-01, Q-134 (a)

- **product.md §3** — the row «a thing you reuse» names **confezione** in place of formato;
  «formato» joins its «Not» (Q-144 (a); his W-23 «confezioni»; the screen's word).

## REMOVED

- **The «+» in the day's head** (Q-58 (a), 25 Nov) — replaced by the dock open (PAT-99,
  Q-131 (a)).
- **«Tutti i tipi»** — the add's own doors; the type chips of the add tile in their place
  (Q-130 (a)).
- **`/aggiungi/pasto`, `/aggiungi/assunzione`, `/aggiungi/attivita`, the composer for a
  pasto, `/voce/[id]`, `/percorso/nuovo`** — deleted in round 3 once their jobs are in place
  (PAT-60, PAT-109). PAT-14 («Salva» while composing) stays for what is still composed
  elsewhere (a new object's form, PAT-61).
- **The kcal guess of `intakeOf`** — the mark decides, a compound proposes it (FD-64,
  Q-145 (a); the `intake` flag stays as the mark «presa a dosi»).
