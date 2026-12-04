-- Data repair Q-331 (a), Q-332 (a), Q-329 (a) (change 2026-12-04-stato, proposal §18, §21; his
-- W-90 «le cose deprecate… vanno eliminate», his «yc» on Q-332 and «Your call per tutto» on
-- Q-329, 4 Dec). Data only, no schema change; idempotent: a second run finds nothing to do.
-- Counts on his 4 Dec export: proposal §21.
--
-- 1. FD-95 folded into the cottura stati (FD-96): each cibo's «cooked.<micro>» value was its raw
--    value × one USDA R6 row, named in its source with the % kept («… R6 3308 «POTATOES,BOILED
--    (PARED)DRAIN» 75%»). That % becomes the cibo's own factor for the cottura the row is
--    («stato.<key>.<micro>», source the R6 row): STEWED, BOILED, BLD → lessato; SAUTEED, STIR FRY
--    → inPadella; STEAMED → alVapore. 100 % is the gruppo's anyway: not written.
-- 2. Each riga logged «cooked» = 1 gets that cottura («stato.<key>» = 1) and, when its cibo has a
--    parte edibile, its share («stato.parteEdibile»), as FD-09 applied it when it was logged. Its
--    numbers are its own snapshot (ADR-0007): nothing it shows changes.
-- 3. «cooked» on the righe and every «cooked.*» and «cookedRatio» on the cibi go (Q-331 (a)).
-- 4. Q-329 (a): v1's tag «fibreTypes = resistant_starch» alone (raw potatoes, gnocchi) goes: the
--    resistant starch comes from the starch through «In frigo» (FD-96).
DROP TABLE IF EXISTS "_cottura";
--> statement-breakpoint
CREATE TEMP TABLE "_cottura" AS
SELECT DISTINCT ON (v."user_id", v."item_id")
  v."user_id", v."item_id",
  CASE
    WHEN v."source" ~ 'R6 [0-9]+ «[^»]*(STEWED|BOILED|BLD)' THEN 'lessato'
    WHEN v."source" ~ 'R6 [0-9]+ «[^»]*(SAUTEED|STIR FRY)' THEN 'inPadella'
    WHEN v."source" ~ 'R6 [0-9]+ «[^»]*STEAMED' THEN 'alVapore'
  END AS "key"
FROM "catalog_values" v
WHERE v."field" LIKE 'cooked.%' AND v."source" ~ 'R6 [0-9]+ «'
ORDER BY v."user_id", v."item_id", v."field";
--> statement-breakpoint
INSERT INTO "catalog_values" ("user_id", "item_id", "field", "num", "source", "confidence")
SELECT v."user_id", v."item_id",
  'stato.' || c."key" || '.' || substring(v."field" from 8),
  substring(v."source" from '» ([0-9.]+)%$')::numeric,
  'USDA ' || substring(v."source" from 'R6 [0-9]+ «[^»]*»'),
  v."confidence"
FROM "catalog_values" v
JOIN "_cottura" c ON c."user_id" = v."user_id" AND c."item_id" = v."item_id"
WHERE c."key" IS NOT NULL
  AND substring(v."field" from 8) IN ('vitA', 'vitC', 'folate', 'b12', 'ca', 'fe', 'mg', 'k', 'na')
  AND substring(v."source" from '» ([0-9.]+)%$')::numeric < 100
ON CONFLICT ("item_id", "field") DO NOTHING;
--> statement-breakpoint
INSERT INTO "entry_line_values" ("user_id", "line_id", "field", "num")
SELECT x."user_id", x."id", 'stato.' || c."key", 1
FROM "entry_line_values" lv
JOIN "entry_lines" x ON x."id" = lv."line_id" AND x."user_id" = lv."user_id"
JOIN "_cottura" c ON c."user_id" = x."user_id" AND c."item_id" = x."item_id"
WHERE lv."field" = 'cooked' AND lv."num" = 1 AND c."key" IS NOT NULL
ON CONFLICT ("line_id", "field") DO NOTHING;
--> statement-breakpoint
INSERT INTO "entry_line_values" ("user_id", "line_id", "field", "num")
SELECT x."user_id", x."id", 'stato.parteEdibile', coalesce(pe."num", fe."num")
FROM "entry_line_values" lv
JOIN "entry_lines" x ON x."id" = lv."line_id" AND x."user_id" = lv."user_id"
LEFT JOIN "catalog_values" pe ON pe."item_id" = x."product_id" AND pe."field" = 'edible'
LEFT JOIN "catalog_values" fe ON fe."item_id" = x."item_id" AND fe."field" = 'edible'
WHERE lv."field" = 'cooked' AND lv."num" = 1
  AND coalesce(pe."num", fe."num") > 0 AND coalesce(pe."num", fe."num") < 100
ON CONFLICT ("line_id", "field") DO NOTHING;
--> statement-breakpoint
-- a riga whose cibo had no R6 row named keeps its «cooked» (nothing lost; named in §21's count)
DELETE FROM "entry_line_values" lv
USING "entry_lines" x, "_cottura" c
WHERE lv."field" = 'cooked' AND x."id" = lv."line_id" AND x."user_id" = lv."user_id"
  AND c."user_id" = x."user_id" AND c."item_id" = x."item_id" AND c."key" IS NOT NULL;
--> statement-breakpoint
DELETE FROM "catalog_values" v
USING "_cottura" c
WHERE (v."field" LIKE 'cooked.%' OR v."field" = 'cookedRatio')
  AND c."user_id" = v."user_id" AND c."item_id" = v."item_id" AND c."key" IS NOT NULL;
--> statement-breakpoint
DELETE FROM "catalog_values"
WHERE "field" = 'fibreTypes' AND "text" = 'resistant_starch';
--> statement-breakpoint
DROP TABLE IF EXISTS "_cottura";
