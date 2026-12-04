/**
 * A kind's row in the add: the voto its shut box shows on the day (Q-291 (a): sonno, peso),
 * the acqua's from the day's one acqua box (its glasses folded into it). Out of `day-page.tsx`
 * (check.py: ≤ 800 lines). Pure.
 */
import { DOCK_WATER } from "@/core/account/dock-row";
import type { DayItem } from "@/core/day";
import { kindKey } from "@/core/things";
import type { AddThing } from "@/features/add/things-view";
import { sleepScore, waterOf, weighScore, type ScoreContext } from "@/features/day/score";

export function withKindVoti(
  things: readonly AddThing[],
  items: readonly DayItem[],
  sctx: ScoreContext,
): AddThing[] {
  const voti = new Map(
    items.flatMap((i) => {
      const sc = weighScore(i, items, sctx) ?? sleepScore(i, items, sctx);
      return sc ? [[kindKey(i.kind.key), sc] as const] : [];
    }),
  );
  const water = waterOf(items, sctx).box.score;
  if (water) voti.set(kindKey(DOCK_WATER), water);
  return things.map((t) =>
    voti.has(t.key) && !t.entry.score
      ? { ...t, entry: { ...t.entry, score: voti.get(t.key)! } }
      : t,
  );
}
