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
 * Built from the day box's data (`presentDay`), so the bars and the score
 * read the same numbers.
 */
import { hasField } from "@lifeos/core/kinds/traits";
import { criterionPart } from "@/i18n/judgements";
import type { BoxEntry, HeatZone, NutrientsData } from "@lifeos/kit";
import type { Day, DayItem, FoodTargets } from "@lifeos/core/day";
import { DAY, score } from "@lifeos/core/engines/judgements";
import { rangeScore, type MicroTarget } from "@lifeos/core/engines/targets";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import { lineTotals } from "@lifeos/core/food/totals";
import type { WeightBook } from "@lifeos/core/account/weights";
import { COMPOUNDS_GROUP, presentDay } from "./nutrients";
import { nightOf, sleepScore, type ScoreContext } from "./score";
import { partOf } from "@lifeos/core/kinds/signals";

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

const mean = (xs: readonly number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

export function targetsPart(n: NutrientsData | null, ongoing: boolean): number | null {
  if (!n || !((n.kcal?.v ?? 0) > 0)) return null;
  const judge = (v: number, zones: HeatZone[] | undefined) =>
    zones?.length ? [rangeScore(v, { unit: "", source: "", zones }, ongoing)] : [];
  const groups = n.micros?.groups ?? [];
  const micros = mean(
    groups
      .filter((g) => g.name !== COMPOUNDS_GROUP)
      .flatMap((g) =>
        g.items.flatMap((i) => judge(i.v + (ongoing ? (i.planned ?? 0) : 0), i.zones)),
      ),
  );
  // «Composti» (caffeine, taurine) count on their own, not as micros.
  const others = groups
    .filter((g) => g.name === COMPOUNDS_GROUP)
    .flatMap((g) =>
      g.items.flatMap((i) => judge(i.v + (ongoing ? (i.planned ?? 0) : 0), i.zones)),
    );
  return mean([
    ...others,
    // A day still going: what was eaten plus what is planned for the rest of it.
    ...n.macros.flatMap((m) => judge(m.v + (ongoing ? (m.planned ?? 0) : 0), m.zones)),
    // A limit by its week's mean when there is one (dossiers/ranges.md §5).
    ...(n.limits ?? []).flatMap((l) =>
      judge(l.mean ?? l.v + (ongoing ? (l.planned ?? 0) : 0), l.zones),
    ),
    ...(micros === null ? [] : [micros]),
  ]);
}

/** Meals and drinks are judged by the food's score; v1's planned meals were never ticked (the eaten ones were logged apart). */
const NOT_HABITS = new Set(["meal", "water"]);
const planned = (i: DayItem) =>
  !NOT_HABITS.has(i.kind.key) &&
  (i.status === "planned" ||
    i.status === "skipped" ||
    i.fulfils !== null ||
    i.source === "template");

/** `now`: the minute of the day while it is going; null for a day that is over. */
export function habitsPart(items: readonly DayItem[], now: number | null): number | null {
  const due = items.filter(
    (i) =>
      planned(i) &&
      (now === null || i.status !== "planned" || (i.minute !== null && i.minute <= now)),
  );
  return due.length ? due.filter((i) => i.status === "done").length / due.length : null;
}

/**
 * Protein spread (E7 DAY v2; Areta 2013): the day's eaten meals with at least
 * 0.3 g/kg of protein (25 g without a weight) — three or more full, two
 * two-thirds, one a third; none with fewer than two meals eaten. A day still going counts
 * its planned too (FD-34; Q-482 (a), W-142).
 */
export function proteinSpreadPart(
  items: readonly DayItem[],
  weightKg: number | null,
  ongoing = false,
): number | null {
  // A role's entries (four of «Cena») are one meal, as Today groups them.
  const meals = new Map<string, number>();
  for (const m of items) {
    if (!hasField(m.kind, "role")) continue;
    if (m.status !== "done" && !(ongoing && m.status === "planned")) continue;
    const servings =
      typeof m.values["servings"] === "string" ? m.values["servings"] : null;
    const key = m.subcategory ?? m.id;
    meals.set(
      key,
      (meals.get(key) ?? 0) + Number(lineTotals(m.lines, servings)["protein"] ?? 0),
    );
  }
  if (meals.size < 2) return null;
  const need = weightKg ? 0.3 * weightKg : 25;
  const enough = [...meals.values()].filter((g) => g >= need).length;
  return Math.min(1, enough / 3);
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
}): BoxEntry["score"] | undefined {
  const s = score(
    DAY,
    {
      dayTargets: targetsPart(p.nutrients, p.now !== null),
      recovery: p.night === null ? null : p.night / 100,
      habits: habitsPart([...p.day.timed, ...p.day.untimed], p.now),
      proteinSpread: proteinSpreadPart(
        [...p.day.timed, ...p.day.untimed],
        p.weightKg ?? null,
        p.now !== null,
      ),
    },
    p.weights?.["day"],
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
  return mean(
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
  weighings: readonly { day: IsoDate; kg: number }[];
};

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
    );
    if (x) out.set(d.day, x);
  }
  return withMeans(out);
}

/**
 * Each day's limits with their mean over the 7 days up to it with food logged, of the days
 * given (dossiers/ranges.md §5). A day's box is copied, never changed: a kept one (DT-63,
 * `week-kept.ts`) is given again on the next load.
 */
export function withMeans(out: Map<IsoDate, Present>): Map<IsoDate, Present> {
  const fed = [...out.entries()].filter(([, x]) => (x.nutrients.kcal?.v ?? 0) > 0);
  for (const [day, x] of out) {
    // The 7 days up to this one (dossiers/ranges.md §5), of the days loaded.
    const before = fed
      .filter(([d]) => d <= day && d > addDays(day, -7))
      .map(([, y]) => y.nutrients.limits ?? []);
    if (before.length < 2) continue;
    const limits = (x.nutrients.limits ?? []).map((l) => {
      const vs = before.flatMap((ls) =>
        ls.filter((o) => o.key === l.key).map((o) => o.v),
      );
      return vs.length ? { ...l, mean: mean(vs)!, meanDays: vs.length } : l;
    });
    out.set(day, { ...x, nutrients: { ...x.nutrients, limits } });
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
export type WeekBar = {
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
