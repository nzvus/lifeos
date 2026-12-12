# Delta — 2026-12-04-food-data

## MODIFIED
- **MOD-20** (model.md; Z4, attributes of Ingrediente, Marca, Formato, Pasto salvato) the life of
  a catalog object gains a state that is never stored: «…archivia · ripristina · elimina (only if
  unused, else archive). Archived = out of pickers, kept in history. **Disusato** = computed on
  read, nothing written: WHEN a thing was never used and was made ≥ 30 days ago, or was used ≤ 2
  times and not in the last 60 days, THEN it is disusato — unless it is an ingredient of a live
  pasto salvato or one of his preferiti; logged once more, it is no longer. The thresholds are
  one constant (`core/catalog/disused.ts`).» [W-63, Q-300 (a), W-65] **For every type of the
  Elenco** [W-78]: an esercizio's use is a done session with a work set of it, a scheda's a
  done session, a percorso's a tragitto; an esercizio of a scheda that is not itself disusata
  is kept, as a pasto's ingredient is.
- **PAT-110** (patterns.md §4; Z3) the band's filters: «…the sort keys first, a thin line, then the
  filters…» (Q-290 (a)) gains: «A filter can set its rows **apart**: WHEN it is off THEN its rows are out
  of the list unless the search matches their name; WHEN it is on THEN only they are shown.
  «Disusati» is the one today (MOD-20), drawn last of the filters and only where a list has
  one.» [Q-300 (a)]
- **PAT-111, where a line starts** (patterns.md §4; Z3; FD-03) gains: «WHEN a new riga is made —
  a cibo tapped in the add, a riga added to a voce, a pasto salvato logged, a pasto's new
  ingredient — and it names no marca, or a marca and no confezione, THEN it starts on the marca
  he used most (in the days uses count, then ever, then the first made) and on that marca's
  confezione by the same rule, with that confezione's own label and price in its snapshot
  (FD-01, FD-82, ADR-0007); what he named is kept. A cibo with no marca stays on itself.
  «Nessuna marca» is never where a line starts, only where he puts it.» [W-65, Q-302 (a)]
- **MOD-51** (model.md; Z4, «Di solito» of a cibo) gains: «A cibo's standard reads all its
  lines, whatever their marca: the marca is where a line starts, not another thing with its own
  habit.» [Q-302 (a): before, only its lines with no marca were read]

- **MOD-20** (Z2) gains its twin, never stored either: «**Preferito by use** = WHEN a thing is among
  the five of its type he logged on the most days of the last 28 (two days at least; level, the
  one used more ever) THEN it is one of his preferiti; the numbers are one constant
  (`core/catalog/disused.ts`). A thing is never both.» [W-78, Q-313 (a)]
- **MOD-20** (Z2) gains, for both: «The five numbers (how many preferiti a type has, over how many
  days; a thing never used is disusato after how many days; used at most how many times and
  not in how many days) are his to set in Impostazioni, kept in his settings; unset or out of
  range, each is its default (5 · 28 · 30 · 2 · 60). Changing one changes every list at once,
  the past too: nothing is stored on a thing.» [W-78 «I loro settaggi devono essere
  configurabili dalle impostazioni», Q-315 (a)]
- **PAT-110** (Z2) (the rows) gains: «A row says what the thing is in his use, taking no room: a
  preferito carries a star on its icon tile's free corner; a disusato's shut row is dimmed, its
  voto still in colour; each said in words to a screen reader (VIS-20).» [W-78, W-79,
  Q-314 (a)]

## ADDED
- product.md §3, a word: | a thing he hardly uses, hidden but not archived | **disusato** |
  «una cosa che non usi quasi mai» | nascosto, vecchio | [Q-300 (a), his «300 a» 4 Dec]
