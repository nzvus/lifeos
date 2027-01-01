"use client";
/**
 * Time (W-219, PAT-13, VIS-05; calendar.md): the days of one thing, past, planned and to come, at
 * two levels: a row that slides, today in view, more than three empty past days folded in one tile,
 * «+N» at an end while there is more, its month a tile before it that opens the month; and the
 * month, whose other months come with a swipe or by their tiles over it (`Months`), the lit one
 * back to the row. A day tapped opens under the calendar, on one ground with its cell, and what it
 * says is the caller's (`children`).
 * **Looking never writes:** its handlers open and move, none of them saves. A touch counts at the
 * lift, if the finger stayed still; a hold is a tap. A tap outside does not shut the day: its own
 * cell does, or back. Its cell is its name: it comes whole in sight as it opens, slid out of sight it
 * stands at the row's edge with its month over it, and with another month in view its own month's
 * tile says it (nothing lost). It keeps its fingers (`OWN_FINGER`): neither the page nor an entry
 * moves.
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
import { useInside } from "./inside-late";
import { useStillTap } from "./still-tap";
import { leaveMs, useLeave } from "./leave";
import { joinCorners, keepJoined } from "./join";
import { MoreKey } from "./List";
import { MonthGrid } from "./MonthGrid";
import { monthSaid, Months, MonthTile, monthShort } from "./Months";
import { cssShare } from "./numbers";
import { Swipe } from "./Swipe";
import { OWN_FINGER } from "./swipe-axis";
import {
  daySaid,
  rowTiles,
  TIME_WORDS,
  type TimeCount,
  type TimeDays,
} from "./time-days";

const W = TIME_WORDS;
/** Where today, or the day opened, stands in the row as it is drawn, px from its left. */
const DAY_AT = 138;
/** Between two days of the row and before its first, and past a day that comes in sight at its end,
 *  px (kit.css `--day-gap`, `--day-inset`). */
const GAP = 2;
const END = 6;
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

const dayKey = (day: string) => `button[data-day="${day}"]`;

/** Where a tile of the row is by itself: the opened one is held at the edge when its place is not in
 *  sight, and there `offsetLeft` says the edge. */
function placeOf(tile: HTMLElement): number {
  if (!tile.classList.contains("opened")) return tile.offsetLeft;
  const before = tile.previousElementSibling as HTMLElement | null;
  return GAP + (before ? before.offsetLeft + before.offsetWidth : 0);
}

