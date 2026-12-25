/**
 * features/progress/period.ts — Progress's «Il periodo» (V-06, first part):
 * the same Nutrients as Today's day, averaged over the days of a range that
 * have something eaten (an empty day is not a day of eating nothing), and
 * one row per day: its kcal against its target. A day said roughly (BD-46)
 * counts its range's middle in the kcal, and says so with «≈». Pure: the page gives each
 * day's Nutrients as Today computes them.
 */
import { F, type NutrientsData } from "@lifeos/kit";
import { mean, meanOrNull } from "@lifeos/core/engines/stats";
import { addDays } from "@lifeos/core/engines/time";
import { roughEaten, type RoughDay } from "@lifeos/core/engines/body";

type PeriodDay = {
  day: string;
  nutrients: NutrientsData | null;
  /** The day said roughly (BD-46). */
  rough?: RoughDay | undefined;
};
type PeriodRow = {
  day: string;
  /** What was eaten; of a day said roughly, its range's middle. */
  kcal: number | null;
  /** The range said, never under the log. */
  said?: { low: number; high: number };
  t: number | null;
  protein: number | null;
};

const avg = (xs: readonly number[]) => meanOrNull(xs) ?? 0;
const avgOrNull = (xs: readonly (number | null | undefined)[]) => {
  const ok = xs.filter((x): x is number => typeof x === "number");
  return meanOrNull(ok);
};

/** Logged = some kcal eaten. */
const logged = (d: PeriodDay): d is PeriodDay & { nutrients: NutrientsData } =>
  (d.nutrients?.kcal?.v ?? 0) > 0;

export function period(days: readonly PeriodDay[]): {
  nutrients: NutrientsData | null;
  logged: number;
  rows: PeriodRow[];
} {
  const rows: PeriodRow[] = days.map((d) => ({
    day: d.day,
    ...(d.rough
      ? eatenOf(d.rough, d.nutrients?.kcal?.v ?? 0)
      : { kcal: logged(d) ? d.nutrients.kcal!.v : null }),
    t: d.nutrients?.kcal?.t ?? null,
    protein: logged(d)
      ? (d.nutrients.macros.find((m) => m.key === "protein")?.v ?? 0)
      : null,
  }));
  // the kcal count each day said roughly by its middle; its grams were never said: the logged ones
  const ate = rows.filter((r) => r.kcal !== null);
  const drawn = days.flatMap((d) =>
    d.nutrients ? [{ ...d, nutrients: d.nutrients }] : [],
  );
  // none logged on any day: those said roughly alone
  const on = drawn.some(logged) ? drawn.filter(logged) : drawn.filter((d) => d.rough);
  if (on.length === 0) return { nutrients: null, logged: ate.length, rows };
  const nutrients = meanNutrients(on.map((d) => d.nutrients));
  return {
    logged: ate.length,
    rows,
    nutrients: {
      ...nutrients,
      kcal: {
        v: avg(ate.map((r) => r.kcal!)),
        t: avgOrNull(ate.map((r) => r.t)),
        ...(rows.some((r) => r.said) ? { about: true } : {}),
      },
    },
  };
}

const eatenOf = (rough: RoughDay, eaten: number) => {
  const { low, high, kcal } = roughEaten(rough, eaten);
  return { kcal, said: { low, high } };
};

/**
 * A day's row in words: what was eaten over its target; a day said roughly, its range alone, with «≈»:
 * the target beside it leaves a narrow phone no room for the day's name.
 */
export function rowKcal({ kcal, said, t }: PeriodRow): string {
  if (kcal === null) return "—";
  if (said)
    return said.low === said.high
      ? F.approx(said.low, "kcal")
      : "≈\u00a0" + F.range(said.low, said.high, "kcal");
  return t ? F.n(kcal, 0) + " / " + F.num(t, "kcal") : F.num(kcal, "kcal");
}

/**
 * The days' Nutrients as one (the developer, 2026-10-25: «uguale in tutte le
 * pagine»): every number but the kcal averaged — each macro and each of its kinds,
 * each limit, each micro —, the zones and the words of the last day (the
 * targets the period ends with), the sources summed. So the period's panel
 * is Today's, read over days.
 */
