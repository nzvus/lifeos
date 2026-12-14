/**
 * features/day/compounds.ts — caffeine and creatine on the day as the boards
 * draw them (Main board; dossiers/ranges.md §6), not as foods with grams:
 *   a coffee alone  «Caffè ≈ 100 mg», «a letto ne restano ≈ 13 mg» (the
 *                   day's caffeine halving every 5 h, at bedtime);
 *   creatine alone  «Creatina 3,4 g», «integratore · scorte ≈ 76 % · in aumento»
 *                   (the stores day by day, core/food/creatine; FOOD-40);
 *   inside a meal   a pill: «≈ 100 mg» with the coffee's mark, «creatina 3,4 g».
 * Bedtime: the night's sleep when it is logged, else his usual (the median of
 * his nights, «di solito 00:30»), else 23:30. A coffee's pill only when it
 * matters (FOOD-40, UI-73): what is left at bedtime is not good (EFSA 2015:
 * under 50 mg good, over 100 bad), the coffee is after the last-coffee time
 * (bed − 9 h, − 13 h over 150 mg; Gardiner 2023), the day passes 400 mg or the
 * dose 200 mg. A morning coffee says only its milligrams.
 */
const LEVEL_STATE = { good: "good", fair: "warn", bad: "bad", danger: "danger" } as const;
import { F, type BoxEntry } from "@lifeos/kit";
import type { DayItem } from "@lifeos/core/day";
import {
  BED_OK_MG,
  caffeineLeft,
  DAY_MAX_MG,
  DOSE_MAX_MG,
  lastDoseAt,
  mealCompounds,
} from "@lifeos/core/food/compounds";
import { creatineWords, type CreatineState } from "@lifeos/core/food/creatine";
import { caffeineBedRange, levelAt, LEVEL_WORDS } from "@lifeos/core/engines/targets";
import { lineTotals } from "@lifeos/core/food/totals";
import { addDays, localParts, type IsoDate } from "@lifeos/core/engines/time";
import { isEaten } from "@lifeos/core/kinds";
import type { ProgressData, TrendData } from "@lifeos/kit";

export type CompoundContext = {
  compounds: ReadonlyMap<string, Record<string, string>>;
  /** Every caffeine dose of the day, for what is left at bedtime. */
  doses: readonly { at: Date; mg: number }[];
  /** Tonight's bed: logged (`known`), his usual (`usual`), else 23:30. */
  bed: { at: Date; known: boolean; usual?: boolean } | null;
  /** An instant as his clock says it («00:28»); the zone's, given by the page. */
  timeOf?: (d: Date) => string;
  /** His clock's zone: the same words as `timeOf`, given as data so a piece reading the
   *  context can be kept by it (DT-63, task 5e). */
  timeZone?: string;
  /** The creatine stores on the day (core/food/creatine); null when none in the window. */
  creatine: CreatineState | null;
};

/** How an instant is said: the page's `timeOf`, else his zone's, else Rome's. */
const clockOf = (ctx: CompoundContext) =>
  ctx.timeOf ??
  (ctx.timeZone
    ? (d: Date) => F.time(localParts(d, ctx.timeZone!).minute)
    : (d: Date) =>
        d.toLocaleTimeString("it-IT", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Europe/Rome",
        }));

const servingsOf = (i: DayItem) =>
  typeof i.values["servings"] === "string" ? i.values["servings"] : null;

export function compoundsOf(i: DayItem, compounds: CompoundContext["compounds"]) {
  return isEaten(i.kind.key)
    ? mealCompounds(i.lines, servingsOf(i), compounds)
    : { caffeine: 0, creatine: 0, taurine: 0 };
}

/** The day's caffeine doses: each timed meal carrying caffeine. */
export function caffeineDoses(
  items: readonly DayItem[],
  compounds: CompoundContext["compounds"],
): { at: Date; mg: number }[] {
  return items.flatMap((i) => {
    const mg = compoundsOf(i, compounds).caffeine;
    return mg > 0 && i.start && i.status === "done" ? [{ at: i.start, mg }] : [];
  });
}

