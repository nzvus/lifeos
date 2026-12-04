# Delta — 2026-12-04-food-data

## MODIFIED
- **MOD-20** (model.md; Z4, attributes of Ingrediente, Marca, Formato, Pasto salvato) the life of
  a catalog object gains a state that is never stored: «…archivia · ripristina · elimina (only if
  unused, else archive). Archived = out of pickers, kept in history. **Disusato** = computed on
  read, nothing written: WHEN a thing was never used and was made ≥ 30 days ago, or was used ≤ 2
  times and not in the last 60 days, THEN it is disusato — unless it is an ingredient of a live
  pasto salvato or one of his preferiti; logged once more, it is no longer. The thresholds are
  one constant (`core/catalog/disused.ts`).» [W-63, Q-300 (a), W-65]
- **PAT-110** (patterns.md §4; Z3) the band's filters: «…the filters first, a thin line, then the
  sort keys…» gains: «A filter can set its rows **apart**: WHEN it is off THEN its rows are out
  of the list unless the search matches their name; WHEN it is on THEN only they are shown.
  «Disusati» is the one today (MOD-20), drawn last of the filters and only where a list has
  one.» [Q-300 (a)]

## ADDED
- product.md §3, a word: | a thing he hardly uses, hidden but not archived | **disusato** |
  «una cosa che non usi quasi mai» | nascosto, vecchio | [Q-300 (a), his «300 a» 4 Dec]
