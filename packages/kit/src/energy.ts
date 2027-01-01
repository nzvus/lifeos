/**
 * The day's energy element, pure (W-47, the day's card; PRD-23, MOD-63, MOD-65): the two bars'
 * parts on one scale — «mangiato» by meal (or by macro when a ring is picked) and «consumato» by
 * its pieces — and the balance judged by the goal's range (FD-21). Totals = parts: each bar's
 * parts end where its total does. Drawn by `EnergyBars`; the hours by `DayHours`.
 */
import type { GlyphOf } from "./glyph";
import { F } from "./format";
import { ten } from "./numbers";

export type EnergyMeal = {
  key: string;
  name: string;
  kcal: number;
  planned?: boolean;
  /** Its moment (`breakfast`, `lunch`, …): its colour, as on the timeline. */
  sub?: string | null;
  /** Its minute on the day's frame. */
  m?: number | null;
  /** Its kcal by macro (protein, carbs, fat, fiber). */
  mk?: Record<string, number>;
};

export type EnergyData = {
  /** The meals, eaten and planned, in time order. */
  pasti: EnergyMeal[];
  target: number | null;
  /** Whose the target is (W-271): `own`, set by the person for that day; else what it was worked
   * out from. None: not known. */
  whose?: "own" | "weight" | "deficit" | "use";
  /** The whole day said roughly (BD-46): what was eaten is this range, counted by its middle; the
   * meals are only its logged part. */
  said?: { low: number; high: number; kcal: number };
  /** The eaten's zone colour against the target's zones (VIS-52). */
  tone: string;
  /** The day's use: its end, its ± and what is spent by now (null on a closed day). */
  spend: { end: number; sd: number; sofar: number | null } | null;
  /** A day still to come: nothing of it is done yet. */
  ahead?: true;
  /** The clock's minute, on a day still going. */
  now?: number;
  /** The use's pieces in the bar's order (`DAY_TAGS`), adding up to `spend.end`. */
  parts: {
    key: string;
    title: string;
    kcal: number;
    fam: string;
    glyph: GlyphOf;
    /** A session still to do: hatched (VIS-22, Q-248 (a)). */
    planned?: boolean;
  }[];
  /** The balances on the goal's way (FD-21): eaten − use, signed kcal, low to high. */
  range: [number, number] | null;
  /** The kcal zones against the target (VIS-52), used when there is no goal range. */
  zones?: { from: number; level: string }[];
};

export const MACRO_KEYS = ["protein", "carbs", "fat", "fiber"] as const;

/** A part of a bar, in % of the scale. */
export type BarPart = {
  key: string;
  from: number;
  to: number;
  title: string;
  /** Its colour: a token, a step down when planned or not picked. */
  bg: string;
  /** Its icon, drawn when the part is wide enough (≥ 14 px). */
  glyph?: GlyphOf;
  /** Still to eat: hatched over its colour (VIS-22, his Q-242 (a)). */
  planned?: boolean;
  /** Another part is lit (the band's meal in view): this one dimmed (A4). */
  dim?: boolean;
};

export type Stretch = { from: number; to: number; bg: string; on?: boolean };

export const signed = (n: number) =>
  (n > 0 ? "+" : n < 0 ? "−" : "") + F.n(Math.abs(n), 0);

const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** The use's pieces in their families' colours (kit.css `.fam-*`); base grey. */
const PIECE_BG: Record<string, string> = {
  body: "color-mix(in srgb, var(--muted) 70%, var(--sheet))",
  day: "color-mix(in srgb, var(--ink) 70%, var(--sheet))",
  habit: "var(--muscle-legs)",
  train: "var(--muscle-chest)",
  food: "var(--moment-lunch)",
};
export const pieceBg = (fam: string) =>
  `color-mix(in srgb, ${PIECE_BG[fam] ?? "var(--muted)"} 80%, var(--sheet))`;

export const dimmed = (c: string, pct = 40) =>
  `color-mix(in srgb, ${c} ${pct}%, var(--sheet))`;

