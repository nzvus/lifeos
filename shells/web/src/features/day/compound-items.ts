/** features/day/compound-items.ts — the «Composti» rows under the micros (FD-65), moved out of nutrients.ts. */
import type { NutrientsData, State } from "@lifeos/kit";
import { mean } from "@lifeos/core/engines/stats";
import {
  alcoholDayRange,
  alcoholLine,
  caffeineDayRange,
  epaDhaRange,
  taurineDayRange,
} from "@lifeos/core/engines/targets";
import { noCompounds, type Compound } from "@lifeos/core/food/compounds";
import { compounds as W } from "@/i18n/compounds";

type Micros = NonNullable<NutrientsData["micros"]>;
type MicroItem = Micros["groups"][number]["items"][number];
type Amounts = Record<Compound, number>;

/** The group of the compounds beside Vitamins e Minerals (FD-65; his Q-30 (2)(a), 24 Nov). */
export const COMPOUNDS_GROUP = "Composti";

/** EPA+DHA's row, judged on the week's mean (EFSA 2010). */
const epaDha = (v: number, planned: number, floor: boolean): MicroItem => ({
  key: "epa_dha",
  name: W.epaDha,
  v,
  ...(planned > 0 ? { planned } : {}),
  t: 250,
  unit: "mg",
  zones: epaDhaRange().zones,
  ...(floor ? { atLeast: true } : {}),
  byMean: true,
  says: W.onWeek,
});

/**
 * The «Composti» rows of an amount of each (FD-65): the day's, or one intake's (its box's
 * measures, ATT-64; Q-33), each judged against the day's limit.
 */
export function compoundItems(
  sum: Amounts,
  /** What the planned still bring (FD-34). */
  plan: Amounts = noCompounds(),
  of: {
    /** The person's line of low risk for alcohol, g; none: the lower of an adult's. */
    alcoholLine?: number;
    /** Some food eaten does not say its EPA+DHA: what is known is the least; false, all do: a 0 is 0. */
    floor?: boolean;
  } = {},
): MicroItem[] {
  const p = (n: number) => (n > 0 ? { planned: n } : {});
  const line = of.alcoholLine ?? alcoholLine({});
  const alcohol = sum.alcohol + plan.alcohol;
  return [
    ...(sum.caffeine + plan.caffeine > 0
      ? [
          {
            name: "Caffeina",
            v: sum.caffeine,
            ...p(plan.caffeine),
            limit: true,
            t: 400,
            unit: "mg",
            zones: caffeineDayRange().zones,
          },
        ]
      : []),
    ...(sum.creatine + plan.creatine > 0
      ? [
          {
            name: "Creatina",
            v: sum.creatine,
            ...p(plan.creatine),
            t: 3,
            unit: "g",
            state: (sum.creatine + plan.creatine >= 3 ? "good" : "warn") as State,
          },
        ]
      : []),
    ...(sum.taurine + plan.taurine > 0
      ? [
          {
            name: "Taurina",
            v: sum.taurine,
            ...p(plan.taurine),
            limit: true,
            t: 3000,
            unit: "mg",
            zones: taurineDayRange().zones,
          },
        ]
      : []),
    ...(alcohol > 0
      ? [
          {
            key: "alcohol",
            name: W.alcohol,
            v: sum.alcohol,
            ...p(plan.alcohol),
            limit: true,
            t: line || null,
            unit: "g",
            zones: alcoholDayRange(line).zones,
            says: W.units(alcohol, null, alcohol <= line),
          },
        ]
      : []),
    ...(sum.epa_dha + plan.epa_dha > 0 || of.floor === false
      ? [epaDha(sum.epa_dha, plan.epa_dha, of.floor === true)]
      : []),
  ];
}

const itemOf = (m: Micros | undefined, key: Compound) =>
  m?.groups.find((g) => g.name === COMPOUNDS_GROUP)?.items.find((i) => i.key === key);

/**
 * A day's «Composti» with their week, the days with food up to it: alcohol's units, EPA+DHA's mean,
 * which is what judges it, so it stands on a day with no fish too. A day with none of it known
 * makes the mean a floor. Undefined: nothing to add.
 */
export function compoundMeans(
  own: Micros | undefined,
  week: readonly NutrientsData[],
): Micros | undefined {
  if (!own) return undefined;
  const of = (k: Compound) => week.map((n) => itemOf(n.micros, k));
  const drunk = of("alcohol").reduce((a, i) => a + (i?.v ?? 0), 0);
  const fish = of("epa_dha");
  const eaten = fish.some((i) => (i?.v ?? 0) > 0) || itemOf(own, "epa_dha") !== undefined;
  if (!(drunk > 0) && !eaten) return undefined;
  const was = own.groups.find((g) => g.name === COMPOUNDS_GROUP)?.items ?? [];
  const items = was.flatMap((i): MicroItem[] => {
    if (i.key === "epa_dha") return [];
    if (i.key !== "alcohol") return [i];
    const all = i.v + (i.planned ?? 0);
    return [{ ...i, says: W.units(all, drunk, all <= (i.t ?? 0)) }];
  });
  if (eaten) {
    const floor = fish.some((i) => !i || i.atLeast === true);
    const today = itemOf(own, "epa_dha") ?? epaDha(0, 0, floor);
    items.push({
      ...today,
      ...(floor ? { atLeast: true } : {}),
      mean: mean(fish.map((i) => i?.v ?? 0)),
      meanDays: week.length,
    });
  }
  return {
    ...own,
    groups: [
      ...own.groups.filter((g) => g.name !== COMPOUNDS_GROUP),
      { name: COMPOUNDS_GROUP, items },
    ],
  };
}

/** Foods whose own box asks for one: a drink its alcohol, a fish or a food with omega-3 its EPA+DHA. */
export function ownCompounds(
  est: Readonly<Record<string, string>> | undefined,
  group: string | undefined,
  line: number | undefined,
  origins?: Readonly<Record<string, string>>,
): MicroItem[] {
  const row = (k: "alcohol" | "epa_dha", asks: boolean, i: MicroItem): MicroItem[] => {
    const { zones: _, atLeast: __, byMean: ___, says, ...rest } = i;
    const origin = origins?.[k];
    if (est?.[k] === undefined) return asks ? [{ ...rest, unknown: true }] : [];
    return [
      {
        ...rest,
        ...(origin ? { origin } : {}),
        ...(k === "alcohol" && i.v > 0 && says ? { says } : {}),
      },
    ];
  };
  const g = Number(est?.["alcohol"] ?? 0);
  return [
    ...row("alcohol", group === "drinks", {
      key: "alcohol",
      name: W.alcohol,
      v: g,
      limit: true,
      t: (line ?? alcoholLine({})) || null,
      unit: "g",
      says: W.units(g, null, null),
    }),
    ...row(
      "epa_dha",
      group === "fish" || Number(est?.["fat_n3"] ?? 0) > 0,
      epaDha(Number(est?.["epa_dha"] ?? 0), 0, false),
    ),
  ];
}
