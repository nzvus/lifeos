/** One vitamin, mineral or composto of `NutrientsData.micros` (VIS-50): the page judges it, the kit draws it. */
import type { State } from "./format";
import type { HeatZone } from "./nutrient-rows";

export type MicroItem = {
  /** Its field («vitD»): its «cos'è» (Q-304 (a)), and changed in place where a save is given (his §224). */
  key?: string;
  name: string;
  v: number;
  /** What the planned still bring (FD-34): drawn hatched over `v`, judged with it (W-142). */
  planned?: number;
  /** Less is better (caffeine, taurina: FD-65): drawn as a limit, as sale is (W-143). */
  limit?: boolean;
  t: number | null;
  unit: string;
  state?: State;
  zones?: HeatZone[];
  /** Where its number comes from («CREA», «tuo»). */
  origin?: string;
  /** Some lines lack it: a floor, «≥», judged only once met (Q-283 (a)). */
  atLeast?: boolean;
  /** The week's mean up to the day, drawn as a tick, and its days; `byMean`: judged on it, not on the day. */
  mean?: number;
  meanDays?: number;
  byMean?: boolean;
  /** One more sentence of its own, said on its tap («2 unità alcoliche»). */
  says?: string;
  /** Not stored on a food's own box: drawn «—», typed in place like any other (R-311, W-165, W-171). */
  unknown?: boolean;
};
