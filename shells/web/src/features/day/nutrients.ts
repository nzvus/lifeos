/**
 * features/day/nutrients.ts — the day as a Box (V-01, kit.md §5): its
 * meals added up (core/food `dayFood`) against the targets in force
 * (core/day `readDayTargets`), as the kit's Nutrients L1 data, and the
 * Box's line saying where the targets come from. Every bar carries its
 * zones (E5 ranges, dossiers/ranges.md): the energy they scale with is the
 * day's target, else what the day holds; free sugars when the kinds tell
 * them apart, else the total without zones (the ranges are for free ones).
 * Pure: tested without a browser.
 */
import { hasField } from "@lifeos/core/kinds/traits";
import type { Portion } from "@lifeos/core/food/portion";
import { hardDay } from "@lifeos/core/food/portion-day";
import {
  F,
  type BoxEntry,
  type MacroKey,
  type NutrientsData,
  type State,
} from "@lifeos/kit";
import type { Day, DayItem, FoodTargets } from "@lifeos/core/day";
import {
  inulinRange,
  omega3Range,
  omega6Range,
  transRange,
  carbsRange,
  fatRange,
  fibreRange,
  levelAt,
  microRange,
  microState,
  NOT_COUNTED,
  proteinRange,
  kcalRange,
  saltRange,
  saturatedRange,
  sugarsRange,
  type DayBasis,
  type Micro,
  type MicroTarget,
  type Range,
} from "@lifeos/core/engines/targets";
import { dayFood, foodOf, type FoodEntry } from "@lifeos/core/food/day";
import { lineEstimates, macroKinds } from "@lifeos/core/food/kinds";
import { dayMicros } from "@lifeos/core/food/micros";
import { lineTotals } from "@lifeos/core/food/totals";
import { compoundItems } from "./compound-items";
import { floorOf, floors, isMealEstimate, unsaid } from "./floors";
import { mealCompounds } from "@lifeos/core/food/compounds";
import { isEaten } from "@lifeos/core/kinds";
import { foodScore } from "./score";
import { storedServings } from "@lifeos/core/entries/stored";

/** The kit's macro → the field the snapshot and the targets use. */
const MACROS: [MacroKey, "protein" | "carbs" | "fat" | "fibre"][] = [
  ["protein", "protein"],
  ["carbs", "carbs"],
  ["fat", "fat"],
  ["fiber", "fibre"],
];

/** A voce as the food sums read it (`foodOf`, shared with the micros' mean, read-door 6). */
const food = (
  i: DayItem,
  estimates: ReadonlyMap<string, Record<string, string>>,
): FoodEntry => foodOf(i, estimates);

