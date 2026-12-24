/**
 * core/account/prefs.ts — one key of `settings.prefs` set, the others left as they are; the
 * person's row made on the first save. A verb through the door (PAT-24).
 */
import { sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { settings } from "../db/schema";
import type { Owner } from "../identity/owner";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";

/** Sets one key of the prefs, inside a verb that owns the Writer. */
export async function putPref(w: Writer, key: string, value: unknown): Promise<void> {
  await w.put(
    settings,
    { prefs: { [key]: value } },
    {
      prefs: sql`jsonb_set(coalesce(${settings.prefs}, '{}'::jsonb), ${"{" + key + "}"}::text[], ${JSON.stringify(value)}::jsonb)`,
    },
  );
}

export const savePrefVerb = defineVerb({
  name: "savePref",
  input: z.object({ key: z.string(), value: z.unknown() }),
  write: (w, { key, value }) => putPref(w, key, value),
});

export async function savePref(
  db: Db,
  owner: Owner,
  key: string,
  value: unknown,
): Promise<void> {
  await call(db, owner, savePrefVerb, { key, value });
}
