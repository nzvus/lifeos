/**
 * What a day's food costs (dossiers/costs.md §6) and the days before it as a trend (the day card's
 * cost grown, his Q-241 (a), 2 Dec: «del costo la stessa identica cosa» — its progress over time).
 * Eaten apart from planned, always «≈»; a day with nothing priced is a gap, never a zero.
 */
import { F, type TrendData } from "@lifeos/kit";
import type { DayItem } from "@lifeos/core/day";
import { isEaten } from "@lifeos/core/kinds";
import { entryCost, sumCosts, type Cost } from "@lifeos/core/food/cost";
import type { IsoDate } from "@lifeos/core/engines/time";
import { mean } from "@lifeos/core/engines/stats";
import { numOf, storedServings } from "@lifeos/core/entries/stored";

/** The cost of the day's eaten entries with one of `status`. */
export function foodCost(items: readonly DayItem[], ...status: string[]): Cost {
  return sumCosts(
    items
      .filter((i) => isEaten(i.kind.key) && status.includes(i.status))
      .map((i) => entryCost(i.lines, storedServings(i), numOf(i.values["priceCents"]))),
  );
}

/** Euros of a cost, null when nothing in it is priced. */
const euros = (c: Cost): number | null =>
  c.pricedKcal.eq(0) && c.cents.eq(0) ? null : Number(c.cents) / 100;

/**
 * The cost's days on the time charts' one base (Trend, his Q-250 (a)): a line of the days before,
 * then this one with its planned; a day with nothing priced a gap, never a zero; the mean of the
 * priced days its band. At the head the day's cost, «≈» to 10 cents as the tile says it, its arrow
 * against the mean, warn when 10 % over it. Null with fewer than 3 priced days (nothing to read).
 */
export function costTrend(
  days: readonly { day: IsoDate; items: readonly DayItem[] }[],
  date: IsoDate,
): TrendData | null {
  const rows = days
    .filter((d) => d.day <= date)
    .map((d) => ({
      day: d.day,
      eur: euros(foodCost(d.items, "done", ...(d.day === date ? ["planned"] : []))),
    }));
  const got = rows.flatMap((r) => (r.eur === null ? [] : [r.eur]));
  if (got.length < 3) return null;
  const usual = mean(got);
  const today = rows.find((r) => r.day === date)?.eur ?? null;
  return {
    days: rows.map((r) => r.day),
    lines: [
      {
        key: "costo",
        name: "€",
        values: rows.map((r) => r.eur),
        band: [usual, usual],
        // to 10 cents, as the head says it
        sign: {
          unit: "€",
          name: "spesa stimata",
          step: 0.1,
          band: { by: "level", name: "la media dei giorni con un prezzo" },
        },
      },
    ],
    windows: [7, 14],
    words: { window: "ultimi {n} giorni", chart: "Costo, media " + F.n(usual, 2) + " €" },
    glyph: { fam: "money" },
    ...(today !== null
      ? {
          head: {
            value:
              "≈ " +
              (Math.round(today * 10) / 10).toLocaleString("it-IT", {
                minimumFractionDigits: 2,
              }),
            unit: "€",
            arrow: today > usual ? ("up" as const) : ("down" as const),
            tone: today > usual * 1.1 ? ("warn" as const) : ("good" as const),
          },
        }
      : {}),
  };
}
