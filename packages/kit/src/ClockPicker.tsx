"use client";
/**
 * The one clock (Q-493 C3 «Sull'ora», his «yc» 13 Dec; W-133 «troppo grosso e il design troppo
 * semplice… range di fasce orarie… più probabili»; R10; VIS-86). It opens under the time it changes:
 * a ruler of the day, 24 hours across, his own hours drawn behind it (how often he did that thing at
 * each hour; the middle half lit), the time a small tile riding the line where it sits in his day.
 * A finger dragged on the ruler moves the time at once, 5 minutes a step (his «nessun ritardo»);
 * − and + at its ends move 15 minutes; a tap on the time types it. Under it three keys: save, no
 * time, cancel — only save writes. The look every box shares (`--vt`), ink, no hue (his 13 Dec
 * «perché l'hai fatto verde… prendere gli stili generali»).
 */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Glyph } from "./Glyph";
import { WORDS } from "./words";

export type ClockWords = {
  hours: string;
  save: string;
  clear: string;
  cancel: string;
  earlier: string;
  later: string;
  type: string;
};

const DAY = 1440;
const pad = (n: number) => String(n).padStart(2, "0");
const show = (v: number) => pad(Math.floor(v / 60)) + ":" + pad(v % 60);

/** «21:45» → [21, 45]; anything else → null. Pure. */
export function parseClock(t: string | null | undefined): [number, number] | null {
  const m = /^(\d{2}):(\d{2})$/.exec(t ?? "");
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? [h, min] : null;
}

