/**
 * A kind's row in the add: the voto its shut box shows on the day (Q-291 (a): sonno, peso),
 * the acqua's from the day's one acqua box (its glasses folded into it). Out of `day-page.tsx`
 * (check.py: ≤ 800 lines). Sent beside the add's things, joined on the phone (`withVoti`): the
 * things stay the same on every day, held across a move (DT-62, task 6). Pure.
 */
import { DOCK_WATER } from "@/core/account/dock-row";
import type { DayItem } from "@/core/day";
import { kindKey } from "@/core/things";
import type { DayVoti } from "@/features/add/day-bound";
import { sleepScore, waterOf, weighScore, type ScoreContext } from "@/features/day/score";

export function kindVoti(items: readonly DayItem[], sctx: ScoreContext): DayVoti {
  const voti: Record<string, NonNullable<DayVoti[string]>> = {};
  for (const i of items) {
    const sc = weighScore(i, items, sctx) ?? sleepScore(i, items, sctx);
    if (sc) voti[kindKey(i.kind.key)] = sc;
  }
  const water = waterOf(items, sctx).box.score;
  if (water) voti[kindKey(DOCK_WATER)] = water;
  return voti;
}
