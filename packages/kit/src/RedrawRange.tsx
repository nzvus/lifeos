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

export type RedrawMeal = { key: string; kcal: number; tone: string };
export type RedrawSaid = { low: number; high: number } | "whole" | null;
type End = "low" | "high";
const MAX = 8000;
const STEP = 100;
const pc = (v: number) => ((Math.min(MAX, v) / MAX) * 100).toFixed(2) + "%";
const n = (v: number) => F.n(v, 0);

export function RedrawRange({
  look,
  eaten: raw,
  usual,
  meals,
  said,
  onSay,
}: {
  look: string;
  eaten: number;
  /** Their usual day, one SD each side: where a normal day lies. */
  usual: { low: number; high: number } | null;
  meals: RedrawMeal[];
  said: RedrawSaid;
  onSay: (r: RedrawSaid) => void;
}) {
  const eaten = Math.round(raw);
  const [r, setR] = useState(
    said && said !== "whole" ? said : { low: eaten, high: eaten },
  );
  const [on, setOn] = useState(said !== null);
  const [live, setLive] = useState<End | "both" | null>(null);
  const el = useRef<HTMLDivElement>(null);
  const hold = useRef<{
    x: number;
    low: number;
    high: number;
    who: End | "both" | null;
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
    e.currentTarget.setPointerCapture(e.pointerId);
    const a = b.left + (r.low / MAX) * b.width;
    const z = b.left + (r.high / MAX) * b.width;
    // the two at one place: the way the finger goes picks; far apart, the middle moves both
    const who =
      z - a < 1
        ? null
        : z - a > 96 && Math.abs(e.clientX - (a + z) / 2) < (z - a) / 2 - 32
          ? "both"
          : Math.abs(e.clientX - a) < Math.abs(e.clientX - z)
            ? "low"
            : "high";
    hold.current = { x: e.clientX, ...r, who, moved: false };
  };
  const move = (e: PointerEvent) => {
    const h = hold.current;
    const px = h ? e.clientX - h.x : 0;
    if (!h || (!h.moved && Math.abs(px) < 4)) return;
    h.moved = true;
    const d = (px / el.current!.getBoundingClientRect().width) * MAX;
    h.who ??= d > 0 ? "high" : "low";
    setLive(h.who);
    if (h.who !== "both") return put(h.who, h, h[h.who] + d);
    const wide = h.high - h.low;
    const low = snap(Math.min(h.low + d, MAX - wide));
    change({ low, high: Math.min(MAX, low + wide) });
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
  const text = point ? n(r.low) : n(r.low) + "–" + n(r.high);
  const thumb = (who: End) => (
    <span
      className={"rd-grip " + who + (live === who || live === "both" ? " live" : "")}
      role="slider"
      tabIndex={0}
      aria-label={who === "low" ? "Almeno" : "Al massimo"}
      aria-valuemin={who === "low" ? eaten : r.low}
      aria-valuemax={who === "low" ? r.high : MAX}
      aria-valuenow={r[who]}
      aria-valuetext={n(r[who]) + " kcal"}
      onKeyDown={(e: KeyboardEvent) => {
        const d = { ArrowLeft: -STEP, ArrowDown: -STEP, ArrowRight: STEP, ArrowUp: STEP }[
          e.key
        ];
        if (d === undefined) return;
        e.preventDefault();
        put(who, r, r[who] + d);
      }}
    />
  );
  const drag = {
    ref: el,
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: () => {
      hold.current = null;
      setLive(null);
    },
    style: {
      "--from": pc(r.low),
      "--to": pc(r.high),
      "--eaten": pc(eaten),
      ...(usual ? { "--u0": pc(usual.low), "--u1": pc(usual.high) } : {}),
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
            : "Segna circa " + text + " kcal"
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
      {usual && <i className="rd-usual" />}
      {thumb("low")}
      {thumb("high")}
    </>
  );
  const cls =
    "rd rd-day rd-" +
    look +
    (on ? " said" : "") +
    (point ? " point" : "") +
    (live ? " live" : "");
  const name = { role: "group", "aria-label": "Il cibo di tutta la giornata" };

  if (look === "b1")
    return (
      <div className={cls} {...name}>
        <div className="rd-line">
          {lead}
          <div className="rd-scale">
            <div className="rd-track" {...drag}>
              <i className="rd-logged" />
              {body}
              {[0, 2000, 4000, 6000].map((v) => (
                <span key={v} className="rd-tick" style={{ left: pc(v) }}>
                  {n(v)}
                </span>
              ))}
              <span className="rd-flag low">{n(r.low)}</span>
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
            <span className="rd-says">
              <Glyph of={{ nutrient: "kcal" }} size="xs" decorative />
              <b>{text}</b>
              <small>kcal</small>
            </span>
            <div className="rd-bar" {...drag}>
              {meals.map((m, i) => (
                <i
                  key={m.key}
                  className="k-mbar-part"
                  style={{ left: pc(starts[i]!), width: pc(m.kcal), background: m.tone }}
                />
              ))}
              {body}
            </div>
          </div>
          {tick}
        </div>
      </div>
    );
  }
  return (
    <div className={cls} {...name}>
      <div className="rd-line">
        {lead}
        <span className="rd-total">
          <b>{text}</b>
          <small>kcal</small>
        </span>
        {tick}
      </div>
      <div className="rd-thin" {...drag}>
        <i className="rd-logged" />
        {body}
      </div>
    </div>
  );
}