export function presentDay(
  day: Day,
  targets: FoodTargets | null,
  /** Each food's estimates (core/food `readFoodEstimates`); without them no kinds, no micros. */
  estimates: ReadonlyMap<string, Record<string, string>> = new Map(),
  /** E5's EFSA targets for this person; null while their sex or age is unknown. */
  microTargets: readonly MicroTarget[] | null = null,
  /** The reference weight for the zones (the last 7 days' weigh-ins); null when none. */
  weightKg: number | null = null,
  /** Said roughly (BD-46): a day with food, with none of it logged too. */
  rough = false,
): { entry: BoxEntry; nutrients: NutrientsData } | null {
  const meals = [...day.timed, ...day.untimed].filter((i) => isEaten(i.kind.key));
  if (meals.length === 0 && targets === null && !rough) return null;
  const {
    eaten,
    planned,
    sources,
    kinds: split,
  } = dayFood(meals.map((m) => food(m, estimates)));
  const eatenMicros = dayMicros(
    meals.filter((m) => m.status === "done").map((m) => food(m, estimates)),
  );
  // what the planned still bring (FD-34, W-142 (1)): drawn hatched, judged with the done
  const plannedMicros = dayMicros(
    meals.filter((m) => m.status === "planned").map((m) => food(m, estimates)),
  );
  const v = (r: Record<string, string>, f: string) => Number(r[f] ?? 0);
  const kcal = targets?.kcal ?? v(eaten, "kcal") + v(planned, "kcal");
  const lacks = unsaid(meals);
  // FD-31's carbs floor on a day with a session (Q-71 (a))
  const basis: DayBasis | null =
    kcal > 0
      ? { weightKg, kcal, hardDay: hardDay([...day.timed, ...day.untimed]) }
      : null;
  const zones = (r: (b: DayBasis) => Range) => (basis ? { zones: r(basis).zones } : {});
  const RANGE = {
    protein: proteinRange,
    carbs: carbsRange,
    fat: fatRange,
    fibre: fibreRange,
  };
  const free = estimates.size > 0 ? (split["carbs"]?.["free"] ?? 0) : undefined;
  const limits: NonNullable<NutrientsData["limits"]> = basis
    ? [
        free !== undefined
          ? {
              key: "sugars",
              name: "Zuccheri liberi",
              v: free,
              ...floorOf(lacks("carbs_free")),
              t: (basis.kcal * 0.1) / 4,
              ...zones(sugarsRange),
            }
          : {
              key: "sugars",
              v: v(eaten, "sugars"),
              planned: v(planned, "sugars"),
              ...floorOf(lacks("sugars")),
              t: targets?.sugars ?? (kcal * 45) / 1000,
            },
        {
          key: "sat",
          v: v(eaten, "saturatedFat"),
          planned: v(planned, "saturatedFat"),
          ...floorOf(lacks("saturatedFat")),
          t: targets?.saturatedFat ?? (basis.kcal * 0.1) / 9,
          ...zones(saturatedRange),
        },
        {
          key: "salt",
          v: v(eaten, "salt"),
          planned: v(planned, "salt"),
          ...floorOf(lacks("salt")),
          t: targets?.salt ?? 5,
          zones: saltRange().zones,
        },
      ]
    : [];
  return {
    entry: {
      fam: "day",
      title: "Il giorno",
      // Where the targets come from is said in Goals (his 15 Nov), not under the verdict.
    },
    nutrients: {
      kcal: {
        v: v(eaten, "kcal"),
        planned: v(planned, "kcal"),
        t: targets?.kcal ?? null,
        // Coloured by its zones like a macro, only against a real target (his 15 Nov).
        ...(targets?.kcal && basis ? { zones: kcalRange(basis).zones } : {}),
      },
      macros: MACROS.map(([key, f]) => ({
        key,
        v: v(eaten, f),
        planned: v(planned, f),
        ...floorOf(lacks(f)),
        t: targets?.[f] ?? null,
        sources: (sources[f] ?? []).map((s): [string, number] => [
          s.name,
          Number(s.amount),
        ]),
        ...(estimates.size > 0 ? { parts: split[f] } : {}),
        ...zones(RANGE[f]),
        ...(basis && estimates.size > 0 ? { partZones: kindZones(f, basis) } : {}),
      })),
      ...(estimates.size > 0
        ? {
            micros: withOthers(
              floors(
                microsOf(eatenMicros, microTargets, undefined, false, plannedMicros),
                lacks,
              ),
              meals,
              estimates,
            ),
          }
        : {}),
      limits,
    },
  };
}

/**
 * Where the day's targets come from, in words (dossiers/targets.md §5: every
 * number traceable): «dispendio ≈ 2.533 ± 224 kcal − 322 per il ritmo
 * dell'obiettivo (−0,5 %/sett.)»; without a weight goal, the deficit of Goals (FD-21).
 */
