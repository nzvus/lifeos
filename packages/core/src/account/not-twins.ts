/**
 * core/account/not-twins.ts — the pairs he said are not duplicates («Sono
 * diversi», ADR-0060 slice f), kept in the settings' prefs so the review
 * list never asks again. A pair is its two ids sorted, joined by «|».
 */
import { eq, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { settings } from "../db/schema";
import type { Owner } from "../identity/owner";
import { call, defineVerb } from "../verbs/door";

export const pairKey = (a: string, b: string) => [a, b].sort().join("|");

/** The pairs from the prefs already read (`readClock`'s, no second read; PRD-31). */
export function notTwinsOf(prefs: unknown): Set<string> {
  const list = (prefs as Record<string, unknown> | null | undefined)?.["notTwins"];
  return new Set(
    Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [],
  );
}

export async function readNotTwins(db: Db, owner: Owner): Promise<Set<string>> {
  const [row] = await db
    .select({ prefs: settings.prefs })
    .from(settings)
    .where(eq(settings.userId, owner.id));
  return notTwinsOf(row?.prefs);
}

export const addNotTwinsVerb = defineVerb({
  name: "addNotTwins",
  input: z.object({ a: z.string(), b: z.string() }),
  write: async (w, { a, b }) => {
    const key = pairKey(a, b);
    const value = sql`jsonb_set(coalesce(${settings.prefs}, '{}'::jsonb), '{notTwins}', coalesce(${settings.prefs}->'notTwins', '[]'::jsonb) || ${JSON.stringify([key])}::jsonb)`;
    await w.put(settings, { prefs: { notTwins: [key] } }, { prefs: value });
  },
});

export async function addNotTwins(
  db: Db,
  owner: Owner,
  a: string,
  b: string,
): Promise<void> {
  await call(db, owner, addNotTwinsVerb, { a, b });
}
