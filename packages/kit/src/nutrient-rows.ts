/**
 * nutrient-rows.ts — what the Nutrients component draws (kit.md §4), ported
 * from the boards' Nutrients: data in, rows out, every number through `F`.
 * Pure, so it is tested without a browser; `Nutrients.tsx` only renders.
 *
 * L1 is the day (or a meal opened): kcal against its target, one row per
 * macro (eaten, then planned hatched, the target as a tick), the maxima
 * below. A macro with its kinds (`parts`) shades its bar by kind in the
 * fixed order of kinds.md, what no estimate splits last ("senza stima");
 * without them it is one colour. Without a target
 * there is no tick and no "/ target", and the bars share one scale (a meal
 * on its own: its protein against its carbs).
 */
import { balanceAria, kcalBalance, type Spend } from "./balance";
import { F, type State } from "./format";

export type MacroKey = "protein" | "carbs" | "fat" | "fiber";
export type LimitKey = "sugars" | "sat" | "salt";

/**
 * A number's zones (E5 ranges, dossiers/ranges.md): each from its edge to the
 * next one's, the last open. They are drawn as a thin band along the bottom
 * of the number's own bar (`heatStrip`); the zone the value (plus the plan)
 * is in gives the word.
 */
export type HeatLevel = "danger" | "bad" | "fair" | "good";
export type HeatZone = { from: number; level: HeatLevel };

export type NutrientsData = {
  /**
   * Level L2 (a meal's window): the foods it is made of, each with its grams
   * per macro and kind. Each bar is then drawn per food (shaded by kind
   * inside), a food's chip highlights its part everywhere, and each kind
   * says which foods it came from. `sources` are derived from them.
   */
  foods?: {
    key: string;
    name: string;
    /** Its quantity, as shown («200 g»). */
    amount: string;
    kcal: number;
    /** Its own voto per 100 kcal (MOD-61: a part scored as its whole is), when judged. */
    score?: number;
    /** Macro → kind → grams; a key outside the macro's kinds («all») is drawn in its own colour. */
    macros: Partial<Record<MacroKey, Record<string, number>>>;
    /** Its micros as eaten, by field («vitC» → mg), in the units of `micros`' items (Q-334 A). */
    micros?: Record<string, number>;
  }[];
  kcal?: {
    v: number;
    planned?: number;
    /** What the rest of its whole holds (a ruolo's other pasti, FD-55, Q-73): judged with it. */
    others?: number;
    t?: number | null;
    zones?: HeatZone[];
    /** What the day spends, on the same scale: the balance (W-14, `balance.ts`; PRD-23). */
    spend?: Spend;
  };
  macros: {
    key: MacroKey;
    v: number;
    planned?: number;
    /** As the kcal's `others`: judged with it, never drawn in a bar of proportions. */
    others?: number;
    t?: number | null;
    /** Kind → grams (kinds.md), when the foods carry them. */
    parts?: Record<string, number>;
    /** [name, grams], largest first. */
    sources?: [string, number][];
    extras?: { t: string; state?: State }[];
    zones?: HeatZone[];
    /** Kind → its zones, for the kinds a guideline speaks of (free sugars, trans, omega-3…). */
    partZones?: Record<string, HeatZone[]>;
    /** Kind → where its number comes from («CREA», «tuo»): a cibo's, his §224. */
    origins?: Record<string, string>;
    /** No riga carries it: drawn «—», empty and unjudged — unknown, never 0 (FOOD-41, Q-280 (a)). */
    unknown?: boolean;
    /** Some righe lack it: what is known is a floor, «≥ n», judged only once past its mark (Q-282 (a)). */
    atLeast?: boolean;
  }[];
  /** `name` replaces the key's (free sugars when the kinds tell them apart). */
  limits?: {
    key: LimitKey;
    v: number;
    t: number;
    name?: string;
    zones?: HeatZone[];
    /** The week's mean up to this day, drawn as a tick; `meanDays` days. */
    mean?: number;
    meanDays?: number;
    planned?: number;
    /** No riga carries it: drawn «—», empty and unjudged — unknown, never 0 (FOOD-41, Q-280 (a)). */
    unknown?: boolean;
    /** Some righe lack it: what is known is a floor, «≥ n», judged only once past its mark (Q-282 (a)). */
    atLeast?: boolean;
  }[];
  /** Vitamins and minerals, grouped; the page judges each (a state), the kit draws it. */
  micros?: {
    summary: string;
    groups: {
      name: string;
      items: {
        /** Its field («vitD»): its «cos'è» (Q-304 (a)), and changed in place where a save is given (his §224). */
        key?: string;
        name: string;
        v: number;
        t: number | null;
        unit: string;
        state?: State;
        zones?: HeatZone[];
        /** Where its number comes from («CREA», «tuo»). */
        origin?: string;
        /** Some righe lack it: a floor, «≥», judged only once met (Q-283 (a)). */
        atLeast?: boolean;
        /** Not stored on a cibo's own box: drawn «—», typed in place like any other (R-311, W-165, W-171). */
        unknown?: boolean;
      }[];
    }[];
  };
};