export function targetWords(t: FoodTargets | null): string {
  if (t === null)
    return "obiettivi da calcolare: servono pesate e sesso, anno e altezza nelle impostazioni";
  if (t.from === "day") return "obiettivi fissati per questo giorno";
  const b = t.basis;
  if (!b?.expenditureKcal) return "obiettivi della settimana dal " + F.date(t.since);
  const deficit = b.deficitKcal ?? 0;
  const why =
    deficit === 0
      ? ""
      : (deficit > 0 ? " − " : " + ") +
        F.num(Math.abs(deficit), "kcal") +
        (b.deficitFrom === "pace"
          ? " per il ritmo dell'obiettivo" +
            (b.ratePctWeek != null ? " (" + F.n(b.ratePctWeek, 2) + " %/sett.)" : "")
          : " di deficit dai tuoi obiettivi");
  return (
    "dispendio " +
    F.approx(b.expenditureKcal, "kcal") +
    (b.sigmaKcal ? " ± " + F.num(b.sigmaKcal, "") : "") +
    why +
    shareWords(t.kcal, b.weekKcal) +
    (b.least
      ? " · non sotto " + F.num(b.least, "kcal")
      : b.floored
        ? " · non sotto il metabolismo basale"
        : "") +
    " · dal " +
    F.date(t.since)
  );
}

/** BD-31: the day's share of its week, so the words add up to the number shown. */
function shareWords(kcal: number, week: number | undefined): string {
  if (week === undefined || kcal === week) return "";
  const d = kcal - week;
  return d > 0
    ? " + " + F.num(d, "kcal") + ": sessione in questo giorno"
    : " − " + F.num(-d, "kcal") + ": vanno ai giorni con sessione";
}

/**
 * The kinds a guideline speaks of (dossiers/ranges.md): free sugars, saturated
 * and trans fat, omega-3 and omega-6, inulin/FOS. The others (protein
 * quality, whole or refined starch, MUFA, other fibres) have no line to judge
 * against: they stay unjudged rather than invented.
 */
function kindZones(f: "protein" | "carbs" | "fat" | "fibre", b: DayBasis) {
  const z = (r: Range) => r.zones;
  if (f === "carbs") return { free: z(sugarsRange(b)) };
  if (f === "fat")
    return {
      sfa: z(saturatedRange(b)),
      trans: z(transRange(b)),
      n3: z(omega3Range(b)),
      pufa6: z(omega6Range(b)),
    };
  if (f === "fibre") return { inulin: z(inulinRange()) };
  return {};
}

/** The group of the compounds beside Vitamins e Minerals (FD-65; his Q-30 (2)(a), 24 Nov). */
export const COMPOUNDS_GROUP = "Composti";
export { compoundItems };

/**
 * «Composti» under the micros (dossiers/ranges.md §6, FD-65), each only when
 * present and judged like a limit: the day's caffeine against 400 mg (EFSA
 * 2015), creatine against 3 g (ISSN: 3–5 g a day; what counts is days taken,
 * said on its box), taurine against 3 g (Shao & Hathcock 2008).
 */
function withOthers(
  m: NonNullable<NutrientsData["micros"]>,
  meals: readonly DayItem[],
  estimates: ReadonlyMap<string, Record<string, string>>,
): NonNullable<NutrientsData["micros"]> {
  const sum = { caffeine: 0, creatine: 0, taurine: 0 };
  const plan = { caffeine: 0, creatine: 0, taurine: 0 };
  for (const i of meals) {
    const to = i.status === "done" ? sum : i.status === "planned" ? plan : null;
    if (!to) continue;
    const servings = storedServings(i);
    const c = mealCompounds(i.lines, servings, estimates);
    to.caffeine += c.caffeine;
    to.creatine += c.creatine;
    to.taurine += c.taurine;
  }
  const items = compoundItems(sum, plan);
  return items.length
    ? { ...m, groups: [...m.groups, { name: COMPOUNDS_GROUP, items }] }
    : m;
}

/**
 * A meal's leucine, estimated from its protein's quality (no food carries it
 * yet): ≈ 9 % of high-quality protein (dairy, eggs, meat), 8 % medium, 6.5 %
 * low (most plants), 7.5 % unknown (Norton 2009; van Vliet 2015). ISSN 2017:
 * ≈ 2.5 g a meal makes the most of muscle protein synthesis; from 1.5 g «ok».
 */