/** A count's day: its bar, and the goal's line across it. */
const Count = ({ v, goal }: TimeCount) => (
  <>
    <i
      className={"fill" + (v >= goal ? " met" : "")}
      style={{ height: cssShare(Math.min(1, (v / goal) * GOAL)) }}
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
  /** The opened day's own place is out of its row's sight. */
  const [away, setAway] = useState(false);
  // the month in view: any day of it
  const [seen, setSeen] = useState(startDay ?? today);
  const root = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLDivElement>(null);
  /** Where each tile of the row stood when last drawn. */
  const stood = useRef<ReadonlyMap<string, number> | null>(null);
  /** The day a finger just opened: its cell comes whole in sight. */
  const fresh = useRef<string | null>(null);
  /** What takes the focus once drawn: the day an arrow leads to, the key that leads back from the
   *  level it was in. */
  const focus = useRef<string | null>(null);
  /** The focus goes from the month's key to the one drawn in its place: the page stays. */
  const inPlace = useRef(false);
  /** The first whole day in the row's sight, and how far in: where the month goes back to. */
  const first = useRef<{ day: string; in: number } | null>(null);
  const tap = useStillTap();
  const inside = useInside(open);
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
    // the month its tile says; an opened day of another one is said by that one's tile
    if (n === 1) toMonth(seen);
    if (root.current?.contains(document.activeElement)) {
      focus.current = ".k-monthtile, .k-months > .on";
      // the tap that shuts what is open above holds the page by itself (`keepStill`): a scroll of
      // the focus's own, before it, would bring the key to the screen's middle
      inPlace.current = !!document.activeElement?.matches(focus.current);
    }
    setLevel(n);
    onLevel?.(n);
  };
  const find = (what: string) => root.current?.querySelector<HTMLElement>(what);
  const at = (day: string) => find(dayKey(day));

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

  /** The month is that of the days beside its tile: the first whole one in sight. */
  const standing = () => {
    const r = row.current;
    if (!r) return;
    // the opened day held at the start covers what is under it
    const held = r.querySelector<HTMLElement>(".opened");
    const covers = held && placeOf(held) < r.scrollLeft - 1 ? held.offsetWidth : 0;
    const tile = [...r.querySelectorAll<HTMLElement>("button[data-day]")].find(
      (c) => placeOf(c) >= r.scrollLeft + covers - 1,
    );
    if (!tile) return;
    const day = tile.dataset.day!;
    first.current = { day, in: placeOf(tile) - r.scrollLeft };
    setSeen((s) => (sameMonth(s, day) ? s : day));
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
      if (stays) r.scrollLeft += placeOf(stays) - was.get(stays.dataset.day!)!;
    } else {
      // back from the month it left: where it was
      const left = !open && first.current;
      const same = left && sameMonth(left.day, seen) ? left : null;
      const day = open ?? same?.day ?? (sameMonth(seen, today) ? today : seen);
      const tile = tiles.find((c) => c.dataset.day! >= day) ?? tiles.at(-1);
      const want = same?.in ?? (open || day === today ? DAY_AT : r.clientWidth / 2);
      if (tile)
        r.scrollLeft =
          placeOf(tile) - Math.min(want, r.clientWidth - 1.5 * tile.offsetWidth);
    }
    stood.current = new Map(tiles.map((c) => [c.dataset.day!, placeOf(c)]));
    standing();
  }, [level, from, to, days, drawn]);
  useLayoutEffect(() => {
    const r = row.current;
    const cell = r && fresh.current && fresh.current === drawn && at(drawn);
    fresh.current = null;
    if (!cell) return;
    const start = placeOf(cell) - r.scrollLeft;
    const end = start + cell.offsetWidth + END - r.clientWidth;
    const left = start < 0 ? start : Math.max(0, end);
    if (left) r.scrollBy({ left, behavior: leaveMs() ? "smooth" : "auto" });
  }, [drawn]);
  // the opened cell and its part, one area wherever the row stands
  useLayoutEffect(() => {
    const [r, part] = [row.current, ground.current];
    if (!r || !part) return;
    return keepJoined(r, part, () => {
      const cell = r.querySelector<HTMLElement>(".opened");
      if (!cell) return;
      joinCorners(cell, part);
      const middle = placeOf(cell) + cell.offsetWidth / 2 - r.scrollLeft;
      setAway(middle < 0 || middle > r.clientWidth);
    });
  }, [level, drawn]);
  useLayoutEffect(() => {
    if (focus.current) find(focus.current)?.focus({ preventScroll: inPlace.current });
    focus.current = null;
    inPlace.current = false;
  }, [seen, level]);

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
      focus.current = dayKey(next);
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
      d?.count && d.count.v >= d.count.goal ? "met" : "",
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
    const of = days[day]?.count;
    return of ? <Count {...of} /> : null;
  };

  const tiles = level === 0 ? rowTiles(days, { from, to, today, open: drawn }) : [];
  const rowStop = stop(tiles.filter((t) => !t.folded).map((t) => t.day));
  const more = (side: "before" | "after", n: number) =>
    n > 0 &&
    onMore && <MoreKey n={n} label={W.more[side](n)} press={tap(() => onMore(side))} />;
  const title = monthSaid(seen, today);
  // its bar against the goal's line, said in the day the tap opened (PAT-115)
  const counted = drawn ? days[drawn]?.count : undefined;
  const said = counted && inside?.countSaid(counted, drawn === today);
  return (
    <div
      ref={root}
      className={"k-time " + (level ? "month" : "row") + (drawn ? " has" : "")}
      {...OWN_FINGER}
    >
      {level === 0 && (
        <MonthTile
          day={seen}
          levels={2}
          level={0}
          aria-expanded={false}
          aria-label={title + ". " + W.toMonth}
          {...tap(() => toLevel(1))}
        />
      )}
      <div onKeyDown={arrows}>
        {level === 0 ? (
          <div
            ref={row}
            className="k-timerow"
            role="group"
            aria-label={W.row}
            onScroll={standing}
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
                  <small>
                    {month || (away && day === drawn)
                      ? monthShort(day)
                      : F.day(day).slice(0, 3)}
                  </small>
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
          >
            <Months
              day={seen}
              today={today}
              open={open}
              to={(day) => tap(() => toMonth(day))}
              back={{ said: W.toRow, ...tap(() => toLevel(0)) }}
            />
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
              {inside && said && (
                <inside.GrownPart label={said.title}>
                  <inside.InfoTile {...said} explain={{ open: true }} />
                </inside.GrownPart>
              )}
              {children(drawn)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