export const MACRO_COLOR: Record<MacroKey, string> = {
  protein: "var(--macro-protein)",
  carbs: "var(--macro-carbs)",
  fat: "var(--macro-fat)",
  fiber: "var(--macro-fiber)",
};
export const NAME: Record<MacroKey, string> = {
  protein: "Proteine",
  carbs: "Carboidrati",
  fat: "Grassi",
  fiber: "Fibre",
};
const LIMIT: Record<LimitKey, string> = {
  sugars: "Zuccheri",
  sat: "Grassi saturi",
  salt: "Sale",
};
/** Each macro's kinds: fixed order, fixed shade, so a kind looks the same everywhere. */
export const KINDS: Record<MacroKey, [string, string, number][]> = {
  protein: [
    ["high", "qualità alta", 1],
    ["medium", "qualità media", 0.55],
    ["low", "qualità bassa", 0.3],
    ["none", "senza stima", 0.12],
  ],
  carbs: [
    ["whole", "amidi integrali", 1],
    ["refined", "amidi raffinati e tuberi", 0.66],
    ["intrinsic", "zuccheri di frutta e latte", 0.42],
    ["free", "zuccheri liberi", 0.24],
    ["none", "senza stima", 0.12],
  ],
  fat: [
    ["mufa", "monoinsaturi", 1],
    ["pufa6", "omega-6", 0.68],
    ["n3", "omega-3", 0.46],
    ["sfa", "saturi", 0.3],
    ["trans", "trans", 0.16],
    ["none", "senza stima", 0.1],
  ],
  fiber: [
    ["insoluble", "insolubili", 1],
    ["resistant", "amido resistente", 0.72],
    ["betaglucan", "beta-glucani", 0.52],
    ["pectin", "pectine", 0.38],
    ["inulin", "inulina/FOS", 0.26],
    ["gos", "GOS", 0.19],
    ["none", "senza stima", 0.12],
  ],
};
const SOURCES_SHOWN = 5;

export const HEAT_WORDS: Record<HeatLevel, string> = {
  danger: "da evitare",
  bad: "pessimo",
  fair: "ok",
  good: "ottimo",
};
const HEAT_STATE: Record<HeatLevel, State> = {
  danger: "danger",
  bad: "bad",
  fair: "warn",
  good: "good",
};
const HEAT_COLOR: Record<HeatLevel, string> = {
  good: "var(--heat-good)",
  fair: "var(--heat-fair)",
  bad: "var(--heat-bad)",
  danger: "var(--heat-danger)",
};

export function heatLevel(v: number, zones: readonly HeatZone[]): HeatLevel | null {
  let level: HeatLevel | null = zones[0]?.level ?? null;
  for (const z of zones) if (v >= z.from) level = z.level;
  return level;
}

