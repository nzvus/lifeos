/**
 * core/food/portion.ts — «porzione»: a meal's ranges in its day (FD-55, MOD-64; his §369–§372,
 * «yc» on Q-69…Q-71, 28 Nov). A part's range comes from its whole's range: the day's ranges ×
 * the meal's share of the day. The share is what he usually eats at that ruolo, moved by what
 * the day's other meals took or will take (before and after, done and planned) and by named
 * context (a session near it, the hour of bed). The kcal target stays the week's (BD-31).
 * Pure: the caller reads the day. The app's own numbers (FD-30 «*»): the centre kept within
 * 0,75–1,5 × the usual share; kcal ottimo within ±15 %, ok to ±40 %; near bed at most 20 % of the
 * day. Sources of the floors: ISSN 2017 (protein 0,25–0,4 g/kg a meal, carbs 0,5–1 g/kg before).
 */
import {
  carbsRange,
  fatRange,
  floorKnown,
  fibreRange,
  proteinRange,
  rangeScore,
  type DayBasis,
  type Range,
  type Zone,
} from "../engines/targets";
import { gradeOf } from "../engines/judgements/cuts";
import { median, STANDARD_LAST, STANDARD_MIN } from "../engines/standard";

export type Amounts = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
};

/** A ruolo's kcal eaten on a day (the reader's rows); a meal with no ruolo has `role` null. */
export type RoleDay = { day: string; role: string | null; kcal: number };

/** A day counts for the usual share only when this much was logged (a half-logged day lies). */
const MIN_DAY_KCAL = 1200;

/**
 * His usual share of the day's kcal by ruolo (MOD-51's standard): the median over his last 8
 * days with that ruolo before `before`, from 3 up; a ruolo with fewer has no entry.
 */
export function usualShares(
  rows: readonly RoleDay[],
  before: string,
): Record<string, number> {
  const total = new Map<string, number>();
  const byRole = new Map<string, Map<string, number>>();
  for (const r of rows) {
    if (r.day >= before) continue;
    total.set(r.day, (total.get(r.day) ?? 0) + r.kcal);
    if (r.role === null) continue;
    const days = byRole.get(r.role) ?? new Map<string, number>();
    days.set(r.day, (days.get(r.day) ?? 0) + r.kcal);
    byRole.set(r.role, days);
  }
  const out: Record<string, number> = {};
  for (const [role, days] of byRole) {
    const shares = [...days.entries()]
      .filter(([d]) => (total.get(d) ?? 0) >= MIN_DAY_KCAL)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, STANDARD_LAST)
      .map(([d, kcal]) => kcal / total.get(d)!);
    if (shares.length >= STANDARD_MIN) out[role] = median(shares);
  }
  return out;
}

export type PortionContext = {
  /** The day's kcal target (FD-20). */
  kcal: number;
  /** The reference weight, kg; null leaves the per-kg floors out. */
  weightKg: number | null;
  /** A session fatta or prevista on the day: the carbs' floor of FD-31. */
  hardDay: boolean;
  /** The carbs the app planned for the day (`plannedCarbs`), never «pessimo» (FD-31). */
  plannedCarbs?: number | null;
  /** His usual share for this ruolo; null: 1 ÷ `roles`. */
  usual: number | null;
  /** The ruoli of this day, this one included. */
  roles: number;
  /** The kcal of the day's other meals, done and planned. */
  others: number;
  /** A day still going: the usual shares of the ruoli neither eaten nor planned yet; else 0. */
  open: number;
  /** Not a spuntino: the protein floor of FD-35. */
  main: boolean;
  /** Within 2 h after a session. */
  afterSession: boolean;
  /** A session starts 1–3 h after it. */
  beforeSession: boolean;
  /** In the 2 h before bed. */
  nearBed: boolean;
};

export type PortionKey = keyof Amounts;
/** What moved the range from his usual share, for «Come valutiamo» (MOD-43). */
export type PortionMove = "others" | "bed" | "afterSession" | "beforeSession" | "floor";

export type Portion = {
  /** His usual share of the day, 0–1, and where it comes from. */
  usual: number;
  learnt: boolean;
  /** The kcal the ranges are centred on. */
  centre: number;
  ranges: Record<PortionKey, Range>;
  moved: PortionMove[];
};

/** How low the day's other meals may push the centre: 0,75 × his usual share (his pick on Q-74,
 * 28 Nov; was 0,5: 107 of his 175 ruolo-days read «over»). */
