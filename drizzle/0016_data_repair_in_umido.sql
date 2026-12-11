-- Data repair Q-451 (a) (change 2026-12-11-stati-2, «The build of the three answers»; his
-- «Q-451 a», 11 Dec; FD-96). Data only, no schema change; idempotent: a second run finds nothing.
-- Since Q-448 (a) «Lessato» means boiled and drained; what he cooked in its liquid and ate with it
-- is «In umido». Counts on his 10 Dec export: 39 righe (1), 3 presets (2);
-- `LIFEOS/review/2026-12-11/stati-2/build/q451-list.txt`, `q451-dry-run.txt`.
--
-- 1. A logged riga of a ragù or a porridge (the voce's pasto is named «Ragù…», «Purè e Ragù…»,
--    «Porridge…»), not in the Cestino, whose only stato besides the parte edibile is «Lessato»,
--    and whose cibo is not Patate or Gnocchi (boiled and drained apart): «stato.lessato» becomes
--    «stato.inUmido». Its macros are its snapshot: unchanged; its vitamins and minerals are read
--    from its cibo on each view with the new stato's factors.
-- 2. The same on those saved pasti's own righe (Q-410 (a)): a preset that is «Lessato» alone
--    becomes «In umido», so the next ragù is logged right.
-- Undo: the dump taken before the run; or the same two statements with the two keys swapped,
-- on the righe of `q451-list.txt`.
UPDATE "entry_line_values" v
SET "field" = 'stato.inUmido'
FROM "entry_lines" l
JOIN "entries" e ON e."id" = l."entry_id"
JOIN "catalog_items" p ON p."id" = e."item_id"
JOIN "catalog_items" c ON c."id" = l."item_id"
WHERE v."line_id" = l."id"
  AND v."field" = 'stato.lessato'
  AND e."deleted_at" IS NULL
  AND p."name" ~ '^(Ragù|Purè e Ragù|Porridge)'
  AND c."name" !~ '^(Patate|Gnocchi)'
  AND NOT EXISTS (
    SELECT 1 FROM "entry_line_values" o
    WHERE o."line_id" = v."line_id"
      AND o."field" ~ '^stato\.[A-Za-z]+$'
      AND o."field" NOT IN ('stato.lessato', 'stato.parteEdibile')
  );
--> statement-breakpoint
UPDATE "catalog_parts" r
SET "defaults" = jsonb_set(r."defaults", '{stati}', '["inUmido"]'::jsonb)
FROM "catalog_items" p, "catalog_items" c
WHERE p."id" = r."item_id"
  AND c."id" = r."part_item_id"
  AND r."defaults" -> 'stati' = '["lessato"]'::jsonb
  AND p."deleted_at" IS NULL
  AND p."name" ~ '^(Ragù|Purè e Ragù|Porridge)'
  AND c."name" !~ '^(Patate|Gnocchi)';
