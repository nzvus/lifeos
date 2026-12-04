-- Data repair Q-359 (a) (change 2026-12-04-gym; his «yc» 4 Dec, his answers on the machines'
-- page LIFEOS/review/2026-12-04/machines/, 4 Dec). Data only, no schema change; idempotent: a
-- second run finds nothing to do. By id: on any other account a no-op.
--
-- 1. Each esercizio he used gets its attrezzo («equipment», the registry's key, TR-02), its own
--    load step where it is not a dumbbell rack («loadStepKg»), and «sides» where it is one side
--    at a time (TR-13). His words: shoulder press a machine, step 5; the cable curl, pushdown,
--    overhead extension and lateral raise one cable station, step 5, the lateral raise one arm at
--    a time; the preacher curl a barbell with plates; the chest supported row two dumbbells; the
--    Smith a barbell, 2,5 the smallest plate; the Bulgarian two dumbbells; the calf raise on the
--    leg press machine. The rest: Claude's guesses on the page, which he did not correct.
--    Dumbbells keep no step of their own: the rack gives it (TR-02).
-- 2. Loads he named (ADR-0007: a serie keeps what was lifted, only the way it was typed is
--    fixed): the chest supported row's 3 serie of 29 May «17,5 totale» were one 17,5 kg dumbbell
--    in each hand → 35 per manubrio; the Bulgarian split squat's «8», «9 totale» were one
--    dumbbell's kg, two held → 16, 18 per manubrio (12 serie of 4 done sessioni, and 12 in 3
--    deleted plans, fixed alike). On his 4 Dec export: 15 serie done, 27 rows in all.
--    Q-362 (a) (his «yc» 4 Dec): the Incline db press's one serie «34 totale» of 4 Oct was a pair
--    of 17,5 (his rack has no 17) → 35.
-- 3. Q-361 (a) (his «yc» 4 Dec): his rack in `settings.prefs.rack`, kg each, as he said it: 2–10,
--    12,5, 14, 15, 17,5, 20, 22,5, 25, 27,5 (beyond, the step keeps the last gap). Only on the
--    account that owns his Incline db press, only where no rack is set.
INSERT INTO "catalog_values" ("user_id", "item_id", "field", "num", "text", "source")
SELECT i."user_id", i."id", v."field", v."num", v."text", 'typed'
FROM (VALUES
  ('67602ac5-605a-4bb7-b88d-0627f0c03e98'::uuid, 'equipment', NULL::numeric, 'bodyweight'),
  ('98097b77-154c-47b4-917a-c012d4c2eca2', 'equipment', NULL, 'machine'),
  ('98097b77-154c-47b4-917a-c012d4c2eca2', 'loadStepKg', 5, NULL),
  ('8af621db-ad46-4247-8f2c-8e631ecec710', 'equipment', NULL, 'machine'),
  ('8af621db-ad46-4247-8f2c-8e631ecec710', 'loadStepKg', 5, NULL),
  ('b9ee7ecd-ba5a-4d2d-910d-53a2eecc4ca8', 'equipment', NULL, 'cable'),
  ('b9ee7ecd-ba5a-4d2d-910d-53a2eecc4ca8', 'loadStepKg', 5, NULL),
  ('313462fa-300d-4715-afd2-4f43c2bf6c6d', 'equipment', NULL, 'machine'),
  ('313462fa-300d-4715-afd2-4f43c2bf6c6d', 'loadStepKg', 5, NULL),
  ('f9573d3a-2ff8-4913-b2c5-dc596e62fa90', 'equipment', NULL, 'cable'),
  ('f9573d3a-2ff8-4913-b2c5-dc596e62fa90', 'loadStepKg', 5, NULL),
  ('9e4c84f9-3220-418a-8024-c9527020250e', 'equipment', NULL, 'machine'),
  ('9e4c84f9-3220-418a-8024-c9527020250e', 'loadStepKg', 5, NULL),
  ('d301f9c4-ae6c-4de3-b95a-e49ef75eec71', 'equipment', NULL, 'cable'),
  ('d301f9c4-ae6c-4de3-b95a-e49ef75eec71', 'loadStepKg', 5, NULL),
  ('e48865ca-10b8-4f7f-b927-8758d32ff1ef', 'equipment', NULL, 'cable'),
  ('e48865ca-10b8-4f7f-b927-8758d32ff1ef', 'loadStepKg', 5, NULL),
  ('08707eac-95d8-44d1-88e1-c9bf71871e3e', 'equipment', NULL, 'dumbbell'),
  ('3d7ea9f8-30e1-44d8-ae20-1deb2fd4615d', 'equipment', NULL, 'machine'),
  ('3d7ea9f8-30e1-44d8-ae20-1deb2fd4615d', 'loadStepKg', 5, NULL),
  ('64976660-ac27-4394-9e2e-eec02d77fae0', 'equipment', NULL, 'barbell'),
  ('64976660-ac27-4394-9e2e-eec02d77fae0', 'loadStepKg', 2.5, NULL),
  ('9e8f295b-3a65-450c-8343-3ad2d9201708', 'equipment', NULL, 'cable'),
  ('9e8f295b-3a65-450c-8343-3ad2d9201708', 'loadStepKg', 5, NULL),
  ('c6e8a7eb-9dfa-4fd7-94c2-5b39c1a5fd3e', 'equipment', NULL, 'dumbbell'),
  ('617d38e6-bae0-49a2-a1ee-545e6fc7f197', 'equipment', NULL, 'cable'),
  ('617d38e6-bae0-49a2-a1ee-545e6fc7f197', 'loadStepKg', 5, NULL),
  ('617d38e6-bae0-49a2-a1ee-545e6fc7f197', 'sides', NULL, 'one_at_a_time'),
  ('9b92de7d-669a-4679-bd8b-097a915717c0', 'equipment', NULL, 'dumbbell'),
  ('c3568352-629f-479e-9a4e-5d00ffabac9f', 'equipment', NULL, 'machine'),
  ('c3568352-629f-479e-9a4e-5d00ffabac9f', 'loadStepKg', 10, NULL),
  ('4a853a4c-7636-4582-ab00-d8da809a1bf8', 'equipment', NULL, 'barbell'),
  ('4a853a4c-7636-4582-ab00-d8da809a1bf8', 'loadStepKg', 2.5, NULL),
  ('d1733e52-f83b-4b51-8b25-fa20b6fff41d', 'equipment', NULL, 'dumbbell'),
  ('d1733e52-f83b-4b51-8b25-fa20b6fff41d', 'loadStepKg', 2.5, NULL),
  ('a98696cb-e18b-4566-9f44-a77192db39d6', 'equipment', NULL, 'dumbbell'),
  ('a98696cb-e18b-4566-9f44-a77192db39d6', 'sides', NULL, 'one_at_a_time'),
  ('19d3f78b-b4da-466b-98d7-f63baa868cd5', 'equipment', NULL, 'machine'),
  ('19d3f78b-b4da-466b-98d7-f63baa868cd5', 'loadStepKg', 5, NULL),
  ('7568c9d0-2042-4620-a9a5-d199d30e02bd', 'equipment', NULL, 'machine'),
  ('7568c9d0-2042-4620-a9a5-d199d30e02bd', 'loadStepKg', 10, NULL),
  ('2875c18f-b657-494f-ac5c-932f965983c2', 'equipment', NULL, 'dumbbell')
) AS v("item_id", "field", "num", "text")
JOIN "catalog_items" i ON i."id" = v."item_id"
ON CONFLICT ("item_id", "field") DO UPDATE
SET "num" = EXCLUDED."num", "text" = EXCLUDED."text", "bool" = NULL, "ref_item_id" = NULL,
  "source" = EXCLUDED."source"