/**
 * The heat strip under a bar (or, for a limit or a micro, as its bar): the
 * zones in full colour on their own thin line, so they never mix with the
 * bar's kinds; a solid mark where the number is, a hollow one where the
 * plan takes it, a small triangle at the week's mean.
 */
export type HeatStrip = {
  zones: { w: string; c: string; danger: boolean }[];
  at: string;
  to: string | null;
  mean: string | null;
  /**
   * The ruler under the bar (the developer's pick, 2026-10-25: «C + D»):
   * each zone as a stretch of a thin line — the right one green and thick,
   * «quasi» and «un po' oltre» yellow, the rest bare —, a tick with the
   * amount where a zone changes; the bar's tip in the colour of where it
   * ends.
   */
  rule: { left: string; w: string; level: HeatLevel }[];
  ticks: { at: string; label: string }[];
  tip: string | null;
};

/** A micro's colour: its group's (`--crit-n`, in order), lighter for each next item. */
export const microShade = (group: number, item: number, of: number) =>
  `color-mix(in srgb, var(--crit-${(group % 6) + 1}) ${Math.round(100 - (item / Math.max(1, of)) * 55)}%, var(--sheet))`;

/** A ramp through the zones' colours: each at its zone's middle, blended to the next. */
export function kcalRamp(zones: HeatStrip["zones"]): string {
  let x = 0;
  const stops = zones
    .map((z) => {
      const w = parseFloat(z.w);
      const mid = x + w / 2;
      x += w;
      return w > 0 ? `${z.c} ${mid.toFixed(1)}%` : null;
    })
    .filter((s): s is string => s !== null);
  return stops.length > 1
    ? `linear-gradient(to right, ${stops.join(", ")})`
    : `linear-gradient(${stops[0] ?? "var(--kcal)"}, ${stops[0] ?? "var(--kcal)"})`;
}

const at = (v: number, scale: number) =>
  Math.max(0, Math.min(100, (v / scale) * 100)).toFixed(1) + "%";

export function heatStrip(
  zones: readonly HeatZone[],
  scale: number,
  v: number,
  planned = 0,
  mean?: number,
): HeatStrip {
  const label = (x: number) => F.n(x, x >= 10 ? 0 : 1);
  const level = heatLevel(v + planned, zones);
  return {
    rule: zones.flatMap((z, i) => {
      const from = Math.min(z.from, scale);
      const end = Math.min(scale, zones[i + 1]?.from ?? scale);
      return end > from
        ? [{ left: at(from, scale), w: at(end - from, scale), level: z.level }]
        : [];
    }),
    // A label too close to the one before keeps its tick, not its words (short bars).
    ticks: zones
      .slice(1)
      .filter((z) => z.from > 0 && z.from < scale)
      .reduce<{ at: string; label: string; x: number }[]>((out, z) => {
        const x = (z.from / scale) * 100;
        const last = [...out].reverse().find((t) => t.label !== "");
        const room = last === undefined || x - last.x >= 12;
        return [...out, { at: at(z.from, scale), label: room ? label(z.from) : "", x }];
      }, [])
      .map(({ at: a, label: l }) => ({ at: a, label: l })),
    tip: level ? HEAT_COLOR[level] : null,
    zones: zones.map((z, i) => {
      const end = Math.min(scale, zones[i + 1]?.from ?? scale);
      return {
        w: Math.max(0, ((end - Math.min(z.from, scale)) / scale) * 100).toFixed(1) + "%",
        c: HEAT_COLOR[z.level],
        danger: z.level === "danger",
      };
    }),
    at: at(v, scale),
    to: planned > 0 ? at(v + planned, scale) : null,
    mean: mean === undefined ? null : at(mean, scale),
  };
}

/** Where the good zone ends, when it does: the bar shows all of it. */
const goodEnd = (zones: readonly HeatZone[]) => {
  const i = zones.findIndex((z) => z.level === "good");
  return i >= 0 ? (zones[i + 1]?.from ?? null) : null;
};