type EnergyGeo = {
  /** What was eaten: the meals together, or the middle of the range said. */
  eaten: number;
  /** The meals together. */
  logged: number;
  /** The scale's top, kcal: the longest bar stops 28 % short of it, its number on the grey. */
  top: number;
  /** The target, in % of the scale. */
  t: number | null;
  /** Eaten − use, to the ten; to the hundred where the day was said roughly. */
  gap: number;
  tone: string;
};

/** The real balance judged by the goal's range (FD-21), whatever the goal: in it; out of it; or over
 * the use when every balance on its way is under it. Too little is never «bad»: the day may not
 * be over yet. */
export function balanceTone({ range }: Pick<EnergyData, "range">, gap: number): string {
  if (!range) return "var(--ink)";
  if (gap >= range[0] && gap <= range[1]) return "var(--heat-good)";
  return gap > 0 && range[1] < 0 ? "var(--heat-bad)" : "var(--heat-fair)";
}

export function energyGeo(d: EnergyData): EnergyGeo {
  const logged = d.pasti.reduce((a, p) => a + p.kcal, 0);
  const eaten = d.said?.kcal ?? logged;
  const longest = Math.max(
    logged,
    d.said?.high ?? 0,
    d.target ?? 0,
    d.spend ? d.spend.end + d.spend.sd : 0,
    1,
  );
  // a range is wider than a number: it takes more of the grey
  const top = longest * 1.02 * (d.said ? 1.9 : 1.38);
  const over = eaten - (d.spend?.end ?? eaten);
  const gap = d.said ? Math.round(over / 100) * 100 : ten(over);
  return {
    eaten,
    logged,
    top,
    t: d.target !== null ? (d.target / top) * 100 : null,
    gap,
    tone: balanceTone(d, gap),
  };
}

/** The balance as it is read: signed, «≈» before one that rests on a range. */
export const gapText = (d: EnergyData, g: EnergyGeo) =>
  (d.said ? "≈\u00a0" : "") + signed(g.gap);

/** Lays kcal end to end from zero, in % of `top`. */
function laid<T extends { kcal: number }>(rows: T[], top: number) {
  let at = 0;
  return rows.map((r) => {
    const from = (at / top) * 100;
    at += r.kcal;
    return { r, from, to: (at / top) * 100 };
  });
}

/** «Mangiato»'s parts: by meal in its moment's colour (planned a step down); with a macro picked,
 * by macro — each its share of the eaten kcal, the picked one lit, the rest a step down. */
export function eatenParts(
  d: EnergyData,
  g: EnergyGeo,
  macro: string | null = null,
): BarPart[] {
  if (macro !== null) {
    const sums = MACRO_KEYS.map((k) => d.pasti.reduce((a, p) => a + (p.mk?.[k] ?? 0), 0));
    const tot = sums.reduce((a, b) => a + b, 0) || 1;
    const rows = MACRO_KEYS.map((k, i) => ({ k, kcal: (sums[i]! / tot) * g.logged }));
    return laid(rows, g.top).map(({ r, from, to }) => {
      const c = `var(--macro-${r.k})`;
      return {
        key: r.k,
        from,
        to,
        title: r.k + " " + ten(r.kcal) + " kcal",
        // «all»: every macro lit (the bars tapped, his Q-240 (a)); one picked: it alone
        bg: macro === r.k || macro === "all" ? c : dimmed(c),
        glyph: { nutrient: r.k },
      };
    });
  }
  return laid(d.pasti, g.top).map(({ r, from, to }) => {
    const c = r.sub ? `var(--moment-${r.sub})` : d.tone;
    return {
      key: r.key,
      from,
      to,
      title: r.name + " " + ten(r.kcal) + " kcal",
      bg: r.planned ? dimmed(c) : c,
      ...(r.planned ? { planned: true } : {}),
    };
  });
}

/** Where now stands on «Mangiato» by meal, in % of the scale: before the first planned still to come
 * (one planned before it was never ticked). Null with none to come, and where the bar has no hours. */
