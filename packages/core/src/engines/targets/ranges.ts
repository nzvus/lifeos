/**
 * E5 — ranges: how far from good each number is (dossiers/ranges.md, approved
 * as recommended 2026-10-24). A range is ordered zones on one number, each
 * from its edge up to the next one's, the last open:
 *   danger «da evitare» · bad «pessimo» · fair «ok» · good «ottimo».
 * Edges scale with the reference weight W (kg) and the day's energy E (kcal):
 *   protein   bad < 0.83 W (EFSA PRI) · fair · good 1.6–2.2 W (Morton 2018)
 *             · fair past it, its score down to 3.0 W: more shows little use, no harm
 *             (Devries 2018; ISSN 2026); without W, 10–35 % of E (EFSA/IOM)
 *   fat       bad < 15 % E · fair · good 20–35 % E (EFSA) · fair to 40 % · bad
 *   carbs     bad < 130 g (EFSA's figure for the brain; its use as a line is this
 *             engine's), never for what the app itself planned · fair · good from
 *             3 W (ACSM 2016; 5 W on a hard day), at most 45 % E, to 60 % E (EFSA)
 *             · fair to 65 % · bad
 *   fibre     bad < 10 g/1 000 E · fair · good from 14 g/1 000 E and 25 g
 *             (EFSA, IOM) · fair past 60 g (GI symptoms)
 *   sugars    free sugars: good < 5 % E · fair to 10 % · bad · danger > 20 % (WHO)
 *   saturated good < 10 % E (WHO) · fair to 12 % · bad
 *   salt      good ≤ 5 g (WHO) · fair to 7.5 · bad · danger > 12.5
 *   micros    with a PRI: bad < AR · fair · good from the PRI; with an AI
 *             only: fair < AI, never bad (IOM 2000); danger past an UL that
 *             judges the total; sodium as salt (1.5× and 2.5× its 2 g)
 *   caffeine  good ≤ 400 mg a day · bad · danger > 600; at bedtime good
 *             < 50 mg · fair to 100 · bad (EFSA 2015)
 *   inulin    good ≤ 10 g · fair to 20 · bad (Bonnema 2010)
 *   kinds     trans: good < 1 % E · bad (WHO 2023); omega-3: fair under
 *             0.5 % E (EFSA's ALA AI) · good; omega-6: fair under 4 % E
 *             (EFSA's linoleic AI) · good to 10 % · fair (the 10 % is this
 *             engine's choice: no guideline sets an upper line)
 * Edges past a guideline's one line (1.5× and 2.5× a limit, the 12 % of
 * saturated, 3.0 W of protein) are this engine's choices, said as such.
 * Score of a number, 0–1: good 1; fair from 1 at the good edge to 0.5 at
 * its far edge; bad from 0.5 to 0; danger 0. An open zone is as wide as
 * the zone before it.
 */
import { ZINC_BY_PHYTATE, type MicroTarget } from "./micros";

type Level = "danger" | "bad" | "fair" | "good";
/** `far`: where the score of an open zone is at its lowest; none: as wide as the zone before it. */
export type Zone = { from: number; level: Level; far?: number };
export type Range = { unit: string; zones: Zone[]; source: string };

export const LEVEL_WORDS: Record<Level, string> = {
  danger: "da evitare",
  bad: "pessimo",
  fair: "ok",
  good: "ottimo",
};

/** Zones from edges: [level, from][]; edges forced non-decreasing, empty zones dropped, equal neighbours merged. */
function zones(unit: string, source: string, list: [Level, number][]): Range {
  const out: Zone[] = [];
  let last = 0;
  for (const [level, at] of list) {
    const from = Math.max(last, at);
    last = from;
    if (out.length && out[out.length - 1]!.from === from) out.pop();
    if (out.length && out[out.length - 1]!.level === level) continue;
    out.push({ from, level });
  }
  return { unit, zones: out, source };
}

/** A line that is itself still inside («up to 400 mg»): the zone past it starts a hair later. */
const past = (line: number) => line * (1 + 1e-9);

export function levelAt(v: number, r: Range): Level {
  let level = r.zones[0]!.level;
  for (const z of r.zones) if (v >= z.from) level = z.level;
  return level;
}

/**
 * `soFar`: a day still going is not judged for what it has yet to reach,
 * only for what it went over (dossiers/ranges.md §7): under its good zone
 * a number scores 1.
 */
export function rangeScore(v: number, r: Range, soFar = false): number {
  const zs = r.zones;
  const good = zs.find((z) => z.level === "good");
  if (soFar && good && v < good.from) return 1;
  let i = 0;
  for (let k = 0; k < zs.length; k++) if (v >= zs[k]!.from) i = k;
  const z = zs[i]!;
  if (z.level === "good") return 1;
  if (z.level === "danger") return 0;
  const lo = z.from;
  const hi = zs[i + 1]?.from ?? z.far ?? lo + (lo - (zs[i - 1]?.from ?? 0));
  // Which side the good zone is on: below (the zone climbs away from it) or above.
  const goodBelow = zs.slice(0, i).some((x) => x.level === "good");
  const span = hi - lo || 1;
  const far = goodBelow ? Math.min(1, (v - lo) / span) : Math.min(1, (hi - v) / span);
  const t = Math.max(0, far);
  return z.level === "fair" ? 1 - 0.5 * t : 0.5 - 0.5 * t;
}

