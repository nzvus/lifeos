/**
 * A kind's row in the add: the score its shut box shows on the day (Q-291 (a): sleep, weight),
 * the water's from the day's one water box (its glasses folded into it). Out of `day-page.tsx`
 * (check.py: ≤ 800 lines). Sent beside the add's things, joined on the phone (`withVoti`): the
 * things stay the same on every day, held across a move (DT-62, task 6). Pure.
 */
import { DOCK_WATER } from "@lifeos/core/account/dock-row";
import type { DayItem } from "@lifeos/core/day";
import { kindKey } from "@lifeos/core/things";
import type { DayScore } from "@/features/add/day-bound";
import { sleepScore, waterOf, weighScore, type ScoreContext } from "@/features/day/score";

export function kindScores(items: readonly DayItem[], sctx: ScoreContext): DayScore[] {
  const scores = new Map<string, DayScore[1]>();
  for (const i of items) {
    const sc = weighScore(i, items, sctx) ?? sleepScore(i, items, sctx);
    if (sc) scores.set(kindKey(i.kind.key), sc);
  }
  const water = waterOf(items, sctx).box.score;
  if (water) scores.set(kindKey(DOCK_WATER), water);
  return [...scores];
}