const LEUCINE_SHARE: Record<string, number> = {
  high: 0.09,
  medium: 0.08,
  low: 0.065,
  none: 0.075,
};
function leucineNote(parts: Record<string, number> | undefined) {
  const g = Object.entries(parts ?? {}).reduce(
    (a, [k, v]) => a + v * (LEUCINE_SHARE[k] ?? 0.075),
    0,
  );
  if (g < 0.3) return {};
  // Judged as it is shown, to one decimal: «≈ 2,5 g» is ideal.
  const r = Math.round(g * 10) / 10;
  const state: State = r >= 2.5 ? "good" : r >= 1.5 ? "warn" : "bad";
  return {
    extras: [{ t: "leucina " + F.approx(g, "g") + " (stima, 2,5 g ideale)", state }],
  };
}

/** A meal's protein (ISSN 2017): 0.25–0.4 g/kg makes the most of a meal; less is only «ok». */
/**
 * A meal's zones for carbs, fat and fibre (his 21 Nov, §146: each macro its arrow): the day's
 * ranges scaled to the meal's share of the day's energy — a third of the energy, a third of each
 * edge. Decided by Claude, a change to FD-35 («a meal is judged only on protein»): undo by
 * dropping this. Protein keeps its own per-meal zones (`mealProteinZones`).
 */
function share(
  key: string,
  weightKg: number | null,
  dayKcal: number | null,
  mealKcal: number,
): { zones?: { from: number; level: "danger" | "bad" | "fair" | "good" }[] } {
  const r = { carbs: carbsRange, fat: fatRange, fiber: fibreRange }[key];
  if (!r || !dayKcal || !(mealKcal > 0)) return {};
  const k = mealKcal / dayKcal;
  return {
    zones: r({ weightKg, kcal: dayKcal }).zones.map((z) => ({ ...z, from: z.from * k })),
  };
}

const mealProteinZones = (weightKg: number | null) =>
  weightKg === null
    ? {}
    : {
        zones: [
          { from: 0, level: "fair" as const },
          { from: 0.25 * weightKg, level: "good" as const },
        ],
      };

/**
 * A meal's carbs' glycaemic load, estimated from their kinds (no food carries
 * its GI yet): whole starch ≈ 50, refined starch and tubers ≈ 70, fruit and
 * milk sugars ≈ 40, free sugars ≈ 65, unknown 60 (Atkinson 2008, the
 * international GI tables). A meal's GL ≤ 10 is low, 11–19 medium, ≥ 20 high.
 */
const GI: Record<string, number> = { whole: 50, refined: 70, intrinsic: 40, free: 65 };
function carbsNote(parts: Record<string, number> | undefined) {
  const p = parts ?? {};
  const all = Object.values(p).reduce((a, v) => a + v, 0);
  if (all < 5) return {};
  const gl = Object.entries(p).reduce((a, [k, v]) => a + (v * (GI[k] ?? 60)) / 100, 0);
  const r = Math.round(gl);
  const state: State = r <= 10 ? "good" : r < 20 ? "warn" : "bad";
  const free = p["free"] ?? 0;
  return {
    extras: [
      { t: "carico glicemico " + F.approx(r, "") + " (stima)", state },
      ...(free >= 0.5 ? [{ t: "zuccheri liberi " + F.num(free, "g") }] : []),
    ],
  };
}

/** A meal's omega-3, and the food most of it came from when one did. */
function fatNote(foods: NonNullable<NutrientsData["foods"]>, all: number) {
  if (all < 0.1) return {};
  const top = foods
    .map((f) => [f.name, f.macros.fat?.["n3"] ?? 0] as const)
    .sort((a, b) => b[1] - a[1])[0];
  const most =
    foods.length > 1 && top && top[1] / all >= 0.6 ? ", per lo più da " + top[0] : "";
  return { extras: [{ t: "omega-3 " + F.num(all, "g") + most }] };
}

