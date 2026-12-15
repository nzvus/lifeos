/**
 * core/verbs/property.ts — what the verbs' property tests share (PAT-24, floors.md 5): a seeded
 * generator, so the random inputs are the same on every run, and the owner's tables as they are.
 * Only tests import it.
 */
import { eq, getTableColumns } from "drizzle-orm";
import { OWNED_TABLES } from "../account/export";
import type { Db } from "../db/db";
import type { Owner } from "../identity/owner";

/** A seeded generator (mulberry32): the same random inputs on every run. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = <T>(xs: readonly T[]) => xs[int(0, xs.length - 1)]!;
  /** A short word, empty and accented ones among them. */
  const word = () => pick(["a", "b", "rack", "x y", "Èé", "", "0"]) + int(0, 9);
  return { next, int, pick, word };
}
export type Seeded = ReturnType<typeof seeded>;

/** A uuid that names nothing (a stranger's id, a row gone). */
export const strayId = (r: Seeded) =>
  `00000000-0000-4000-8000-${String(r.int(0, 999_999_999)).padStart(12, "0")}`;

/** Every row of the owner in every table of his export (`OWNED_TABLES`), sorted: «the tables as they were». */
export async function ownerTables(db: Db, o: Owner) {
  const out: Record<string, string[]> = {};
  for (const [name, t] of Object.entries(OWNED_TABLES)) {
    const userId = getTableColumns(t).userId!;
    const rows = await db.select().from(t).where(eq(userId, o.id));
    out[name] = rows.map((x) => JSON.stringify(x)).sort();
  }
  return out;
}
