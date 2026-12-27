"use client";
/**
 * Time (W-219, PAT-13, VIS-05; calendar.md): the days of one thing, past, planned and to come, at
 * two levels, the title from one to the other: a row that slides, today in view, more than three
 * empty past days folded in one tile, «+N» at an end while there is more; and the month, whose
 * other months come with a swipe inside the piece. A day tapped opens under the calendar, on one
 * ground with its cell, and what it says is the caller's (`children`).
 * **Looking never writes:** its handlers open and move, none of them saves. A touch counts at the
 * lift, if the finger stayed still; a hold is a tap. A tap outside does not shut the day: its own
 * cell does, or back. Its cell is its name: it comes whole in sight as it opens, and when it is slid
 * or turned out of sight the title says the day (nothing twice, nothing lost). It keeps its fingers
 * (`OWN_FINGER`): neither the page nor an entry moves.
 */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { listenBack } from "./back";
import { addDays, shiftMonth } from "./calendar";
import { F } from "./format";
import { Glyph } from "./Glyph";
import { useStillTap } from "./still-tap";
import { leaveMs, useLeave } from "./leave";
import { joinCorners, keepJoined } from "./join";
import { MoreKey } from "./List";
import { MonthGrid } from "./MonthGrid";
import { cssShare } from "./numbers";
import { Swipe } from "./Swipe";
import { OWN_FINGER } from "./swipe-axis";
import { daySaid, monthSaid, rowTiles, TIME_WORDS, type TimeDays } from "./time-days";

const W = TIME_WORDS;
/** Where the row stands as it opens, px from its left: today with the days before it, a day opened. */
const TODAY_AT = 182;
const OPEN_AT = 138;
/** How high the goal's line stands in a day's bar. */
const GOAL = 0.8;
const STEPS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, -1],
  ArrowRight: [1, 1],
  ArrowUp: [0, -7],
  ArrowDown: [0, 7],
};

export type TimeLevel = 0 | 1;

const sameMonth = (a: string, b: string) => a.slice(0, 7) === b.slice(0, 7);

/** A count's day: its bar, and the goal's line across it. */
const Count = ({ share }: { share: number }) => (
  <>
    <i
      className={"fill" + (share >= 1 ? " met" : "")}
      style={{ height: cssShare(Math.min(1, share * GOAL)) }}
    />
    <i className="goal" style={{ bottom: cssShare(GOAL) }} />
  </>
);

