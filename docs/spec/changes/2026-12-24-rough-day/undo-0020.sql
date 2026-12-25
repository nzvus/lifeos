-- The undo of drizzle/0020_day_rough.sql (BD-46), by hand, on the user's word only. Nothing runs it.
-- Tried on a local copy of the export of 20 Dec 2026, with a `day_rough` row and with none.
--
-- 1. First the code that writes the word leaves production (`git revert` of the merge, deployed):
--    after this file a range is refused by the check, and the app says «Non è stato salvato».
-- 2. Then the rows. While one `day_rough` row is there step 3 fails whole and changes nothing. What
--    becomes of them is the user's to say, with a dump taken first:
--      see them    SELECT * FROM decisions WHERE kind = 'day_rough' ORDER BY user_id, day;
--      exported    the dump and the app's own export (Impostazioni) both hold them: keep that file
--      deleted     DELETE FROM decisions WHERE kind = 'day_rough';
-- 3. The check as 0000 made it, and 0020 out of the migrations' list, so it can be run again later.
BEGIN;
ALTER TABLE "decisions" DROP CONSTRAINT "decisions_kind_ck";
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_kind_ck" CHECK ("decisions"."kind" in ('day_closed', 'week_targets', 'day_targets', 'cycle_override', 'cycle_skip', 'habit_excused'));
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "created_at" = 1798117061212;
COMMIT;
