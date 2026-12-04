-- Data repair FD-95, PAT-111 (change 2026-12-03-one-collection; his «Yc anche per 293» and
-- «Yc» on Q-297 (a), Q-298 (a), 4 Dec; counts on his 30 Nov export in proposal §14). Data only,
-- no schema change; idempotent: a second run finds nothing to do.
--
-- 1. Cooked is a state of the cibo, never a marca (FD-95, Q-294 (a), Q-297 (a)). A live marca
--    named «Cotto», «Cotta», «Cotti» or «Cotte» under a cibo gives the cibo its numbers as
--    «cooked.<field>», each with its own source and confidence (a value the cibo already has
--    under that name is kept). The marca's price per 100 g («cents») is not copied: a cooked
--    price comes from the cibo's cooked/raw weight ratio (FD-95). A riga that used it gets
--    «cooked» = 1 among its own numbers (its kcal and macros were already kept at logging,
--    ADR-0007, so nothing it shows changes) and loses the marca and its confezione. The marca
--    and its confezioni are then marked deleted (kept, never erased: ADR-0003).
-- 2. A riga with a marca and no confezione gets one only when nothing is guessed (Q-293 (a),
--    Q-298 (a)): the marca's only live confezione, else the only one of its confezioni any riga
--    ever used. Two used confezioni (his «gnocchi» 24, «gnocchetti» 22) leave the riga as it is.
DROP TABLE IF EXISTS "_cooked";
--> statement-breakpoint
CREATE TEMP TABLE "_cooked" AS
SELECT p."id", p."user_id", p."parent_id" AS "food_id"
FROM "catalog_items" p
JOIN "catalog_items" f ON f."id" = p."parent_id" AND f."user_id" = p."user_id"
WHERE p."catalog" = 'product' AND p."deleted_at" IS NULL
  AND lower(btrim(p."name")) IN ('cotto', 'cotta', 'cotti', 'cotte')
  AND f."catalog" = 'food';
--> statement-breakpoint
INSERT INTO "catalog_values" ("user_id", "item_id", "field", "num", "unit", "source", "confidence")
SELECT v."user_id", c."food_id", 'cooked.' || v."field", v."num", v."unit", v."source", v."confidence"
FROM "catalog_values" v
JOIN "_cooked" c ON c."id" = v."item_id" AND c."user_id" = v."user_id"
WHERE v."num" IS NOT NULL AND v."field" <> 'cents'
ON CONFLICT ("item_id", "field") DO NOTHING;
--> statement-breakpoint
INSERT INTO "entry_line_values" ("user_id", "line_id", "field", "num")
SELECT l."user_id", l."id", 'cooked', 1
FROM "entry_lines" l
JOIN "_cooked" c ON c."id" = l."product_id" AND c."user_id" = l."user_id"
ON CONFLICT ("line_id", "field") DO NOTHING;
--> statement-breakpoint
UPDATE "entry_lines" l SET "product_id" = NULL, "format_id" = NULL
FROM "_cooked" c
WHERE c."id" = l."product_id" AND c."user_id" = l."user_id";
--> statement-breakpoint
UPDATE "catalog_items" i SET "deleted_at" = now(), "updated_at" = now()
FROM "_cooked" c
WHERE i."user_id" = c."user_id" AND (i."id" = c."id" OR i."parent_id" = c."id")
  AND i."deleted_at" IS NULL;
--> statement-breakpoint
DROP TABLE "_cooked";
--> statement-breakpoint
WITH live AS (
  SELECT f."id", f."user_id", f."parent_id" AS "product_id"
  FROM "catalog_items" f
  JOIN "catalog_items" p ON p."id" = f."parent_id" AND p."user_id" = f."user_id"
  WHERE f."catalog" = 'format' AND f."deleted_at" IS NULL
    AND p."catalog" = 'product' AND p."deleted_at" IS NULL
),
only_live AS (
  SELECT "product_id", "user_id", min("id"::text)::uuid AS "format_id"
  FROM live GROUP BY "product_id", "user_id" HAVING count(*) = 1
),
only_used AS (
  SELECT live."product_id", live."user_id", min(live."id"::text)::uuid AS "format_id"
  FROM live
  WHERE EXISTS (
    SELECT 1 FROM "entry_lines" u
    WHERE u."format_id" = live."id" AND u."user_id" = live."user_id"
  )
  GROUP BY live."product_id", live."user_id" HAVING count(*) = 1
),
pick AS (
  SELECT * FROM only_live
  UNION ALL
  SELECT u.* FROM only_used u
  WHERE NOT EXISTS (
    SELECT 1 FROM only_live o WHERE o."product_id" = u."product_id" AND o."user_id" = u."user_id"
  )
)
UPDATE "entry_lines" l SET "format_id" = pick."format_id"
FROM pick
WHERE l."product_id" = pick."product_id" AND l."user_id" = pick."user_id"
  AND l."format_id" IS NULL;
