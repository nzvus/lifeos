/**
 * features/day/day-score.ts — the day's score (E7 `DAY`, dossiers/ranges.md
 * §5): the skyline behind «Il giorno» and the week strip's bars.
 *   dayTargets  the mean of each macro's and limit's zone score (a limit by
 *               its week's mean), the micros counting as one (their
 *               mean); null without food logged. A day still going is
 *               judged on what was eaten plus what is planned, and only for
 *               what goes over (§7)
 *   recovery    the night's score, 0–1
 *   habits      of what was planned (from a model, or folded into what was
 *               done), meals and drinks apart, the share done; a day still going counts only what
 *               is due by now
 * A day said roughly (BD-46) is judged on neither `dayTargets` nor the protein spread: its log
 * is not its food; its night and its habits still count, and it is in no other day's mean. It never
 * scores better than the same day closed whole on its log: the lower of the two, with its parts.
 * Built from the day box's data (`presentDay`), so the bars and the score
 * read the same numbers.
 */
import { hasField } from "@lifeos/core/kinds/traits";
import { criterionPart } from "@/i18n/judgements";
import type { BoxEntry, HeatZone, NutrientsData } from "@lifeos/kit";
import type { Day, DayItem, FoodTargets } from "@lifeos/core/day";
import { DAY, gradeOf, score, shareCut } from "@lifeos/core/engines/judgements";
import {
  floorKnown,
  levelAt,
  rangeScore,
  type MicroTarget,
} from "@lifeos/core/engines/targets";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import { lineTotals } from "@lifeos/core/food/totals";
import type { WeightBook } from "@lifeos/core/account/weights";
import { unsaid } from "./floors";
import { compoundMeans, COMPOUNDS_GROUP } from "./compound-items";
import { presentDay } from "./nutrients";
import { nightOf, sleepScore, type ScoreContext } from "./score";
import { partOf } from "@lifeos/core/kinds/signals";
import { mean, meanOrNull } from "@lifeos/core/engines/stats";
import { storedServings } from "@lifeos/core/entries/stored";

// The entries each engine reads, declared once on their signal (MOD-65, Q-541 (a)).
const sessionPart = partOf("sessions_done");

const WORDS: Record<string, string> = {
  dayTargets: "obiettivi del giorno",
  recovery: "recupero",
  habits: "abitudini",
  proteinSpread: "proteine distribuite",
};
/** Each criterion's short name, for its tile (F13). */
const SHORT: Record<string, string> = {
  dayTargets: "obiettivi",
  proteinSpread: "proteine",
};

/** «Obiettivi» by nutrient (MOD-61): each macro, each limit, each compound, the micros as one. */
export function targetsCut(n: NutrientsData | null, ongoing: boolean) {
  // a floor (a stima that does not say it) is judged only once past its mark (FD-06, Q-282 (a))
  const judge = (x: { atLeast?: boolean }, v: number, zones: HeatZone[] | undefined) =>
    zones?.length && !(x.atLeast && !floorKnown(v, zones))
      ? [rangeScore(v, { unit: "", source: "", zones }, ongoing)]
      : [];
  // A day still going: what was eaten plus what is planned for the rest of it.
  const soFar = (x: { v: number; planned?: number }) =>
    x.v + (ongoing ? (x.planned ?? 0) : 0);
  const groups = n?.micros?.groups ?? [];
  const micros = meanOrNull(
    groups
      .filter((g) => g.name !== COMPOUNDS_GROUP)
      .flatMap((g) => g.items.flatMap((i) => judge(i, soFar(i), i.zones))),
  );
  const parts =
    !n || !((n.kcal?.v ?? 0) > 0)
      ? []
      : [
          // «Composti» (caffeine, taurine) count on their own, not as micros.
          ...groups
            .filter((g) => g.name === COMPOUNDS_GROUP)
            .flatMap((g) =>
              g.items.map((i) => ({
                key: i.key ?? i.name,
                grades:
                  i.key === "alcohol"
                    ? []
                    : judge(
                        i,
                        i.byMean && i.mean !== undefined ? i.mean : soFar(i),
                        i.zones,
                      ),
              })),
            ),
          ...n.macros.map((m) => ({ key: m.key, grades: judge(m, soFar(m), m.zones) })),
          // A limit by its week's mean when there is one (dossiers/ranges.md §5).
          ...(n.limits ?? []).map((l) => ({
            key: l.key,
            grades: judge(l.mean === undefined ? l : {}, l.mean ?? soFar(l), l.zones),
          })),
          { key: "micros", grades: micros === null ? [] : [micros] },
        ];
  return { by: "nutrient" as const, kind: "mean" as const, parts: withAlcohol(parts) };

  /** Alcohol never earns points (FD-65): up to its line it has no grade, past it one that only lowers. */
  function withAlcohol<T extends { key: string; grades: number[] }>(all: T[]): T[] {
    const a = groups.flatMap((g) => g.items).find((i) => i.key === "alcohol");
    const rest = meanOrNull(all.flatMap((p) => p.grades));
    if (!a?.zones?.length || rest === null) return all;
    const range = { unit: "", source: "", zones: a.zones };
    const over = ["bad", "danger"].includes(levelAt(soFar(a), range));
    const grade = Math.min(rest, rangeScore(soFar(a), range));
    return over ? all.map((p) => (p.key === a.key ? { ...p, grades: [grade] } : p)) : all;
  }
}
export const targetsPart = (n: NutrientsData | null, ongoing: boolean) =>
  gradeOf(targetsCut(n, ongoing));