/**
 * What a judged number adds to its row: the strip, the word, its state. With
 * something planned the word judges where the plan takes the day («→ ottimo»).
 */
function heat(
  v: number,
  zones: readonly HeatZone[] | undefined,
  scale: number,
  planned = 0,
  mean?: number,
) {
  const level = zones?.length ? heatLevel(v + planned, zones) : null;
  return level
    ? {
        strip: heatStrip(zones!, scale, v, planned, mean),
        word: (planned > 0 ? "→ " : "") + HEAT_WORDS[level],
        state: HEAT_STATE[level],
      }
    : { strip: null, word: null, state: null };
}

export const shade = (m: MacroKey, tone: number) =>
  "color-mix(in srgb, " +
  MACRO_COLOR[m] +
  " " +
  Math.round(22 + tone * 78) +
  "%, var(--sheet))";
export const pct = (v: number, of: number) => ((v / of) * 100).toFixed(1) + "%";
const g = (v: number) => F.n(v, 1);

/** `dim`: another food is highlighted (L2). */
export type Seg = { w: string; bg: string; planned: boolean; dim: boolean };

const total = (o: Record<string, number> | undefined) =>
  Object.values(o ?? {}).reduce((a, v) => a + v, 0);
/** A food chip's swatch: the most energy first, darker (the boards' tones). */
export const TONES = [1, 0.75, 0.55, 0.38, 0.22];

/**
 * A cibo's misure after a stato that moves grams (resistant starch, stato §16; Q-337 (a)): carbs
 * lose them from their starch (whole, refined, unsplit, in proportion), fibre gains them as its
 * «amido resistente» with `note` beside it (the share of the starch), kcal 2 a gram. Pure.
 */
export function withMoves(
  d: NutrientsData,
  moves: readonly { field: "carbs" | "fibre" | "kcal"; by: number }[],
  note?: string,
): NutrientsData {
  const by = (f: string) => moves.find((m) => m.field === f)?.by ?? 0;
  const starch = ["whole", "refined", "none"];
  return {
    ...d,
    ...(d.kcal ? { kcal: { ...d.kcal, v: Math.max(0, d.kcal.v + by("kcal")) } } : {}),
    macros: d.macros.map((m) => {
      if (m.key === "carbs" && by("carbs")) {
        const v = Math.max(0, m.v + by("carbs"));
        const parts = m.parts;
        const s = parts ? starch.reduce((a, k) => a + (parts[k] ?? 0), 0) : 0;
        return {
          ...m,
          v,
          ...(parts && s > 0
            ? {
                parts: Object.fromEntries(
                  Object.entries(parts).map(([k, g]) => [
                    k,
                    starch.includes(k) ? Math.max(0, g * (1 + by("carbs") / s)) : g,
                  ]),
                ),
              }
            : {}),
        };
      }
      if (m.key === "fiber" && by("fibre")) {
        const parts = m.parts ?? (m.v > 0 ? { none: m.v } : {});
        return {
          ...m,
          v: m.v + by("fibre"),
          parts: { ...parts, resistant: (parts["resistant"] ?? 0) + by("fibre") },
          ...(note ? { origins: { ...m.origins, resistant: note } } : {}),
        };
      }
      return m;
    }),
  };
}

/** `sel`: the food highlighted in a meal's window (L2), by key; null for none. */
/**
 * `by`: «foods» splits each bar by the foods it came from (the default when there are foods),
 * «kinds» by kind of nutrient (qualità alta, amidi integrali, omega-3…) — the two views of one bar
 * (VIS-106, his §169–§170).
 */
