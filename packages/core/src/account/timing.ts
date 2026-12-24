/**
 * core/account/timing.ts — the two timing settings (reframe §11, his 20 Nov): the slack that
 * still counts as «adesso», and what a past planned becomes. Kept in `settings.prefs.timing`,
 * so they need no column; read with defaults (`timingOf`).
 */
import type { Db } from "../db/db";
import { settings } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { timingOf, type Timing } from "../entries/timing";
import * as z from "zod";
import { call, defineVerb } from "../verbs/door";
import { putPref } from "./prefs";

export async function readTiming(db: Db, owner: Owner): Promise<Timing> {
  const [row] = await db
    .select({ prefs: settings.prefs })
    .from(settings)
    .where(ownedBy(settings, owner));
  return timingOf(row?.prefs);
}

/** Sets both, leaving the other prefs as they are; values out of range fall back to defaults. */
export const saveTimingVerb = defineVerb({
  name: "saveTiming",
  input: z.unknown(),
  write: async (w, t) => {
    const clean = timingOf({ timing: t });
    await putPref(w, "timing", clean);
    return clean;
  },
});

export function saveTiming(db: Db, owner: Owner, t: Timing): Promise<Timing> {
  return call(db, owner, saveTimingVerb, t);
}
