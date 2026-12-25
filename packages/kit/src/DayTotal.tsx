"use client";
/**
 * The day's whole food on its own bar (BD-46; the user, 24 Dec: «due range configurabili su
 * un'unica tile, di quelle con le barre», «i testi non mi piacciono»): the number over it, what is
 * logged by meal, then two handles; what lies between them is hatched. Untouched, the tick beside
 * it says «all logged»; pulled, it says the range; lit, a tap opens the day again. A finger drags
 * the nearest end sideways, a tap brings it there, up and down is the page's. It keeps its fingers
 * (`OWN_FINGER`). Its place saves, and says `said` back.
 */
import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { F } from "./format";
import { Glyph } from "./Glyph";
import { useHoliday } from "./holiday";
import { OWN_FINGER, sliderAxis } from "./swipe-axis";
import { WORDS } from "./words";

const W = WORDS.dayTotal;
type Range = { low: number; high: number };
type End = keyof Range;
/** What is said of the day: all logged, from–to, or nothing yet. */
export type DaySaid = "whole" | Range | null;

const STEP = 100;
const TWICE_MS = 400;
const MARK = 2000;
const JUMP: Record<string, number> = {
  ArrowLeft: -STEP,
  ArrowDown: -STEP,
  ArrowRight: STEP,
  ArrowUp: STEP,
  PageDown: -5 * STEP,
  PageUp: 5 * STEP,
};

/**
 * Where the bar ends, kcal: 8.000, further for a day that is near it or over it, so there is always
 * somewhere to pull; never past `MOST`, what a day may be said to be. Pure.
 */
const MOST = 20_000;
export function dayTotalTop(eaten: number, high = 0): number {
  const need = Math.ceil(Math.max(eaten + 10 * STEP, high) / MARK) * MARK;
  return Math.max(eaten, Math.min(MOST, Math.max(4 * MARK, need)));
}

/** One finger on the bar: where it landed, what it found, the end it moves, the way it went. */
type Press = {
  x: number;
  y: number;
  was: Range | null;
  from: Range;
  end: End | null;
  axis: "h" | "v" | null;
};