/** What he types for a time: «7», «0730», «7:30», «07.30» → minutes of the day; else null. Pure. */
export function typedClock(t: string): number | null {
  const m = /^(\d{1,2})(?:[:.,]?(\d{2}))?$/.exec(t.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/**
 * The ruler's day for a band of 24 shares (index = the hour): it starts 12 hours from his peak, on
 * a multiple of 6, so a night's hours sit in its middle, never split at its two ends; `lit` marks the
 * hours of the middle half of what he did, in the ruler's order. No band: the day from 00. Pure.
 */
export function clockDay(band: readonly number[] | undefined): {
  from: number;
  bars: number[];
  lit: boolean[];
} {
  if (!band || band.length !== 24 || !band.some((x) => x > 0))
    return { from: 0, bars: [], lit: [] };
  const peak = band.indexOf(Math.max(...band));
  const from = (Math.round(((peak + 12) % 24) / 6) * 6) % 24;
  const bars = band.map((_, i) => band[(i + from) % 24]!);
  const total = bars.reduce((a, b) => a + b, 0);
  let run = 0;
  const lit = bars.map((x) => {
    const before = run;
    run += x;
    // an hour is lit when any of its share falls between a quarter and three quarters
    return x > 0 && run > total * 0.25 && before < total * 0.75;
  });
  const top = Math.max(...bars);
  return { from, bars: bars.map((x) => x / top), lit };
}

/** «The advised» hours of a thing (Q-503 (a), Q-505 (A)): wall minutes, `to` before `from` past
 *  midnight; `sure` when the science is (a guideline, a meta-analysis…), else an estimate. */
export type ClockSpan = { from: number; to: number; sure: boolean };

/**
 * The advised hours as runs on the ruler that starts at hour `from` (left and width in %), in its
 * order; where two overlap a sure one wins over an estimate. Pure.
 */
export function advisedRuns(
  spans: readonly ClockSpan[],
  from: number,
): { left: number; width: number; sure: boolean }[] {
  const lv = new Array<number>(DAY).fill(0);
  for (const s of spans) {
    const a = (((s.from - from * 60) % DAY) + DAY) % DAY;
    const n = (((s.to - s.from) % DAY) + DAY) % DAY;
    for (let k = 0; k < n; k++) {
      const m = (a + k) % DAY;
      lv[m] = Math.max(lv[m]!, s.sure ? 2 : 1);
    }
  }
  const out: { left: number; width: number; sure: boolean }[] = [];
  for (let m = 0; m < DAY;) {
    let e = m;
    while (e < DAY && lv[e] === lv[m]) e++;
    if (lv[m])
      out.push({
        left: (m / DAY) * 100,
        width: ((e - m) / DAY) * 100,
        sure: lv[m] === 2,
      });
    m = e;
  }
  return out;
}

export function ClockPicker({
  value,
  onSave,
  onClear,
  onCancel,
  band,
  advised,
  words = WORDS.clock,
  reveal = true,
  timeless = false,
  onMove,
}: {
  /** «HH:MM», or null for none (it starts at the hour of now). */
  value: string | null;
  onSave: (time: string) => void;
  /** «Senza orario»: the time taken away. None where a time must stay (a span's end). */
  onClear?: () => void;
  onCancel: () => void;
  /** His hours for this thing: 24 shares, index = the hour (how often he did it then). */
  band?: readonly number[] | undefined;
  /** «The advised» hours (Q-505 (A)): a strip on the bars' foot, solid where sure, hatched where
   *  an estimate — his usual the bars, the advised the strip, one place each (rule 03). */
  advised?: readonly ClockSpan[] | undefined;
  words?: ClockWords;
  /** Opened by a tap: scrolled into view whole. false where it is drawn open (the gallery). */
  reveal?: boolean;
  /** No hour to pick (a part of the day is picked beside it, PL-44): its keys alone. */
  timeless?: boolean;
  /** TRIAL: told at each move; its place saves, so it draws no keys. */
  onMove?: (time: string) => void;
}) {
  const start = parseClock(value);
  const [v, setV] = useState(
    start ? start[0] * 60 + start[1] : new Date().getHours() * 60,
  );
  const [typing, setTyping] = useState(false);
  const ruler = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; moved: boolean } | null>(null);
  const self = useRef<HTMLDivElement>(null);
  const day = clockDay(band);
  const runs = advised?.length ? advisedRuns(advised, day.from) : [];
  const told = useRef(onMove);
  useLayoutEffect(() => {
    told.current = onMove;
  });
  const first = useRef(true);
  // in the same step as the change: the tap that ends the typing may be on «save»
  useLayoutEffect(() => {
    if (!first.current) told.current?.(show(v));
    first.current = false;
  }, [v]);
  // opened low on the page, it comes up whole: never under a sticky «Salva» or the bar
  useEffect(() => {
    if (reveal) self.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [reveal]);

  const at = (((v / 60 - day.from + 24) % 24) / 24) * 100;
  const step = (d: number) => setV((x) => (((x + d) % DAY) + DAY) % DAY);
  const follow = (e: PointerEvent) => {
    const b = ruler.current?.getBoundingClientRect();
    if (!b || b.width === 0) return;
    const f = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
    setV((Math.round((f * DAY) / 5) * 5 + day.from * 60) % DAY);
  };
  const keys = (e: KeyboardEvent) => {
    const d = {
      ArrowLeft: -5,
      ArrowDown: -5,
      ArrowRight: 5,
      ArrowUp: 5,
      PageDown: -60,
      PageUp: 60,
    }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    step(d);
  };
  const typed = (t: string) => {
    const x = typedClock(t);
    if (x !== null) setV(x);
    setTyping(false);
  };

  return (
    <div
      ref={self}
      className={"k-clock" + (runs.length ? " advised" : "")}
      role="group"
      aria-label={words.hours}
    >
      {!timeless && (
        <div className="k-clock-day">
          <button
            type="button"
            className="k-clock-end"
            aria-label={words.earlier}
            onClick={() => step(-15)}
          >
            −
          </button>
          <div
            ref={ruler}
            className="k-clock-ruler"
            role="slider"
            tabIndex={0}
            aria-label={words.hours}
            aria-valuemin={0}
            aria-valuemax={DAY - 1}
            aria-valuenow={v}
            aria-valuetext={show(v)}
            onKeyDown={keys}
            onPointerDown={(e) => {
              if (typing) return;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              // on the ruler the time jumps to the finger; on the time it waits: a tap types it
              const onTime = !!(e.target as Element).closest(".k-clock-at");
              press.current = { x: e.clientX, moved: !onTime };
              if (!onTime) follow(e);
            }}
            onPointerMove={(e) => {
              const p = press.current;
              if (!p || !e.currentTarget.hasPointerCapture?.(e.pointerId)) return;
              if (!p.moved && Math.abs(e.clientX - p.x) < 4) return;
              p.moved = true;
              follow(e);
            }}
            onPointerUp={() => {
              // a press on the time that never moved: type it
              if (press.current && !press.current.moved) setTyping(true);
              press.current = null;
            }}
            onPointerCancel={() => (press.current = null)}
          >
            {day.bars.length > 0 && (
              <div className="k-clock-sky" aria-hidden="true">
                {day.bars.map((x, i) => (
                  <i
                    key={i}
                    className={day.lit[i] ? "lit" : undefined}
                    style={
                      { "--h": Math.max(4, Math.round(x * 100)) + "%" } as CSSProperties
                    }
                  />
                ))}
              </div>
            )}
            {runs.length > 0 && (
              <div className="k-clock-advised" aria-hidden="true">
                {runs.map((r) => (
                  <i
                    key={r.left}
                    className={r.sure ? "sure" : undefined}
                    style={{ "--l": r.left + "%", "--w": r.width + "%" } as CSSProperties}
                  />
                ))}
              </div>
            )}
            <div className="k-clock-ticks" aria-hidden="true">
              {[0, 6, 12, 18].map((h) => (
                <span key={h} style={{ "--at": (h / 24) * 100 + "%" } as CSSProperties}>
                  {pad((h + day.from) % 24)}
                </span>
              ))}
            </div>
            <span
              className="k-clock-mark"
              style={{ "--at": at + "%" } as CSSProperties}
              aria-hidden="true"
            />
            {typing ? (
              <input
                className="k-clock-at k-editable typing"
                style={{ "--at": at + "%" } as CSSProperties}
                inputMode="numeric"
                aria-label={words.type}
                defaultValue={show(v)}
                autoFocus
                onFocus={(e) => e.currentTarget.select()}
                onBlur={(e) => typed(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") typed(e.currentTarget.value);
                  if (e.key === "Escape") setTyping(false);
                }}
              />
            ) : (
              <button
                type="button"
                className="k-clock-at k-editable"
                style={{ "--at": at + "%" } as CSSProperties}
                aria-label={words.type + " " + show(v)}
                // a keyboard's Enter types it; a finger's tap does through the ruler's pointer
                onClick={(e) => {
                  if (e.detail === 0) setTyping(true);
                }}
              >
                {show(v)}
              </button>
            )}
          </div>
          <button
            type="button"
            className="k-clock-end"
            aria-label={words.later}
            onClick={() => step(15)}
          >
            +
          </button>
        </div>
      )}
      {!onMove && (
        <div className="k-clock-acts">
          <button
            type="button"
            className="k-btn act icon k-clock-save"
            aria-label={words.save}
            title={words.save}
            onClick={() => onSave(show(v))}
          >
            <Glyph of={{ ui: "done" }} decorative />
          </button>
          {onClear && (
            <button
              type="button"
              className="k-btn act icon danger"
              aria-label={words.clear}
              title={words.clear}
              onClick={onClear}
            >
              <Glyph of={{ ui: "delete" }} decorative />
            </button>
          )}
          <button
            type="button"
            className="k-btn act icon"
            aria-label={words.cancel}
            title={words.cancel}
            onClick={onCancel}
          >
            <Glyph of={{ ui: "close" }} decorative />
          </button>
        </div>
      )}
    </div>
  );
}
