/**
 * An entry's value as its instrument, from its ORCA rows alone (PAT-108; types-left §4, his «yc»
 * 29 Nov on Q-79 (a); the dose's grammar, his §273–§280): for a type with no builder of its own,
 * its value is the first level-0 row that names a stored number, and that row's question picks
 * the panel —
 * - **reach** (steps): shut, the tile filled to the goal whose source is the type; open, its
 *   time chart over 7 · 30 · 90 days, the goal its band (Q-183 (a), his 1 Dec «non vedi che è
 *   fatta male?»), and two tiles: the days at the goal (28), the burn;
 * - **trend** (come stai): shut, the tile filled to its scale; open, the 28 days' line over his
 *   own mean (ATT-34: «own 28-day baseline»).
 * Null when the row asks something else, when a reach has no goal, and under four readings in
 * the 28 days (his §307: «only from four data points») — the box then shows its tiles alone.
 * No type is named here (`features.md`): a new type with such a row gets the same. So does the
 * number a device alone says (`deviceHead`, Q-660 (a)): a trend with no scale, its value as it is.
 */
import { F } from "@lifeos/kit";
import type { DayItem } from "@lifeos/core/day";
import { addDays, isoWeekday, type IsoDate } from "@lifeos/core/engines/time";
import { deviceHead, grownField } from "@/features/box/plan";
import type { Grown } from "./session-grown";
import { FIELDS, keyWords } from "./words";

/** A history reference needs this many readings (his §307). */
export const ENOUGH = 4;
/** The days an entry's panel looks back over, the day itself included (as a weighIn's). */
export const SPAN = 28;
/** The days a reach's chart looks back over (VIS-115's 7 · 30 · 90, Q-183 (a)). */
export const REACH_DAYS = 90;

type Reading = { day: IsoDate; n: number };

/**
 * The head's value from its row alone, panel or not: a scale says «4/5» (a come stai under four
 * readings has no panel, and no sentence says it any more); a device's number itself, «—» when it
 * gave none (another of its numbers is never shown in its place). Null for any other row.
 */
export function rowValue(i: DayItem): string | null {
  const g = grownField(i.kind.key);
  const raw = g ? i.values[g.key] : null;
  const own = deviceHead(i.kind.key);
  if (own) return raw ? F.num(Number(raw), own.unit ?? "") : "—";
  const field = g && i.kind.fields.find((f) => f.key === g.key);
  if (!field || field.type !== "scale" || typeof raw !== "string" || raw === "")
    return null;
  return F.n(Number(raw), 0) + "/" + field.scale;
}

export function entryGrown(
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
  const field = i.kind.fields.find((f) => f.key === g.key) ?? deviceHead(i.kind.key);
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
    // the goal's own days only, as in Progress (`progress/steps.ts`): a weekday goal never
    // judges a Saturday
    const counts = (d: IsoDate) => !aim!.weekdaysOnly || isoWeekday(d) <= 5;
    const judged = days.filter((d) => byDay.has(d) && counts(d));
    const reached = judged.filter((d) => byDay.get(d)! >= goal).length;
    // his 1 Dec («non vedi che è fatta male?») and Q-183 (a): the reach over time, his goal its
    // band (the zone of a day reached), 7 · 30 · 90; the head says the value once; what the
    // chart cannot say stays as tiles — the days at the goal, the burn (ATT-98)
    const all = new Map(
      history
        .filter((r) => r.day > addDays(date, -REACH_DAYS) && r.day <= date)
        .map((r) => [r.day, r.n]),
    );
    all.set(date, now);
    const tdays = [...all.keys()].sort();
    const values = tdays.map((d) => all.get(d)!);
    return {
      gauge: {
        share: Math.min(1, now / goal),
        counts: true,
        label: "di " + F.num(goal, unit),
      },
      trend: {
        days: tdays,
        lines: [
          // an «at least» goal is a line: a day above it reached it
          {
            key: g.key,
            name: word,
            values,
            zero: true,
            band: [goal, goal],
            sign: { unit, band: { by: "goal" } },
          },
        ],
        windows: [7, 30, REACH_DAYS],
        words: { window: "ultimi {n} giorni", chart: word + " nel tempo" },
        // its icon the entry's own, as its box's head (present.ts; Q-250 (a))
        glyph: { fam: i.family, kind: i.kind.key, ...i.item?.drawing },
      },
      facts: [
        {
          key: "reached",
          label: "all’obiettivo",
          shown: reached + "/" + judged.length + (aim!.weekdaysOnly ? " feriali" : ""),
        },
        ...(burn ? [{ key: "burn", label: "dispendio", shown: burn }] : []),
      ],
    };
  }

  const top = (field?.type === "scale" ? field.scale : undefined) ?? Math.max(...read);
  const scale = field?.type === "scale";
  const bottom = scale ? 1 : Math.min(...read);
  return {
    // shut and open, the head says the value; the panel says where it stands, never it again
    value: scale ? F.n(now, 0) + "/" + top : F.num(now, unit),
    gauge: {
      share: Math.min(1, now / top),
      label:
        word.toLowerCase() +
        (scale ? " su " + top : ", il più alto in " + span + " " + F.num(top, unit)),
    },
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
              says: {
                unit: scale ? "" : unit,
                name: word,
                goal: { by: "mean", name: "la tua media in " + span },
              },
            },
          ],
        },
      ],
    },
  };
}