/** Meals and drinks are judged by the food's score; v1's planned meals were never ticked (the eaten ones were logged apart). */
const NOT_HABITS = new Set(["meal", "water"]);
const planned = (i: DayItem) =>
  !NOT_HABITS.has(i.kind.key) &&
  (i.status === "planned" ||
    i.status === "skipped" ||
    i.fulfils !== null ||
    i.source === "template");

/** «Abitudini» by voce (MOD-61): 1 done, 0 not. `now`: the minute of the day while it is going;
 * null for a day that is over. */
export const habitsCut = (items: readonly DayItem[], now: number | null) => ({
  by: "entry" as const,
  kind: "mean" as const,
  parts: items
    .filter(
      (i) =>
        planned(i) &&
        (now === null ||
          i.status !== "planned" ||
          (i.minute !== null && i.minute <= now)),
    )
    .map((i) => ({ key: i.id, grades: [i.status === "done" ? 1 : 0] })),
});
export const habitsPart = (items: readonly DayItem[], now: number | null) =>
  gradeOf(habitsCut(items, now));

/**
 * Protein spread (E7 DAY v2; Areta 2013): the day's eaten meals with at least
 * 0.3 g/kg of protein (25 g without a weight) — three or more full, two
 * two-thirds, one a third; none with fewer than two meals eaten. A day still going counts
 * its planned too (FD-34; Q-482 (a), W-142).
 */
export const proteinSpreadPart = (
  items: readonly DayItem[],
  weightKg: number | null,
  ongoing = false,
): number | null => proteinSpread(items, weightKg, ongoing).grade;

/** The same with its cut by pasto (MOD-61): the meals that reach the dose, in equal shares. */
export function proteinSpread(
  items: readonly DayItem[],
  weightKg: number | null,
  ongoing = false,
) {
  // A role's entries (four of «Cena») are one meal, as Today groups them.
  const meals = new Map<string, number>();
  // a ruolo with a pasto whose protein is not said (a stima): no judge of the dose under it (FD-06)
  const open = new Set<string>();
  for (const m of items) {
    if (!hasField(m.kind, "role")) continue;
    if (m.status !== "done" && !(ongoing && m.status === "planned")) continue;
    const servings = storedServings(m);
    const key = m.subcategory ?? m.id;
    if (unsaid([m])("protein")) open.add(key);
    meals.set(
      key,
      (meals.get(key) ?? 0) + Number(lineTotals(m.lines, servings)["protein"] ?? 0),
    );
  }
  const need = weightKg ? 0.3 * weightKg : 25;
  for (const key of open) if (meals.get(key)! < need) meals.delete(key);
  const cut = shareCut(
    "meal",
    [...meals].map(([key, g]) => ({ key, amount: g >= need ? 1 : 0 })),
  );
  const enough = [...meals.values()].filter((g) => g >= need).length;
  return { grade: meals.size < 2 ? null : Math.min(1, enough / 3), cut };
}

export function dayScore(p: {
  day: Day;
  nutrients: NutrientsData | null;
  /** The night's score, 0–100; null without one. */
  night: number | null;
  now: number | null;
  /** The reference weight for the protein spread; null: 25 g a meal. */
  weightKg?: number | null;
  /** The person's weights for the scores (V-16). */
  weights?: WeightBook;
  /** Said roughly (BD-46): its food is not judged, unless that would raise the score. */
  rough?: boolean;
}): BoxEntry["score"] | undefined {
  if (!p.rough) return scoreOf(p, true);
  const [said, whole] = [scoreOf(p, false), scoreOf(p, true)];
  return said && whole && whole.value! < said.value! ? whole : said;
}

