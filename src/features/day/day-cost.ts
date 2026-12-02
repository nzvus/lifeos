/**
 * What a day's food costs (dossiers/costs.md §6) and the days before it as a trend (the day card's
 * cost grown, his Q-241 (a), 2 Dec: «del costo la stessa identica cosa» — its andamento over time).
 * Eaten apart from planned, always «≈»; a day with nothing priced is a gap, never a zero.
 */
import { F, type AndamentoData } from "@lifeos/kit";
import type { DayItem } from "@/core/day";
import { isEaten } from "@/core/kinds";
import { entryCost, sumCosts, type Cost } from "@/core/food/cost";
import type { IsoDate } from "@/core/engines/time";

/** The cost of the day's eaten voci with one of `status`. */
export function foodCost(items: readonly DayItem[], ...status: string[]): Cost {
  return sumCosts(
    items
      .filter((i) => isEaten(i.kind.key) && status.includes(i.status))
      .map((i) =>
        entryCost(
          i.lines,
          typeof i.values["servings"] === "string" ? i.values["servings"] : null,
          typeof i.values["priceCents"] === "string"
            ? Number(i.values["priceCents"])
            : null,
        ),
      ),
  );
}

/** Euros of a cost, null when nothing in it is priced. */
const euros = (c: Cost): number | null =>
  c.pricedKcal.eq(0) && c.cents.eq(0) ? null : Number(c.cents) / 100;

/**
 * The cost's trend: a bar per day (the days before, then this one with its planned), the mean of
 * the priced days a line across. Null with fewer than 3 priced days (nothing to read).
 */
export function costTrend(
  days: readonly { day: IsoDate; items: readonly DayItem[] }[],
  date: IsoDate,
): AndamentoData | null {
  const rows = days
    .filter((d) => d.day <= date)
    .map((d) => ({
      day: d.day,
      eur: euros(foodCost(d.items, "done", ...(d.day === date ? ["planned"] : []))),
    }));
  const got = rows.flatMap((r) => (r.eur === null ? [] : [r.eur]));
  if (got.length < 3) return null;
  const mean = got.reduce((a, v) => a + v, 0) / got.length;
  const today = rows.find((r) => r.day === date)?.eur ?? null;
  return {
    fam: "fam-money",
    name: "Costo",
    // to 10 cents, as the tile says it (costWords)
    value:
      today === null
        ? "—"
        : "≈ " +
          (Math.round(today * 10) / 10).toLocaleString("it-IT", {
            minimumFractionDigits: 2,
          }),
    unit: "€",
    say: "media " + F.n(mean, 2) + " € in " + got.length + " giorni",
    levels: [
      {
        name: "giorni",
        panels: [
          {
            p: "bars",
            cap: "€ al giorno, " + rows.length + " giorni",
            values: rows.map((r) => r.eur ?? 0),
            // the day of the month at the ends and on a month's first: one short word each
            labels: rows.map((r, i) =>
              i === 0 || i === rows.length - 1 || r.day.endsWith("-01")
                ? String(Number(r.day.slice(8)))
                : "",
            ),
            line: { v: mean, label: "media" },
            lo: 0,
            hi: Math.max(...got, mean) * 1.1,
          },
        ],
      },
    ],
  };
}