WHERE "catalog_values"."num" IS DISTINCT FROM EXCLUDED."num"
  OR "catalog_values"."text" IS DISTINCT FROM EXCLUDED."text";
--> statement-breakpoint
UPDATE "training_sets" s
SET "load_kg" = 35, "load_entry" = 'per_dumbbell'
FROM "entries" e
WHERE e."id" = s."entry_id" AND e."user_id" = s."user_id"
  AND e."item_id" = 'c6e8a7eb-9dfa-4fd7-94c2-5b39c1a5fd3e' AND e."day" = '2026-05-29'
  AND s."load_kg" = 17.5 AND s."load_entry" = 'total';
--> statement-breakpoint
UPDATE "training_sets" s
SET "load_kg" = s."load_kg" * 2, "load_entry" = 'per_dumbbell'
FROM "entries" e
WHERE e."id" = s."entry_id" AND e."user_id" = s."user_id"
  AND e."item_id" = 'a98696cb-e18b-4566-9f44-a77192db39d6'
  AND s."load_kg" IN (8, 9) AND s."load_entry" = 'total';
--> statement-breakpoint
UPDATE "training_sets" s
SET "load_kg" = 35
FROM "entries" e
WHERE e."id" = s."entry_id" AND e."user_id" = s."user_id"
  AND e."item_id" = '08707eac-95d8-44d1-88e1-c9bf71871e3e' AND e."day" = '2026-10-04'
  AND s."load_kg" = 34 AND s."load_entry" = 'total';
--> statement-breakpoint
UPDATE "settings" st
SET "prefs" = jsonb_set(coalesce(st."prefs", '{}'::jsonb), '{rack}',
  '[2, 3, 4, 5, 6, 7, 8, 9, 10, 12.5, 14, 15, 17.5, 20, 22.5, 25, 27.5]'::jsonb)
FROM "catalog_items" i
WHERE i."id" = '08707eac-95d8-44d1-88e1-c9bf71871e3e' AND st."user_id" = i."user_id"
  AND NOT (coalesce(st."prefs", '{}'::jsonb) ? 'rack');