export function nutrientsL1(
  d: NutrientsData,
  sel: string | null = null,
  by: "foods" | "kinds" = "foods",
) {
  const foodsIn = d.foods?.length ? d.foods : null;
  const byKcal = [...(foodsIn ?? [])].sort((a, b) => b.kcal - a.kcal);
  const foods = (foodsIn ?? []).map((f) => ({
    key: f.key,
    name: f.name,
    amount: f.amount,
    tone: TONES[Math.min(TONES.length - 1, byKcal.indexOf(f))]!,
    pressed: sel === f.key,
  }));
  const kcal = d.kcal
    ? (() => {
        const k = d.kcal;
        const planned = k.planned ?? 0;
        const t = k.t ?? null;
        // With zones the bar reads like a macro's: room past the target, the zones ruler
        // under it, the tip in its zone's colour (his 15 Nov); without, as before.
        const sp = k.spend ?? null;
        const held = k.v;
        const zoned =
          t !== null && k.zones?.length ? Math.max(t * 1.3, (held + planned) * 1.05) : t;
        // The spend's band fits on the bar, so the balance is read on one scale (W-14).
        const scale =
          zoned !== null && sp ? Math.max(zoned, (sp.end + sp.sd) * 1.05) : zoned;
        const h = scale !== null ? heat(held, k.zones, scale, planned) : null;
        const intake = held + planned;
        return {
          v: F.n(k.v, 0),
          /** With what is planned, written out (FD-34 «→»; his 14 Nov: «devi fare la somma a mente»). */
          withPlan: planned ? F.n(k.v + planned, 0) : null,
          t: t === null ? null : F.num(t, "kcal"),
          /** No target, no bar: a bar needs something to be measured against. */
          bar:
            t === null || scale === null
              ? null
              : {
                  w: pct(Math.min(held, scale), scale),
                  pw: pct(Math.min(planned, Math.max(0, scale - held)), scale),
                },
          strip: h?.strip ?? null,
          /**
           * The fill as a ramp through the zones' colours, laid over the whole ruler (his 17 Nov:
           * «la barra delle calorie può cambiare colore in base ai range… più graduale»): each
           * zone's colour at its middle, blended between, so the fill ends in its zone's colour.
           */
          ramp:
            h?.strip && scale !== null && held > 0
              ? {
                  image: kcalRamp(h.strip.zones),
                  size: ((scale / Math.min(held, scale)) * 100).toFixed(1) + "% 100%",
                }
              : null,
          mark: h?.strip && t !== null && scale !== null ? pct(t, scale) : null,
          /** The balance (W-14): `balance.ts`. */
          spend:
            sp && scale !== null
              ? kcalBalance(sp, intake, scale, h?.strip?.tip ?? null)
              : null,
          aria:
            "Energia: " +
            F.num(k.v, "kcal") +
            (planned ? ", " + F.num(planned, "kcal") + " previste" : "") +
            (t === null ? "" : ", obiettivo " + F.num(t, "kcal")) +
            (sp ? balanceAria(sp, intake) : ""),
        };
      })()
    : null;

  // Macros without a target share one scale, so their bars compare with each other.
  const shared =
    Math.max(
      0,
      ...d.macros.filter((m) => m.t == null).map((m) => m.v + (m.planned ?? 0)),
    ) * 1.05;
  const macros = d.macros.map((m) => {
    const planned = m.planned ?? 0;
    const t = m.t ?? null;
    const end = m.zones ? goodEnd(m.zones) : null;
    const scale =
      (t === null
        ? Math.max(shared, (end ?? 0) * 1.1)
        : Math.max(t * 1.25, (m.v + planned) * 1.05, (end ?? 0) * 1.1)) || 1;
    const h = heat(m.v, m.zones, scale, planned);
    const kinds = KINDS[m.key].filter(([k]) => (m.parts?.[k] ?? 0) > 0);
    const has = (foodsIn ?? []).filter((f) => total(f.macros[m.key]) > 0);
    const segs: Seg[] =
      has.length && (by === "foods" || !kinds.length)
        ? has.map((f) =>
            foodSeg(m.key, f.macros[m.key]!, scale, sel !== null && sel !== f.key),
          )
        : kinds.length
          ? kinds.map(([k, , tone]) => ({
              w: pct(m.parts![k]!, scale),
              bg: shade(m.key, tone),
              planned: false,
              dim: false,
            }))
          : m.v > 0
            ? [{ w: pct(m.v, scale), bg: shade(m.key, 1), planned: false, dim: false }]
            : [];
    if (planned > 0)
      segs.push({
        w: pct(planned, scale),
        bg: shade(m.key, 0.5),
        planned: true,
        dim: false,
      });
    const sources: [string, number, string?][] = has.length
      ? has
          .map((f): [string, number, string] => [f.name, total(f.macros[m.key]), f.key])
          .sort((a, b) => b[1] - a[1])
      : (m.sources ?? []);
    // Which foods a kind came from, in a window of more than one food.
    const from = (k: string) => {
      const by = has
        .map((f): [string, number] => [f.name, f.macros[m.key]?.[k] ?? 0])
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1]);
      return has.length > 1 && by.length > 0
        ? by
            .slice(0, 3)
            .map(([n, v]) => n + " " + g(v))
            .join(" · ") + (by.length > 3 ? " · altri " + (by.length - 3) : "")
        : null;
    };
    const top = sources.reduce((a, s) => Math.max(a, s[1]), 0) || 1;
    const rest = sources.slice(SOURCES_SHOWN);
    return {
      key: m.key,
      name: NAME[m.key],
      color: MACRO_COLOR[m.key],
      // Its unit with the target, else on the number itself (VIS-11: never a bare number).
      value: t === null ? F.num(m.v, "g") : g(m.v),
      /** Whole grams with the unit: the number of a bar among four on one row (§145). */
      short: F.num(Math.round(m.v + planned), "g"),
      /** Its verdict against its zones (eaten + planned), for the arrow by its number (§146). */
      level: m.zones?.length ? heatLevel(m.v + (m.others ?? 0) + planned, m.zones) : null,
      withPlan: planned ? g(m.v + planned) : null,
      target: t === null ? null : F.num(t, "g"),
      mark: t === null ? null : pct(t, scale),
      segs,
      kinds: kinds.map(([k, name, tone]) => {
        const v = m.parts![k]!;
        const zones = m.partZones?.[k];
        const own0 = { key: k, raw: v, origin: m.origins?.[k] };
        if (!zones?.length)
          return {
            ...own0,
            from: from(k),
            name,
            v: g(v),
            c: shade(m.key, tone),
            fill: shade(m.key, tone),
            w: pct(v, scale),
            marks: [] as string[],
            strip: null,
            word: null,
            state: null,
          };
        // A judged kind on its own scale, so its zones show (omega-3's 1.5 g on a 100 g fat bar would not).
        const i = zones.findIndex((z) => z.level === "good");
        const edge = zones[i + 1]?.from ?? zones[i]?.from ?? v;
        const own = Math.max(v * 1.05, edge * 1.5) || 1;
        const h = heat(v, zones, own);
        // The swatch keeps the kind's shade (it names its part of the macro's bar); the fill its zone.
        return {
          ...own0,
          from: from(k),
          name,
          v: g(v),
          c: shade(m.key, tone),
          fill: F.tone(h.state ?? undefined),
          w: pct(v, own),
          // its good zone's edge as a tick (a floor: omega-3; a cap: saturi), the grid's way of
          // a target (Q-258 (a): its range in the grid; the ruler does not fit a 36 px row)
          // a band (omega-6) both its edges
          marks:
            i < 0
              ? []
              : [zones[i]!.from > 0 ? zones[i]!.from : null, zones[i + 1]?.from ?? null]
                  .filter((x): x is number => x !== null)
                  .map((x) => pct(x, own)),
          ...h,
        };
      }),
      // One food alone has nothing to compare: its window shows no «da dove» — nor a cibo's own
      // box, whose one source is itself (his §241 (h)).
      sources:
        has.length === 1 || sources.length < 2
          ? []
          : [
              ...sources.slice(0, SOURCES_SHOWN).map(([name, v, key]) => ({
                name,
                g: g(v),
                w: ((v / top) * 100).toFixed(0) + "%",
                faint: false,
                dim: sel !== null && key !== undefined && key !== sel,
              })),
              ...(rest.length
                ? [
                    {
                      name: "e altri " + rest.length,
                      g: g(rest.reduce((a, s) => a + s[1], 0)),
                      w: "0%",
                      faint: true,
                      dim: false,
                    },
                  ]
                : []),
            ],
      extras: (m.extras ?? []).map((x) => ({ t: x.t, c: F.tone(x.state) })),
      ...h,
      aria:
        NAME[m.key] +
        " " +
        F.num(m.v, "g") +
        (t === null ? "" : " su " + F.num(t, "g")) +
        (h.word ? ", " + h.word + (planned ? " con il previsto" : "") : "") +
        (planned ? ", " + F.num(planned, "g") + " previsti" : "") +
        (kinds.length
          ? ": " + kinds.map(([k, name]) => name + " " + g(m.parts![k]!)).join(", ")
          : ""),
    };
  });

  // A limit with zones is its strip, running to twice the limit so its zones show past it.
  const limits = (d.limits ?? []).map((l) => {
    if (l.unknown)
      return {
        key: l.key,
        name: l.name ?? LIMIT[l.key],
        v: "—",
        withPlan: null,
        t: F.num(l.t, "g"),
        w: "0%",
        pw: null,
        color: "var(--ink)",
        strip: null,
        word: null,
        state: null,
        aria: (l.name ?? LIMIT[l.key]) + " non noto",
      };
    const planned = l.planned ?? 0;
    const scale = l.zones?.length ? Math.max((l.v + planned) * 1.05, l.t * 2) : l.t;
    // a floor (some righe lack it) is judged only once it is already over (Q-282 (a))
    const open = l.atLeast && l.v + planned <= l.t;
    const h = open
      ? { strip: null, word: null, state: null }
      : heat(l.v, l.zones, scale, planned, l.mean);
    return {
      key: l.key,
      name: l.name ?? LIMIT[l.key],
      v: (l.atLeast ? "≥\u00a0" : "") + g(l.v),
      withPlan: planned ? g(l.v + planned) : null,
      t: F.num(l.t, "g"),
      w: Math.min(100, (l.v / scale) * 100).toFixed(0) + "%",
      /** The planned part after it, hatched; null without a plan. */
      pw:
        planned > 0
          ? Math.min(
              100 - Math.min(100, (l.v / scale) * 100),
              (planned / scale) * 100,
            ).toFixed(0) + "%"
          : null,
      color: open ? "var(--ink)" : F.tone(h.state ?? F.cap(l.v, l.t)),
      strip: h.strip,
      word: h.word,
      state: h.state,
      aria:
        (l.name ?? LIMIT[l.key]) +
        " " +
        F.num(l.v, "g") +
        (planned ? ", " + F.num(planned, "g") + " previsti" : "") +
        " su un massimo di " +
        F.num(l.t, "g") +
        (h.word
          ? ", " + h.word.replace("→ ", "") + (planned ? " con il previsto" : "")
          : "") +
        (l.mean === undefined
          ? ""
          : ", media di " +
            F.plural(l.meanDays ?? 0, "giorno", "giorni") +
            " " +
            F.num(l.mean, "g")),
    };
  });

  const micros = d.micros
    ? {
        summary: d.micros.summary,
        groups: d.micros.groups.map((g, gi) => ({
          name: g.name,
          items: g.items.map((i, ii) => {
            const scale =
              i.t === null
                ? null
                : i.zones?.length
                  ? Math.max(i.v * 1.05, i.t * 1.5)
                  : i.t;
            const h = scale === null ? heat(0, undefined, 1) : heat(i.v, i.zones, scale);
            return {
              key: i.key,
              raw: i.v,
              unit: i.unit,
              origin: i.origin,
              name: i.name,
              v:
                i.t === null
                  ? F.num(i.v, i.unit)
                  : F.n(i.v, i.v < 10 ? 1 : 0) + " / " + F.num(i.t, i.unit),
              w:
                scale === null
                  ? "0%"
                  : Math.min(100, (i.v / scale) * 100).toFixed(0) + "%",
              /**
               * Its identity, as a macro's kinds (his pick of 19 Nov): its group's colour, a
               * lighter shade for each next one; the band is the zones line and the tip.
               */
              color: microShade(gi, ii, g.items.length),
              /** As a macro's row (his 19 Nov «gli stessi criteri delle macro»): the amount, the
               *  target after it, the target's tick on the bar. */
              // the unit once, after the target, as a macro writes it («180,5 / 168 g»)
              amount: i.t === null ? F.num(i.v, i.unit) : F.n(i.v, i.v < 10 ? 1 : 0),
              target: i.t === null ? null : F.num(i.t, i.unit),
              mark: scale === null || i.t === null ? null : pct(i.t, scale),
              /** Fine as it is: it may stand on the condensed line (PAT-40). */
              ok: (h.state ?? i.state) === "good",
              strip: h.strip,
              aria:
                i.name +
                " " +
                F.num(i.v, i.unit) +
                (i.t === null ? "" : " su " + F.num(i.t, i.unit)) +
                (h.word ? ", " + h.word : ""),
            };
          }),
        })),
      }
    : null;

  return { kcal, foods, macros, limits, micros };
}

