/**
 * core/training/context.ts — what came before a session (dossiers/training.md
 * §4–§6), from the days the timeline holds; shown beside the session, never
 * folded into its numbers:
 *   sleep       the night that ended in the 18 h before the start
 *   intake      kcal eaten in the 24 h before, carbs in the 3 h before; a meal
 *               with no time counts at noon of its day (FD-60's rule; his §241 (a))
 *   caffeine    coffees in the 3 h before (lines named coffee, espresso…;
 *               ~3–6 mg/kg ~60 min before helps a little, Grgic 2018)
 *   creatine    days of the last 28 with ≥ 3 g (stores fill in ~4 weeks at
 *               3–5 g a day, ISSN 2017); null when none was ever logged
 *   readiness   what the person said at the start (1–5)
 * `sessionContext` is pure; `readCreatineLines` reads only the creatine
 * lines of the 28 days (a narrow query: the page does not load 28 days).
 */
import { withoutKept } from "../band/items";
import type { Db } from "../db/db";
import type { Day, DayItem } from "../day";
import type { Owner } from "../identity/owner";
import { entryRows } from "../read/rows";
import { addDays, type IsoDate } from "../engines/time";
import { lineTotals } from "../food/totals";
import { EATEN_KINDS, isEaten } from "../kinds";
import { partOf } from "../kinds/signals";

export type SessionContext = {
  sleptMin: number | null;
  kcal24h: number | null;
  carbs3h: number | null;
  coffees3h: number;
  creatineDays: number | null;
  /** The stores the session was done at (dossiers/compounds.md), when read; supersedes the days. */
  creatineStores?: number | null;
  readiness: number | null;
};

const H = 3600_000;
const COFFEE = /\b(caff[eèé]|espresso|coffee|cappuccin|moka|americano)/i;
const CREATINE = /creatin/i;
const CREATINE_MIN_G = 3;
const CREATINE_DAYS = 28;

const meals = (days: readonly Day[]) =>
  days
    .flatMap((d) => [...d.timed, ...d.untimed])
    .filter((i) => isEaten(i.kind.key) && i.status === "done");
const servingsOf = (m: DayItem) =>
  typeof m.values["servings"] === "string" ? (m.values["servings"] as string) : null;

export type CreatineLine = { day: IsoDate; quantity: string; unit: string };

/** Days with ≥ 3 g of creatine, a day's lines summed; null when none is creatine at all. */
export function creatineDays(lines: readonly CreatineLine[]): number | null {
  if (lines.length === 0) return null;
  const grams = new Map<IsoDate, number>();
  for (const l of lines)
    if (l.unit === "g") grams.set(l.day, (grams.get(l.day) ?? 0) + Number(l.quantity));
  return [...grams.values()].filter((g) => g >= CREATINE_MIN_G).length;
}

/** The done meals' lines named creatine in the 28 days up to `day`, as eaten: × the porzioni. */
export async function readCreatineLines(
  db: Db,
  owner: Owner,
  day: IsoDate,
): Promise<CreatineLine[]> {
  const { entries: eaten } = await entryRows(db, owner, {
    types: EATEN_KINDS,
    frame: { from: addDays(day, -(CREATINE_DAYS - 1)), to: day },
    fields: ["servings"],
    only: { status: ["done"] },
    columns: ["day", "values", "lines"],
    // the name as the database compares it (`ILIKE`), as this read always did
    lines: {
      fields: [],
      columns: ["quantity", "unit"],
      named: "%creatin%",
      needed: true,
    },
  });
  return eaten.flatMap((e) =>
    e.lines.map((l) => ({
      day: e.day,
      quantity: String(Number(l.quantity) * Number(e.values["servings"] ?? 1)),
      unit: l.unit,
    })),
  );
}

/**
 * `days` need only hold the session's day and the one before (the night,
 * the 24 h); creatine comes from `creatine` when given, else from `days`.
 */
/** The night before a session: `night_sleep`'s entries, in its own 18 h window. */
const nightPart = partOf("night_sleep", undefined, { anyStart: true });

export function sessionContext(
  days: readonly Day[],
  start: Date,
  sessionDay: IsoDate,
  readiness: number | null,
  creatine?: readonly CreatineLine[],
  stores?: number | null,
): SessionContext {
  const t = start.getTime();
  const items = days.flatMap((d) => [...d.timed, ...d.untimed]);
  const night = withoutKept(items)
    .filter(
      (i) =>
        nightPart(i) &&
        i.start &&
        i.end &&
        i.end.getTime() <= t &&
        i.end.getTime() > t - 18 * H,
    )
    .sort((a, b) => b.end!.getTime() - a.end!.getTime())[0];
  // a meal «Senza orario» was still eaten: at noon of its day, as FD-60 counts a dose
  const at = new Map(
    days.flatMap((d) =>
      meals([d]).map(
        (m) => [m, (m.start ?? new Date(d.day + "T12:00:00Z")).getTime()] as const,
      ),
    ),
  );
  const before = (m: DayItem, hours: number) => {
    const s = at.get(m)!;
    return s < t && s >= t - hours * H;
  };
  const all = [...at.keys()];
  const sum = (ms: readonly DayItem[], field: string) =>
    ms.length
      ? ms.reduce((a, m) => a + Number(lineTotals(m.lines, servingsOf(m))[field] ?? 0), 0)
      : null;
  const recent = all.filter((m) => before(m, 3));
  const from = addDays(sessionDay, -(CREATINE_DAYS - 1));
  const lines: readonly CreatineLine[] =
    creatine ??
    days
      .filter((d) => d.day >= from && d.day <= sessionDay)
      .flatMap((d) =>
        meals([d]).flatMap((m) =>
          m.lines
            .filter((l) => CREATINE.test(l.name))
            .map((l) => ({
              day: d.day,
              quantity: String(Number(l.quantity) * Number(servingsOf(m) ?? 1)),
              unit: l.unit,
            })),
        ),
      );
  return {
    sleptMin: night
      ? Math.round((night.end!.getTime() - night.start!.getTime()) / 60_000)
      : null,
    kcal24h: sum(
      all.filter((m) => before(m, 24)),
      "kcal",
    ),
    carbs3h: sum(recent, "carbs"),
    coffees3h: recent.reduce(
      (n, m) => n + m.lines.filter((l) => COFFEE.test(l.name)).length,
      0,
    ),
    creatineDays: creatineDays(lines),
    ...(stores !== undefined ? { creatineStores: stores } : {}),
    readiness,
  };
}
