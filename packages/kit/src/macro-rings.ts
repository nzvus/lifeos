/**
 * macro-rings.ts — what `MacroRings` and `MacroBar` draw (W-46, his 2 Dec, Q-208 E, Q-209 (a);
 * VIS-50, VIS-52): data in, rings and the band's bar out. Pure, so it is tested without a browser.
 *
 * A ring per macro: its parts along it (by kinds, or by foods / pasti), what is planned after them
 * a lighter part, the range («ottimo», the good zone) a thin arc outside, the number in its zone's
 * colour. The band's bar: the four macros joined, each piece as wide as its kcal (`bandSlots`),
 * the parts filling it, its zones ruler its bottom strip (`zoneStrip`).
 * The morph between them maps a gram to both places and moves each point from one to the other.
 */
import { F } from "./format";
import {
  KCAL_PER_G,
  KINDS,
  MACRO_COLOR,
  heatLevel,
  shade,
  type HeatLevel,
  type MacroKey,
  type NutrientsData,
} from "./nutrient-rows";

export type RingPart = {
  key: string;
  /** Grams where the part starts and ends, from zero along the macro. */
  g0: number;
  g1: number;
  c: string;
  planned: boolean;
  /** Another part is picked (a pasto, an ingredient): this one dimmed. */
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
  /** In its good zone: the tile lit brighter, the number glowing. */
  reached: boolean;
  /** The colour of its state: the zone's, else ink. */
  tone: string;
  color: string;
  /** Grams still to eat, inside `v` (the number then reads «→», FD-34, his Q-242 (a)). */
  ahead: number;
  /** A «less is better» limit drawn on this ring (zuccheri on carbs, saturi on fat; his Q-226,
   * Q-243 (a)): its grams eaten + planned and its limit. */
  /** `mean`: the week's mean up to the day (FD-36), drawn as a tick on the arc (Q-254 (a)). */
  limit: { key: "sugars" | "sat"; v: number; t: number; mean?: number } | null;
};

/** Which limit rides on which ring (Q-243 (a)). */
const LIMIT_ON: Partial<Record<MacroKey, "sugars" | "sat">> = {
  carbs: "sugars",
  fat: "sat",
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Tones of the foods' parts in turn, so two pasti side by side always differ. */
const FOOD_TONES = [1, 0.62, 0.82, 0.45];

export function macroRings(
  d: NutrientsData,
  by: "kinds" | "foods" = "kinds",
  lit: string | null = null,
): Ring[] {
  return d.macros.map((m) => {
    const planned = m.planned ?? 0;
    const v = m.v + planned;
    const z = m.zones ?? [];
    const gi = z.findIndex((q) => q.level === "good");
    const lo = gi >= 0 ? z[gi]!.from : null;
    const hi = gi >= 0 ? (z[gi + 1]?.from ?? null) : null;
    const scale = Math.max(v * 1.05, (hi ?? m.t ?? v) * 1.15) || 1;
    const level = z.length ? heatLevel(v + (m.others ?? 0), z) : null;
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
      reached: level === "good",
      tone: level ? `var(--heat-${level})` : "var(--ink)",
      color: MACRO_COLOR[m.key],
      ahead: planned,
      limit: limitOn(d, m.key),
    };
  });
}

function limitOn(d: NutrientsData, k: MacroKey): Ring["limit"] {
  const key = LIMIT_ON[k];
  const l = key && d.limits?.find((x) => x.key === key);
  return key && l && l.t > 0
    ? {
        key,
        v: l.v + (l.planned ?? 0),
        t: l.t,
        ...(l.mean !== undefined ? { mean: l.mean } : {}),
      }
    : null;
}

function sum(m: Record<string, number> | undefined) {
  return Object.values(m ?? {}).reduce((a, v) => a + v, 0);
}

export type Slot = {
  key: MacroKey;
  /** Left edge and width in px. */
  x: number;
  w: number;
  /** Grams the piece spans: the eaten or the range's top, whichever is more, with a margin. */
  g: number;
  /** px per gram inside the piece. */
  k: number;
};

/** No piece narrower than this share of the bar, so its icon and number fit (fibre's grams). */
export const MIN_SHARE = 0.11;

/**
 * The band's bar (W-46 round 9, his 2 Dec photo of A, approved under Q-214): the four macros
 * joined, each piece as wide as the kcal of its eaten or of its range's top, whichever is more,
 * with 4 % to spare; a piece under `MIN_SHARE` is held there and the others share the rest by
 * kcal (the scale bends only for it, fibre). `gap` px between pieces, `W` px in all.
 */
export function bandSlots(rings: readonly Ring[], W: number, gap = 3): Slot[] {
  const grams = rings.map((r) => Math.max(r.v, r.hi ?? r.lo ?? r.v) * 1.04 || 1);
  const kcal = rings.map((r, i) => grams[i]! * KCAL_PER_G[r.key]);
  const total = kcal.reduce((a, x) => a + x, 0) || 1;
  const raw = kcal.map((x) => x / total);
  const small = raw.map((x) => x < MIN_SHARE);
  const held = small.filter(Boolean).length * MIN_SHARE;
  const rest = raw.reduce((a, x, i) => a + (small[i] ? 0 : x), 0) || 1;
  const share = raw.map((x, i) => (small[i] ? MIN_SHARE : (x / rest) * (1 - held)));
  const free = Math.max(0, W - gap * (rings.length - 1));
  let x = 0;
  return rings.map((r, i) => {
    const w = share[i]! * free;
    const s = { key: r.key, x: r2(x), w: r2(w), g: r2(grams[i]!), k: w / grams[i]! };
    x += w + gap;
    return s;
  });
}

export type Stretch = {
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

/** Smooth both ways (the kit's `--ease` is an ease-out; this one reads well in reverse too). */
export const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/**
 * One part between its ring (t 0) and its stretch of the bar (t 1): points along it, each moved
 * from where its gram is on the ring to where it is on the bar. `cut` px are left at each end
 * (the gap between parts). Returns a polyline path.
 */
export function morphPath(
  g0: number,
  g1: number,
  ring: { cx: number; cy: number; R: number; scale: number },
  bar: { x: number; y: number; k: number },
  t: number,
  cut = 0,
  n = 16,
) {
  const e = ease(Math.min(1, Math.max(0, t)));
  const turnPx = 2 * Math.PI * ring.R;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const g = g0 + (g1 - g0) * u;
    const f = Math.min(g / ring.scale, 0.9999);
    // the cut, as a fraction on the ring and as px on the bar
    const fc = f + (cut / turnPx) * (i === 0 ? 1 : i === n - 1 ? -1 : 0);
    const [rx, ry] = onRing(ring.cx, ring.cy, ring.R, fc);
    const bx = bar.x + g * bar.k + cut * (i === 0 ? 1 : i === n - 1 ? -1 : 0);
    pts.push(`${r2(rx + (bx - rx) * e)} ${r2(ry + (bar.y - ry) * e)}`);
  }
  return "M" + pts.join(" L");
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
