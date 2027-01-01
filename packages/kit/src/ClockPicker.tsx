"use client";
/**
 * The one clock (Q-493 C3 «Sull'ora», his «yc» 13 Dec; W-133 «troppo grosso e il design troppo
 * semplice… range di fasce orarie… più probabili»; R10; VIS-86). It opens under the time it changes:
 * a ruler of the day, 24 hours across, his own hours drawn behind it (how often he did that thing at
 * each hour; the middle half lit), the time a small tile riding the line where it sits in his day.
 * A finger dragged sideways on the ruler moves the time at once, 5 minutes a step (his «nessun
 * ritardo»), and moves nothing under the clock; one that goes up or down scrolls the page and the
 * time stays; a tap jumps there. − and + at its ends move 15 minutes; a tap on the time types it:
 * one that is no time keeps the field open, edged as any refused field; left so, the old time is
 * back and the toast says why (PAT-13), and the key pressed to leave it does nothing else.
 * Under it three keys: save, no time, cancel — only save writes; with `onMove` its place saves and
 * no key is drawn. A tap on the ruler says the advised hours drawn on it, at its foot, so no key moves
 * (PAT-115). The look every box shares (`--vt`), ink, no hue (his 13 Dec
 * «perché l'hai fatto verde… prendere gli stili generali»).
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { Glyph } from "./Glyph";
import { useKeepPull } from "./keep-pull";
import { useOwnPress } from "./own-press";
import { SaidTile } from "./SaidTile";
import { OWN_FINGER, sliderAxis } from "./swipe-axis";
import { sayPage } from "./Toast";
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

/**
 * A key that saves the hour of the clock in `box`, by a press begun on it (`useOwnPress`: `around`
 * goes on the box): pressed with no hour in its field, that is what the press says (the field is
 * left, the old hour back), never the old one saved or a repeat stopped.
 */
export function useHourKey(box: RefObject<Element | null>, act: () => void) {
  const none = useRef(false);
  const press = useOwnPress();
  return {
    around: { onPointerDownCapture: press.begun },
    key: {
      // before the field is left: the click finds it gone
      onPointerDown: () => {
        press.onPointerDown();
        const field = box.current?.querySelector<HTMLInputElement>("input.k-clock-at");
        none.current = !!field && typedClock(field.value) === null;
      },
      onClick: (e: MouseEvent) => {
        if (!none.current && press.own(e)) act();
        none.current = false;
      },
    },
  };
}

/** One finger on the ruler: where it landed, the time it found, the way it went. */
type Press = {
  x: number;
  y: number;
  was: number;
  onTime: boolean;
  axis: "h" | "v" | null;
};

