/**
 * The day card's pieces beside the energy (W-47 task 4; round 6): the meals for the two bars,
 * the hours' lanes (sleep, session, caffè in body), and the small facts — sleep on its 24-hour
 * circle with his usual times (the 14 nights before, 25–75 %), creatine's fill, and, from the
 * card's old levels (Q-233 (a)), the goal and the cost as a number and its word.
 */
import { withoutKept } from "@lifeos/core/band/items";
import {
  F,
  heatLevel,
  type ProgressData,
  type TrendData,
  type DayLane,
  type WaterLane,
  type SmallFactData,
  tint,
} from "@lifeos/kit";
import type { Day, DayItem } from "@lifeos/core/day";
import { costTrend } from "./day-cost";
import { weightTrend } from "./weight-trend";
import { BED_OK_MG, caffeineLeft } from "@lifeos/core/food/compounds";
import {
  addDays,
  localParts,
  type DayClock,
  type IsoDate,
} from "@lifeos/core/engines/time";
import { roughEaten, type RoughDay } from "@lifeos/core/engines/body";
import { common } from "@/i18n/common";
import { dayNow } from "./burn";
import { dayEnergy, type EnergyMealIn } from "./day-energy";
import type { NutrientsData } from "@lifeos/kit";

/** The sleep the night needs, its low edge (TR sleep: 7 h). */
const NEED_H = 7;
const DAY = 1440;

/** Each meal of the day's foods (`dayByMeal`), with its moment, start and status. */
export function mealsOf(
  foods: NonNullable<NutrientsData["foods"]>,
  items: readonly DayItem[],
): EnergyMealIn[] {
  return foods.map((f) => {
    const i = items.find((x) => x.id === f.key);
    return {
      key: f.key,
      name: f.name,
      kcal: f.kcal,
      planned: i?.status === "planned",
      sub: i?.subcategory ?? null,
      start: i?.start ?? null,
      macros: f.macros,
    };
  });
}

const L = common.lanes;

/** The hours' lanes: sleep and session as spans, caffè in body as a level with its mark. */
export function lanesOf(a: {
  items: readonly DayItem[];
  minuteOf: (t: Date) => number;
  frame: { at: number; end: number };
  doses: readonly { at: Date; mg: number }[];
  /** The day's water by the hour (`waterHours`); none: no row. */
  water?: WaterLane | null;
  /** The caffeine line the night starts to suffer from (mg in body). */
  mark: number;
}): DayLane[] {
  const items = withoutKept(a.items);
  // by the kind's family (the registry, MOD-02), never its key
  const span = (family: string, fam: string) =>
    items
      .filter((i) => i.status === "done" && i.start && i.end && i.kind.family === family)
      .map((i) => ({
        from: Math.max(a.frame.at, a.minuteOf(i.start!)),
        to: Math.min(a.frame.end, a.minuteOf(i.end!)),
        fam,
      }))
      .filter((s) => s.to > s.from);
  const lanes: DayLane[] = [];
  const sleep = span("sleep", "sleep");
  if (sleep.length)
    lanes.push({ key: "sonno", name: L.sleep, glyph: { fam: "sleep" }, spans: sleep });
  const moto = span("train", "train");
  if (moto.length)
    lanes.push({ key: "moto", name: L.train, glyph: { fam: "train" }, spans: moto });
  if (a.doses.length) {
    const first = a.doses[0]!.at;
    const m0 = a.minuteOf(first);
    const pts: [number, number][] = [];
    for (let m = a.frame.at; m <= a.frame.end; m += 15)
      pts.push([m, caffeineLeft(a.doses, new Date(first.getTime() + (m - m0) * 60_000))]);
    lanes.push({
      key: "caffe",
      name: L.caffeine,
      glyph: { fam: "drink", kind: "coffee" },
      level: {
        pts,
        mark: a.mark,
        fam: "drink",
        says: {
          unit: "mg",
          now: "caffeina in circolo adesso",
          end: "caffeina in circolo a fine giornata",
          mark: "il limite per dormire bene",
        },
      },
    });
  }
  if (a.water)
    lanes.push({
      key: "acqua",
      name: L.water,
      glyph: { fam: "drink", sub: "water" },
      water: a.water,
    });
  return lanes;
}

/** The value at fraction `f` of the sorted values (nearest rank). */
function quantile(xs: number[], f: number): number {
  const v = [...xs].sort((x, y) => x - y);
  return v[Math.min(v.length - 1, Math.floor(f * (v.length - 1) + 0.5))]!;
}