/**
 * Whether a sum that some of its parts do not say (a floor, FD-06) can be judged: only past the
 * mark that what is missing cannot undo (Q-282 (a)) — in its good zone, or, for a limit (good from
 * 0), over it.
 */
export function floorKnown(v: number, zones: readonly Zone[]): boolean {
  const good = zones.findIndex((z) => z.level === "good");
  if (good < 0) return false;
  const from = zones[good]!.from;
  return v >= (from > 0 ? from : (zones[good + 1]?.from ?? Infinity));
}

export type DayBasis = {
  /** Reference weight, kg; null when unknown. */
  weightKg: number | null;
  /** The day's energy, kcal: its target, else what it holds. */
  kcal: number;
  hardDay?: boolean | undefined;
  /** The carbs the app itself planned for the day (`plannedCarbs`): never «pessimo». */
  plannedCarbs?: number | null;
};

/** The day's carbs worked out by the app; a number the person gave the day is theirs. */
export const plannedCarbs = (
  t: { from: "day" | "week"; carbs: number | null } | null,
): number | null => (t?.from === "week" ? t.carbs : null);

const pctE = (b: DayBasis, pct: number, kcalPerG: number) =>
  (b.kcal * pct) / 100 / kcalPerG;

/**
 * The day's kcal against its target (his 15 Nov: «la barra delle calorie dovrebbe colorarsi
 * anche lei in base ai range»). No guideline sets these edges: they are the app's (FD-30 «*»),
 * said in the source: ottimo within ±5 % of the target, ok to ±10 %, pessimo past it, da
 * evitare past +25 %.
 */
export function kcalRange(b: DayBasis): Range {
  const t = b.kcal;
  return zones("kcal", "dell'app*: ottimo entro ±5 % dell'obiettivo, ok entro ±10 %", [
    ["bad", 0],
    ["fair", 0.9 * t],
    ["good", 0.95 * t],
    ["fair", 1.05 * t],
    ["bad", 1.1 * t],
    ["danger", 1.25 * t],
  ]);
}

export function proteinRange(b: DayBasis): Range {
  const W = b.weightKg;
  if (W === null)
    return zones("g", "EFSA/IOM, 10–35 % kcal", [
      ["bad", 0],
      ["good", pctE(b, 10, 4)],
      ["fair", pctE(b, 35, 4)],
    ]);
  const r = zones("g", "Morton 2018: 1,6–2,2 g/kg", [
    ["bad", 0],
    ["fair", 0.83 * W],
    ["good", 1.6 * W],
    // in whole grams, as the plan asks them (FD-22): what it asks is inside
    ["fair", past(Math.round(2.2 * W))],
  ]);
  return {
    ...r,
    zones: r.zones.map((z, i) => (i === r.zones.length - 1 ? { ...z, far: 3 * W } : z)),
  };
}

export function fatRange(b: DayBasis): Range {
  return zones("g", "EFSA 2010: 20–35 % kcal", [
    ["bad", 0],
    ["fair", pctE(b, 15, 9)],
    ["good", pctE(b, 20, 9)],
    ["fair", pctE(b, 35, 9)],
    ["bad", pctE(b, 40, 9)],
  ]);
}

/** EFSA 2010: what the brain is estimated to need, g a day; as a line under which to warn, the app's own. */
const LEAST_CARBS = 130;

export function carbsRange(b: DayBasis): Range {
  // Per kg, but never past 45 % of the day's energy: a short day cannot ask 3 g/kg.
  const low = Math.min(
    pctE(b, 45, 4),
    b.weightKg === null ? Infinity : (b.hardDay ? 5 : 3) * b.weightKg,
  );
  return zones("g", "ACSM 2016: 3–5 g/kg; EFSA 2010: ≤ 60 % kcal", [
    ["bad", 0],
    ["fair", Math.min(LEAST_CARBS, low, b.plannedCarbs ?? Infinity)],
    ["good", low],
    ["fair", pctE(b, 60, 4)],
    ["bad", pctE(b, 65, 4)],
  ]);
}

export function fibreRange(b: DayBasis): Range {
  return zones("g", "EFSA 2010 e IOM 2005: 14 g/1.000 kcal, almeno 25 g", [
    ["bad", 0],
    ["fair", (10 * b.kcal) / 1000],
    ["good", Math.max(25, (14 * b.kcal) / 1000)],
    ["fair", 60],
  ]);
}

export function sugarsRange(b: DayBasis): Range {
  return zones("g", "OMS 2015: < 10 % kcal, meglio < 5 %", [
    ["good", 0],
    ["fair", pctE(b, 5, 4)],
    ["bad", pctE(b, 10, 4)],
    ["danger", pctE(b, 20, 4)],
  ]);
}

