/**
 * The week's boxes (`presentWeek`) with each day kept by its own inputs (DT-63, change
 * 2026-12-13-send-changed task 5c): a write to today computes today's box alone, the six days
 * before are given from memory. Each day's `presentDay` reads nothing and takes no clock (P1 of
 * kept.ts, its imports searched with `closure.py`); the 7 days' means are drawn after, on
 * copies (`withMeans`), so a kept day is never changed.
 */
import type { Db } from "@/core/db/db";
import { kept } from "@/core/db/kept";
import type { IsoDate } from "@/core/engines/time";
import type { Owner } from "@/core/identity/owner";
import { weightOn, withMeans, type Present, type WeekIn } from "./day-score";
import { presentDay } from "./nutrients";

export async function keptWeek(
  db: Db,
  owner: Owner,
  p: WeekIn,
): Promise<Map<IsoDate, Present>> {
  const each = await Promise.all(
    p.days.map((d) => {
      const at = {
        d,
        targets: p.targets.get(d.day) ?? null,
        estimates: p.estimates,
        micros: p.micros,
        kg: weightOn(p.weighings, d.day),
      };
      return kept(db, owner, "presentDay", at, async () =>
        presentDay(at.d, at.targets, at.estimates, at.micros, at.kg),
      );
    }),
  );
  const out = new Map<IsoDate, Present>();
  p.days.forEach((d, i) => {
    const x = each[i];
    if (x) out.set(d.day, x);
  });
  return withMeans(out);
}
