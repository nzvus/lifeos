/**
 * core/plans/entry-thing.ts — what a row of `entries` is of, in the statement that reads it (PL-44,
 * W-283): `thingOf` (`repeat-thing.ts`) in SQL, no read more. The outer row is named by hand (a
 * column in a subquery prints unqualified). The esercizi of a session in the Cestino are those that
 * went with it (`entries/trash.ts`: at the same instant).
 */
import { sql } from "drizzle-orm";
import { entries, entryValues } from "../db/schema";
import { RUN_OF } from "./repeat-thing";

export const thingId = sql<string | null>`(case
  when "entries"."item_id" is not null or "entries"."kind" <> 'session' then "entries"."item_id"
  else coalesce(
    (select v.text::uuid from ${entryValues} v
      where v.entry_id = "entries"."id" and v.user_id = "entries"."user_id"
        and v.field = ${RUN_OF} and v.text ~ '^[0-9a-fA-F-]{36}$'),
    (select case when count(distinct x.item_id) = 1 then (array_agg(x.item_id))[1] end
      from ${entries} x
      where x.parent_id = "entries"."id" and x.user_id = "entries"."user_id"
        and x.item_id is not null
        and x.deleted_at is not distinct from "entries"."deleted_at"))
  end)`;
