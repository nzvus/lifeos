/**
 * One side of a set done a side at a time, changed where it is (TR-13, PAT-13): a pair is
 * two rows, sx then dx, and each keeps its own count — its reps, or its seconds a tempo.
 */
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/db";
import { trainingSets } from "../db/schema";
import * as z from "zod";
import type { Owner } from "../identity/owner";
import { call, defineVerb } from "../verbs/door";
import { lineId, ORDER, SAID, saidSince } from "./order";
import { hasTwin } from "./pair";
import { liveEntry } from "./write";

/** Sets one side's count on its own row, the other side and the times untouched. False when
 * the set at `position` is no pair of this owner's in a live exercise, or the count is no
 * whole number of 1–999. A verb through the door (PAT-24). */
export const changeSideVerb = defineVerb({
  name: "changeSide",
  input: z.object({
    exerciseEntryId: z.string(),
    position: z.number().int(),
    side: z.enum(["left", "right"]),
    count: z.number(),
    /** The set's own, when known (`hasTwin`). */
    id: z.string().optional(),
    order: z.string().regex(ORDER).optional(),
  }),
  write: async (w, { exerciseEntryId, position, side, count, id, order }) => {
    if (!Number.isInteger(count) || count < 1 || count > 999) return false;
    if (!(await liveEntry(w.db, w.owner, exerciseEntryId, "session_exercise")))
      return false;
    const pair = await hasTwin(w.db, w.owner, exerciseEntryId, position, id);
    if (!pair) return false;
    // the same phone said this side again since: that count stays
    if (id && (await saidSince(w, order, [id, pair.dx])) & SAID[side]) return true;
    const changed = await w.change(
      trainingSets,
      and(
        eq(trainingSets.entryId, exerciseEntryId),
        eq(trainingSets.position, position + (side === "right" ? 1 : 0)),
      )!,
      pair.reps !== null ? { reps: count } : { durationS: count },
    );
    return changed.length > 0;
  },
});

export function changeSide(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
  side: "left" | "right",
  count: number,
  id?: string,
  /** Its place in the phone's own order (`order.ts`). */
  order?: string,
): Promise<boolean> {
  const input = { exerciseEntryId, position, side, count, id, order };
  const line = lineId(order, SAID[side]);
  return call(db, owner, changeSideVerb, input, undefined, undefined, line);
}
