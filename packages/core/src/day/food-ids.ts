/** core/day/food-ids.ts — the foods and marche a day's meals and assunzioni were made of. Pure. */
import { isEaten } from "../kinds";
import type { Day } from "./timeline";

/** Their ids, for their estimates and their water; a brand's own too (PAT-17, R-312). */
export function foodIds(day: Pick<Day, "timed" | "untimed">): string[] {
  return [...day.timed, ...day.untimed]
    .filter((i) => isEaten(i.kind.key))
    .flatMap((i) =>
      i.lines.flatMap((l) => [l.itemId, l.productId].filter((x): x is string => !!x)),
    );
}