export function ClockPicker({
  value,
  band,
  advised,
  planned,
  words = WORDS.clock,
  reveal = true,
  ...told
}: {
  /** «HH:MM», or null for none (it starts at the hour of now). */
  value: string | null;
  /** His hours for this thing: 24 shares, index = the hour (how often he did it then). */
  band?: readonly number[] | undefined;
  /** «The advised» hours (Q-505 (A)): a strip on the bars' foot, solid where sure, hatched where
   *  an estimate — his usual the bars, the advised the strip, one place each (rule 03). */
  advised?: readonly ClockSpan[] | undefined;
  /** It is the hour of a planned one (hatched on the rail it opened from): said here (PAT-115). */
  planned?: { late?: boolean | undefined } | undefined;
  words?: ClockWords;
  /** Opened by a tap: scrolled into view whole. false where it is drawn open (the gallery). */
  reveal?: boolean;
} & (
  | {
      onSave: (time: string) => void;
      /** «Senza orario»: the time taken away. None where a time must stay (a span's end). */
      onClear?: () => void;
      onCancel: () => void;
    }
  /** Told at each move: its place saves («Ripeti», PL-44). */
  | { onMove: (time: string) => void }
)) {
  const start = parseClock(value);
  const [v, setTime] = useState(
    start ? start[0] * 60 + start[1] : new Date().getHours() * 60,
  );
  const [typing, setTyping] = useState(false);
  const [refused, setRefused] = useState(false);
  const [advises, advise] = useState(false);
  const ruler = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  useKeepPull(ruler, press);
  const self = useRef<HTMLDivElement>(null);
  const day = clockDay(band);
  const runs = advised?.length ? advisedRuns(advised, day.from) : [];
  // opened low on the page, it comes up whole: never under a sticky «Salva» or the bar
  useEffect(() => {
    if (reveal) self.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [reveal]);

  const saves = useHourKey(self, () => "onSave" in told && told.onSave(show(v)));
  const at = (((v / 60 - day.from + 24) % 24) / 24) * 100;
  const setV = (x: number) => {
    setTime(x);
    if ("onMove" in told) told.onMove(show(x));
  };
  const step = (d: number) => setV((((v + d) % DAY) + DAY) % DAY);
  const follow = (e: PointerEvent) => {
    const b = ruler.current?.getBoundingClientRect();
    if (!b || b.width === 0) return;
    const f = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
    // its right end is the day's last step, not its start again
    const on = Math.min(DAY - 5, Math.round((f * DAY) / 5) * 5);
    const to = (on + day.from * 60) % DAY;
    setV(to);
    return to;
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
    // the page's own ← → turn the day
    e.stopPropagation();
    step(d);
  };
  const shut = () => {
    setTyping(false);
    setRefused(false);
  };
  const typed = (field: HTMLInputElement, left: boolean) => {
    const x = typedClock(field.value);
    if (x === null && !left) {
      // the next digits take its place
      field.select();
      return setRefused(true);
    }
    if (x === null) sayPage(WORDS.form.time);
    else setV(x);
    shut();
  };

  return (
    <div
      ref={self}
      className={"k-clock" + (runs.length ? " advised" : "")}
      role="group"
      aria-label={words.hours}
      {...OWN_FINGER}
      {...saves.around}
    >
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
            if (typing || !e.isPrimary) return;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            // nothing moves yet: it may be a scroll
            const onTime = !!(e.target as Element).closest(".k-clock-at");
            press.current = { x: e.clientX, y: e.clientY, was: v, onTime, axis: null };
          }}
          onPointerMove={(e) => {
            const p = press.current;
            if (!p || !e.isPrimary) return;
            p.axis ??= sliderAxis(e.clientX - p.x, e.clientY - p.y);
            if (p.axis === "h") follow(e);
          }}
          onPointerUp={(e) => {
            const p = press.current;
            if (!p || !e.isPrimary) return;
            press.current = null;
            if (p.axis !== null) return;
            // a tap: on the time it types it, on the ruler the time jumps there
            if (p.onTime) setTyping(true);
            else {
              const to = follow(e);
              // it says the advised hours too; tapped again where it is, no more
              if (runs.length) advise((was) => !was || (to !== undefined && to !== v));
            }
          }}
          onPointerCancel={(e) => {
            const p = press.current;
            if (!p || !e.isPrimary) return;
            press.current = null;
            // the page took the finger to scroll: the time is the one it found
            if (p.axis === "h") setV(p.was);
          }}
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
              aria-invalid={refused || undefined}
              onChange={() => setRefused(false)}
              onClick={(e) => refused && e.currentTarget.select()}
              onBlur={(e) => typed(e.currentTarget, true)}
              onKeyDown={(e) => {
                if (e.key === "Enter") typed(e.currentTarget, false);
                if (e.key === "Escape") shut();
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
      {"onSave" in told && (
        <div className="k-clock-acts">
          <button
            type="button"
            className="k-btn act icon k-clock-save"
            aria-label={words.save}
            title={words.save}
            {...saves.key}
          >
            <Glyph of={{ ui: "done" }} decorative />
          </button>
          {told.onClear && (
            <button
              type="button"
              className="k-btn act icon danger"
              aria-label={words.clear}
              title={words.clear}
              onClick={told.onClear}
            >
              <Glyph of={{ ui: "delete" }} decorative />
            </button>
          )}
          <button
            type="button"
            className="k-btn act icon"
            aria-label={words.cancel}
            title={words.cancel}
            onClick={told.onCancel}
          >
            <Glyph of={{ ui: "close" }} decorative />
          </button>
        </div>
      )}
      {planned && <SaidTile of={{ sign: "planned", late: planned.late }} />}
      {advises && runs.length > 0 && (
        <SaidTile of={{ sign: "advised", at: v, from: day.from * 60, runs }} />
      )}
    </div>
  );
}
