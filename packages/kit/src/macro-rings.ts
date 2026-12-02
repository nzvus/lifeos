/**
 * macro-rings.ts — what `MacroRings` and `MacroBar` draw (W-46, his 2 Dec, Q-208 E, Q-209 (a);
 * VIS-50, VIS-52): data in, rings and the band's bar out. Pure, so it is tested without a browser.
 *
 * A ring per macro: its parts along it (by kinds, or by foods / pasti), what is planned after them
 * a lighter part, the range («ottimo», the good zone) a thin arc outside, the number in its zone's
 * colour. The band's bar: the four macros joined, each slot as wide as its kcal (grams × kcal per
 * gram), so one pixel is the same kcal in every slot; the parts and the range on that scale.
 * The morph between them maps a gram to both places and moves each point from one to the other.
 */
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
    };
  });
}

function sum(m: Record<string, number> | undefined) {
  return Object.values(m ?? {}).reduce((a, v) => a + v, 0);
}

export type Slot = {
  key: MacroKey;
  /** Left edge and width in px. */
  x: number;
  w: number;
  /** px per gram: the same kcal per px in every slot. */
  k: number;
};

/**
 * The band's bar: each macro a slot as wide as the kcal of its grams or of its range's top,
 * whichever is more (room to see what is left), `gap` px between slots, `W` px in all.
 */
export function barSlots(rings: readonly Ring[], W: number, gap = 4): Slot[] {
  const room = rings.map((r) => Math.max(r.v, r.hi ?? r.lo ?? 0) * KCAL_PER_G[r.key]);
  const total = room.reduce((a, x) => a + x, 0) || 1;
  const free = Math.max(0, W - gap * (rings.length - 1));
  let x = 0;
  return rings.map((r, i) => {
    const w = (room[i]! / total) * free;
    const grams = room[i]! / KCAL_PER_G[r.key];
    const s = { key: r.key, x: r2(x), w: r2(w), k: grams > 0 ? w / grams : 0 };
    x += w + gap;
    return s;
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
