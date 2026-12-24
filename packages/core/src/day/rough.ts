/**
 * core/day/rough.ts — a day not closed, said roughly (BD-46): its own `day_rough` decision
 * (MOD-44), one a day, with the range as it was shown when tapped (`engines/body/rough.ts`).
 * Never an entry, no macros; it counts only while the day is not closed, and a day closed and
 * opened again has it back.
 */
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/db";
import { decisions } from "../db/schema";
import { ROUGH_LEVELS, ROUGH_MAX_KCAL, type RoughDay } from "../engines/body/rough";
import type { IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { call, defineVerb } from "../verbs/door";

const kcal = z.number().int().min(0).max(ROUGH_MAX_KCAL);
export const roughInput = z
  .object({ level: z.enum(ROUGH_LEVELS).nullable(), low: kcal, high: kcal })
  .refine((r) => r.low <= r.high && r.high > 0);

type Row = { kind: string; day: IsoDate; payload: unknown };

/** The marks in force among a range's decisions: a closed day's is not. */
export function roughIn(rows: readonly Row[]): Map<IsoDate, RoughDay> {
  const closed = new Set(rows.filter((r) => r.kind === "day_closed").map((r) => r.day));
  return new Map(
    rows.flatMap((r) => {
      if (r.kind !== "day_rough" || closed.has(r.day)) return [];
      const said = roughInput.safeParse(r.payload);
      return said.success ? [[r.day, said.data] as const] : [];
    }),
  );
}

/** Says the day, says it anew, or takes it back (null). A verb through the door (PAT-24). */
export const setRoughVerb = defineVerb({
  name: "setRough",
  once: true, // one row: no transaction (Q-577 (a))
  input: z.object({ day: isoDay, rough: roughInput.nullable() }),
  write: async (w, { day, rough }) => {
    if (rough === null)
      await w.drop(
        decisions,
        and(eq(decisions.kind, "day_rough"), eq(decisions.day, day))!,
      );
    else
      await w.put(
        decisions,
        { kind: "day_rough", day, key: "", payload: rough },
        { payload: rough },
      );
  },
});

export async function setRough(
  db: Db,
  owner: Owner,
  day: IsoDate,
  rough: RoughDay | null,
): Promise<void> {
  await call(db, owner, setRoughVerb, { day, rough });
}
