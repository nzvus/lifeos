/**
 * core/account/place.ts — the person's city (E11: «the home city»), for the
 * weather on Today: kept in `settings.prefs.place` (name and coordinates, as
 * the geocoder gave them), so it needs no column of its own.
 */
import { sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { settings } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { call, defineVerb } from "../verbs/door";

export type Place = { name: string; latitude: number; longitude: number };

const isPlace = (p: unknown): p is Place =>
  !!p &&
  typeof (p as Place).name === "string" &&
  typeof (p as Place).latitude === "number" &&
  typeof (p as Place).longitude === "number";

/** The city as his prefs hold it (`readClock`'s row: no read of its own, PRD-31). */
export function placeOf(prefs: unknown): Place | null {
  const p = ((prefs ?? {}) as Record<string, unknown>)["place"];
  return isPlace(p) ? p : null;
}

export async function readPlace(db: Db, owner: Owner): Promise<Place | null> {
  const [row] = await db
    .select({ prefs: settings.prefs })
    .from(settings)
    .where(ownedBy(settings, owner));
  return placeOf(row?.prefs);
}

/** Sets the city (null takes it out), leaving the other prefs as they are. */
export const savePlaceVerb = defineVerb({
  name: "savePlace",
  input: z
    .object({ name: z.string(), latitude: z.number(), longitude: z.number() })
    .nullable(),
  write: async (w, place) => {
    const value = place
      ? sql`jsonb_set(coalesce(${settings.prefs}, '{}'::jsonb), '{place}', ${JSON.stringify(place)}::jsonb)`
      : sql`coalesce(${settings.prefs}, '{}'::jsonb) - 'place'`;
    await w.put(settings, { prefs: place ? { place } : {} }, { prefs: value });
  },
});

export async function savePlace(
  db: Db,
  owner: Owner,
  place: Place | null,
): Promise<void> {
  await call(db, owner, savePlaceVerb, place);
}
