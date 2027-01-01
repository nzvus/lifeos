/**
 * DateNav, range mode (kit.md §3; the boards' Progress): a swipe on the
 * period goes to the one before or after (no ‹ › but with a mouse, where they
 * stand beside the dates, ledger UI-76, W-219 (7)), «↩ fino a
 * oggi» when the period does not end today, its dates as the title, the presets (7 · 30 · 90 days
 * · Month) and the month of its last day with the period highlighted; a day
 * opens its page. Links, not state: every period is its own page, so a
 * server page renders it. Scores (0–100) colour the dots when given.
 */
import { F } from "./format";
import { MonthDot, MonthGrid } from "./MonthGrid";
import { SideArrows, Swipe } from "./Swipe";

export type RangePreset = { label: string; href: string; on: boolean };

export function RangeNav({
  from,
  to,
  today,
  prevHref,
  nextHref,
  todayHref,
  presets,
  dayHref,
  scores = {},
}: {
  from: string;
  to: string;
  today: string;
  prevHref: string;
  /** Null when the period ends today. */
  nextHref: string | null;
  /** The same period ending today, for «↩ fino a oggi». */
  todayHref: string;
  presets: RangePreset[];
  /** A day's page from its ISO date. */
  dayHref: (day: string) => string;
  scores?: Record<string, number>;
}) {
  const sides = { prevLabel: "Periodo prima", nextLabel: "Periodo dopo" };
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  return (
    <div className="k-dn">
      <div className="top lv">
        <SideArrows prev={prevHref} next={null} {...sides} />
        <span className="ttl">
          {F.date(from)} – {F.date(to)}{" "}
          <small>{F.plural(days, "giorno", "giorni")}</small>
        </span>
        <SideArrows prev={null} next={nextHref} {...sides} />
        {nextHref && to < today && (
          <a className="back" href={todayHref}>
            ↩ fino a oggi
          </a>
        )}
      </div>
      <nav className="k-choice" aria-label="Periodo">
        {presets.map((p) => (
          <a key={p.label} href={p.href} aria-current={p.on ? "true" : undefined}>
            {p.label}
          </a>
        ))}
      </nav>
      <Swipe
        prev={prevHref}
        next={nextHref}
        label="Il periodo: scorri per quello prima o dopo"
        keys
      >
        <MonthGrid
          day={to}
          label={"Il mese di " + F.month(to)}
          cell={(d) => {
            const inside = d >= from && d <= to;
            const when = d === today ? "today" : d > today ? "future" : "";
            return {
              href: dayHref(d),
              mark: [when, inside ? "inrange" : ""].filter(Boolean).join(" "),
              label:
                F.day(d) +
                (inside ? ", nel periodo" : "") +
                (scores[d] !== undefined ? ", voto " + scores[d] : ""),
              drawn: (
                <MonthDot tone={d === today ? "transparent" : F.judge(scores[d]).tone} />
              ),
            };
          }}
        />
      </Swipe>
    </div>
  );
}
