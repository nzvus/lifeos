# Delta — the clean-up

Tasks 2–4 change no requirement: the read ceiling is one more measured check under PRD-31,
named in `ARCHITECTURE.md`. Tasks 5 and 6: the rows below were merged into the spec on 29 Nov,
after his «ok. yc» on the screens (the ORCA rows say «put away» in their Source: the Status
column holds one mark).

## ADDED

- Nothing: no new ID. «Put away» is a field of the registry's one shape (MOD-01), read as
  MOD-02 already says.

## MODIFIED

- **MOD-01** (Z1) — the shape gains one line: `away  put away: he does not use it, so no
  place offers it; its voci, rows and code stay` (a kind and a catalog type). WHEN a type is
  away THEN the add, the area chips, the Elenco's lists and the goals do not offer it; WHEN
  a voce of it was logged THEN it still shows on its day and opens. A tracker of his own is
  away while the type «tracker» is. Away on 29 Nov (Q-85 (a), counted on his 27 Nov export):
  cucinato, attività, lettura, faccenda, uscita · entrata, spesa, scorta; tracker, categoria
  di spesa. Test: `features/area-chips.test.ts`.
- **product.md §4** (Z1) — one sentence added: «What he does not use is put away in the
  registry (MOD-01 `away`), never deleted: it comes back as a `changes/` proposal with data
  that asks for it.» «Goals with no data» is built: a goal on a measure nothing offered logs
  is not listed.
- **PAT-95** (Z3) — the chips are no longer a fixed five: WHEN an area has no type to show
  in a place (PAT-03) or only types put away THEN it has no chip. Today: Elenco «Cibo ·
  Corpo»; Piano and Andamento «Tutto · Cibo · Corpo · Mente»; Soldi none. Kit: `AreaFilter`
  ✓ (a chip per link given; `features/area-chips.ts` reads the registry).
- **PAT-42** (Z3) — adds (his W-08, W-21): every list of the Elenco reads its keys from its
  type's `list.sort`; every type has **uso**, every judged type **voto** (ingrediente,
  pasto, esercizio; a scheda and a percorso have no voto to sort by). WHEN he taps the key
  that is on THEN its way turns round, and the tile says the way (↓ from the highest, ↑ from
  the lowest; a name ↑ from A). Whatever the way, a row with no value for the key is last.
  Kit ✓ `SortChips` (`way`).
- **PAT-43** (Z3) — adds (his W-07, W-21): the Elenco is always an area's; **«Tutto» is
  gone** — `/oggi/elenco` opens the area he last had open, else Cibo. Every list has one
  head: the kit's `ListHead` (search, «+» beside it) and the sort band under it; WHEN a type
  is not made in place yet (esercizio, scheda, percorso) THEN «+» is the same tile and opens
  where it is made. A list whose type or kind is put away is not offered (Dispensa).
- **orca/objects.md** — Status of OBJ-04, OBJ-16, OBJ-17, OBJ-18, OBJ-19, OBJ-20, OBJ-21,
  OBJ-33, OBJ-34 gains «· put away (Q-85 (a))»; OBJ-35 and OBJ-36 (libro, progetto: only
  referred to by a put-away type) the same.
- **orca/actions.md** — the «filter» rows of the Elenco's types: «by uso, voto (where
  judged), nome and the type's numbers, each both ways» (W-21).

## REMOVED

- Nothing in the spec. In code: the routes `/oggi/andamento/qualita`, `/andamento/[tracker]`;
  the Elenco's index of every catalog (`Library`'s `Index`, `shelfLines`), whose address now
  redirects.
