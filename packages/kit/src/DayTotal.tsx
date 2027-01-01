"use client";
/**
 * The day's whole food on its own bar (BD-46; the user, 24 Dec: «due range configurabili su
 * un'unica tile, di quelle con le barre», «i testi non mi piacciono»): the number over it, what is
 * logged by meal, then two handles; what lies between them is hatched. Untouched, the tick beside
 * it says «all logged»; pulled, it says the range. Lit on a range, a tap only opens the bar to be
 * changed, its handles where they were: the range holds till another is said, and ticked unchanged
 * it is lit again. Lit on «all logged», it opens the day. A finger drags the nearest end sideways,
 * a tap brings it there, up and down is the page's. It keeps its fingers (`OWN_FINGER`) and its
 * arrows, on the tick too, which keeps the focus while it saves (W-266). Tapped, the bar or its tick, it
 * grows into what it says and what that changes (PAT-115); Enter on an end is that tap. Its place
 * saves, says `said` back, and keeps what was pulled and not said (`draft`, as «Ripeti»'s).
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
import { useGrown } from "./grown";
import { useHoliday } from "./holiday";
import { useKeepPull } from "./keep-pull";
import { useOwnPress } from "./own-press";
import { OWN_FINGER, sliderAxis } from "./swipe-axis";
import { WORDS } from "./words";

const W = WORDS.dayTotal;
type Range = { low: number; high: number };
/** As pulled: `low` null where that end never was, so it is what is logged, whatever that becomes. */
export type DayPulled = { low: number | null; high: number };
type End = keyof Range;
/** What is said of the day: all logged, from–to, or nothing yet. */
export type DaySaid = "whole" | DayPulled | null;

const STEP = 100;
const TWICE_MS = 400;
/** So near an end a finger holds it where it is, px each side: a tap there moves nothing. */
const HOLD_PX = 12;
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

/** So near the bar's end (its share) a number would stand on the tick beside it. */
const LAST = 0.92;
/**
 * The scale's numbers: every 2.000, wider apart on a longer bar, so that none touches the next on
 * the narrowest phone (W-266); a number of five digits takes more room. Pure.
 */
export function dayTotalMarks(top: number): number[] {
  let step = MARK;
  while (top > 5 * step + MARK) step *= 2;
  return Array.from({ length: Math.ceil(top / step) }, (_, i) => i * step).filter(
    (v) => v <= LAST * top,
  );
}

/** One finger on the bar: where it landed, what it found, the end it moves, the way it went. */
type Press = {
  x: number;
  y: number;
  was: DayPulled | null;
  from: Range;
  end: End | null;
  axis: "h" | "v" | null;
};

