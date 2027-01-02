/**
 * micro-sky.ts — what `MicroSky` draws (W-47 task 7; his Q-236 pick of 2 Dec: C «Skyline», the
 * bars scrolling sideways when they do not fit, tapped B «Etichetta»). Pure: data in, bars out.
 *
 * One piece, two readings (rule 01; the W-50 study §3): in a food each bar is its share of the
 * day's need, in its identity colour (`microShade`), no judgement; in the day the bar is coloured
 * by its zone, the good zone a faint band behind it, 100 % a line at two thirds of the
 * height (the scale runs to 150 %). Sale is the one limit drawn here (Q-249 (a)): sugars and
 * saturi are the rings' red arcs, so they are not drawn twice (rule 03).
 */
import { F } from "./format";
import {
  heatLevel,
  microShade,
  type HeatLevel,
  type NutrientsData,
} from "./nutrient-rows";
import { HEAT_COLOR } from "./heat";
import { groupedNeed } from "./typed-number";

type Micros = NonNullable<NutrientsData["micros"]>;
type Limits = NonNullable<NutrientsData["limits"]>;

export type SkyReading = "food" | "day";

export type SkyBar = {
  key: string;
  /** Its full name, for the label («Magnesio»). */
  name: string;
  /** Its symbol under the bar: periodic symbols, label letters (B9 = folate). */
  sym: string;
  /** Height of the fill, 0–1 of the scale; 0 without a target. */
  h: number;
  /** Where the planned take it, 0–1 of the scale (FD-34): hatched over the fill; null with none. */
  plan: number | null;
  /** The good zone, 0–1 of the scale (the day only). */
  band: { lo: number; hi: number } | null;
  color: string;
  /** The day's verdict, null in a food or without zones. */
  level: HeatLevel | null;
  /** «475 mg». */
  amount: string;
  /** «136%» of the need (of the ceiling for a limit); null without a target. */
  share: string | null;
  limit: boolean;
  /** The last of the limits with things to reach after it: a gap follows (Q-480 (a)). */
  gap?: boolean;
  /** A limit's week mean up to the day, 0–1 of the scale (FD-36: drawn as a tick). */
  mean: number | null;
  /** Where its number comes from («CREA», «tuo»), a food's (his §224). */
  origin: string | null;
  /** Its field («micro:fe», «salt») and stored number, for changing it in place (a food's,
   * Q-239 (a); sale too since W-52 (1)). */
  edit: { field: string; raw: number; grouped?: true } | null;
  /** Not stored (a food's own box, W-171): faint and empty, unlike a stored 0 (PAT-103). */
  unknown?: boolean;
  aria: string;
  /** The numbers it is drawn from, for what it says at a tap (`microSaid`, PAT-115). */
  raw: SkyRaw;
};

/** A bar's own numbers, in its unit. */
type SkyRaw = {
  unit: string;
  v: number;
  planned: number;
  t: number | null;
  atLeast: boolean;
  /** The good zone's two ends, where it has both (the day only). */
  zone: readonly [number, number] | null;
  mean?: number;
  meanDays?: number;
  byMean?: boolean;
  says?: string;
};

/** An amount as its line writes it: under 10 a tenth («0,3 mg», never «0 mg» beside «3%»). */
export const microNum = (v: number, unit: string) =>
  F.n(v, v < 10 ? 1 : 0) + "\u00a0" + F.unit(unit);
/** Sale's: under a gram two decimals, «0 g» beside «1%» read as a contradiction (W-93). */
export const saltNum = (v: number) =>
  v > 0 && v < 1 ? F.n(v, 2) + "\u00a0g" : F.num(v, "g");

const SYM: Record<string, string> = {
  Folati: "B9",
  Colina: "Col",
  Calcio: "Ca",
  Zinco: "Zn",
  Ferro: "Fe",
  Magnesio: "Mg",
  Potassio: "K",
  Sodio: "Na",
  Iodio: "I",
  Selenio: "Se",
  Caffeina: "Caf",
  Creatina: "Cr",
  Taurina: "Tau",
  Alcol: "Alc",
  "EPA + DHA": "EPA",
};
const LEVEL_WORD: Record<HeatLevel, string> = {
  good: "bene",
  fair: "quasi",
  bad: "lontano",
  danger: "troppo",
};
const STATE_LEVEL: Record<string, HeatLevel | null> = {
  good: "good",
  warn: "fair",
  bad: "bad",
};
/** The day's scale: 150 % of the need, so the good zone past 100 % is seen (study C). */
export const DAY_SCALE = 1.5;