/** The score with its food judged, or left out. */
function scoreOf(
  p: Parameters<typeof dayScore>[0],
  food: boolean,
): BoxEntry["score"] | undefined {
  const items = [...p.day.timed, ...p.day.untimed];
  const targets = targetsCut(food ? p.nutrients : null, p.now !== null);
  const habits = habitsCut(items, p.now);
  const spread = proteinSpread(food ? items : [], p.weightKg ?? null, p.now !== null);
  const s = score(
    DAY,
    {
      dayTargets: gradeOf(targets),
      recovery: p.night === null ? null : p.night / 100,
      habits: gradeOf(habits),
      proteinSpread: spread.grade,
    },
    p.weights?.["day"],
    undefined,
    { dayTargets: targets, habits, proteinSpread: spread.cut },
  );
  if (s.value === null) return undefined;
  return {
    value: s.value,
    parts: s.parts.map((q) =>
      criterionPart(
        s.model,
        q,
        WORDS[q.key] ?? q.key,
        SHORT[q.key] ?? WORDS[q.key] ?? q.key,
      ),
    ),
    missing: s.missing.map((k) => (WORDS[k] ?? k) + " (mancano i dati)"),
    how: "/oggi/andamento/come-valutiamo?modello=day",
  };
}

/** The reference weight on a day: the mean of the weigh-ins of the 7 days up to it. */
export function weightOn(
  weighings: readonly { day: IsoDate; kg: number }[],
  day: IsoDate,
): number | null {
  return meanOrNull(
    weighings.filter((w) => w.day > addDays(day, -7) && w.day <= day).map((w) => w.kg),
  );
}

export type Present = NonNullable<ReturnType<typeof presentDay>>;

/** What the week's boxes are drawn from: its days, each day's targets, the estimates, the
 *  micros' targets and the weigh-ins. */
export type WeekIn = {
  days: readonly Day[];
  targets: ReadonlyMap<IsoDate, FoodTargets | null>;
  estimates: ReadonlyMap<string, Record<string, string>>;
  micros: readonly MicroTarget[] | null;
  /** The person's line of low risk for alcohol, g a day (`alcoholLineOn`). */
  alcoholLine?: number;
  weighings: readonly { day: IsoDate; kg: number }[];
  /** The days said roughly (BD-46): with food, though none is logged; in no other day's mean. */
  rough?: RoughDays;
};
type RoughDays = { has: (day: IsoDate) => boolean };

/**
 * Every loaded day's box data (`presentDay`), each with its own targets and
 * reference weight; each limit carries its mean over the 7 days up to that
 * one with food logged, of the days loaded (dossiers/ranges.md §5: limits are judged on
 * the mean, the day's own value shown beside it).
 */
export function presentWeek(p: WeekIn): Map<IsoDate, Present> {
  const out = new Map<IsoDate, Present>();
  for (const d of p.days) {
    const x = presentDay(
      d,
      p.targets.get(d.day) ?? null,
      p.estimates,
      p.micros,
      weightOn(p.weighings, d.day),
      p.rough?.has(d.day),
      p.alcoholLine,
    );
    if (x) out.set(d.day, x);
  }
  return withMeans(out, p.rough);
}

/**
 * Each day's limits with their mean over the 7 days up to it with food logged, of the days
 * given (dossiers/ranges.md §5); one said roughly is in its own alone (BD-46). A day's box is copied, never changed: a kept one (DT-63,
 * `week-kept.ts`) is given again on the next load.
 */
export function withMeans(
  out: Map<IsoDate, Present>,
  rough?: RoughDays,
): Map<IsoDate, Present> {
  const fed = [...out.entries()].filter(([, x]) => (x.nutrients.kcal?.v ?? 0) > 0);
  for (const [day, x] of out) {
    // The 7 days up to this one (dossiers/ranges.md §5), of the days loaded.
    const before = fed
      .filter(([d]) => d <= day && d > addDays(day, -7) && (d === day || !rough?.has(d)))
      .map(([, y]) => y.nutrients);
    if (before.length < 2) continue;
    const limits = (x.nutrients.limits ?? []).map((l) => {
      const vs = before.flatMap(({ limits: ls = [] }) =>
        // a day that does not say it all is not a day of what it says (FD-06)
        ls.filter((o) => o.key === l.key && !o.atLeast).map((o) => o.v),
      );
      return vs.length ? { ...l, mean: mean(vs), meanDays: vs.length } : l;
    });
    const micros = compoundMeans(x.nutrients.micros, before);
    out.set(day, {
      ...x,
      nutrients: { ...x.nutrients, limits, ...(micros ? { micros } : {}) },
    });
  }
  return out;
}

