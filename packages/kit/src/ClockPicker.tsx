"use client";
/**
 * A clock in 24 hours (his 24 Nov, §244: «al tocco sotto si estende una tile con 2 cerchi
 * concentrici con numeri da 0 a 24 e poi quando selezioni da 0 a 60, con una riga sotto di 3
 * tile a icone, per salvare, cancellare, o annullare»; VIS-86, PAT-13). It opens under the time
 * it changes: the hours on two rings (0–11 outside, 12–23 inside), a tap goes on to the minutes
 * (labels every 5, any minute by its angle, a finger can drag round); the time on top switches
 * back. Under it three tiles: save, no time, cancel. The same on every phone.
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { Glyph } from "./Glyph";
import { WORDS } from "./words";

export type ClockWords = {
  hours: string;
  minutes: string;
  save: string;
  clear: string;
  cancel: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

/** «21:45» → [21, 45]; anything else → null. Pure. */
export function parseClock(t: string | null | undefined): [number, number] | null {
  const m = /^(\d{2}):(\d{2})$/.exec(t ?? "");
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? [h, min] : null;
}

/**
 * Where a finger is on the dial (x, y from its centre, r its radius) → the hour or the minute.
 * Hours: the angle picks one of twelve, inside 62 % of the radius is the inner ring (12–23).
 * Minutes: any of sixty by its angle. Pure.
 */
export function dialPick(step: "h" | "m", x: number, y: number, r: number): number {
  const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
  if (step === "m") return Math.round(turn * 60) % 60;
  const h = Math.round(turn * 12) % 12;
  return Math.hypot(x, y) < r * 0.62 ? h + 12 : h;
}

export function ClockPicker({
  value,
  onSave,
  onClear,
  onCancel,
  words = WORDS.clock,
  reveal = true,
}: {
  /** «HH:MM», or null for none (it starts at the hour of now). */
  value: string | null;
  onSave: (time: string) => void;
  /** «Senza orario»: the time taken away. None where a time must stay (a span's end). */
  onClear?: () => void;
  onCancel: () => void;
  words?: ClockWords;
  /** Opened by a tap: scrolled into view whole. false where it is drawn open (the gallery). */
  reveal?: boolean;
}) {
  const start = parseClock(value) ?? [new Date().getHours(), 0];
  const [h, setH] = useState(start[0]);
  const [m, setM] = useState(start[1]);
  const [step, setStep] = useState<"h" | "m">("h");
  const dial = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const self = useRef<HTMLDivElement>(null);
  // opened low on the page, it comes up whole: never under a sticky «Salva» or the bar
  useEffect(() => {
    if (reveal) self.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [reveal]);

  const at = (e: PointerEvent) => {
    const b = dial.current?.getBoundingClientRect();
    if (!b) return null;
    return dialPick(
      step,
      e.clientX - (b.left + b.width / 2),
      e.clientY - (b.top + b.height / 2),
      b.width / 2,
    );
  };
  const set = (v: number) => (step === "h" ? setH(v) : setM(v));

  const hand = step === "h" ? (h % 12) * 30 : m * 6;
  const inner = step === "h" && h >= 12;
  const marks =
    step === "h"
      ? Array.from({ length: 24 }, (_, i) => i)
      : Array.from({ length: 12 }, (_, i) => i * 5);

  return (
    <div
      ref={self}
      className="k-clock"
      role="group"
      aria-label={step === "h" ? words.hours : words.minutes}
    >
      <div className="k-clock-time">
        <button
          type="button"
          className={"k-num" + (step === "h" ? " on" : "")}
          aria-label={words.hours + " " + pad(h)}
          aria-pressed={step === "h"}
          onClick={() => setStep("h")}
        >
          {pad(h)}
        </button>
        <span aria-hidden="true">:</span>
        <button
          type="button"
          className={"k-num" + (step === "m" ? " on" : "")}
          aria-label={words.minutes + " " + pad(m)}
          aria-pressed={step === "m"}
          onClick={() => setStep("m")}
        >
          {pad(m)}
        </button>
      </div>
      <div
        ref={dial}
        className="k-dial"
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          const v = at(e);
          if (v !== null) set(v);
        }}
        onPointerMove={(e) => {
          if (!dragging.current) return;
          const v = at(e);
          if (v !== null) set(v);
        }}
        onPointerUp={() => {
          // an hour picked goes on to its minutes, as a clock's would
          if (dragging.current && step === "h") setStep("m");
          dragging.current = false;
        }}
        onPointerCancel={() => (dragging.current = false)}
      >
        <span
          className={"k-dial-hand" + (inner ? " inner" : "")}
          style={{ "--a": hand + "deg" } as CSSProperties}
          aria-hidden="true"
        />
        <span className="k-dial-pin" aria-hidden="true" />
        {marks.map((v) => {
          const ring = step === "h" && v >= 12 ? "inner" : "outer";
          const a = step === "h" ? (v % 12) * 30 : v * 6;
          const on = step === "h" ? v === h : v === m;
          return (
            <button
              key={v}
              type="button"
              tabIndex={-1}
              className={"k-dial-n " + ring + (on ? " on" : "")}
              style={{ "--a": a + "deg" } as CSSProperties}
              aria-label={(step === "h" ? words.hours : words.minutes) + " " + pad(v)}
              // the dial's own pointer picks it; a keyboard's Enter does the same here
              onClick={(e) => {
                if (e.detail !== 0) return;
                set(v);
                if (step === "h") setStep("m");
              }}
            >
              {pad(v)}
            </button>
          );
        })}
      </div>
      <div className="k-clock-acts">
        <button
          type="button"
          className="k-btn act icon k-clock-save"
          aria-label={words.save}
          title={words.save}
          onClick={() => onSave(pad(h) + ":" + pad(m))}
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
    </div>
  );
}
