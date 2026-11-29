/**
 * A voce's value as its instrument, from its ORCA rows alone (PAT-108; types-left §4, his «yc»
 * 29 Nov on Q-79 (a); the dose's grammar, his §273–§280): for a type with no builder of its own,
 * its value is the first level-0 row that names a stored number, and that row's question picks
 * the panel —
 * - **reach** (passi): shut, the tile filled to the goal whose source is the type; open, the
 *   last 28 days as a strip, a day lit when it reached the goal, and two derived tiles;
 * - **trend** (come stai): shut, the tile filled to its scale; open, the 28 days' line over his
 *   own mean (ATT-34: «own 28-day baseline»).
 * Null when the row asks something else, when a reach has no goal, and under four readings in
 * the 28 days (his §307: «only from four data points») — the box then shows its tiles alone.
 * No type is named here (`features.md`): a new type with such a row gets the same.
 */
import { F, type AndamentoData } from "@lifeos/kit";
import type { DayItem } from "@/core/day";
import { addDays, isoWeekday, type IsoDate } from "@/core/engines/time";
import { grownField } from "@/features/box/plan";
import type { Grown } from "./session-grown";
import { FIELDS, keyWords } from "./words";

/** A history reference needs this many readings (his §307). */
export const ENOUGH = 4;
/** The days a voce's panel looks back over, the day itself included (as a pesata's). */
export const SPAN = 28;

type Reading = { day: IsoDate; n: number };

/**
 * The head's value from its row alone, panel or not: a scale says «4/5» (a come stai under four
 * readings has no panel, and no sentence says it any more). Null for any other row.
 */
export function rowValue(i: DayItem): string | null {
  const g = grownField(i.kind.key);
  const raw = g ? i.values[g.key] : null;
  const field = g && i.kind.fields.find((f) => f.key === g.key);
  if (!field || field.type !== "scale" || typeof raw !== "string" || raw === "")
    return null;
  return F.n(Number(raw), 0) + "/" + field.scale;
}

export function voceGrown(
  i: DayItem,
  /** The field's readings of the `SPAN` days up to the day, any order. */
  history: readonly Reading[],
  /** His goal for this type («at least» a day; on weekdays only when it says so), or null. */
  aim: { value: number; weekdaysOnly: boolean } | null,
  date: IsoDate,
  /** What it burnt («≈ 250 kcal», ATT-98), said in its panel: never a pill (VIS-111). */
  burn: string | null = null,
): Grown | null {
  const g = grownField(i.kind.key);
  const raw = g ? i.values[g.key] : null;
  if (!g || typeof raw !== "string" || raw === "") return null;
  const now = Number(raw);
  const field = i.kind.fields.find((f) => f.key === g.key);
  const from = addDays(date, -(SPAN - 1));
  // one reading a day: the day's last (BD-40)
  const byDay = new Map(
    history.filter((r) => r.day >= from && r.day <= date).map((r) => [r.day, r.n]),
  );
  byDay.set(date, now);
  if (byDay.size < ENOUGH) return null;
  const days = Array.from({ length: SPAN }, (_, k) => addDays(from, k));
  const read = days.flatMap((d) => (byDay.has(d) ? [byDay.get(d)!] : []));
  const mean = read.reduce((a, n) => a + n, 0) / read.length;
  const unit = field?.unit ?? "";
  const word = FIELDS[g.key] ?? field?.label ?? keyWords(g.key);
  const fam = "fam-" + i.kind.family;
  const span = SPAN + " giorni";

  if (g.question === "reach") {
    const goal = aim?.value ?? 0;
    if (!(goal > 0)) return null;
    // the goal's own days only, as in Andamento (`progress/steps.ts`): a weekday goal never
    // judges a Saturday
    const counts = (d: IsoDate) => !aim!.weekdaysOnly || isoWeekday(d) <= 5;
    const judged = days.filter((d) => byDay.has(d) && counts(d));
    const reached = judged.filter((d) => byDay.get(d)! >= goal).length;
    const left = goal - now;
    const own = counts(date);
    const at: AndamentoData = {
      fam,
      // what is left, or how far past: never the number the head already says
      name: !own ? "Obiettivo" : left > 0 ? "Ne mancano" : "Oltre l’obiettivo",
      value: F.num(own ? Math.abs(left) : goal, unit),
      say: own ? "" : "nei giorni feriali",
      levels: [
        {
          name: span,
          panels: [
            {
              p: "strip",
              cap: span,
              cells: days.map((d) =>
                byDay.has(d) && counts(d)
                  ? byDay.get(d)! >= goal
                    ? "good"
                    : "warn"
                  : "none",
              ),
            },
            {
              p: "facts",
              facts: [
                { v: F.num(Math.round(mean), unit), w: "media" },
                {
                  v: reached + " su " + judged.length,
                  w: (aim!.weekdaysOnly ? "giorni feriali" : "giorni") + " all’obiettivo",
                },
                // the number alone on its line (72 px at 320): its unit goes with its word
                ...(burn
                  ? [
                      {
                        v: burn.replace(/[\s\u00a0]kcal$/, "").replace(/ /g, "\u00a0"),
                        w: "kcal di dispendio",
                      },
                    ]
                  : []),
              ],
            },
          ],
        },
      ],
    };
    return {
      gauge: {
        share: Math.min(1, now / goal),
        label: "di " + F.num(goal, unit),
      },
      at,
    };
  }

  const top = (field?.type === "scale" ? field.scale : undefined) ?? Math.max(...read);
  const bottom = field?.type === "scale" ? 1 : Math.min(...read);
  return {
    // shut and open, the head says the value; the panel says where it stands, never it again
    value: F.n(now, 0) + "/" + top,
    gauge: { share: Math.min(1, now / top), label: word.toLowerCase() + " su " + top },
    at: {
      fam,
      name: word + ", sulla tua media",
      value: F.signed(Math.round((now - mean) * 10) / 10),
      // the line's own label says the mean, the line says the days
      say: "",
      levels: [
        {
          name: span,
          panels: [
            {
              p: "ground",
              smooth: read,
              lo: bottom - 0.5,
              hi: top + 0.5,
              goal: mean,
              goalLabel: "media " + F.n(mean, 1),
            },
          ],
        },
      ],
    },
  };
}