/** Inulin is well tolerated in steps (ranges.md: up to ≈ 10 g a day); most of a meal's fibre from it says so. */
function fibreNote(parts: Record<string, number> | undefined) {
  const p = parts ?? {};
  const all = Object.values(p).reduce((a, v) => a + v, 0);
  const inulin = p["inulin"] ?? 0;
  return inulin >= 3 && inulin / all >= 0.5
    ? {
        extras: [
          {
            t: "l’inulina è quasi tutta la fibra: meglio a dosi graduali",
            state: "warn" as State,
          },
        ],
      }
    : {};
}

/** A food's macros as its row draws them: by kind when the estimates are known, else whole. */
const foodMacros = (k: ReturnType<typeof macroKinds>, known: boolean) => {
  const whole = (m: Record<string, number>) =>
    known ? m : { all: Object.values(m).reduce((a, v) => a + v, 0) };
  return {
    protein: whole(k.protein),
    carbs: whole(k.carbs),
    fat: whole(k.fat),
    fiber: whole(k.fibre),
  };
};

/**
 * A meal's foods for its window (L2): each line with its grams per macro and
 * kind. Without any estimate the kinds are unknown: each macro is one piece
 * («all», which the kit draws in the macro's own colour).
 */
function mealFoods(
  meal: DayItem,
  estimates: ReadonlyMap<string, Record<string, string>>,
  /** For each food's own score per 100 kcal (MOD-61): a part scored as its whole is. */
  targets: FoodTargets | null = null,
  microTargets: readonly MicroTarget[] | null = null,
): NonNullable<NutrientsData["foods"]> {
  const servings = storedServings(meal);
  return meal.lines.map((l) => {
    const est = lineEstimates(l, estimates);
    const k = macroKinds([{ ...l, ...(est ? { estimates: est } : {}) }], servings);
    const kcal = Number(lineTotals([l], servings)["kcal"] ?? 0);
    const own = foodScore(l.values, est, targets, microTargets, est?.["group"])?.value;
    return {
      key: l.id,
      ...(own != null ? { score: own } : {}),
      name: l.name || "Senza nome",
      amount:
        F.num(Number(l.quantity) * Number(servings ?? "1"), l.unit) +
        (kcal > 0 ? " · " + F.n(kcal, 0) + " kcal" : ""),
      kcal,
      macros: foodMacros(k, estimates.size > 0),
      // its micros as eaten (after its preps): the box's micro columns show it when it is lit (Q-334 A)
      ...(est
        ? {
            micros: dayMicros([
              { servings, lines: [{ ...l, estimates: est }] },
            ]) as Record<string, number>,
          }
        : {}),
    };
  });
}

/**
 * A meal's micros: what it brought next to what the whole day needs, not
 * judged (a meal is not meant to cover the day).
 */
function mealMicros(
  meal: DayItem,
  estimates: ReadonlyMap<string, Record<string, string>>,
  targets: readonly MicroTarget[] | null,
): NutrientsData["micros"] | undefined {
  // a stima's are typed here: every one, «—» while unknown, as a food's own box (W-56, W-171)
  const mealEstimate = isMealEstimate(meal);
  if (estimates.size === 0 && !mealEstimate) return undefined;
  const m = microsOf(
    dayMicros([food(meal, estimates)]),
    targets,
    undefined,
    mealEstimate,
  );
  if (m.groups.length === 0) return undefined;
  const lacks = (k: string | undefined) =>
    !!k && meal.lines.some((l) => lineEstimates(l, estimates)?.[k] === undefined);
  return {
    // the Library's own count for the same meal (Q-192, one truth): «n su m coperti · stime»
    summary: m.summary,
    groups: m.groups.map((g) => ({
      name: g.name,
      items: g.items.map(({ key, name, v, t, unit, unknown }) => ({
        ...(key ? { key } : {}),
        name,
        v,
        t,
        unit,
        // a line whose food does not carry it (an estimate carries none): a floor (Q-283 (a))
        ...(unknown
          ? { unknown }
          : !mealEstimate && lacks(key ?? MICRO_KEY.get(name))
            ? { atLeast: true }
            : {}),
      })),
    })),
  };
}