/** A food's part of a macro's bar, shaded by its kinds left to right (the boards' L2). */
function foodSeg(
  m: MacroKey,
  kinds: Record<string, number>,
  scale: number,
  dim: boolean,
): Seg {
  const fv = total(kinds);
  let at = 0;
  const stops: string[] = [];
  const shades: string[] = [];
  for (const [k, , tone] of KINDS[m]) {
    const v = kinds[k] ?? 0;
    if (v <= 0) continue;
    const c = shade(m, tone);
    shades.push(c);
    stops.push(c + " " + ((at / fv) * 100).toFixed(0) + "%");
    at += v;
    stops.push(c + " " + ((at / fv) * 100).toFixed(0) + "%");
  }
  return {
    w: pct(fv, scale),
    bg:
      shades.length > 1
        ? "linear-gradient(to right, " + stops.join(", ") + ")"
        : (shades[0] ?? shade(m, 1)),
    planned: false,
    dim,
  };
}

/** kcal per gram of each macro (fibre ≈ 2, EFSA). */
export const KCAL_PER_G: Record<MacroKey, number> = {
  protein: 4,
  carbs: 4,
  fat: 9,
  fiber: 2,
};

/**
 * A closed meal's strip («Oggi a livelli», VIS-40): where its energy comes from, one stretch
 * per macro in its colour, as long as its share of the day's kcal target (all of it when
 * there is no target). Empty when nothing has energy.
 */
