/**
 * The day's card's data (his §264, inbox 24 Nov): the energy curve, the voto and the day's
 * andamenti as tiles, each opening where it is followed. The drawing is the kit's `DayHero`.
 */
import { F, type DayHeroData } from "@lifeos/kit";
import type { DayItem, FoodTargets } from "@/core/day";
import type { PricedDay } from "@/core/energy";
import type { DayClock, IsoDate } from "@/core/engines/time";
import type { CreatineState } from "@/core/food/creatine";
import { dayTotalText, type Tune } from "./burn";
import { dayCurve } from "./day-curve";

type Tone = "good" | "warn";

export function dayHero(p: {
  items: readonly DayItem[];
  date: IsoDate;
  clock: DayClock;
  score: { value: number | null } | null | undefined;
  targets: FoodTargets | null;
  nowMinute: number | null;
  priced: PricedDay | null;
  tune: Tune | null;
  night: DayItem | null;
  creatine: CreatineState | null;
}): Omit<DayHeroData, "macros"> {
  const curve = dayCurve(p.items, p.date, p.clock);
  const n = p.night;
  const nightH =
    n?.start && n.end ? (n.end.getTime() - n.start.getTime()) / 3_600_000 : null;
  const facts: NonNullable<DayHeroData["facts"]> = [
    ...(p.priced
      ? [
          {
            v: dayTotalText(p.priced, p.tune)
              .replace(/\s*±.*/, "")
              .replace(/\s*kcal$/, ""),
            w: "consumo, stima",
            href: "/oggi/andamento",
          },
        ]
      : []),
    ...(nightH !== null
      ? [
          {
            v: F.hm(Math.round(nightH * 60)),
            w: "sonno stanotte",
            tone: (nightH >= 7 ? "good" : "warn") as Tone,
            href: "/corpo/andamento/sonno",
          },
        ]
      : []),
    ...(p.creatine
      ? [
          {
            v: Math.round(p.creatine.stores * 100) + " %",
            w: "scorte di creatina",
            tone: (p.creatine.trend === "down" || p.creatine.trend === "empty"
              ? "warn"
              : "good") as Tone,
          },
        ]
      : []),
  ];
  const v = p.score?.value ?? null;
  return {
    title: "Il giorno",
    ...(v !== null
      ? { score: { value: v, word: F.judge(v).label, tone: F.judge(v).tone } }
      : {}),
    eaten: F.n(curve.eaten, 0),
    ...(p.targets?.kcal ? { target: F.n(p.targets.kcal, 0) } : {}),
    done: curve.done,
    planned: curve.planned,
    targetKcal: p.targets?.kcal ?? null,
    now: p.nowMinute,
    facts,
  };
}