export function DayTotal({
  meals,
  said,
  party = false,
  onSay,
}: {
  /** What is logged, by meal, in the day's order; `moment` its colour's name. */
  meals: readonly { key: string; kcal: number; moment: string | null }[];
  said: DaySaid;
  /** The day was just closed whole: celebrated once (W-152). */
  party?: boolean;
  onSay: (said: DaySaid) => void;
}) {
  const eaten = Math.round(meals.reduce((a, m) => a + m.kcal, 0));
  // null: untouched, both ends at what is logged, whatever is logged next
  const [pulled, setPulled] = useState<Range | null>(null);
  const [live, setLive] = useState<End | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const last = useRef(-TWICE_MS);
  const holiday = useHoliday(party);

  const on = said !== null;
  const shown = on ? (said === "whole" ? null : said) : pulled;
  // food logged since moves the low end up, and the high one only once past it
  const r = {
    low: Math.max(eaten, shown?.low ?? 0),
    high: Math.max(eaten, shown?.high ?? 0),
  };
  const top = dayTotalTop(eaten, shown?.high);
  const whole = on ? said === "whole" : r.high === eaten;
  const point = r.low === r.high;

  const pc = (v: number) => ((Math.min(top, v) / top) * 100).toFixed(2) + "%";
  const snap = (v: number) =>
    v <= eaten + STEP / 2 ? eaten : Math.min(top, Math.round(v / STEP) * STEP);
  const put = (end: End, from: Range, v: number) =>
    setPulled(
      end === "high"
        ? { low: from.low, high: Math.max(from.low, snap(v)) }
        : { low: Math.min(from.high, snap(v)), high: from.high },
    );
  /** The kcal under a finger's x. */
  const under = (x: number) => {
    const b = bar.current!.getBoundingClientRect();
    return ((x - b.left) / b.width) * top;
  };

  const down = (e: PointerEvent) => {
    // said: only the tick opens it again
    if (on || !e.isPrimary) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const v = under(e.clientX);
    // both at one place: the way the finger goes picks the end; else the nearest
    const end = point
      ? null
      : Math.abs(v - r.low) < Math.abs(v - r.high)
        ? "low"
        : "high";
    press.current = {
      ...{ x: e.clientX, y: e.clientY, was: pulled, from: r },
      ...{ end, axis: null },
    };
  };
  const move = (e: PointerEvent) => {
    const p = press.current;
    if (!p || !e.isPrimary) return;
    const mx = e.clientX - p.x;
    p.axis ??= sliderAxis(mx, e.clientY - p.y);
    if (p.axis !== "h") return;
    p.end ??= mx > 0 || p.from.low === eaten ? "high" : "low";
    setLive(p.end);
    put(p.end, p.from, p.from[p.end] + under(e.clientX) - under(p.x));
  };
  const up = (e: PointerEvent) => {
    const p = press.current;
    if (!p || !e.isPrimary) return;
    press.current = null;
    setLive(null);
    if (p.axis !== null) return;
    // no drag needed (WCAG 2.5.7): a tap brings the nearest end there
    const v = under(e.clientX);
    put(v > (p.from.low + p.from.high) / 2 ? "high" : "low", p.from, v);
  };
  const cancel = (e: PointerEvent) => {
    const p = press.current;
    if (!p || !e.isPrimary) return;
    press.current = null;
    setLive(null);
    // the page took the finger to scroll: what it moved goes back
    setPulled(p.was);
  };
  const keys = (end: End) => (e: KeyboardEvent) => {
    const to = { Home: eaten, End: top }[e.key] ?? r[end] + (JUMP[e.key] ?? NaN);
    if (on || Number.isNaN(to)) return;
    e.preventDefault();
    // the page's own ← → turn the day
    e.stopPropagation();
    put(end, r, to);
  };

  const size = point ? F.n(r.low, 0) : F.range(r.low, r.high);
  const handle = (end: End) => (
    <span
      className={"k-daytotal-end " + end + (live === end ? " live" : "")}
      role="slider"
      tabIndex={on ? -1 : 0}
      aria-disabled={on}
      aria-label={W[end]}
      aria-valuemin={end === "low" ? eaten : r.low}
      aria-valuemax={end === "low" ? r.high : top}
      aria-valuenow={r[end]}
      aria-valuetext={F.num(r[end], "kcal")}
      onKeyDown={keys(end)}
    />
  );
  const marks = top > 6 * MARK ? 2 * MARK : MARK;
  let run = 0;
  return (
    <div
      className={
        "k-daytotal" +
        (on ? " said" : "") +
        (point ? " point" : "") +
        // no way left to pull
        (r.high >= top ? " full" : "") +
        (whole ? "" : " rough") +
        (party ? " k-festa-go" : "")
      }
      role="group"
      aria-label={W.name}
      {...OWN_FINGER}
    >
      <div className="k-daytotal-tile" ref={holiday.from}>
        <span className="k-daytotal-says">
          <Glyph of={{ nutrient: "kcal" }} size="xs" decorative />
          <b>{(whole ? "" : "≈ ") + size}</b>
          <small>kcal</small>
        </span>
        <div
          ref={bar}
          className="k-daytotal-bar"
          style={{ "--from": pc(r.low), "--to": pc(r.high) } as CSSProperties}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
          // a tap near its end is its own, never the tick's beside it (the browser asks who takes taps)
          onClick={() => {}}
        >
          {meals.map((m) => {
            const left = pc(run);
            run += m.kcal;
            return (
              <i
                key={m.key}
                className="k-mbar-part"
                style={{
                  left,
                  width: pc(m.kcal),
                  background: m.moment ? `var(--moment-${m.moment})` : "var(--ink)",
                }}
              />
            );
          })}
          <i className="k-daytotal-span" />
          {handle("low")}
          {handle("high")}
          {Array.from({ length: Math.ceil(top / marks) }, (_, i) => i * marks).map(
            (v) => (
              <small key={v} aria-hidden="true" style={{ left: pc(v) }}>
                {F.n(v, 0)}
              </small>
            ),
          )}
        </div>
      </div>
      <button
        type="button"
        className={"k-repeat-key tick" + (on ? " on" : "")}
        aria-pressed={on}
        aria-label={on ? W.open : whole ? W.whole : W.rough(size)}
        onClick={(e) => {
          // the second tap of a double one: said once, not said and opened again. The key's own
          // clock: the browser counts a tap on the bar beside it too
          const twice = e.timeStamp - last.current < TWICE_MS;
          last.current = e.timeStamp;
          if (twice) return;
          // opened again, its ends stay where they were said
          if (on) setPulled(shown);
          onSay(on ? null : whole ? "whole" : r);
        }}
      >
        <Glyph of={{ ui: "done" }} size="s" decorative />
      </button>
      {holiday.sky}
    </div>
  );
}