/** Sleep shut (his Q-251 (a)): the hours of each of the 14 nights to the day, a gap where none,
 * the need's band (7–9 h) a thin line — the same chip as creatine, the goal and the cost. */
function nightsSpark(
  nights: readonly { day: IsoDate; start: Date; end: Date }[],
  date: IsoDate,
  tonight: number,
): TrendData {
  const days = Array.from({ length: 14 }, (_, k) => addDays(date, k - 13));
  const h = (x: { start: Date; end: Date }) =>
    (x.end.getTime() - x.start.getTime()) / 3_600_000;
  const values = days.map((d) => {
    if (d === date) return tonight;
    const x = nights.find((y) => y.day === d && h(y) >= 3);
    return x ? Math.round(h(x) * 100) / 100 : null;
  });
  return {
    days,
    lines: [
      {
        ...{ key: "ore", name: "ore", values, band: [NEED_H, NEED_H + 2] },
        sign: { unit: "h", name: common.facts.sleep, band: { by: "norm" } },
      },
    ],
    windows: [14],
    words: { window: "", chart: "" },
    glyph: { fam: "sleep" },
    head: {
      value: F.n(tonight, 1),
      unit: "h",
      ...(tonight >= NEED_H ? { tone: "good" as const } : { tone: "warn" as const }),
    },
  };
}

/** The small facts, in round 6's order: sleep, creatine, then the goal and the cost. */
export function smallFactsOf(a: {
  night: DayItem | null;
  /** His nights (bed, wake), the 14 before the day giving his usual times. */
  nights: readonly { day: IsoDate; start: Date; end: Date }[];
  date: IsoDate;
  /** Minute of the day on a 24-hour clock in his zone. */
  clockOf: (t: Date) => number;
  sleepAt: ProgressData | null;
  creatine: { level: number; at: ProgressData; trend?: TrendData } | null;
  goal: { v: string; w: string; trend?: TrendData | null } | null;
  cost: string | null;
  costTrend?: TrendData | null;
}): SmallFactData[] {
  const facts: SmallFactData[] = [];
  const n = a.night;
  if (n?.start && n.end && a.sleepAt) {
    const before = a.nights
      .filter(
        (x) => x.day < a.date && x.end.getTime() - x.start.getTime() >= 3 * 3_600_000,
      )
      .slice(-14);
    const beds = before.map((x) => a.clockOf(x.start));
    const wakes = before.map((x) => a.clockOf(x.end));
    const band = (xs: number[]): [number, number] | null =>
      xs.length >= 3 ? [quantile(xs, 0.25), quantile(xs, 0.75)] : null;
    // beds around midnight: an evening bed is before it, a small-hours one after
    const evening = (m: number) => (m < 12 * 60 ? m + DAY : m);
    const bedBand = band(beds.map(evening));
    const hours = (n.end.getTime() - n.start.getTime()) / 3_600_000;
    facts.push({
      key: "sonno",
      name: common.facts.sleep,
      draw: {
        kind: "dial",
        bed: a.clockOf(n.start),
        wake: a.clockOf(n.end),
        usualBed: bedBand ? [bedBand[0] % DAY, bedBand[1] % DAY] : null,
        usualWake: band(wakes),
        ok: hours >= NEED_H,
      },
      // its icon at the head as every fact; shut, the hours of its nights as the other facts'
      // chip, the times its word (his Q-251 (a))
      glyph: { fam: "sleep" },
      v: F.hm(Math.round(hours * 60)),
      w: F.time(a.clockOf(n.start)) + "–" + F.time(a.clockOf(n.end)),
      spark: nightsSpark(a.nights, a.date, hours),
      // grown: its words in the head (bed–wake, his usual), the nights' threads under (Q-250 (a))
      at: a.sleepAt,
    });
  }
  if (a.creatine)
    facts.push({
      key: "crea",
      name: common.facts.creatine,
      draw: { kind: "fill", level: a.creatine.level },
      glyph: { fam: "drink", kind: "supplement" },
      v: Math.round(a.creatine.level * 100) + " %",
      // shut as A (his §8): «no scorte · in aumento», the arrow and the chart's chip say it
      w: a.creatine.trend
        ? ""
        : a.creatine.at.say
          ? "scorte · " + a.creatine.at.say
          : "scorte",
      at: a.creatine.at,
      ...(a.creatine.trend ? { trend: a.creatine.trend } : {}),
    });
  // grown, the goal is the weight's trend with the waist, the cost its days (Q-241 (a))
  if (a.goal)
    facts.push({
      key: "goal",
      name: common.facts.weight,
      draw: { kind: "none" },
      glyph: { fam: "body", kind: "weight" },
      v: a.goal.v,
      w: a.goal.w,
      ...(a.goal.trend ? { trend: a.goal.trend } : {}),
    });
  if (a.cost)
    facts.push({
      key: "cost",
      name: common.facts.cost,
      draw: { kind: "none" },
      glyph: { fam: "money" },
      v: a.cost,
      // his §8: «non serve la parola costo», the € and the wallet say it
      w: "",
      ...(a.costTrend ? { trend: a.costTrend } : {}),
    });
  return facts;
}

