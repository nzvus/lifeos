/**
 * The weight's trend (split from score.ts, 800 lines): one instrument shared by a weigh-in's box
 * (`weighGrown`) and the day card's goal grown (rule 01).
 */
import { F, type ProgressData, type BoxEntry, type TrendData } from "@lifeos/kit";
import { weightProgress } from "@lifeos/core/goals";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import type { ScoreContext } from "./score";

/** What each point of the line is, where a tap says it (PAT-115). */
const WEEK_MEAN = "peso, media di 7 giorni,";

/**
 * The weight's 28 days as an instrument: the line (each point the mean of the week before it),
 * the goal a band, a week ahead a fan, «Trend» and its pace; with `waist`, the waist measured on
 * those days as a dashed second line (the day card's goal grown, his Q-241 (a)). Shared by a
 * weigh-in's box and the day card's goal (rule 01: one instrument).
 */
export function weightTrend(
  weighings: NonNullable<ScoreContext["weighings"]>,
  goal: NonNullable<ScoreContext["weightGoal"]>,
  date: IsoDate,
  waist: readonly { day: IsoDate; cm: number }[] = [],
): {
  gauge: NonNullable<BoxEntry["gauge"]>;
  at: ProgressData;
  /** The same on the time charts' one base (Trend, Q-250 (a)): weight, vita dashed, the goal a
   * band; at the head now → goal, the arrow its pace, coloured towards the goal or away. */
  trend: TrendData | null;
  /** The way from the goal's start done, null when its start is not read. */
  done: number | null;
} | null {
  const p = weightProgress(weighings, goal, date);
  if (!p) return null;
  const series = weighings.filter((x) => x.day > addDays(date, -28) && x.day <= date);
  const cm = series.map((x) => waist.find((v) => v.day === x.day)?.cm ?? null);
  const smooth = series.map((x) => {
    const wk = series.filter((y) => y.day > addDays(x.day, -7) && y.day <= x.day);
    return wk.reduce((a, y) => a + y.kg, 0) / wk.length;
  });
  const towards =
    p.pace !== null && Math.abs(p.pace) >= 0.05
      ? Math.sign(p.pace) === Math.sign(p.target - p.now)
      : null;
  const ahead = p.now + (p.pace ?? 0);
  const all = [...smooth, p.target, ahead];
  const waistRead = cm.filter((v) => v !== null).length >= 2;
  const trend: TrendData | null =
    smooth.length > 1
      ? {
          days: series.map((x) => x.day),
          lines: [
            {
              key: "peso",
              name: "peso",
              values: smooth,
              band: [p.target, p.target],
              sign: { unit: "kg", name: WEEK_MEAN, band: { by: "goal" } },
            },
            ...(waistRead
              ? [
                  {
                    key: "vita",
                    name: "vita",
                    values: cm,
                    dashed: true,
                    sign: { unit: "cm" },
                  },
                ]
              : []),
          ],
          windows: [7, 28],
          words: {
            window: "ultimi {n} giorni",
            chart: "Peso verso " + F.num(p.target, "kg"),
          },
          glyph: { fam: "body", kind: "weight" },
          head: {
            value: F.n(p.now, 1) + " → " + F.n(p.target, 1),
            unit: "kg",
            ...(p.pace !== null && Math.abs(p.pace) >= 0.05
              ? { arrow: p.pace < 0 ? ("down" as const) : ("up" as const) }
              : {}),
            ...(towards !== null
              ? { tone: towards ? ("good" as const) : ("warn" as const) }
              : {}),
          },
        }
      : null;
  return {
    done: p.done,
    trend,
    gauge: {
      share: p.done ?? 0,
      label:
        "verso " +
        F.num(p.target, "kg") +
        ": " +
        F.num(Math.round((p.done ?? 0) * 100), "%"),
      ...(p.pace !== null && Math.abs(p.pace) >= 0.05
        ? { trend: p.pace < 0 ? ("down" as const) : ("up" as const) }
        : {}),
      ...(towards !== null
        ? { trendTone: towards ? ("good" as const) : ("warn" as const) }
        : {}),
    },
    at: {
      fam: "fam-body",
      name: "Trend",
      value: F.num(p.now),
      unit: "kg",
      // the unit once: «vai a +0,13 · ne servono −0,61 kg/sett.»
      say: [
        p.pace !== null ? "vai a " + F.signed(p.pace) : null,
        p.needed !== null ? "ne servono " + F.signed(p.needed) : null,
      ]
        .filter(Boolean)
        .join(" · ")
        .concat(p.pace !== null || p.needed !== null ? " kg/sett." : ""),
      ...(p.onTrack === false ? { tone: "warn" as const } : {}),
      levels: [
        {
          name: "28 giorni",
          panels:
            smooth.length > 1
              ? [
                  {
                    p: "ground",
                    smooth,
                    lo: Math.min(...all) - 0.4,
                    hi: Math.max(...all) + 0.4,
                    goal: p.target,
                    says: {
                      unit: "kg",
                      name: WEEK_MEAN,
                      goal: { by: "goal" },
                      ahead: "Tra una settimana, a questo passo,",
                    },
                    ...(cm.filter((v) => v !== null).length >= 2
                      ? {
                          second: {
                            values: cm,
                            label:
                              "vita " + F.num(cm.filter((v) => v !== null).at(-1)!, "cm"),
                          },
                        }
                      : {}),
                    ...(p.pace !== null
                      ? {
                          fan: {
                            steps: Math.max(1, Math.round(smooth.length / 4)),
                            to: ahead,
                            spread: 0.4,
                          },
                        }
                      : {}),
                  },
                ]
              : [],
        },
      ],
    },
  };
}
