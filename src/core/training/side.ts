/**
 * One side of a serie done a side at a time, changed where it is (TR-13, PAT-13): a pair is
 * two rows, sx then dx, and each keeps its own count — its reps, or its seconds a tempo.
 */
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/db";
import { trainingSets } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { hasTwin } from "./pair";
import { liveEntry } from "./write";

/** Sets one side's count on its own row, the other side and the times untouched. False when
 * the serie at `position` is no pair of this owner's in a live esercizio, or the count is no
 * whole number of 1–999. */
export async function changeSide(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
  side: "left" | "right",
  count: number,
): Promise<boolean> {
  if (!Number.isInteger(count) || count < 1 || count > 999) return false;
  if (!(await liveEntry(db, owner, exerciseEntryId, "session_exercise"))) return false;
  const pair = await hasTwin(db, owner, exerciseEntryId, position);
  if (!pair) return false;
  const changed = await db
    .update(trainingSets)
    .set(pair.reps !== null ? { reps: count } : { durationS: count })
    .where(
      and(
        ownedBy(trainingSets, owner),
        eq(trainingSets.entryId, exerciseEntryId),
        eq(trainingSets.position, position + (side === "right" ? 1 : 0)),
      ),
    )
    .returning({ id: trainingSets.id });
  return changed.length > 0;
}