/**
 * Each day's score, the days up to today, from its box's data, its night and
 * its plan. `ctx` is the viewed day's; each day gets its own date and, for
 * today, the minute now. The week strip reads their values; Progress the
 * whole scores (the period's mean, its parts).
 */
export type ScoresIn = {
  days: readonly Day[];
  present: ReadonlyMap<IsoDate, Present>;
  ctx: ScoreContext;
  today: IsoDate;
  nowMinute: number | null;
  /** Every weigh-in, for each day's reference weight (else the context's). */
  weighings?: readonly { day: IsoDate; kg: number }[];
  /** The days said roughly (BD-46). */
  rough?: RoughDays;
};
type Scores = Map<IsoDate, NonNullable<BoxEntry["score"]>>;

/** What one day's score reads (`dayScoreOn`): its own context, with its date and its now. */
export function scoreInputs(d: Day, p: ScoresIn) {
  const now = d.day === p.today ? p.nowMinute : null;
  return {
    d,
    nutrients: p.present.get(d.day)?.nutrients ?? null,
    c: { ...p.ctx, date: d.day, now } as ScoreContext,
    weightKg: weightOn(p.weighings ?? p.ctx.weighings ?? [], d.day),
    ...(p.rough?.has(d.day) ? { rough: true } : {}),
  };
}

/** One day's score from `scoreInputs` alone; undefined when it has none. */
export function dayScoreOn(x: ReturnType<typeof scoreInputs>) {
  const items = [...x.d.timed, ...x.d.untimed];
  const night = nightOf(items, x.c);
  const s = dayScore({
    day: x.d,
    nutrients: x.nutrients,
    night: night ? (sleepScore(night, items, x.c)?.value ?? null) : null,
    now: x.c.now,
    weightKg: x.weightKg,
    ...(x.c.weights ? { weights: x.c.weights } : {}),
    ...(x.rough ? { rough: true } : {}),
  });
  return s && s.value !== null ? s : undefined;
}

export function dayScores(p: ScoresIn): Scores {
  const out: Scores = new Map();
  for (const d of p.days) {
    if (d.day > p.today) continue;
    const s = dayScoreOn(scoreInputs(d, p));
    if (s) out.set(d.day, s);
  }
  return out;
}

/** The week strip's bars: each day's score value. */
export function weekScores(
  p: ScoresIn,
  /** Already computed (Today gives the same to `weekBars`). */
  scores: Scores = dayScores(p),
): Record<IsoDate, number> {
  return Object.fromEntries([...scores].map(([d, s]) => [d, s.value!]));
}

/** One day's bars in the week strip (the developer's pick, 2026-10-25). */
type WeekBar = {
  /** The day's food against its targets, 0–1 (its score's «obiettivi del giorno»). */
  food: number | null;
  /** The worst limit as a share of its allowance (1 = at the limit). */
  limits: number | null;
  train: "done" | "planned" | null;
  /** What was planned and got done, 0–1. */
  habits: number | null;
};

/**
 * Each day's four thin bars (food, limits, training, habits) from what the
 * week strip already reads: the day scores' parts, the days' panels, their
 * sessions. A day with nothing gives no bars.
 */
export function weekBars(
  p: ScoresIn,
  scores: Scores = dayScores(p),
): Record<IsoDate, WeekBar> {
  const out: Record<IsoDate, WeekBar> = {};
  for (const d of p.days) {
    const s = scores.get(d.day);
    const part = (w: string) => s?.parts.find((x) => x.name === w)?.score ?? null;
    const lims = p.present.get(d.day)?.nutrients.limits ?? [];
    const worst = lims.length
      ? Math.max(...lims.map((l) => (l.t > 0 ? l.v / l.t : 0)))
      : null;
    const sessions = [...d.timed, ...d.untimed].filter((i) => sessionPart(i));
    const train = sessions.some((i) => i.status === "done")
      ? "done"
      : sessions.some((i) => i.status === "planned")
        ? "planned"
        : null;
    const bar: WeekBar = {
      food: part(WORDS.dayTargets!),
      limits: worst !== null && worst > 0 ? worst : null,
      train,
      habits: part(WORDS.habits!),
    };
    if (bar.food !== null || bar.limits !== null || bar.train || bar.habits !== null)
      out[d.day] = bar;
  }
  return out;
}
