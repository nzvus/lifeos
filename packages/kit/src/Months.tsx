"use client";
/**
 * Months (W-219 (7), PAT-13, PAT-54; month-line.md, look A): the month's name takes no line of its
 * own. `MonthTile`: the month of the days beside it, as a tile of their row, with the dots of the
 * levels. `Months`: over an open month its line is the months themselves, two before and two after,
 * the one in view lit; another goes there, as the swipe would, and the lit one goes back. A line
 * too long for the screen slides, the lit one in its middle. One for the days of a thing (`Time`)
 * and for the day's page (`DateNav`).
 */
import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { shiftMonth } from "./calendar";
import { F } from "./format";

const AROUND = [-2, -1, 0, 1, 2];
/** «dicembre», with its year when it is not today's. Here, not in `format.ts`: every page loads that. */
export const monthSaid = (day: string, today: string) =>
  F.month(day) + (day.slice(0, 4) === today.slice(0, 4) ? "" : " " + day.slice(0, 4));
/** «dic» */
export const monthShort = (day: string) => F.month(day).slice(0, 3);

type Press = Omit<ComponentProps<"button">, "type" | "className" | "children">;

/** As many dots as the levels, lit up to the one shown. */
const Dots = ({ of, at }: { of: number; at: number }) => (
  <span className="k-lv" aria-hidden="true">
    {Array.from({ length: of }, (_, i) => (
      <i key={i} className={i <= at ? "on" : ""} />
    ))}
  </span>
);

/** The month of the days beside it, with its levels' dots: a tap opens it. */
export function MonthTile({
  day,
  levels,
  level,
  ...key
}: Press & {
  /** A day of the month it names; none: its dots alone. */
  day: string | null;
  levels: number;
  level: number;
}) {
  return (
    <button type="button" {...key} className="k-monthtile">
      {day && <span>{monthShort(day)}</span>}
      {levels > 0 && <Dots of={levels} at={level} />}
    </button>
  );
}

/** The months as tiles over an open month's grid, the one in view lit: another goes there. */
export function Months({
  day,
  today,
  open = null,
  to,
  back,
}: {
  /** A day of the month in view. */
  day: string;
  today: string;
  /** The day opened, when it is of another month: that month's tile says it. */
  open?: string | null;
  /** What goes to a day's month: its page, or a key's own touch. */
  to: (day: string) => { href: string; onClick: () => void } | Press;
  /** The lit one's touch, and what it does in words. */
  back: Press & { said: string };
}) {
  const line = useRef<HTMLDivElement>(null);
  const seen = day.slice(0, 7);
  useLayoutEffect(() => {
    const l = line.current;
    const on = l?.querySelector<HTMLElement>(".on");
    if (l && on) l.scrollLeft = on.offsetLeft + on.offsetWidth / 2 - l.clientWidth / 2;
  }, [seen]);
  const { said, ...press } = back;
  return (
    <div ref={line} className="k-months" role="group" aria-label="I mesi">
      {AROUND.map((n) => {
        const at = shiftMonth(day, n);
        const key = at.slice(0, 7);
        const name = monthSaid(at, today);
        if (!n)
          return (
            <button
              key={key}
              type="button"
              {...press}
              className="on"
              aria-expanded
              aria-label={name + ". " + said}
            >
              {name}
            </button>
          );
        const has = open?.slice(0, 7) === key ? open : null;
        const own: { "aria-label": string; children: ReactNode } = {
          "aria-label": has ? name + ", " + F.day(has) : name,
          children: has ? F.date(has) : monthShort(at),
        };
        const go = to(at);
        return "href" in go ? (
          <a key={key} {...go} {...own} />
        ) : (
          <button key={key} type="button" {...go} {...own} />
        );
      })}
    </div>
  );
}