/**
 * A meal's nutrients: its thin macro bars (L0), and its window when its box
 * opens (L2: its foods, kcal, kinds, where each came from, notes, micros). What it brought (or will
 * bring, when planned), split into kinds, against the day's targets (Goals, PL-61); a
 * slot's share is not stored (PL-60); without day targets the bars share one scale. Null for a meal with nothing to show (a coffee).
 */
export function mealL0(
  meal: DayItem,
  targets: FoodTargets | null,
  estimates: ReadonlyMap<string, Record<string, string>> = new Map(),
  /** The reference weight: the protein's zones per meal; null leaves them out. */
  weightKg: number | null = null,
  /** E5's micro targets: the day's need next to each of the meal's micros. */
  microTargets: readonly MicroTarget[] | null = null,
  /**
   * Its ruolo in its day (FD-55): the zones «porzione» is judged on and what the ruolo's meals
   * hold together — the others are judged with it (Q-73); none: the old shares.
   */
  part: { portion: Portion; got: Record<keyof Portion["ranges"], number> } | null = null,
): NutrientsData | null {
  if (!hasField(meal.kind, "role")) return null;
  const sums = lineTotals(meal.lines, storedServings(meal));
  const v = (f: string) => Number(sums[f] ?? 0);
  // one whose ingredients are not known shows what is missing, not nothing (recipe-rough, S2)
  if (!isMealEstimate(meal) && MACROS.every(([, f]) => v(f) === 0)) return null;
  // a measure no line carries is unknown, never 0: drawn «—», unjudged (FOOD-41, Q-280 (a))
  const unknown = (f: string) =>
    sums[f] === undefined
      ? { unknown: true }
      : // some lines carry it, some do not: the sum is a floor (Q-282 (a))
        meal.lines.some((l) => l.values[f] === undefined)
        ? { atLeast: true }
        : {};
  // The meal's own kinds, eaten or planned (dayFood's are only what was eaten).
  const kinds = macroKinds(
    meal.lines.map((l) => {
      const est = lineEstimates(l, estimates);
      return est ? { ...l, estimates: est } : l;
    }),
    storedServings(meal),
  );
  const foods = mealFoods(meal, estimates, targets, microTargets);
  const mealEstimate = isMealEstimate(meal);
  const known = estimates.size > 0 || mealEstimate;
  // a stima's sugars are the label's until its free ones are typed
  const free =
    known && !(mealEstimate && meal.lines[0]!.values["carbs_free"] === undefined);
  const micros = mealMicros(meal, estimates, microTargets);
  // Its limits, against the day's targets (his 20 Nov «dovrebbero portarli»); its macros judged
  // against the day's ranges scaled to its energy (§146, `share`).
  const dayKcal = targets?.kcal ?? null;
  const portion = part?.portion ?? null;
  const rest = (f: keyof Portion["ranges"]) => {
    const others = part ? part.got[f] - v(f) : 0;
    return others > 0.5 ? { others } : {};
  };
  const limits = mealLimits(v, free ? (kinds.carbs["free"] ?? 0) : null, targets).map(
    (l) => ({
      ...l,
      ...unknown(mealEstimate && l.name ? "carbs_free" : LIMIT_FIELD[l.key]),
    }),
  );
  const NOTE = {
    protein: () => leucineNote(kinds.protein),
    carbs: () => carbsNote(kinds.carbs),
    fat: () => fatNote(foods, kinds.fat["n3"] ?? 0),
    fibre: () => fibreNote(kinds.fibre),
  };
  // a rough food's numbers are its own line's: where each comes from (MOD-12)
  const own = mealEstimate ? meal.lines[0]! : undefined;
  return {
    foods,
    ...(own
      ? {
          sources: Object.fromEntries(
            Object.keys(own.values).map((f) => [f, own.sources?.[f] ?? null]),
          ),
        }
      : {}),
    // no verdict on a meal's kcal: its ruolo's would sit beside the meal's own number and
    // read as the meal's (28 Nov, «yc»); it waits for the band on top (W-17). The macros keep it.
    ...(mealEstimate && sums["kcal"] === undefined
      ? {}
      : { kcal: { v: v("kcal"), t: targets?.kcal ?? null } }),
    macros: MACROS.map(([key, f]) => ({
      key,
      v: v(f),
      t: targets?.[f] ?? null,
      ...(known ? { parts: kinds[f] } : {}),
      ...(portion
        ? { zones: portion.ranges[f].zones, ...rest(f) }
        : key === "protein"
          ? mealProteinZones(weightKg)
          : share(key, weightKg, dayKcal, v("kcal"))),
      ...(known ? NOTE[f]() : {}),
      ...unknown(f),
    })),
    ...(micros ? { micros } : {}),
    ...(limits.length ? { limits } : {}),
  };
}