function meanNutrients(all: readonly NutrientsData[]): Omit<NutrientsData, "kcal"> {
  const last = all.at(-1)!;
  const meanParts = (key: string) => {
    const sum = new Map<string, number>();
    for (const d of all)
      for (const [k, g] of Object.entries(
        d.macros.find((m) => m.key === key)?.parts ?? {},
      ))
        sum.set(k, (sum.get(k) ?? 0) + g);
    return sum.size
      ? Object.fromEntries([...sum].map(([k, g]) => [k, g / all.length]))
      : null;
  };
  const meanSources = (key: string) => {
    const sum = new Map<string, number>();
    for (const d of all)
      for (const [n, g] of d.macros.find((m) => m.key === key)?.sources ?? [])
        sum.set(n, (sum.get(n) ?? 0) + g);
    return [...sum]
      .map(([n, g]) => [n, g / all.length] as [string, number])
      .sort((a, b) => b[1] - a[1]);
  };
  const micros = last.micros
    ? (() => {
        const groups = last.micros!.groups.map((g) => ({
          ...g,
          items: g.items.map((it) => {
            const v = avg(
              all.map(
                (d) =>
                  d.micros?.groups.flatMap((x) => x.items).find((x) => x.name === it.name)
                    ?.v ?? 0,
              ),
            );
            const state = it.t ? F.reach(v, it.t) : undefined;
            return { ...it, v, ...(state ? { state } : {}) };
          }),
        }));
        const items = groups.flatMap((g) => g.items).filter((x) => x.t);
        return {
          summary:
            items.filter((x) => x.v >= x.t!).length +
            " su " +
            items.length +
            " coperti · media",
          groups,
        };
      })()
    : null;
  return {
    macros: last.macros.map((m) => {
      const parts = meanParts(m.key);
      const sources = meanSources(m.key);
      return {
        key: m.key,
        v: avg(all.map((d) => d.macros.find((x) => x.key === m.key)?.v ?? 0)),
        t: avgOrNull(all.map((d) => d.macros.find((x) => x.key === m.key)?.t)),
        ...(parts ? { parts } : {}),
        ...(sources.length ? { sources } : {}),
        ...(m.zones ? { zones: m.zones } : {}),
        ...(m.partZones ? { partZones: m.partZones } : {}),
      };
    }),
    ...(last.limits?.length
      ? {
          limits: last.limits.map((l) => ({
            key: l.key,
            ...(l.name ? { name: l.name } : {}),
            v: avg(all.map((d) => d.limits?.find((x) => x.key === l.key)?.v ?? 0)),
            t: avgOrNull(all.map((d) => d.limits?.find((x) => x.key === l.key)?.t)) ?? 0,
            ...(l.zones ? { zones: l.zones } : {}),
          })),
        }
      : {}),
    ...(micros ? { micros } : {}),
  };
}

type Weighing = { day: string; kg: number };

/**
 * The period's weight: the mean of the first and of the last seven days
 * that have a weighing (one scale reading swings by a kilo), and their
 * difference; null with fewer than two weighings.
 */
export function weightChange(
  ws: readonly Weighing[],
): { from: number; to: number; delta: number; n: number } | null {
  if (ws.length < 2) return null;
  const sorted = [...ws].sort((a, b) => (a.day < b.day ? -1 : 1));
  const head = sorted.filter((w) => w.day <= addDays(sorted[0]!.day, 6));
  const tail = sorted.filter((w) => w.day >= addDays(sorted.at(-1)!.day, -6));
  const from = mean(head.map((w) => w.kg));
  const to = mean(tail.map((w) => w.kg));
  return { from, to, delta: to - from, n: ws.length };
}

type TrainingDay = { sessions: number; workSets: number; minutes: number };

/** The period's training: sessions done, working sets (no warm-ups), minutes; per week. */
export function trainingOf(days: readonly TrainingDay[]): {
  sessions: number;
  workSets: number;
  minutes: number;
  perWeek: number;
} {
  const sum = (k: keyof TrainingDay) => days.reduce((a, d) => a + d[k], 0);
  const sessions = sum("sessions");
  return {
    sessions,
    workSets: sum("workSets"),
    minutes: sum("minutes"),
    perWeek: days.length === 0 ? 0 : (sessions * 7) / days.length,
  };
}

/**
 * The period box's pills (the Progress board): the sessions done, the
 * nights' mean sleep (warn under 7 h, the AASM/SRS adult minimum), the
 * weight from the first week's mean to the last's. Each only when known.
 */
export function periodPills(p: {
  sessions: number;
  nights: readonly { day: string; start: Date; end: Date }[];
  weight: { from: number; to: number } | null;
}): { t: string; state?: "warn"; of?: { fam: string } }[] {
  const hours = p.nights
    .map((n) => (n.end.getTime() - n.start.getTime()) / 3_600_000)
    .filter((h) => h > 0 && h < 16);
  const sleep = hours.length ? hours.reduce((a, h) => a + h, 0) / hours.length : null;
  return [
    ...(p.sessions > 0
      ? [
          {
            t: p.sessions === 1 ? "1 sessione" : p.sessions + " sessioni",
            of: { fam: "train" },
          },
        ]
      : []),
    ...(sleep !== null
      ? [
          {
            t: "sonno " + F.num(sleep, "h"),
            of: { fam: "sleep" },
            ...(sleep < 7 ? { state: "warn" as const } : {}),
          },
        ]
      : []),
    ...(p.weight
      ? [
          {
            t: "peso " + F.n(p.weight.from, 1) + " → " + F.n(p.weight.to, 1),
            of: { fam: "body" },
          },
        ]
      : []),
  ];
}
