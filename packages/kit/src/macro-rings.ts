/**
 * macro-rings.ts — what `MacroRings` draws (W-46, his 2 Dec, Q-208 E, Q-209 (a); VIS-50,
 * VIS-52): data in, rings out. Pure, so it is tested without a browser.
 *
 * A ring per macro: its parts along it (by kinds, or by foods / meals), what is planned after them
 * a lighter part, the range («ottimo», the good zone) a thin arc outside, the number in its zone's
 * colour. A ring grown into its bar (`RingBar`) has its zones ruler as its bottom strip (`zoneStrip`).
 */
import { F } from "./format";
import {
  KINDS,
  MACRO_COLOR,
  heatLevel,
  shade,
  type HeatLevel,
  type HeatZone,
  type MacroKey,
  type NutrientsData,
} from "./nutrient-rows";
import { cssShare, r2 } from "./numbers";

/** A ring tile's side in a row `w` px wide, 4 px between two; kit.css's `--cell` is the same sum. */
export const ringSide = (w: number, rings: number) =>
  Math.max(40, Math.floor((w - 4 * (rings - 1)) / rings));

type RingPart = {
  key: string;
  /** Grams where the part starts and ends, from zero along the macro. */
  g0: number;
  g1: number;
  c: string;
  planned: boolean;
  /** Another part is picked (a meal, an ingredient): this one dimmed. */
  dim: boolean;
};

export type Ring = {
  key: MacroKey;
  /** Eaten + planned, the number said. */
  v: number;
  /** The good zone's edges, null where nothing judges it. */
  lo: number | null;
  hi: number | null;
  /** Grams of a whole turn. */
  scale: number;
  parts: RingPart[];
  level: HeatLevel | null;
  /** The colour of its state: the zone's, else ink. */
  tone: string;
  color: string;
  /** Grams still to eat, inside `v` (the number then reads «→», FD-34, his Q-242 (a)). */
  ahead: number;
  /** A «less is better» limit drawn on this ring (sugars on carbs, saturi on fat; his Q-226,
   * Q-243 (a)): its grams eaten + planned and its limit. */
  /** `mean`: the week's mean up to the day (FD-36), drawn as a tick on the arc (Q-254 (a)). */
  limit: {
    key: "sugars" | "sat";
    v: number;
    t: number;
    mean?: number;
    /** The days it is made of. */
    meanDays?: number;
    /** Some lines lack it: a floor (Q-283 (a)). */
    atLeast?: boolean;
  } | null;
  /** Past these grams more shows little use (protein over 3 g/kg, FD-31). */
  far?: number;
  /** No line carries it: «—», an empty ring, no verdict (FOOD-41, Q-280 (a)). */
  unknown: boolean;
  /** Some lines lack it: «≥ v» (Q-282 (a)). */
  atLeast: boolean;
};

/** Which limit rides on which ring (Q-243 (a)). */
const LIMIT_ON: Partial<Record<MacroKey, "sugars" | "sat">> = {
  carbs: "sugars",
  fat: "sat",
};

/** A limit's short name, on its ring and in the tile the ring grows into. */
export const LIMIT_WORD = { sugars: "zuccheri", sat: "saturi" } as const;

/** Where the good zone starts and ends; null where it has no such edge. */
const goodZone = (z: readonly HeatZone[] = []) => {
  const i = z.findIndex((q) => q.level === "good");
  return i < 0 ? { lo: null, hi: null } : { lo: z[i]!.from, hi: z[i + 1]?.from ?? null };
};

/** Tones of the foods' parts in turn, so two meals side by side always differ. */
const FOOD_TONES = [1, 0.62, 0.82, 0.45];

export function macroRings(
  d: NutrientsData,
  by: "kinds" | "foods" = "kinds",
  lit: string | null = null,
): Ring[] {
  return d.macros.map((m) => {
    if (m.unknown) {
      const { lo, hi } = goodZone(m.zones);
      return {
        key: m.key,
        v: 0,
        lo,
        hi,
        scale: r2((hi ?? m.t ?? 1) * 1.15) || 1,
        parts: [],
        level: null,
        tone: "var(--ink)",
        color: MACRO_COLOR[m.key],
        ahead: 0,
        limit: limitOn(d, m.key),
        unknown: true,
        atLeast: false,
      };
    }
    const planned = m.planned ?? 0;
    const v = m.v + planned;
    const z = m.zones ?? [];
    const { lo, hi } = goodZone(z);
    const scale = Math.max(v * 1.05, (hi ?? m.t ?? v) * 1.15) || 1;
    // a floor is judged only once it already reaches the good zone: below, the rest may (Q-282 (a))
    const level =
      z.length && !(m.atLeast && (lo === null || v + (m.others ?? 0) < lo))
        ? heatLevel(v + (m.others ?? 0), z)
        : null;
    const pieces: Omit<RingPart, "g0" | "g1">[] = [];
    const grams: number[] = [];
    const foods = (d.foods ?? []).filter((f) => sum(f.macros[m.key]) > 0);
    const kinds = KINDS[m.key].filter(([k]) => (m.parts?.[k] ?? 0) > 0);
    if (foods.length && (by === "foods" || !kinds.length)) {
      foods.forEach((f, i) => {
        grams.push(sum(f.macros[m.key]));
        pieces.push({
          key: f.key,
          c: shade(m.key, FOOD_TONES[i % FOOD_TONES.length]!),
          planned: false,
          dim: lit !== null && lit !== f.key,
        });
      });
    } else if (kinds.length) {
      for (const [k, , tone] of kinds) {
        grams.push(m.parts![k]!);
        pieces.push({
          key: k,
          c: shade(m.key, 0.3 + tone * 0.7),
          planned: false,
          dim: lit !== null && lit !== k,
        });
      }
    } else if (m.v > 0) {
      grams.push(m.v);
      pieces.push({ key: "all", c: shade(m.key, 1), planned: false, dim: false });
    }
    // What the parts hold may differ from the number by rounding: the eaten parts fill m.v.
    const inParts = grams.reduce((a, x) => a + x, 0);
    const k = inParts > 0 ? m.v / inParts : 0;
    let at = 0;
    const parts: RingPart[] = pieces.map((p, i) => {
      const g0 = at;
      at += grams[i]! * k;
      return { ...p, g0: r2(g0), g1: r2(at) };
    });
    if (planned > 0)
      parts.push({
        key: "planned",
        g0: r2(at),
        g1: r2(at + planned),
        c: shade(m.key, 0.35),
        planned: true,
        dim: lit !== null,
      });
    return {
      key: m.key,
      v,
      lo,
      hi,
      scale: r2(scale),
      parts,
      level,
      tone: level ? `var(--heat-${level})` : "var(--ink)",
      color: MACRO_COLOR[m.key],
      ahead: planned,
      limit: limitOn(d, m.key),
      unknown: false,
      ...(z.at(-1)?.far === undefined ? {} : { far: z.at(-1)!.far! }),
      atLeast: !!m.atLeast,
    };
  });
}

