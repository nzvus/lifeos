-- Data repair W-240 (1), Q-628 (a) (study `docs/spec/changes/archive/2026-12-22-studies/stati.md`;
-- the user's «2a migrate», 22 Dec; FD-96, Q-449 (a)). Data only, no schema change; idempotent: a
-- second run finds nothing. Count on the export of 21 Dec: 48 rows on 9 foods.
--
-- 0014 wrote one USDA R6 row's «% kept» on some foods as their own factors
-- («stato.<key>.<micro>»). A food's own factor stands over the studies' median (`ownOver`,
-- core/food/states.ts), so on those foods the numbers of Q-449 (a) never applied. They go; the
-- foods then take the measured or the group's numbers.
-- Rows are matched by their field and source, never by count or by food: a factor typed by hand
-- has the source «typed» (core/food/edit.ts) and stays, as do «.off» and «.rs».
-- No row in «changes»: a device applies this same file to its own copy (device/migrate.ts).
-- Undo: the dump taken before the run, or the kept list of the rows put back.
DELETE FROM "catalog_values"
WHERE "field" ~ '^stato\.[A-Za-z]+\.(vitA|vitC|folate|b12|ca|fe|mg|k|na)$'
  AND "source" LIKE 'USDA R6 %';