export function withCompounds(
  entry: BoxEntry,
  i: DayItem,
  ctx: CompoundContext,
): BoxEntry {
  const c = compoundsOf(i, ctx.compounds);
  if (c.caffeine === 0 && c.creatine === 0 && c.taurine === 0) return entry;
  const kcal = Number(lineTotals(i.lines, servingsOf(i))["kcal"] ?? 0);
  const alone = kcal === 0;
  if (alone && c.caffeine > 0) {
    const notes = caffeineNotes(c.caffeine, i, ctx);
    return {
      ...entry,
      fam: "drink",
      sub: "coffee",
      of: { fam: "drink", kind: "coffee" },
      title: "Caffè",
      value: F.approx(c.caffeine, "mg"),
      pills: notes.pills,
      meta: notes.meta,
    };
  }
  if (alone && c.creatine > 0)
    return {
      ...entry,
      fam: "habit",
      of: { fam: "drink", kind: "supplement" },
      title: "Creatina",
      value: F.num(c.creatine, "g"),
      meta: "integratore" + (ctx.creatine ? " · " + creatineWords(ctx.creatine) : ""),
    };
  return {
    ...entry,
    pills: [
      ...(entry.pills ?? []),
      ...(c.caffeine > 0
        ? [{ t: F.approx(c.caffeine, "mg"), of: { fam: "drink", kind: "coffee" } }]
        : []),
      ...(c.creatine > 0 ? [{ t: "creatina " + F.num(c.creatine, "g") }] : []),
      ...(c.taurine > 0 ? [{ t: "taurina " + F.approx(c.taurine, "mg") }] : []),
    ],
  };
}

/** «a letto (di solito 00:30)», «alle 23:30»: how bedtime is said. */
function bedWords(
  bed: NonNullable<CompoundContext["bed"]>,
  clock: (d: Date) => string,
): string {
  if (bed.known) return "a letto";
  return bed.usual
    ? "a letto (di solito " + clock(bed.at) + ")"
    : "alle " + clock(bed.at);
}

/** What a coffee's row says beyond its mg, only when it changes something. */
function caffeineNotes(
  mg: number,
  i: DayItem,
  ctx: CompoundContext,
): { pills: NonNullable<BoxEntry["pills"]>; meta: string } {
  const pills: NonNullable<BoxEntry["pills"]> = [];
  const meta: string[] = [];
  const day = ctx.doses.reduce((a, d) => a + d.mg, 0);
  if (ctx.bed) {
    const clock = clockOf(ctx);
    const left = caffeineLeft(ctx.doses, ctx.bed.at);
    const level = levelAt(left, caffeineBedRange());
    if (level !== "good") {
      pills.push({
        t: bedWords(ctx.bed, clock) + ": " + LEVEL_WORDS[level],
        state: LEVEL_STATE[level],
      });
      meta.push("ne restano " + F.approx(left, "mg"));
    }
    const last = lastDoseAt(ctx.bed.at, mg);
    if (i.start && i.start.getTime() > last.getTime()) {
      pills.push({ t: "dopo le " + clock(last) + ": tocca il sonno", state: "warn" });
    }
  }
  if (day > DAY_MAX_MG)
    pills.push({ t: "oggi " + F.approx(day, "mg") + ": oltre 400", state: "bad" });
  else if (mg > DOSE_MAX_MG)
    pills.push({ t: "oltre 200 mg in una volta", state: "warn" });
  return { pills, meta: meta.join(" · ") };
}

/**
 * An intake's dose as its instrument (his §272–§273; Q-33 (a), target.md §8.4 (1); ATT-64,
 * FD-65, FOOD-40): shut, the dose's tile filled to what matters today — creatine's stores, the
 * day's caffeine against 400 mg; open, that fill grown below as its Progress — the stores' tank
 * with their 14 days, the caffeine in the body through the day to bedtime. The box then says
 * nothing else: no meta line, no pills, no «Composti» (each fact once, §272 (1)).
 * Only for an entry with no energy (a meal's compounds stay its pills).
 */
export type IntakeDose = { gauge: NonNullable<BoxEntry["gauge"]>; at: ProgressData };

export function intakeDose(i: DayItem, ctx: CompoundContext): IntakeDose | null {
  const c = compoundsOf(i, ctx.compounds);
  const kcal = Number(lineTotals(i.lines, servingsOf(i))["kcal"] ?? 0);
  if (kcal > 0) return null;
  if (c.caffeine > 0) return caffeineDose(c.caffeine, ctx, i.start);
  if (c.creatine > 0 && ctx.creatine) return creatineDose(ctx.creatine);
  return null;
}