/** Everything the day's card reads beyond its nutrients: the energy (bars and hours) and the facts. */
export function dayCardOf(a: {
  /** The day's nutrients split by meal (`dayByMeal`); null when the day has no food card. */
  byMeal: NutrientsData | null;
  items: readonly DayItem[];
  date: IsoDate;
  clock: DayClock;
  /** The day said roughly (BD-46): what was eaten is this, its log a part of it. */
  rough?: RoughDay | undefined;
  energy: Pick<
    Parameters<typeof dayEnergy>[0],
    "priced" | "now" | "planned" | "tune" | "targets" | "ahead"
  > & {
    doses: readonly { at: Date; mg: number }[];
  };
  /** The day's water over its frame (`waterHours`). */
  water?: (frame: { at: number; end: number }) => WaterLane | null;
  night: DayItem | null;
  nights: readonly { day: IsoDate; start: Date; end: Date }[];
  sleepAt: ProgressData | null;
  creatine: { level: number; at: ProgressData; trend?: TrendData } | null;
  /** The weight goal: its progress, the weigh-ins and the waist (grown: their trend, Q-241 (a)). */
  goal: {
    progress: { now: number; target: number };
    goal: { value: number | null; since: IsoDate; by: IsoDate | null };
    series: readonly { day: IsoDate; kg: number }[];
    waist: readonly { day: IsoDate; n: number }[];
  } | null;
  cost: string | null;
  /** The days loaded around this one: its cost's 14 days, grown (Q-241 (a)). */
  costDays: readonly Day[];
}) {
  const g = a.goal;
  const frameNow = dayNow(0, a.date, a.clock)!;
  const kc = a.byMeal?.kcal;
  const said = a.rough && roughEaten(a.rough, kc?.v ?? 0);
  const lv = kc?.zones?.length
    ? heatLevel(said?.kcal ?? kc.v + (kc.planned ?? 0) + (kc.others ?? 0), kc.zones)
    : null;
  const card = a.byMeal
    ? dayEnergy({
        ...a.energy,
        pasti: mealsOf(a.byMeal.foods ?? [], a.items),
        kcal: kc,
        ...(said ? { said } : {}),
        tone: tint(lv ? `heat-${lv}` : "ink"),
        frameNow,
        lanes: lanesOf({
          items: a.items,
          minuteOf: frameNow.minuteOf,
          frame: frameNow.frame,
          doses: a.energy.doses,
          water: a.water?.(frameNow.frame) ?? null,
          // the bedtime line: under it, sleep is left alone (EFSA, compounds dossier §4)
          mark: BED_OK_MG,
        }),
      })
    : null;
  const facts = smallFactsOf({
    night: a.night,
    nights: a.nights,
    date: a.date,
    clockOf: (t) => localParts(t, a.clock.timeZone).minute,
    sleepAt: a.sleepAt,
    creatine: a.creatine,
    goal: g
      ? {
          v: F.n(g.progress.now, 1) + " → " + F.num(g.progress.target, "kg"),
          // the date alone: «→» already says towards, and at 320 «entro il» cut it (2 Dec)
          w: g.goal.by ? F.date(g.goal.by) : "obiettivo",
          trend:
            weightTrend(
              g.series.filter((w) => w.day <= a.date),
              { value: g.goal.value!, since: g.goal.since, by: g.goal.by },
              a.date,
              g.waist.map((w) => ({ day: w.day, cm: w.n })),
            )?.trend ?? null,
        }
      : null,
    cost: a.cost,
    costTrend: a.costDays.length
      ? costTrend(
          a.costDays
            .filter((d) => d.day > addDays(a.date, -14))
            .map((d) => ({ day: d.day, items: [...d.timed, ...d.untimed] })),
          a.date,
        )
      : null,
  });
  return { card, facts };
}
