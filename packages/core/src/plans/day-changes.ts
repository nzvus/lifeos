/**
 * core/plans/day-changes.ts — changing one day only (PL-32, PL-43; the day models' «Cambia la
 * giornata» went with them, PL-61):
 *   skip   a cycle's step skipped that day (`cycle_skip`, keyed by the
 *          cycle): E3 loses it or shifts it, by the cycle's rule.
 *   step   another step that day, or a rest (`cycle_override` `position`).
 *   time   one line of the step that day at another time (`cycle_override` `at`).
 * Each a verb through the door (PAT-24), so it is on the list of changes a device reads (DT-66)
 * and a device may run it.
 */
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { ownsItem } from "./items";
import type { Db } from "../db/db";
import { Stale } from "../db/whole";
import { decisions } from "../db/schema";
import { isoDay } from "../kinds/recurrence";
import { ownedBy, type Owner } from "../identity/owner";
import type { IsoDate } from "../engines/time";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";

/** A ciclo of his in the catalog (MOD-36), archived ones too (a past day may be changed). */
const ownsCycle = (w: Writer, id: string) => ownsItem(w.db, w.owner, id, "cycle");

const decided = (kind: "cycle_skip" | "cycle_override", day: string, cycleId: string) =>
  and(eq(decisions.kind, kind), eq(decisions.day, day), eq(decisions.key, cycleId))!;

export const setCycleSkipVerb = defineVerb({
  name: "setCycleSkip",
  input: z.object({ day: isoDay, cycleId: z.string(), skipped: z.boolean() }),
  write: async (w, { day, cycleId, skipped }) => {
    if (!(await ownsCycle(w, cycleId))) return false;
    if (skipped)
      await w.add(decisions, [{ kind: "cycle_skip", day, key: cycleId }], {
        orNothing: true,
      });
    else await w.drop(decisions, decided("cycle_skip", day, cycleId));
    return true;
  },
});

export function setCycleSkip(
  db: Db,
  owner: Owner,
  day: IsoDate,
  cycleId: string,
  skipped: boolean,
): Promise<boolean> {
  return call(db, owner, setCycleSkipVerb, { day, cycleId, skipped });
}

/**
 * A cycle's step changed by hand on one day (`cycle_override`, the board
 * Plan's «Passo del ciclo» and «Riposo»): a step's position, null for a
 * rest, undefined to give the day back to the cycle. The same row may hold the
 * day's time (`setCycleTime`): each is kept when the other changes.
 */
export const setCycleOverrideVerb = defineVerb({
  name: "setCycleOverride",
  input: z.object({
    day: isoDay,
    cycleId: z.string(),
    position: z.number().nullable().optional(),
  }),
  write: async (w, { day, cycleId, position }) => {
    if (!(await ownsCycle(w, cycleId))) return false;
    await mergeOverride(w, day, cycleId, (p) => {
      const { position: _old, ...rest } = p;
      return position === undefined ? rest : { ...rest, position };
    });
    return true;
  },
});

export function setCycleOverride(
  db: Db,
  owner: Owner,
  day: IsoDate,
  cycleId: string,
  position: number | null | undefined,
): Promise<boolean> {
  return call(db, owner, setCycleOverrideVerb, {
    day,
    cycleId,
    ...(position === undefined ? {} : { position }),
  });
}

/**
 * «Sposta questa volta» (PL-43, proposal §36): one line of the ciclo's step that day at `atMin`
 * (a minute of the logical day); a line «N min prima di» it moves with it, the step's other
 * lines stay. `line` is the line's blocco id, or "step" for a step that holds its routine
 * directly. null gives the line back its own time. Stored in the day's `cycle_override` row as
 * `at: { [line]: minute }`.
 */
export const setCycleTimeVerb = defineVerb({
  name: "setCycleTime",
  input: z.object({
    day: isoDay,
    cycleId: z.string(),
    line: z.string(),
    atMin: z.number().nullable(),
  }),
  write: async (w, { day, cycleId, line, atMin }) => {
    if (!(await ownsCycle(w, cycleId))) return false;
    if (atMin !== null && !(Number.isInteger(atMin) && atMin >= 0 && atMin < 48 * 60))
      return false;
    await mergeOverride(w, day, cycleId, (p) => {
      const { at: old, ...rest } = p;
      const at = { ...((old as Record<string, number> | undefined) ?? {}) };
      if (atMin === null) delete at[line];
      else at[line] = atMin;
      return Object.keys(at).length === 0 ? rest : { ...rest, at };
    });
    return true;
  },
});

export function setCycleTime(
  db: Db,
  owner: Owner,
  day: IsoDate,
  cycleId: string,
  line: string,
  atMin: number | null,
): Promise<boolean> {
  return call(db, owner, setCycleTimeVerb, { day, cycleId, line, atMin });
}

/**
 * Read the day's override row, held, change its payload, write it back; an empty one is removed.
 * One that is not there yet cannot be held: another command that adds it first is seen by its
 * key, and this one runs again on what that one wrote (W-287).
 */
async function mergeOverride(
  w: Writer,
  day: string,
  cycleId: string,
  change: (p: Record<string, unknown>) => Record<string, unknown>,
): Promise<void> {
  const where = decided("cycle_override", day, cycleId);
  const [row] = await w.db
    .select({ payload: decisions.payload })
    .from(decisions)
    .where(and(ownedBy(decisions, w.owner), where))
    .for("update");
  const payload = change({ ...((row?.payload as Record<string, unknown> | null) ?? {}) });
  const own = { kind: "cycle_override", day, key: cycleId, payload } as const;
  const none = Object.keys(payload).length === 0;
  // nothing there and nothing to say: one added meanwhile is another's
  if (!row && none) return;
  if (none) await w.drop(decisions, where);
  else if (row) await w.put(decisions, own, { payload });
  else if (!(await w.add(decisions, [own], { orNothing: true })).length)
    throw new Stale("the day's change of the ciclo");
}
