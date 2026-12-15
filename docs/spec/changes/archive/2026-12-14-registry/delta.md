# Delta — 2026-12-14-registry

## MODIFIED

- **MOD-01** (model.md; Z2, no ORCA cell): the code line «(code: a `Kind`, a `CatalogType`, a `Kind` with `child`, a
  `Signal` in `core/kinds/signals.ts`)» becomes «(code: one `Type` in `core/kinds/types.ts`, `form`
  its discriminant; `Kind`, `CatalogType` and `Signal` are read from it until their callers move)».
  Adds two declared slots, declared here and stored by step 8's one migration (Q-539 (a)): a type's `variants` (what a variant may
  override) and a field's `band` (its value read as low · high, with its source and confidence,
  MOD-12). WHEN a type is declared THEN it is declared once, in that shape.
- **MOD-02** (model.md; Z2, no ORCA cell): «Today» — the 115 compares of 14 Dec (`condense.py`) go to 0 by four
  rules: a trait is a declared property; a type's entries for an engine are a signal's or a score's
  declared parts (MOD-65); one type's own code is a map typed by the registry's keys in its
  specialisation folder (PAT-04's form); the intake flag's own field leaves with FD-64.
  WHEN a compare with a type key is written outside `core/kinds` THEN `check.py` fails, unless its file's row
  in `scripts/type-keys-left.tsv` holds it: a named list with reasons that only shrinks (Q-543 (a), 15 Dec).