export function eatenNow(d: EnergyData, g: EnergyGeo): number | null {
  if (d.now === undefined || d.said) return null;
  const next = laid(d.pasti, g.top).find(
    ({ r }) => r.planned && (r.m ?? Infinity) > d.now!,
  );
  return next ? next.from : null;
}

/** «Consumato»'s parts: its pieces in their families' colours, each with its icon. */
export function spentParts(d: EnergyData, g: EnergyGeo): BarPart[] {
  return laid(d.parts, g.top).map(({ r, from, to }) => ({
    key: r.key,
    from,
    to,
    title: r.title + " " + ten(r.kcal),
    bg: pieceBg(r.fam),
    glyph: r.glyph,
    ...(r.planned ? { planned: true } : {}),
  }));
}

/** «Mangiato»'s ruler: the goal's zones measured from today's use (FD-21: good = its
 * range), else the target's kcal zones; the stretch the eaten ends in lit. */
export function eatenStrip(d: EnergyData, g: EnergyGeo): Stretch[] {
  const cuts =
    d.spend && d.range
      ? [
          { from: 0, level: "fair" },
          { from: d.spend.end + d.range[0], level: "good" },
          { from: d.spend.end + d.range[1], level: "fair" },
          ...(d.range[1] < 0 ? [{ from: d.spend.end, level: "bad" }] : []),
        ]
      : (d.zones ?? []);
  return cuts.map((c, j) => {
    const to = Math.min(cuts[j + 1]?.from ?? g.top, g.top);
    return {
      from: clamp((c.from / g.top) * 100),
      to: clamp((to / g.top) * 100),
      bg: `var(--heat-${c.level})`,
      ...(g.eaten >= c.from && g.eaten < to ? { on: true } : {}),
    };
  });
}

/** «Consumato»'s ruler: its ± lit, the rest grey. */
export function spendStrip(d: EnergyData, g: EnergyGeo): Stretch[] {
  if (!d.spend) return [];
  const lo = clamp(((d.spend.end - d.spend.sd) / g.top) * 100);
  const hi = clamp(((d.spend.end + d.spend.sd) / g.top) * 100);
  return [
    { from: 0, to: lo, bg: "var(--muted)" },
    { from: lo, to: hi, bg: "var(--ink)", on: true },
    { from: hi, to: 100, bg: "var(--muted)" },
  ];
}

/** The balance tile's small scale (W-99, Q-479 (b)): «Mangiato»'s zones on a window around the
 * use — 1.100 kcal under it to 400 over, more when the goal's range goes further — with the
 * day's own mark at what is eaten, what is planned from it on, and the plan's target. Null with no
 * use: there is no balance to say. */
export function balanceScale(
  d: EnergyData,
  g: EnergyGeo,
): {
  parts: { w: number; bg: string }[];
  me: number;
  /** As wide as what is planned takes it; null: nothing is. */
  planned: number | null;
  plan: number | null;
} | null {
  if (!d.spend) return null;
  const a = d.spend.end - Math.max(1100, 200 - (d.range?.[0] ?? 0));
  const b = d.spend.end + Math.max(400, 200 + (d.range?.[1] ?? 0));
  const X = (kcal: number) => Math.max(0, Math.min(100, ((kcal - a) / (b - a)) * 100));
  const parts = eatenStrip(d, g)
    .map((z) => ({
      w: X((z.to / 100) * g.top) - X((z.from / 100) * g.top),
      bg: z.bg,
    }))
    .filter((z) => z.w > 0);
  // a day said roughly has no planned part: its range is the whole
  const toEat = d.said ? 0 : d.pasti.reduce((a, p) => a + (p.planned ? p.kcal : 0), 0);
  const me = X(g.eaten - toEat);
  return {
    parts,
    me,
    planned: toEat > 0 ? X(g.eaten) - me : null,
    plan: d.target !== null ? X(d.target) : null,
  };
}
