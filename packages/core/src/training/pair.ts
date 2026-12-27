/**
 * A set done a side at a time on the database (TR-13): its two rows, sx then dx at
 * consecutive positions — found, and reached together. Read by `write.ts` and `side.ts`.
 */
import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "../db/db";
import { trainingSets } from "../db/schema";
import { isPair } from "../engines/training/sides";
import { ownedBy, type Owner } from "../identity/owner";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Is the row at `position` the sx of a pair (TR-13)? Then its dx is the next row, `dx` its id. The
 * rows are held to the end of the write. False: the set the
 * screen knows by its `id` is not the one there; another took its place since. */
export async function hasTwin(
  db: Db | Tx,
  owner: Owner,
  entryId: string,
  position: number,
  id?: string,
) {
  const rows = await db
    .select({
      id: trainingSets.id,
      position: trainingSets.position,
      side: trainingSets.side,
      warmup: trainingSets.warmup,
      reps: trainingSets.reps,
      durationS: trainingSets.durationS,
    })
    .from(trainingSets)
    .where(
      and(
        ownedBy(trainingSets, owner),
        eq(trainingSets.entryId, entryId),
        inArray(trainingSets.position, [position, position + 1]),
      ),
    )
    .for("update");
  const a = rows.find((r) => r.position === position);
  const b = rows.find((r) => r.position === position + 1);
  if (id !== undefined && a?.id !== id) return false;
  // a pair, as it reads: what both sides reached (`pairSides`)
  const low = (x: number | null, y: number | null) =>
    x !== null && y !== null ? Math.min(x, y) : (x ?? y);
  return !!a && !!b && isPair(a, b)
    ? { dx: b.id, reps: low(a.reps, b.reps), durationS: low(a.durationS, b.durationS) }
    : null;
}
export const at2 = (entryId: string, position: number, twin: boolean) =>
  and(
    eq(trainingSets.entryId, entryId),
    twin
      ? inArray(trainingSets.position, [position, position + 1])
      : eq(trainingSets.position, position),
  );