const FLOOR = 0.75;
const CAP = 1.5;
const BED_SHARE = 0.2;
const SOURCE = "la tua parte del giorno (come valutiamo)";

const scaled = (r: Range, k: number, upTo?: "good"): Range => {
  const zones: Zone[] = [];
  for (const z of r.zones) {
    zones.push({ ...z, from: z.from * k });
    if (upTo && z.level === upTo) break;
  }
  return { unit: r.unit, source: SOURCE, zones };
};

/** Raises the good zone's start to `floor`, the zones under it in proportion, those over it never under 1,1 × the one before. */
const lifted = (r: Range, floor: number): Range => {
  const i = r.zones.findIndex((z) => z.level === "good");
  const good = r.zones[i];
  if (!good || !(floor > good.from)) return r;
  const k = good.from > 0 ? floor / good.from : 1;
  const zones = r.zones.map((z, j) =>
    j < i ? { ...z, from: z.from * k } : j === i ? { ...z, from: floor } : { ...z },
  );
  for (let j = i + 1; j < zones.length; j++)
    zones[j]!.from = Math.max(
      zones[j]!.from,
      zones[j - 1]!.from * (j === i + 1 ? 2 : 1.1),
    );
  return { ...r, zones };
};

export function portionOf(c: PortionContext): Portion | null {
  if (!(c.kcal > 0) || !(c.roles > 0)) return null;
  const usual = c.usual ?? 1 / c.roles;
  const base = usual * c.kcal;
  const left = (c.kcal - c.others) * (c.open > 0 ? usual / (usual + c.open) : 1);
  let centre = Math.min(CAP * base, Math.max(FLOOR * base, left));
  const moved: PortionMove[] = [];
  if (Math.abs(centre - base) > 0.01 * base) moved.push("others");
  if (c.nearBed && centre > BED_SHARE * c.kcal) {
    centre = BED_SHARE * c.kcal;
    moved.push("bed");
  }
  const k = centre / c.kcal;
  const basis: DayBasis = {
    weightKg: c.weightKg,
    kcal: c.kcal,
    hardDay: c.hardDay,
    plannedCarbs: c.plannedCarbs ?? null,
  };
  const W = c.weightKg;
  let protein = scaled(proteinRange(basis), k, "good");
  if (W !== null) {
    const floor = Math.max(c.main ? 0.25 * W : 0, c.afterSession ? 0.3 * W : 0);
    const before = protein;
    protein = lifted(protein, floor);
    if (protein !== before) moved.push(c.afterSession ? "afterSession" : "floor");
  }
  let carbs = scaled(carbsRange(basis), k);
  if (W !== null && c.beforeSession) {
    const before = carbs;
    carbs = lifted(carbs, 0.5 * W);
    if (carbs !== before) moved.push("beforeSession");
  }
  return {
    usual,
    learnt: c.usual !== null,
    centre,
    moved,
    ranges: {
      kcal: {
        unit: "kcal",
        source: SOURCE,
        zones: [
          { from: 0, level: "bad" },
          { from: 0.6 * centre, level: "fair" },
          { from: 0.85 * centre, level: "good" },
          { from: 1.15 * centre, level: "fair" },
          { from: 1.4 * centre, level: "bad" },
        ],
      },
      protein,
      carbs,
      fat: scaled(fatRange(basis), k),
      fibre: scaled(fibreRange(basis), k, "good"),
    },
  };
}

/**
 * The criterion by its five amounts (MOD-61): the zone scores of kcal and the four macros. One a
 * stima does not say (`lacks`) is no 0: left out until what is known is past its mark (FD-06).
 */
export const portionCut = (
  got: Amounts,
  p: Portion,
  lacks: (key: PortionKey) => boolean = () => false,
) => ({
  by: "nutrient" as const,
  kind: "mean" as const,
  parts: (Object.keys(p.ranges) as PortionKey[]).map((k) => ({
    key: k,
    grades:
      lacks(k) && !floorKnown(got[k], p.ranges[k].zones)
        ? []
        : [rangeScore(got[k], p.ranges[k])],
  })),
});

/** The criterion, 0–1: their mean (FD-30); null when a stima leaves none of them to judge (FD-06). */
export function portionScore(got: Amounts, p: Portion): number;
export function portionScore(
  got: Amounts,
  p: Portion,
  lacks: (key: PortionKey) => boolean,
): number | null;
export function portionScore(
  got: Amounts,
  p: Portion,
  lacks?: (key: PortionKey) => boolean,
): number | null {
  return gradeOf(portionCut(got, p, lacks));
}
