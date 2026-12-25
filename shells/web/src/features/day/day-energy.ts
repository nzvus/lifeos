/**
 * The day card's energy data (W-47 task 4; PRD-23, MOD-63, MOD-65, FD-21): from what the day
 * page already reads, the kit's `EnergyData` (the two bars) and `DayHoursData` (the hours). One
 * source for both: the use's pieces are `dayHours`'s tags (`DAY_TAGS`), so the bar's parts
 * are the hours' pieces at the day's end (totals = parts). Sessions still planned add to
 * «allenamento» from now to the day's end, as `daySpend` counts them.
 */
import { tint, type DayHoursData, type DayLane, type EnergyData } from "@lifeos/kit";
import { DAY_TAGS, dayHours, type DayTag, type PricedDay } from "@lifeos/core/energy";
import type { FoodTargets } from "@lifeos/core/day";
import { daySpend, type DayNow, type Tune } from "./burn";

/** kcal in a kg of body weight lost (FD-21's ρ; Hall 2008, ≈ 7 700 for fat-dominant loss). */
const RHO = 7700;
/** kcal per gram, for each meal's macro split (Atwater; fibre ≈ 2). */
const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9, fiber: 2 } as const;
const STEP = 15;

const PIECE: Record<
  DayTag,
  Pick<EnergyData["parts"][number], "title" | "fam" | "glyph">
> = {
  base: { title: "Base (a riposo)", fam: "body", glyph: { fam: "body" } },
  giornata: { title: "La giornata", fam: "day", glyph: { fam: "day" } },
  passi: { title: "Passi", fam: "habit", glyph: { kind: "steps" } },
  allenamento: { title: "Allenamento", fam: "train", glyph: { fam: "train" } },
  digerire: { title: "Digerire", fam: "food", glyph: { fam: "food" } },
};

export type EnergyMealIn = {
  key: string;
  name: string;
  kcal: number;
  planned: boolean;
  sub: string | null;
  start: Date | null;
  /** Grams by macro and kind (the `Nutrients` foods' `macros`). */
  macros: Partial<Record<keyof typeof KCAL_PER_G, Record<string, number>>>;
};

/** The goal's way and the deficit range its pace allows (FD-21: 0,5–1 % of the weight a week,
 * wider when his own pace asks more). */
export function goalOf(basis: FoodTargets["basis"]): Pick<EnergyData, "goal" | "range"> {
  const plan = basis?.deficitKcal ?? null;
  const goal =
    plan !== null && plan > 0 ? "cut" : plan !== null && plan < 0 ? "gain" : "keep";
  const kg = basis?.trendKg ?? null;
  const pct = Math.max(1, Math.abs(basis?.ratePctWeek ?? 0));
  return {
    goal,
    range:
      kg !== null && goal === "cut"
        ? [Math.round((0.005 * kg * RHO) / 7), Math.round(((pct / 100) * kg * RHO) / 7)]
        : null,
  };
}

/** Each piece's running total by minute, every 15 minutes over the frame. */
function piecesOf(
  priced: PricedDay,
  frameNow: DayNow,
  now: DayNow | null,
  tune: Tune | null,
  extra: number,
): DayHoursData["pieces"] {
  const fr = frameNow.frame;
  const h = dayHours(priced, frameNow.minuteOf, fr, tune?.k ?? 1);
  const from = now ? Math.min(Math.max(now.minute, fr.at), fr.end) : fr.end;
  const pieces: DayHoursData["pieces"] = DAY_TAGS.map((t) => {
    const pts: [number, number][] = [];
    for (let m = fr.at; m <= fr.end; m += STEP) pts.push([m, h.spentAt(m, t)]);
    return { key: t, ...PIECE[t], pts };
  });
  // planned sessions: their own piece after «allenamento», spread from now to the day's end and
  // hatched as a planned (VIS-22, his Q-248 (a)); totals = parts as before
  if (extra > 0) {
    const pts: [number, number][] = [];
    for (let m = fr.at; m <= fr.end; m += STEP)
      pts.push([m, m > from ? (extra * (m - from)) / (fr.end - from || 1) : 0]);
    const at = pieces.findIndex((p) => p.key === "allenamento");
    pieces.splice(at + 1, 0, {
      key: PLANNED_KEY,
      ...PIECE.allenamento,
      pts,
      planned: true,
    });
  }
  return pieces;
}

/** The planned sessions' piece: its key, beside the day's tags. */
const PLANNED_KEY = "allenamento-previsto";

export function dayEnergy(a: {
  pasti: EnergyMealIn[];
  kcal:
    { t?: number | null; zones?: { from: number; level: string }[] } | null | undefined;
  tone: string;
  /** The day said roughly (BD-46), never under its log. */
  said?: EnergyData["said"];
  priced: PricedDay | null;
  now: DayNow | null;
  /** The day's clock even when it is not today (the frame and `minuteOf`). */
  frameNow: DayNow;
  planned: { count: number; prior: { low: number; high: number } } | null;
  tune: Tune | null;
  targets: FoodTargets | null;
  lanes: DayLane[];
}): { e: EnergyData; hours: DayHoursData | null } {
  const spend = a.priced ? daySpend(a.priced, a.now, a.planned, a.tune) : null;
  const fr = a.frameNow.frame;
  let pieces: DayHoursData["pieces"] = [];
  if (a.priced && spend) {
    const plain = dayHours(a.priced, a.frameNow.minuteOf, fr, a.tune?.k ?? 1).spentAt(
      fr.end,
    );
    pieces = piecesOf(
      a.priced,
      a.frameNow,
      a.now,
      a.tune,
      // no planned session, no planned piece: two sums of the same parts may differ by a
      // float's last digit (slice 3c's replay, 4 Oct: a zero-wide «Allenamento previsto 0»)
      a.planned?.count ? Math.max(0, spend.end - plain) : 0,
    );
  }
  const e: EnergyData = {
    pasti: a.pasti.map((p) => ({
      key: p.key,
      name: p.name,
      kcal: p.kcal,
      sub: p.sub,
      m: p.start ? a.frameNow.minuteOf(p.start) : null,
      mk: Object.fromEntries(
        (Object.keys(KCAL_PER_G) as (keyof typeof KCAL_PER_G)[]).map((k) => [
          k,
          Object.values(p.macros[k] ?? {}).reduce((s, g) => s + g, 0) * KCAL_PER_G[k],
        ]),
      ),
      ...(p.planned ? { planned: true } : {}),
    })),
    target: a.kcal?.t ?? null,
    ...(a.said ? { said: a.said } : {}),
    tone: a.tone,
    spend,
    parts: pieces.map((p) => ({
      key: p.key,
      title: p.planned ? "Allenamento previsto" : PIECE[p.key as DayTag].title,
      kcal: p.pts.at(-1)?.[1] ?? 0,
      fam: p.fam,
      glyph: p.glyph,
      ...(p.planned ? { planned: true } : {}),
    })),
    zones: a.kcal?.zones ?? [],
    ...goalOf(a.targets?.basis),
  };
  const hours: DayHoursData | null =
    pieces.length > 0
      ? {
          from: fr.at,
          to: fr.end,
          now: a.now ? a.now.minute : null,
          meals: e.pasti.flatMap((p) =>
            p.m != null && p.kcal > 0
              ? [
                  {
                    m: p.m,
                    kcal: p.kcal,
                    c: p.sub ? tint(`moment-${p.sub}`) : a.tone,
                    mk: p.mk ?? {},
                    ...(p.planned ? { planned: true } : {}),
                  },
                ]
              : [],
          ),
          pieces,
          lanes: a.lanes,
        }
      : null;
  return { e, hours };
}
