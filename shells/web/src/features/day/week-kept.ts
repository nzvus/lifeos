/**
 * The week's boxes (`presentWeek`) with each day kept by its own inputs (DT-63, change
 * 2026-12-13-send-changed task 5c): a write to today computes today's box alone, the six days
 * before are given from memory. Each day's `presentDay` reads nothing and takes no clock (P1 of
 * kept.ts, its imports searched with `closure.py`); the 7 days' means are drawn after, on
 * copies (`withMeans`), so a kept day is never changed.
 */
import type { Db } from "@lifeos/core/db/db";
import { kept } from "@lifeos/core/db/kept";
import type { IsoDate } from "@lifeos/core/engines/time";
import type { Owner } from "@lifeos/core/identity/owner";
import {
  dayScoreOn,
  scoreInputs,
  weightOn,
  withMeans,
  type Present,
  type ScoresIn,
  type WeekIn,
} from "./day-score";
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
        rough: p.rough?.has(d.day) ?? false,
        alcoholLine: p.alcoholLine,
      };
      return kept(db, owner, "presentDay", at, async () =>
        presentDay(
          at.d,
          at.targets,
          at.estimates,
          at.micros,
          at.kg,
          at.rough,
          at.alcoholLine,
        ),
      );
    }),
  );
  const out = new Map<IsoDate, Present>();
  p.days.forEach((d, i) => {
    const x = each[i];
    if (x) out.set(d.day, x);
  });
  return withMeans(out, p.rough);
}

/**
 * Each day's score up to today (`dayScores`), each kept by its own inputs (task 5d): a day
 * gone takes no minute of now, so only today's is computed again, once a minute or after a
 * write to it. Its imports are `day-score.ts`'s, searched in 5b.
 */
export async function keptScores(db: Db, owner: Owner, p: ScoresIn) {
  const days = p.days.filter((d) => d.day <= p.today);
  const each = await Promise.all(
    days.map((d) => {
      const at = scoreInputs(d, p);
      return kept(db, owner, "dayScore", at, async () => dayScoreOn(at) ?? null);
    }),
  );
  const out = new Map<IsoDate, NonNullable<(typeof each)[number]>>();
  days.forEach((d, i) => {
    const s = each[i];
    if (s) out.set(d.day, s);
  });
  return out;
}