export function energyStrip(d: NutrientsData): { w: number; c: string }[] {
  const k = d.macros.map((m) => ({ key: m.key, kcal: m.v * KCAL_PER_G[m.key] }));
  const sum = k.reduce((a, m) => a + m.kcal, 0);
  if (sum <= 0) return [];
  const eaten = d.kcal?.v ?? sum;
  const share = d.kcal?.t ? Math.min(1, eaten / d.kcal.t) : 1;
  // each macro split by its kinds in their shades, as its bar is (his §180: «le sottodivisioni»)
  return k
    .filter((m) => m.kcal > 0)
    .flatMap((m) => {
      const parts = d.macros.find((x) => x.key === m.key)?.parts ?? {};
      const kinds = KINDS[m.key].filter(([kk]) => (parts[kk] ?? 0) > 0);
      const inKinds = kinds.reduce((a, [kk]) => a + parts[kk]!, 0);
      const w = (kcal: number) => Math.round((kcal / sum) * share * 1000) / 10;
      return inKinds > 0
        ? kinds.map(([kk, , tone]) => ({
            w: w((m.kcal * parts[kk]!) / inKinds),
            c: shade(m.key, tone),
          }))
        : [{ w: w(m.kcal), c: "var(--macro-" + m.key + ")" }];
    });
}