type MicroItem = NonNullable<NutrientsData["micros"]>["groups"][number]["items"][number];

const MICRO_GROUPS: [string, [Micro, string][]][] = [
  [
    "Vitamine",
    [
      ["vitA", "A"],
      ["vitC", "C"],
      ["vitD", "D"],
      ["vitE", "E"],
      // «K1», the fillochinone EFSA's value and USDA's number are of — and «K» is potassium's symbol
      ["vitK", "K1"],
      ["b12", "B12"],
      ["folate", "Folati"],
      ["choline", "Colina"],
    ],
  ],
  [
    "Minerali",
    [
      ["ca", "Calcio"],
      ["fe", "Ferro"],
      ["zn", "Zinco"],
      ["mg", "Magnesio"],
      ["k", "Potassio"],
      ["na", "Sodio"],
      ["i", "Iodio"],
      ["se", "Selenio"],
    ],
  ],
];
/** A micro's word (the sky's name) → its field. */
const MICRO_KEY = new Map(
  MICRO_GROUPS.flatMap(([, list]) => list.map(([m, label]) => [label, m] as const)),
);
const MICRO_UNIT: Record<Micro, string> = {
  vitA: "µg",
  vitC: "mg",
  vitD: "µg",
  vitE: "mg",
  vitK: "µg",
  b12: "µg",
  folate: "µg",
  choline: "mg",
  ca: "mg",
  fe: "mg",
  zn: "mg",
  mg: "mg",
  k: "mg",
  na: "mg",
  i: "µg",
  se: "µg",
};

/**
 * The micros the eaten foods carried, against E5's targets: met is good;
 * short is warn from half the target, bad under it; over an upper level
 * that judges the whole day (or sodium's safe intake) is bad. Only micros
 * some food carried an estimate for are shown: no "0 of 750" from no data —
 * except on a food's own box (`every`), where one not stored is «—», to be typed.
 */