function limitOn(d: NutrientsData, k: MacroKey): Ring["limit"] {
  const key = LIMIT_ON[k];
  const l = key && d.limits?.find((x) => x.key === key);
  return key && l && l.t > 0 && !l.unknown
    ? {
        key,
        v: l.v + (l.planned ?? 0),
        t: l.t,
        ...(l.mean !== undefined ? { mean: l.mean } : {}),
        ...(l.meanDays !== undefined ? { meanDays: l.meanDays } : {}),
        ...(l.atLeast ? { atLeast: true } : {}),
      }
    : null;
}

/**
 * What a grown ring says of its limit (W-273): how much of it, of how much, its bar; of the fats
 * also the rest, never where a part is not known. Pure.
 */
export function limitSaid(d: NutrientsData, r: Ring) {
  const l = r.limit;
  if (!l) return null;
  const trans = d.macros.find((m) => m.key === r.key)?.parts?.["trans"] ?? 0;
  const rest = r2(r.v - l.v - trans);
  const known = !r.unknown && !r.atLeast && !l.atLeast;
  return {
    name: LIMIT_WORD[l.key],
    v: (l.atLeast ? "≥\u00a0" : "") + F.num(l.v, "g"),
    of: F.n(l.t, 0),
    w: cssShare(Math.min(1, l.v / l.t)),
    rest: l.key === "sat" && known && rest > 0 ? F.num(rest, "g") : null,
  };
}

function sum(m: Record<string, number> | undefined) {
  return Object.values(m ?? {}).reduce((a, v) => a + v, 0);
}

type Stretch = {
  /** Share of the piece, 0–1. */
  w: number;
  level: HeatLevel;
  /** The value is in this stretch: drawn bright. */
  on: boolean;
};

/**
 * A piece's zones ruler (VIS-52) as its bottom strip (his 2 Dec on Q-212: «più attaccate alla
 * tile, più uniformi, non barre staccate»): the piece's own scale split where the zones change,
 * each stretch its zone; the one the value is in `on`. Zones past the piece's end are cut.
 */
export function zoneStrip(
  zones: readonly { from: number; level: HeatLevel }[] | undefined,
  v: number,
  g: number,
): Stretch[] {
  const z = (zones ?? []).filter((q) => q.from < g);
  return z.map((q, j) => {
    const to = Math.min(z[j + 1]?.from ?? g, g);
    return {
      w: r2((to - q.from) / g),
      level: q.level,
      on: v >= q.from && (v < to || j === z.length - 1),
    };
  });
}

/** A point on a ring at `f` of a turn, clockwise from the top. */
export function onRing(cx: number, cy: number, R: number, f: number): [number, number] {
  const t = ((-90 + f * 360) * Math.PI) / 180;
  return [r2(cx + R * Math.cos(t)), r2(cy + R * Math.sin(t))];
}

/** An arc from fraction a to b of a turn, clockwise from the top. */
export function arcPath(cx: number, cy: number, R: number, a: number, b: number) {
  const bb = Math.min(b, a + 0.9999);
  const [x0, y0] = onRing(cx, cy, R, a);
  const [x1, y1] = onRing(cx, cy, R, bb);
  const large = (bb - a) * 360 > 180 ? 1 : 0;
  return `M${x0} ${y0} A${R} ${R} 0 ${large} 1 ${x1} ${y1}`;
}

/** The ring's stroke and the gap between parts (px). */
export const SW = 7;
export const GAP_PX = 2.5;

export const WORD = {
  protein: "Proteine",
  carbs: "Carboidrati",
  fat: "Grassi",
  fiber: "Fibre",
};

export const partClass = (q: RingPart) =>
  "k-ring-part" + (q.dim ? " dim" : "") + (q.planned ? " plan" : "");

/** A ring's range in words; a floor only (a meal's protein): «≥ 53», never «53–…». */
export const range = (r: Ring) =>
  r.lo == null
    ? ""
    : r.hi != null
      ? `${F.n(r.lo, 0)}–${F.n(r.hi, 0)}`
      : `≥ ${F.n(r.lo, 0)}`;