export function creatineDose(st: CreatineState): IntakeDose {
  const words = creatineWords(st);
  // the stores' number is the tank's; its say is only the trend (each fact once)
  const say = words
    .split(" · ")
    .filter((w) => !w.startsWith("scorte ≈"))
    .join(" · ");
  const trend = st.trend === "up" || st.trend === "down" ? st.trend : null;
  return {
    gauge: {
      share: st.stores,
      label: words,
      ...(trend ? { trend } : {}),
      ...(st.trend === "empty" ? { tone: "warn" as const } : {}),
    },
    at: {
      fam: "fam-habit",
      name: "Scorte",
      value: String(Math.round(st.stores * 100)),
      unit: "%",
      say,
      ...(st.trend === "empty" ? { tone: "warn" as const } : {}),
      // the «%» tile is the stores' bar; the big chart went (his W-120: «togliamo completamente
      // quella grossa»); the 14 days stay in the day card's Trend
      fill: st.stores,
      levels: [],
    },
  };
}

/**
 * Creatine's stores on the time charts' one base (Trend, Q-250 (a)): its 14 days, full a band; at
 * the head the stores, the arrow today against yesterday, warn when they run empty.
 */
export function creatineTrend(st: CreatineState, date: IsoDate): TrendData {
  const n = st.history.length;
  return {
    days: st.history.map((_, k) => addDays(date, k - (n - 1))),
    lines: [
      {
        key: "scorte",
        name: "scorte",
        values: st.history.map((v) => v * 100),
        band: [100, 100],
      },
    ],
    windows: [7, n],
    words: { window: "ultimi {n} giorni", chart: "Scorte di creatina" },
    glyph: { fam: "drink", kind: "supplement" },
    head: {
      value: String(Math.round(st.stores * 100)),
      unit: "%",
      ...(st.trend === "up" || st.trend === "down" ? { arrow: st.trend } : {}),
      tone: st.trend === "empty" || st.trend === "down" ? "warn" : "good",
    },
  };
}

const TONE = { good: "good", fair: "warn", bad: "bad", danger: "bad" } as const;

function caffeineDose(
  mg: number,
  ctx: CompoundContext,
  start: Date | null | undefined,
): IntakeDose {
  const day = ctx.doses.reduce((a, d) => a + d.mg, 0);
  const over = day > DAY_MAX_MG;
  const dayTone = over ? ("bad" as const) : mg > DOSE_MAX_MG ? ("warn" as const) : null;
  const gauge = {
    share: Math.min(1, day / DAY_MAX_MG),
    label: "oggi " + F.approx(day, "mg") + " su " + DAY_MAX_MG,
    ...(dayTone ? { tone: dayTone } : {}),
  };
  // the day's share of 400 mg, never the dose's milligrams again (the head says them, §272 (1))
  const dayFact = {
    v: F.num(Math.round((day / DAY_MAX_MG) * 100), "%"),
    w: "dei " + DAY_MAX_MG + " mg",
    ...(dayTone ? { tone: dayTone } : {}),
  };
  if (!ctx.bed || ctx.doses.length === 0)
    return {
      gauge,
      at: {
        fam: "fam-drink",
        name: "Oggi",
        value: String(Math.round(day)),
        unit: "mg",
        say: "su " + DAY_MAX_MG,
        levels: [{ name: "oggi", panels: [] }],
      },
    };
  const clock = clockOf(ctx);
  const bed = ctx.bed.at.getTime();
  // the caffeine in the body from an hour before the first coffee to bedtime, every half hour
  const from = Math.min(...ctx.doses.map((d) => d.at.getTime())) - 3_600_000;
  const steps = Math.max(2, Math.round((bed - from) / 1_800_000));
  const smooth = Array.from({ length: steps + 1 }, (_, k) =>
    caffeineLeft(ctx.doses, new Date(from + ((bed - from) * k) / steps)),
  );
  const left = smooth[smooth.length - 1]!;
  const level = levelAt(left, caffeineBedRange());
  const peak = Math.max(...smooth);
  const last = lastDoseAt(ctx.bed.at, mg);
  return {
    gauge,
    at: {
      fam: "fam-drink",
      name: "In corpo",
      value: F.approx(Math.round(left)),
      unit: "mg",
      say: bedWords(ctx.bed, clock) + ": " + LEVEL_WORDS[level],
      tone: TONE[level],
      levels: [
        {
          name: "oggi",
          panels: [
            {
              p: "ground",
              smooth,
              lo: 0,
              hi: Math.max(peak * 1.1, 110),
              goal: BED_OK_MG,
              goalLabel: "a letto < 50",
            },
            {
              p: "facts",
              facts: [
                dayFact,
                {
                  v: "≤ " + clock(last),
                  w: "ultimo caffè",
                  // this caffè past its own last hour: the pill's rule («tocca il sonno», W-155)
                  ...(start && start.getTime() > last.getTime()
                    ? { tone: "warn" as const }
                    : {}),
                },
              ],
            },
          ],
        },
      ],
    },
  };
}