export function saturatedRange(b: DayBasis): Range {
  return zones("g", "OMS 2023: < 10 % kcal", [
    ["good", 0],
    ["fair", pctE(b, 10, 9)],
    ["bad", pctE(b, 12, 9)],
  ]);
}

/** A limit with one guideline line: fair to 1.5×, bad to 2.5×, then danger. */
function limit(unit: string, source: string, max: number): Range {
  return zones(unit, source, [
    ["good", 0],
    ["fair", past(max)],
    ["bad", 1.5 * max],
    ["danger", 2.5 * max],
  ]);
}

export const saltRange = (): Range => limit("g", "OMS 2023: < 5 g", 5);

/** EFSA's average requirements (2017 summary), where a PRI is set. */
const AR: Partial<Record<MicroTarget["micro"], (t: MicroTarget) => number>> = {
  vitA: (t) => (t.value === 750 ? 570 : 490),
  vitC: (t) => (t.value === 110 ? 90 : 80),
  folate: () => 250,
  ca: (t) => (t.value === 1000 ? 860 : 750),
  fe: (t) => (t.value === 16 ? 7 : 6),
  // zinc's AR at the phytate level its PRI was read at (the same row of the same table)
  zn: (t) =>
    Object.values(ZINC_BY_PHYTATE)
      .flatMap((x) => [x.male, x.female])
      .find(([, pri]) => pri === t.value)?.[0] ?? t.value * 0.75,
};

export function microRange(t: MicroTarget): Range {
  if (t.kind === "safe") return limit(t.unit, "EFSA 2019", t.value);
  const ul = t.upper && t.upper.scope === "total" ? t.upper.value : null;
  const list: [Level, number][] =
    t.kind === "PRI"
      ? [
          ["bad", 0],
          ["fair", AR[t.micro]?.(t) ?? t.value * 0.75],
          ["good", t.value],
        ]
      : [
          ["fair", 0],
          ["good", t.value],
        ];
  if (ul !== null) list.push(["danger", ul]);
  return zones(t.unit, "EFSA 2017", list);
}

export const caffeineDayRange = (): Range =>
  zones("mg", "EFSA 2015: fino a 400 mg", [
    ["good", 0],
    ["bad", past(400)],
    ["danger", 600],
  ]);

export const caffeineBedRange = (): Range =>
  zones("mg", "EFSA 2015; Drake 2013", [
    ["good", 0],
    ["fair", 50],
    ["bad", 100],
  ]);

/** Taurine a day (FD-65): fine up to 3 g, the observed safe level. */
export const taurineDayRange = (): Range =>
  zones("mg", "Shao & Hathcock 2008: fino a 3 g", [
    ["good", 0],
    ["bad", past(3000)],
  ]);

/**
 * Alcohol a day (FD-65), g: none is best and no amount is «ottimo» (no threshold for cancer, WHO
 * Europe 2023), up to the line of low risk is «ok», past it pessimo; from 60 g, WHO's heavy drinking.
 */
export const alcoholDayRange = (line: number): Range =>
  zones("g", "CREA 2018: basso rischio, non nullo", [
    ["good", 0],
    ["fair", 1e-6],
    ["bad", past(line)],
    ["danger", 60],
  ]);

/** The line of low risk: 2 units a day for men, 1 for women and from 65 years, none under 18
 * (CREA 2018); the lower of an adult's when the sex or the age is not known. */
export function alcoholLine(p: { sex?: string | null; age?: number | null }): number {
  if (p.age != null && p.age < 18) return 0;
  return p.sex === "male" && p.age != null && p.age < 65 ? 24 : 12;
}

/** EPA+DHA a day (FD-65), mg, judged on the week's mean: 250 (EFSA 2010). */
export const epaDhaRange = (): Range =>
  zones("mg", "EFSA 2010: 250 mg, in media nella settimana", [
    ["fair", 0],
    ["good", 250],
  ]);

/** Inulin and FOS each at its own line (Bonnema 2010: 10 g of inulin, 5 g of FOS). */
export const inulinRange = (): Range =>
  zones("g", "Bonnema 2010", [
    ["good", 0],
    ["fair", past(10)],
    ["bad", 20],
  ]);
export const fosRange = (): Range =>
  zones("g", "Bonnema 2010", [
    ["good", 0],
    ["fair", past(5)],
    ["bad", 10],
  ]);

export function transRange(b: DayBasis): Range {
  return zones("g", "OMS 2023: < 1 % kcal", [
    ["good", 0],
    ["bad", pctE(b, 1, 9)],
  ]);
}

export function omega3Range(b: DayBasis): Range {
  return zones("g", "EFSA 2010: ALA 0,5 % kcal", [
    ["fair", 0],
    ["good", pctE(b, 0.5, 9)],
  ]);
}

export function omega6Range(b: DayBasis): Range {
  return zones("g", "EFSA 2010: acido linoleico 4 % kcal", [
    ["fair", 0],
    ["good", pctE(b, 4, 9)],
    ["fair", pctE(b, 10, 9)],
  ]);
}