/** A food's columns before its micros are read: every one its box will draw, in their order. */
const REST: Micros = {
  summary: "",
  groups: [
    ["A", "C", "D", "E", "K1", "B12", "Folati", "Colina"],
    ["Calcio", "Ferro", "Zinco", "Magnesio", "Potassio", "Sodio", "Iodio", "Selenio"],
  ].map((names, i) => ({
    name: String(i),
    items: names.map((name) => ({ name, v: 0, t: null, unit: "", unknown: true })),
  })),
};
/** The columns at rest while the micros are read (PAT-103): the caller's own if it has them. */
export const restingSky = (
  micros: Micros | undefined,
  limits: Limits | undefined,
  reading: SkyReading,
): SkyBar[] =>
  microSky(
    micros?.groups.length ? micros : REST,
    limits ?? [{ key: "salt", v: 0, t: 1, unknown: true }],
    reading,
  ).bars;

const pct = (x: number) => Math.round(x * 100) + "%";

export function microSky(
  micros: Micros | undefined,
  limits: Limits | undefined,
  reading: SkyReading,
): { bars: SkyBar[]; summary: string | null } {
  const M = reading === "day" ? DAY_SCALE : 1;
  const fill = (share: number) => Math.min(share, M) / M;
  const bars: SkyBar[] = [];
  // sale, the one limit here (Q-249 (a)), in sodium's place: sodium says the same fact in mg
  // (rule 03: «Sale 51 %» beside «Sodio 51 %» on his 30 Nov); first when no sodium is known
  let saltBar: SkyBar | null = null;
  const salt = limits?.find((l) => l.key === "salt");
  if (salt && salt.t > 0) {
    const v = salt.v + (salt.planned ?? 0);
    const saltPlan = !salt.unknown && (salt.planned ?? 0) > 0;
    const level =
      reading === "day" && !salt.unknown && salt.zones?.length
        ? heatLevel(v, salt.zones)
        : null;
    saltBar = {
      key: "salt",
      name: "Sale",
      sym: "Sale",
      // unknown: no mark at all, not a red 0 (FOOD-41, Q-280 (a))
      h: salt.unknown ? 0 : fill(salt.v / salt.t),
      plan: saltPlan ? fill(v / salt.t) : null,
      band: reading === "day" ? { lo: 0, hi: 1 / M } : null,
      color: salt.unknown ? "transparent" : level ? HEAT_COLOR[level] : "var(--tomato)",
      level,
      amount: salt.unknown
        ? "—"
        : (saltPlan ? "→\u00a0" : "") + (salt.atLeast ? "≥\u00a0" : "") + saltNum(v),
      share: salt.unknown ? "—" : pct(v / salt.t),
      limit: true,
      mean:
        reading === "day" && salt.mean !== undefined ? fill(salt.mean / salt.t) : null,
      origin: null,
      // a food's sale per 100 is edited on its bar, as the micros are (W-52 (1), Q-239 (a))
      // not stored: its field opens empty, as a micro's, never at a 0
      edit: { field: "salt", raw: salt.unknown ? NaN : salt.v },
      ...(salt.unknown ? { unknown: true } : {}),
      aria:
        "Sale " +
        (salt.unknown ? "non noto" : F.num(v, "g")) +
        " su " +
        F.num(salt.t, "g") +
        (level ? ", " + LEVEL_WORD[level] : ""),
      raw: {
        unit: "g",
        v: salt.v,
        planned: salt.planned ?? 0,
        t: salt.t,
        atLeast: !!salt.atLeast,
        zone: null,
        ...(reading === "day" && salt.mean !== undefined ? { mean: salt.mean } : {}),
        ...(salt.meanDays !== undefined ? { meanDays: salt.meanDays } : {}),
      },
    };
  }
  micros?.groups.forEach((g, gi) =>
    g.items.forEach((i, ii) => {
      // a day still going is judged on eaten + planned (FD-34, W-142 (1))
      const planned = i.unknown ? 0 : (i.planned ?? 0);
      const all = i.v + planned;
      const share = i.t && !i.unknown ? all / i.t : null;
      const zones = i.zones ?? [];
      // what is judged: the week's mean where the line is a week's (EPA+DHA, FD-65)
      const held = i.byMean && i.mean !== undefined && i.t ? i.mean / i.t : share;
      // the day's verdict: its zones, else the state the page judged (creatine, FD-65)
      const level =
        reading !== "day" || (i.atLeast && (held ?? 0) < 1)
          ? null
          : zones.length
            ? heatLevel(i.byMean && i.mean !== undefined ? i.mean : all, zones)
            : i.state
              ? (STATE_LEVEL[i.state] ?? null)
              : null;
      // the good zone: from its edge to the next zone's (or the scale's end)
      const good = zones.findIndex((z) => z.level === "good");
      const band =
        reading === "day" && i.t && good >= 0
          ? {
              lo: fill(zones[good]!.from / i.t),
              hi: zones[good + 1] ? fill(zones[good + 1]!.from / i.t) : 1,
            }
          : null;
      // a floor (some lines lack it) says so on its numbers (Q-283 (a))
      const floor = i.atLeast ? "≥\u00a0" : "";
      // not stored (a food's own box): «—», the bar empty, typed by a hold as any other (W-171)
      const amount = i.unknown
        ? "—"
        : (planned > 0 ? "→\u00a0" : "") + floor + microNum(all, i.unit);
      bars.push({
        key: i.key ?? i.name,
        name: i.name,
        sym: SYM[i.name] ?? i.name,
        h: i.t && !i.unknown ? fill(i.v / i.t) : 0,
        plan: planned > 0 && share !== null ? fill(share) : null,
        band,
        color: level ? HEAT_COLOR[level] : microShade(gi, ii, g.items.length),
        level,
        amount,
        // «≥» once, on its amount: the share follows it (rule 03)
        share: share === null ? null : pct(share),
        limit: i.limit === true,
        mean:
          reading === "day" && i.mean !== undefined && i.t ? fill(i.mean / i.t) : null,
        origin: i.origin ?? null,
        // not stored: the field opens empty (`MeasureNumber` writes no number for NaN), never «0»
        edit: i.key
          ? {
              field: "micro:" + i.key,
              raw: i.unknown ? NaN : i.v,
              ...(groupedNeed(i.t) ? { grouped: true } : {}),
            }
          : null,
        ...(i.unknown ? { unknown: true } : {}),
        aria:
          i.name +
          " " +
          (i.unknown ? "non noto" : amount) +
          (i.t ? " su " + F.num(i.t, i.unit) : "") +
          (level ? ", " + LEVEL_WORD[level] : ""),
        raw: {
          unit: i.unit,
          v: i.v,
          planned,
          t: i.t,
          atLeast: !!i.atLeast,
          // a limit's good zone starts at nothing: its line says it
          zone:
            band && zones[good]!.from > 0 && zones[good + 1]
              ? [zones[good]!.from, zones[good + 1]!.from]
              : null,
          ...(reading === "day" && i.mean !== undefined ? { mean: i.mean } : {}),
          ...(i.meanDays !== undefined ? { meanDays: i.meanDays } : {}),
          ...(i.byMean ? { byMean: true } : {}),
          ...(i.says ? { says: i.says } : {}),
        },
      });
    }),
  );
  if (saltBar) {
    const na = bars.findIndex((b) => b.name === "Sodio");
    if (na >= 0) bars[na] = saltBar;
    else bars.unshift(saltBar);
  }
  // the limits together and first, then the things to reach (Q-480 (a); VIS-110: sale passes
  // its limit on 42 of his 60 days)
  const first = bars.filter((b) => b.limit);
  const rest = bars.filter((b) => !b.limit);
  if (first.length && rest.length) first[first.length - 1]!.gap = true;
  return {
    bars: [...first, ...rest],
    summary: reading === "day" ? (micros?.summary ?? null) : null,
  };
}
