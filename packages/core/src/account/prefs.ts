/**
 * core/account/prefs.ts — one key of `settings.prefs` set, the others left as they are; the
 * person's row made on the first save.
 */
import { sql } from "drizzle-orm";
import type { Db } from "../db/db";
import { settings } from "../db/schema";
import type { Owner } from "../identity/owner";

export async function savePref(
  db: Db,
  owner: Owner,
  key: string,
  value: unknown,
): Promise<void> {
  await db
    .insert(settings)
    .values({ userId: owner.id, prefs: { [key]: value } })
    .onConflictDoUpdate({
      target: settings.userId,
      set: {
        prefs: sql`jsonb_set(coalesce(${settings.prefs}, '{}'::jsonb), ${"{" + key + "}"}::text[], ${JSON.stringify(value)}::jsonb)`,
      },
    });
}
