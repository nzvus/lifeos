"use client";
/** TRIAL, never merged: three shapes for a day's rough total and its closing (24 Dec 19:20). */
import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { F } from "./format";
import { Glyph } from "./Glyph";
import { own } from "./redraw-own";

export type RedrawMeal = { key: string; kcal: number; moment: string | null };
export type RedrawSaid = { low: number; high: number } | "whole" | null;
type End = "low" | "high";
const MAX = 8000;
const STEP = 100;
const BIN = 250;
const pc = (v: number) => ((Math.min(MAX, v) / MAX) * 100).toFixed(2) + "%";
const n = (v: number) => F.n(v, 0);

export function RedrawRange({
  look,
  eaten: raw,
  past,
  meals,
  said,
  onSay,
}: {
  look: string;
  eaten: number;
  /** Their past closed days' totals, kcal: the columns b3's window slides over. */
  past: number[];
  meals: RedrawMeal[];
  said: RedrawSaid;
  onSay: (r: RedrawSaid) => void;
}) {
  const eaten = Math.round(raw);
  const [r, setR] = useState(
    said && said !== "whole" ? said : { low: eaten, high: eaten },
  );
  const [on, setOn] = useState(said !== null);
  const [live, setLive] = useState<End | null>(null);
  const el = useRef<HTMLDivElement>(null);
  const hold = useRef<{
    x: number;
    low: number;
    high: number;
    who: End | null;
    moved: boolean;
  } | null>(null);
  const snap = (v: number) =>
    v <= eaten + STEP / 2 ? eaten : Math.min(MAX, Math.round(v / STEP) * STEP);
  const change = (next: { low: number; high: number }) => {
    setOn(false);
    setR(next);
  };
  const put = (who: End, from: { low: number; high: number }, v: number) =>
    change(
      who === "high"
        ? { low: from.low, high: Math.max(from.low, snap(v)) }
        : { low: Math.min(from.high, snap(v)), high: from.high },
    );
  const down = (e: PointerEvent) => {
    const b = el.current!.getBoundingClientRect();
    // one finger; said: only the tick opens it again
    if (on || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const a = b.left + (r.low / MAX) * b.width;
    const z = b.left + (r.high / MAX) * b.width;
    // at one place the way the finger goes picks the end; else the nearest one
    const who =
      z - a < 1
        ? null
        : Math.abs(e.clientX - a) < Math.abs(e.clientX - z)
          ? "low"
          : "high";
    hold.current = { x: e.clientX, ...r, who, moved: false };
  };
  const move = (e: PointerEvent) => {
    const h = e.isPrimary ? hold.current : null;
    const px = h ? e.clientX - h.x : 0;
    if (!h || (!h.moved && Math.abs(px) < 4)) return;
    h.moved = true;
    const d = (px / el.current!.getBoundingClientRect().width) * MAX;
    h.who ??= d > 0 || h.low === eaten ? "high" : "low";
    setLive(h.who);
    put(h.who, h, h[h.who] + d);
  };
  const up = (e: PointerEvent) => {
    const h = hold.current;
    hold.current = null;
    setLive(null);
    if (!h || h.moved) return;
    // no drag needed: a tap on the bar brings the nearest end there (WCAG 2.5.7)
    const b = el.current!.getBoundingClientRect();
    const v = ((e.clientX - b.left) / b.width) * MAX;
    put(v > (h.low + h.high) / 2 ? "high" : "low", h, v);
  };
  const point = r.low === r.high;
  const whole = point && r.low === eaten;
  const size = point ? n(r.low) : n(r.low) + "–" + n(r.high);
  const text = (whole ? "" : "≈ ") + size;
  const thumb = (who: End) => (
    <span
      className={"rd-grip " + who + (live === who ? " live" : "")}
      role="slider"
      tabIndex={on ? -1 : 0}
      aria-disabled={on}
      aria-label={who === "low" ? "Almeno" : "Al massimo"}
      aria-valuemin={who === "low" ? eaten : r.low}
      aria-valuemax={who === "low" ? r.high : MAX}
      aria-valuenow={r[who]}
      aria-valuetext={n(r[who]) + " kcal"}
      onKeyDown={(e: KeyboardEvent) => {
        if (on) return;
        const d = { ArrowLeft: -STEP, ArrowDown: -STEP, ArrowRight: STEP, ArrowUp: STEP }[
          e.key
        ];
        const end = { Home: eaten, End: MAX }[e.key];
        if (d === undefined && end === undefined) return;
        e.preventDefault();
        put(who, r, end ?? r[who] + d!);
      }}
    />
  );
  const drag = {
    ref: el,
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: up,
    // a tap near its end is its own, never the tick's beside it (the browser asks who takes taps)
    onClick: () => {},
    // the page took the finger to scroll: what it moved goes back
    onPointerCancel: () => {
      const h = hold.current;
      hold.current = null;
      if (h?.moved) setR({ low: h.low, high: h.high });
      setLive(null);
    },
    style: {
      "--from": pc(r.low),
      "--to": pc(r.high),
      "--eaten": pc(eaten),
    } as CSSProperties,
  };
  const tick = (
    <button
      type="button"
      className={"rd-key save" + (on ? " on" : "") + (point ? "" : " rough")}
      aria-pressed={on}
      aria-label={
        on
          ? "Riapri la giornata"
          : whole
            ? "Chiudi la giornata: ho segnato tutto"
            : "Segna circa " + size + " kcal"
      }
      onClick={() => {
        setOn(!on);
        onSay(on ? null : whole ? "whole" : r);
      }}
    >
      <Glyph of={{ ui: "done" }} size="s" decorative />
    </button>
  );
  const lead = (
    <span className="rd-lead">
      <Glyph of={{ nutrient: "kcal" }} size="s" decorative />
    </span>
  );
  const body = (
    <>
      <i className="rd-span" />
      {thumb("low")}
      {thumb("high")}
    </>
  );
  const ticks = [0, 2000, 4000, 6000].map((v) => (
    <span key={v} className={"rd-tick" + (v ? "" : " first")} style={{ left: pc(v) }}>
      {n(v)}
    </span>
  ));
  const says = (
    <span className="rd-says">
      <Glyph of={{ nutrient: "kcal" }} size="xs" decorative />
      <b>{text}</b>
      <small>kcal</small>
    </span>
  );
  const cls =
    "rd rd-day rd-" +
    look +
    (on ? " said" : "") +
    (point ? " point" : "") +
    (whole ? "" : " rough") +
    (live ? " live" : "");
  const name = { role: "group", "aria-label": "Il cibo di tutta la giornata", ...own };

  if (look === "b1")
    return (
      <div className={cls} {...name}>
        <div className="rd-line">
          {lead}
          <div className="rd-scale">
            <div className="rd-track" {...drag}>
              <i className="rd-logged" />
              {body}
              {ticks}
              <span className="rd-flag low">{point ? text : n(r.low)}</span>
              {!point && <span className="rd-flag high">{n(r.high)}</span>}
            </div>
          </div>
          {tick}
        </div>
      </div>
    );
  if (look === "b2") {
    const starts = meals.map((_, i) => meals.slice(0, i).reduce((a, m) => a + m.kcal, 0));
    return (
      <div className={cls} {...name}>
        <div className="rd-line">
          <div className="rd-tile">
            {says}
            <div className="rd-bar" {...drag}>
              {meals.map((m, i) => (
                <i
                  key={m.key}
                  className="k-mbar-part"
                  style={{
                    left: pc(starts[i]!),
                    width: pc(m.kcal),
                    background: m.moment ? `var(--moment-${m.moment})` : "var(--ink)",
                  }}
                />
              ))}
              {body}
              {ticks}
            </div>
          </div>
          {tick}
        </div>
      </div>
    );
  }
  // b3: how often a day came to each total, as the clock draws their hours; the window over it
  const bars = Array.from(
    { length: MAX / BIN },
    (_, i) =>
      past.filter((v) => Math.min(MAX - 1, v) >= i * BIN && v < (i + 1) * BIN).length,
  );
  const top = Math.max(1, ...bars);
  return (
    <div className={cls} {...name}>
      <div className="rd-line">
        <div className="rd-tile">
          {says}
          <div className="rd-cols" {...drag}>
            {bars.map((x, i) => (
              <i
                key={i}
                className={
                  "rd-col1" + ((i + 1) * BIN > r.low && i * BIN < r.high ? " in" : "")
                }
                style={{ left: pc(i * BIN), height: x ? 20 + (80 * x) / top + "%" : 0 }}
              />
            ))}
            <i className="rd-logged" />
            {body}
            {ticks}
          </div>
        </div>
        {tick}
      </div>
    </div>
  );
}