export function microsOf(
  eaten: Partial<Record<Micro, number>>,
  targets: readonly MicroTarget[] | null,
  /** Field → where its number comes from (a food's box, his §224): each row then says it. */
  origins?: Record<string, string>,
  /** A food's own box: every micro, one not stored drawn «—» to be typed (R-311, W-165, W-171). */
  every = false,
  /** What the planned still bring (FD-34, W-142 (1)): judged with the eaten, drawn hatched. */
  planned: Partial<Record<Micro, number>> = {},
): NonNullable<NutrientsData["micros"]> {
  const by = new Map((targets ?? []).map((t) => [t.micro, t]));
  let met = 0;
  let judged = 0;
  const groups = MICRO_GROUPS.map(([name, list]) => ({
    name,
    items: list.flatMap(([m, label]): MicroItem[] => {
      const plan = planned[m] ?? 0;
      const v = eaten[m] ?? (plan > 0 ? 0 : undefined);
      const t = by.get(m);
      if (v === undefined)
        return every
          ? [
              {
                key: m,
                name: label,
                v: 0,
                t: t?.value ?? null,
                unit: t?.unit ?? MICRO_UNIT[m],
                unknown: true,
              },
            ]
          : [];
      // its field always: its «cos'è» is read by it (Q-304 (a)); changed in place only where a save is given
      const own = { key: m, ...(origins?.[m] ? { origin: origins[m] } : {}) };
      if (!t) return [{ ...own, name: label, v, t: null, unit: MICRO_UNIT[m] }];
      const range = microRange(t);
      const all = v + plan;
      const s = microState(all, t);
      if (!NOT_COUNTED.has(m)) {
        judged++;
        if (s === "met") met++;
      }
      // short of its target, the row's colour is its zone's (FD-40): under an AI «ok», never
      // pessimo; a PRI pessimo only under its AR
      const state: State =
        s === "met"
          ? "good"
          : s === "over" || levelAt(all, range) === "bad"
            ? "bad"
            : "warn";
      return [
        {
          ...own,
          name: label,
          v,
          ...(plan > 0 ? { planned: plan } : {}),
          t: t.value,
          unit: t.unit,
          state,
          zones: range.zones,
        },
      ];
    }),
  })).filter((g) => g.items.length > 0);
  return {
    summary: targets
      ? met + " su " + judged + " coperti · stime"
      : "stime · per gli obiettivi servono sesso ed età",
    groups,
  };
}

/**
 * The day's bars with each meal as a part (his 21 Nov, §143): «Il giorno»'s own data, eaten and
 * planned, its macros drawn per meal so a meal's box can show the day with its own share lit
 * (VIS-50's light) — the level above the meal's (drill down · roll up, VIS-70).
 */
export function dayByMeal(
  day: NutrientsData,
  items: readonly DayItem[],
  estimates: ReadonlyMap<string, Record<string, string>>,
  name: (i: DayItem) => string,
): NutrientsData {
  const known = estimates.size > 0;
  return {
    ...day,
    foods: items
      // What was eaten or will be, made of lines (a meal; a coffee has none).
      .filter((i) => isEaten(i.kind.key) && i.lines.length > 0 && i.status !== "skipped")
      .map((i) => {
        const servings = storedServings(i);
        const k = macroKinds(
          i.lines.map((l) => {
            const est = lineEstimates(l, estimates);
            return est ? { ...l, estimates: est } : l;
          }),
          servings,
        );
        const kcal = Number(lineTotals(i.lines, servings)["kcal"] ?? 0);
        return {
          key: i.id,
          name: name(i),
          amount: F.num(Math.round(kcal), "kcal"),
          kcal,
          macros: foodMacros(k, known),
        };
      }),
  };
}

/**
 * A meal's limits against the day's targets (his 20 Nov «dovrebbero portarli», FD-33): free
 * sugars from the kinds when known (else total sugars), saturated fat, salt. None without the
 * day's kcal. One rule for a meal on the day and a meal in the Library (his §183, «limiti»).
 */
/** A limit's field in the lines. */
export const LIMIT_FIELD = {
  sugars: "sugars",
  sat: "saturatedFat",
  salt: "salt",
} as const;

export function mealLimits(
  v: (field: string) => number,
  freeSugars: number | null,
  targets: FoodTargets | null,
): NonNullable<NutrientsData["limits"]> {
  const dayKcal = targets?.kcal ?? null;
  if (!dayKcal) return [];
  return [
    freeSugars !== null
      ? { key: "sugars", name: "Zuccheri liberi", v: freeSugars, t: (dayKcal * 0.1) / 4 }
      : { key: "sugars", v: v("sugars"), t: targets?.sugars ?? (dayKcal * 45) / 1000 },
    { key: "sat", v: v("saturatedFat"), t: targets?.saturatedFat ?? (dayKcal * 0.1) / 9 },
    { key: "salt", v: v("salt"), t: targets?.salt ?? 5 },
  ];
}