export function Time({
  days,
  from,
  to,
  today,
  before = 0,
  after = 0,
  repeats = [],
  startDay = null,
  startLevel = 0,
  onDay,
  onMore,
  onLevel,
  onMonth,
  children,
}: {
  /** What stands on each day, by ISO date. */
  days: TimeDays;
  /** The row's first and last day. */
  from: string;
  to: string;
  today: string;
  /** How many more a tap at the row's start, or its end, brings; 0: there is no more. */
  before?: number;
  after?: number;
  /** The weekdays it comes back on, Monday 1 … Sunday 7. */
  repeats?: readonly number[];
  /** The day and the level it is drawn with at first. */
  startDay?: string | null;
  startLevel?: TimeLevel;
  /** The day opened, null when it shuts. */
  onDay?: (day: string | null) => void;
  /** «+N» tapped: the caller widens `from` or `to`. */
  onMore?: (side: "before" | "after") => void;
  onLevel?: (level: TimeLevel) => void;
  /** A month comes in view in the grid, by its first day: the caller gives its days. */
  onMonth?: (month: string) => void;
  /** What the opened day shows. */
  children: (day: string) => ReactNode;
}) {
  const [level, setLevel] = useState<TimeLevel>(startLevel);
  const [open, setOpen] = useState(startDay);
  /** The opened day's cell is out of its row's sight. */
  const [hidden, setHidden] = useState(false);
  // the month in view: any day of it
  const [seen, setSeen] = useState(startDay ?? today);
  const root = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLDivElement>(null);
  /** Where each tile of the row stood when last drawn. */
  const stood = useRef<ReadonlyMap<string, number> | null>(null);
  /** The day a finger just opened: its cell comes whole in sight. */
  const fresh = useRef<string | null>(null);
  /** The day an arrow leads to, focused once drawn. */
  const focus = useRef<string | null>(null);
  const tap = useStillTap();
  // the day that shuts stays while it leaves
  const { shown } = useLeave(open !== null);
  const last = useRef(open);
  if (open) last.current = open;
  const drawn = open ?? (shown ? last.current : null);

  const show = (day: string | null) => {
    fresh.current = day;
    setOpen(day);
    onDay?.(day);
  };
  const toMonth = (day: string) => {
    setSeen(day);
    onMonth?.(day.slice(0, 7) + "-01");
  };
  const toLevel = (n: TimeLevel) => {
    if (n === 1) toMonth(open ?? seen);
    setLevel(n);
    onLevel?.(n);
  };
  const at = (day: string) =>
    root.current?.querySelector<HTMLElement>(`button[data-day="${day}"]`);

  const back = useRef(() => {});
  back.current = () => {
    if (open === null) return toLevel(0);
    // its part goes with what had the focus in it
    if (root.current?.contains(document.activeElement))
      at(open)?.focus({ preventScroll: true });
    show(null);
  };
  const step = open !== null ? "day" : level === 1 ? "month" : null;
  useEffect(() => (step ? listenBack(() => back.current()) : undefined), [step]);

  const middle = () => {
    const r = row.current;
    if (!r) return;
    const mid = r.scrollLeft + r.clientWidth / 2;
    const day = [...r.querySelectorAll<HTMLElement>("[data-day]")].findLast(
      (c) => c.offsetLeft <= mid,
    )?.dataset.day;
    if (day) setSeen((s) => (sameMonth(s, day) ? s : day));
  };
  useLayoutEffect(() => {
    const r = row.current;
    const was = stood.current;
    stood.current = null;
    if (!r) return;
    const tiles = [...r.querySelectorAll<HTMLElement>("[data-day]")];
    if (was) {
      // days added before: what was in view stays where it was
      const stays = tiles.find((c) => (was.get(c.dataset.day!) ?? -1) >= r.scrollLeft);
      if (stays) r.scrollLeft += stays.offsetLeft - was.get(stays.dataset.day!)!;
    } else {
      const day = open ?? (sameMonth(seen, today) ? today : seen);
      const tile = tiles.find((c) => c.dataset.day! >= day) ?? tiles.at(-1);
      const want = open ? OPEN_AT : day === today ? TODAY_AT : r.clientWidth / 2;
      if (tile)
        r.scrollLeft =
          tile.offsetLeft - Math.min(want, r.clientWidth - 1.5 * tile.offsetWidth);
    }
    stood.current = new Map(tiles.map((c) => [c.dataset.day!, c.offsetLeft]));
    middle();
  }, [level, from, to, days, drawn]);
  useLayoutEffect(() => {
    if (level === 0 && fresh.current && fresh.current === drawn)
      at(drawn)?.scrollIntoView({
        ...{ block: "nearest", inline: "nearest" },
        behavior: leaveMs() ? "smooth" : "auto",
      });
    fresh.current = null;
  }, [drawn]);
  // the opened cell and its part, one area wherever the row stands
  useLayoutEffect(() => {
    const [r, part] = [row.current, ground.current];
    if (!r || !part) return;
    return keepJoined(r, part, () => {
      const cell = r.querySelector<HTMLElement>(".opened");
      if (!cell) return;
      joinCorners(cell, part);
      const middle = cell.offsetLeft + cell.offsetWidth / 2 - r.scrollLeft;
      setHidden(middle < 0 || middle > r.clientWidth);
    });
  }, [level, drawn]);
  useLayoutEffect(() => {
    if (focus.current) at(focus.current)?.focus();
    focus.current = null;
  }, [seen]);

  const arrows = (e: KeyboardEvent<HTMLElement>) => {
    const by = STEPS[e.key];
    const on = (e.target as Element).closest<HTMLElement>("button");
    if (!by || !on || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    // the page's own arrows change its day
    e.stopPropagation();
    const day = on.dataset.day;
    if (level === 1 && day) {
      e.preventDefault();
      const next = addDays(day, by[1]);
      if (sameMonth(next, seen)) return at(next)?.focus();
      focus.current = next;
      toMonth(next);
    } else if (level === 0 && by[0]) {
      e.preventDefault();
      const keys = [...(row.current?.querySelectorAll("button") ?? [])];
      keys[keys.indexOf(on as HTMLButtonElement) + by[0]]?.focus();
    }
  };

  const marks = (day: string) => {
    const d = days[day];
    return [
      d?.times ? "used" : d?.planned ? "planned" : "",
      (d?.times ?? 0) > 1 ? "twice" : "",
      (d?.share ?? 0) >= 1 ? "met" : "",
      day === today ? "today" : day > today ? "future" : "",
      day === drawn ? "opened" : "",
    ]
      .filter(Boolean)
      .join(" ");
  };
  /** The one day Tab stops on; the arrows go on from there. */
  const stop = (all: readonly string[]) =>
    [open, today].find((d) => d && all.includes(d)) ?? all.at(-1);
  const press = (day: string, first: string | undefined) => ({
    "data-day": day,
    "aria-expanded": day === open,
    "aria-current": day === today ? ("date" as const) : undefined,
    tabIndex: day === first ? 0 : -1,
    ...tap(() => show(day === open ? null : day)),
  });
  const count = (day: string) => {
    const share = days[day]?.share;
    return share === undefined ? null : <Count share={share} />;
  };

  const tiles = level === 0 ? rowTiles(days, { from, to, today, open: drawn }) : [];
  const rowStop = stop(tiles.filter((t) => !t.folded).map((t) => t.day));
  const more = (side: "before" | "after", n: number) =>
    n > 0 &&
    onMore && <MoreKey n={n} label={W.more[side](n)} press={tap(() => onMore(side))} />;
  const title = monthSaid(seen, today);
  const away = open && (level ? !sameMonth(seen, open) : hidden);
  return (
    <div
      ref={root}
      className={"k-time " + (level ? "month" : "row") + (drawn ? " has" : "")}
      {...OWN_FINGER}
    >
      <button
        type="button"
        className="k-timehead"
        aria-expanded={level === 1}
        aria-label={title + ". " + (level ? W.toRow : W.toMonth)}
        {...tap(() => toLevel(level ? 0 : 1))}
      >
        <span>
          {title}
          {away && <small>{F.day(open) + " " + F.month(open)}</small>}
        </span>
        <span className="k-lv" aria-hidden="true">
          <i className="on" />
          <i className={level ? "on" : ""} />
        </span>
      </button>
      <div onKeyDown={arrows}>
        {level === 0 ? (
          <div
            ref={row}
            className="k-timerow"
            role="group"
            aria-label={W.row}
            onScroll={middle}
          >
            {more("before", before)}
            {tiles.map(({ day, folded, month }) =>
              folded ? (
                <span key={day} data-day={day} className="k-timeday folded">
                  <small>{W.days}</small>
                  <b>{folded}</b>
                </span>
              ) : (
                <button
                  key={day}
                  type="button"
                  className={("k-timeday " + marks(day)).trim()}
                  aria-label={daySaid(day, days[day], today)}
                  {...press(day, rowStop)}
                >
                  {count(day)}
                  <small>{(month ? F.month(day) : F.day(day)).slice(0, 3)}</small>
                  <b>{Number(day.slice(8))}</b>
                </button>
              ),
            )}
            {more("after", after)}
          </div>
        ) : (
          <Swipe
            prev={shiftMonth(seen, -1)}
            next={shiftMonth(seen, 1)}
            move={toMonth}
            label={W.month}
            prevLabel={W.prev}
            nextLabel={W.next}
          >
            <MonthGrid
              day={seen}
              label={title}
              sign={(n) =>
                repeats.includes(n) && (
                  <Glyph
                    of={{ ui: "refresh" }}
                    size="xs"
                    decorative={false}
                    said={W.again}
                  />
                )
              }
              cell={(day) => ({
                mark: marks(day),
                label: daySaid(day, days[day], today),
                press: press(
                  day,
                  [open, today].find((d) => d && sameMonth(d, seen)) ??
                    seen.slice(0, 7) + "-01",
                ),
                drawn: count(day),
              })}
            />
          </Swipe>
        )}
      </div>
      <div className={"k-reveal k-timeopen" + (open ? " on" : "")}>
        <div>
          {drawn && (
            <div
              key={drawn}
              ref={ground}
              className="k-timeground"
              role="group"
              aria-label={daySaid(drawn, undefined, today)}
              inert={!open}
            >
              {children(drawn)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
