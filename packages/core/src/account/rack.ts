/**
 * core/account/rack.ts — his gym's dumbbells (Q-361 (a), TR-02), kept in `settings.prefs.rack`
 * (kg each, sorted), so they need no column. Read with the day's clock (`readClock`): no read
 * added to a page. Unset: the usual rack's rule (`dumbbellStep`).
 */
import { parseRack, type Rack } from "../engines/training/equipment";
import type { Db } from "../db/db";
import type { Owner } from "../identity/owner";
import * as z from "zod";
import { call, defineVerb } from "../verbs/door";
import { putPref } from "./prefs";

/** His rack from `settings.prefs`, or null when unset or not a list of kg. */
export function rackOf(prefs: Record<string, unknown> | null | undefined): Rack | null {
  const r = prefs?.["rack"];
  if (!Array.isArray(r) || !r.every((x) => typeof x === "number")) return null;
  return parseRack(r.join(" "));
}

/** Sets the rack from what he typed; empty takes it out. False when the text is not a rack. */
export const saveRackVerb = defineVerb({
  name: "saveRack",
  input: z.string(),
  write: async (w, text) => {
    if (text.trim() === "") {
      await putPref(w, "rack", null);
      return true;
    }
    const rack = parseRack(text);
    if (!rack) return false;
    await putPref(w, "rack", rack);
    return true;
  },
});

export function saveRack(db: Db, owner: Owner, text: string): Promise<boolean> {
  return call(db, owner, saveRackVerb, text);
}