export function DayTotal({
  meals,
  said,
  party = false,
  saving = false,
  draft,
  onDraft,
  onSay,
}: {
  /** What is logged, by meal, in the day's order; `moment` its colour's name. */
  meals: readonly { key: string; kcal: number; moment: string | null }[];
  said: DaySaid;
  /** The day was just closed whole: celebrated once (W-152). */
  party?: boolean;
  /** What was said is on its way: the tick waits. */
  saving?: boolean;
  /** What was pulled and left unsaid, asked as it opens; `onDraft` is told each pull. */
  draft?: () => DayPulled | undefined;
  onDraft?: (pulled: DayPulled | null) => void;
  /** `size`: the range in words, as the bar shows it. */
  onSay: (said: DaySaid, size: string) => void;
}) {
  const eaten = Math.round(meals.reduce((a, m) => a + m.kcal, 0));
  // null: untouched, both ends at what is logged, whatever is logged next
  const [pulled, setPulled] = useState<DayPulled | null>(() => draft?.() ?? null);
  // the range said that was opened to be changed: it holds till another is said
  const [opened, setOpened] = useState<string | null>(null);
  const held = JSON.stringify(said);
  // another is in: this one, back by «Annulla», is lit. Not while it saves: it may fail
  if (opened !== null && opened !== held && !saving) setOpened(null);
  const [live, setLive] = useState<End | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const last = useRef(-TWICE_MS);
  // a short pull at the bar's end lifts over the tick: the browser calls it a tap there
  const key = useOwnPress();
  useKeepPull(bar, press);
  const holiday = useHoliday(party);

  // one tap says it, a drag never; a tap that moved an end keeps what stands, with the new number
  const grown = useGrown();
  const { inside } = grown;
  const grew = grown.key !== null && !!inside;
  const tap = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const tapped = (moved: boolean) => {
    if (grown.key === null) grown.toggle("day");
    else if (!moved) grown.shut();
  };

  const on = said !== null && opened !== held;
  const same = !on && said !== null && JSON.stringify(pulled) === held;
  const shown = on ? (said === "whole" ? null : said) : pulled;
  // food logged since moves the low end up, and the high one only once past it
  const r = {
    low: Math.max(eaten, shown?.low ?? 0),
    high: Math.max(eaten, shown?.high ?? 0),
  };
  const top = dayTotalTop(eaten, shown?.high);
  const whole = on ? said === "whole" : !same && r.high === eaten;
  const point = r.low === r.high;

  const pc = (v: number) => ((Math.min(top, v) / top) * 100).toFixed(2) + "%";
  const snap = (v: number) =>
    v <= eaten + STEP / 2 ? eaten : Math.min(top, Math.round(v / STEP) * STEP);
  const pull = (to: DayPulled | null) => {
    setPulled(to);
    onDraft?.(to);
  };
  const put = (end: End, from: Range, v: number) => {
    const to = { ...from, [end]: snap(v) };
    if (end === "high") to.high = Math.max(from.low, to.high);
    else to.low = Math.min(from.high, to.low);
    // an end at the log is one not pulled
    const low = to.low > eaten ? to.low : null;
    pull(low === null && to.high === eaten ? null : { low, high: to.high });
  };
  /** The kcal under a finger's x. */
  const under = (x: number) => {
    const b = bar.current!.getBoundingClientRect();
    return ((x - b.left) / b.width) * top;
  };

  const down = (e: PointerEvent) => {
    key.begun(e);
    if (e.isPrimary) tap.current = { x: e.clientX, y: e.clientY, moved: false };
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
    if (p.axis !== null) return void (tap.current = null);
    // no drag needed (WCAG 2.5.7): a tap brings the nearest end there; on an end, it holds it
    const v = under(e.clientX);
    // the wider side: the scale stops at its ends
    const near = Math.max(under(p.x + HOLD_PX) - v, v - under(p.x - HOLD_PX));
    if (Math.min(Math.abs(v - p.from.low), Math.abs(v - p.from.high)) <= near) return;
    if (tap.current) tap.current.moved = true;
    put(v > (p.from.low + p.from.high) / 2 ? "high" : "low", p.from, v);
  };
  const cancel = (e: PointerEvent) => {
    const p = press.current;
    if (!p || !e.isPrimary) return;
    press.current = null;
    setLive(null);
    tap.current = null;
    // the page took the finger to scroll: what it moved goes back
    pull(p.was);
  };
  const keys = (end: End) => (e: KeyboardEvent) => {
    if (e.key === "Enter") return tapped(false);
    const to = { Home: eaten, End: top }[e.key] ?? r[end] + (JUMP[e.key] ?? NaN);
    if (on || Number.isNaN(to)) return;
    e.preventDefault();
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
  let run = 0;
  const row = (
    <div
      {...grown.tile("day")}
      className={
        "k-daytotal" +
        (on ? " said" : "") +
        (point ? " point" : "") +
        // no way left to pull
        (r.high >= top ? " full" : "") +
        (whole ? "" : " rough") +
        (party ? " k-festa-go" : "") +
        (grew ? " k-grown" : "")
      }
      role="group"
      aria-label={W.name}
      {...OWN_FINGER}
      onKeyDown={(e) => {
        // the page's own ← → turn the day, whatever here has the focus
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.stopPropagation();
        if (grew) grown.onKeyDown(e);
      }}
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
          onClick={(e) => {
            const t = tap.current;
            tap.current = null;
            // its slide is over, the browser calls it a tap
            if (t && sliderAxis(e.clientX - t.x, e.clientY - t.y) === null)
              tapped(t.moved);
          }}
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
          {dayTotalMarks(top).map((v) => (
            <small key={v} aria-hidden="true" style={{ left: pc(v) }}>
              {F.n(v, 0)}
            </small>
          ))}
        </div>
      </div>
      <button
        type="button"
        className={"k-repeat-key tick" + (on ? " on" : "")}
        aria-pressed={on}
        // never `disabled`: the browser would take the focus away, and give the page its arrows
        aria-disabled={saving}
        aria-expanded={grew}
        aria-label={on ? W.open : whole ? W.whole : W.rough(size)}
        onPointerDown={key.onPointerDown}
        onClick={(e) => {
          if (saving || !key.own(e)) return;
          // the second tap of a double one: said once, not said and opened again. The key's own
          // clock: the browser counts a tap on the bar beside it too
          const twice = e.timeStamp - last.current < TWICE_MS;
          last.current = e.timeStamp;
          if (twice) return;
          // said, its sentence stands with it; opened again, it goes
          if (grown.key === null || on) tapped(false);
          if (on && said !== "whole") {
            // opened to be changed: what was pulled and left, else its ends where they were said
            setPulled(draft?.() ?? said);
            return setOpened(held);
          }
          if (same) {
            onDraft?.(null);
            return setOpened(null);
          }
          if (on) pull(null);
          onSay(
            on ? null : whole ? "whole" : { low: pulled?.low ?? null, high: r.high },
            size,
          );
        }}
      >
        <Glyph of={{ ui: "done" }} size="s" decorative />
      </button>
      {holiday.sky}
    </div>
  );
  return (
    <div>
      {row}
      {grew && (
        <inside.SignPart
          grown={grown}
          said={inside.rowSaid({
            sign: "day",
            ...{ eaten, ...r },
            rough: !whole,
            kept: on || same,
          })}
        />
      )}
    </div>
  );
}
