"use client";
/** TRIAL, never merged: three shapes for «Ripeti»'s open block (the user, 24 Dec 19:20). */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { ClockPicker } from "./ClockPicker";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { WORDS } from "./words";

export type RedrawPart = "morning" | "afternoon" | "evening";
export type RedrawAt = { minute: number } | { part: RedrawPart };
type Part = { key: RedrawPart; word: string; sun: number; from: number; to: number };
const PARTS: Part[] = [
  { key: "morning", word: "Mattina", sun: 0.2, from: 240, to: 720 },
  { key: "afternoon", word: "Pomeriggio", sun: 0.55, from: 720, to: 1110 },
  { key: "evening", word: "Sera", sun: 0.93, from: 1110, to: 1680 },
];
const FROM = 240;
const pad = (n: number) => String(n).padStart(2, "0");
const show = (m: number) => pad(Math.floor(m / 60) % 24) + ":" + pad(m % 60);
const parse = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const partOf = (m: number) => {
  const x = m < FROM ? m + 1440 : m;
  return PARTS.find((p) => x >= p.from && x < p.to)!.key;
};

/** The sky band's own drawing (`DayPart`), small: the sun at its height on the day's arc. */
function Sun({ f }: { f: number }) {
  return (
    <svg className="rd-sun" viewBox="0 0 36 21" aria-hidden="true">
      <path className="arc" d="M4 18 A14 13 0 0 1 32 18" />
      <line className="hz" x1="1" x2="35" y1="18" y2="18" />
      <circle cx={4 + 28 * f} cy={18 - 13 * Math.sin(Math.PI * f)} r="3.6" />
    </svg>
  );
}

const Lead = ({ of }: { of: GlyphOf }) => (
  <span className="rd-lead">
    <Glyph of={of} size="s" decorative />
  </span>
);

function Days({ days, onFlip }: { days: number[]; onFlip: (n: number) => void }) {
  return (
    <div className="rd-scroll" role="group" aria-label="In che giorni">
      {WORDS.recurrence.days.map((d, i) => (
        <button
          key={d}
          type="button"
          className="rd-chip"
          aria-pressed={days.includes(i + 1)}
          aria-label={WORDS.recurrence.daysLong[i]}
          onClick={() => onFlip(i + 1)}
        >
          {d}
        </button>
      ))}
    </div>
  );
}

/** The ruler with the day's three skies under one handle: a sun tapped is the whole part. */
function SkyRuler({
  at,
  hour,
  onAt,
}: {
  at: RedrawAt;
  hour: number;
  onAt: (a: RedrawAt) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; moved: boolean; part: string | null } | null>(null);
  const timed = "minute" in at;
  const spot = ((((hour - FROM + 1440) % 1440) / 1440) * 100).toFixed(2) + "%";
  const follow = (e: PointerEvent) => {
    const b = el.current!.getBoundingClientRect();
    const f = Math.min(0.999, Math.max(0, (e.clientX - b.left) / b.width));
    onAt({ minute: (Math.round((f * 1440) / 5) * 5 + FROM) % 1440 });
  };
  return (
    <div
      ref={el}
      className={"rd-sky" + (timed ? " timed" : "")}
      style={{ "--at": spot } as CSSProperties}
      role="slider"
      tabIndex={0}
      aria-label="Quando"
      aria-valuemin={0}
      aria-valuemax={1439}
      aria-valuenow={hour}
      aria-valuetext={timed ? show(hour) : PARTS.find((p) => p.key === at.part)!.word}
      onKeyDown={(e) => {
        const d = { ArrowLeft: -5, ArrowRight: 5, PageDown: -60, PageUp: 60 }[e.key];
        if (d) onAt({ minute: (hour + d + 1440) % 1440 });
      }}
      onPointerDown={(e) => {
        const t = (e.target as Element).closest<HTMLElement>("[data-part]");
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = { x: e.clientX, moved: false, part: t?.dataset["part"] ?? null };
      }}
      onPointerMove={(e) => {
        const p = press.current;
        if (!p || (!p.moved && Math.abs(e.clientX - p.x) < 5)) return;
        p.moved = true;
        follow(e);
      }}
      onPointerUp={() => {
        const p = press.current;
        press.current = null;
        if (!p || p.moved) return;
        // the time's own flag tapped: back to the hour; a sky tapped: the whole part
        if (p.part) onAt({ part: p.part as RedrawPart });
        else onAt({ minute: hour });
      }}
      onPointerCancel={() => (press.current = null)}
    >
      {PARTS.map((p) => (
        <span
          key={p.key}
          data-part={p.key}
          className={"rd-skypart " + p.key + (!timed && at.part === p.key ? " on" : "")}
          style={{ flexGrow: p.to - p.from }}
        >
          <Sun f={p.sun} />
        </span>
      ))}
      <span className="rd-pin" />
      <span className="rd-flag">{show(hour)}</span>
    </div>
  );
}

export function RedrawRepeat({
  look,
  days: d0,
  at: a0,
  repeats,
  onSave,
  onStop,
}: {
  look: string;
  days: number[];
  at: RedrawAt;
  repeats: boolean;
  onSave: (days: number[], at: RedrawAt) => void;
  onStop: () => void;
}) {
  const [days, setDays] = useState(d0);
  const [at, setAt] = useState<RedrawAt>(a0);
  const [hour, setHour] = useState("minute" in a0 ? a0.minute : 480);
  const [ruler, setRuler] = useState(false);
  const self = useRef<HTMLDivElement>(null);
  useEffect(() => {
    self.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  const put = (a: RedrawAt) => {
    setAt(a);
    if ("minute" in a) setHour(a.minute);
  };
  // at least one day stays
  const flip = (n: number) => {
    const next = days.includes(n) ? days.filter((x) => x !== n) : [...days, n].sort();
    if (next.length) setDays(next);
  };
  const timed = "minute" in at;
  const part = timed ? partOf(hour) : at.part;
  // one place, one key: what repeats untouched can be stopped, a change (or a new one) is said
  const stops = repeats && JSON.stringify([days, at]) === JSON.stringify([d0, a0]);
  const keys = (
    <button
      type="button"
      className={"rd-key " + (stops ? "stop" : "save")}
      aria-label={stops ? "Non ripetere più" : "Ripeti"}
      onClick={() => (stops ? onStop() : onSave(days, at))}
    >
      <Glyph of={{ ui: stops ? "refresh" : "done" }} size="s" decorative />
    </button>
  );
  const clock = (
    <button
      type="button"
      className="rd-chip time k-editable"
      aria-pressed={timed}
      aria-expanded={timed && ruler}
      aria-label={"A un’ora, " + show(hour)}
      onClick={() => {
        if (!timed) put({ minute: hour });
        else setRuler((x) => !x);
      }}
    >
      {show(hour)}
    </button>
  );
  const opened = ruler && timed && (
    <div className="rd-ruler">
      <ClockPicker
        value={show(hour)}
        onSave={() => {}}
        onCancel={() => {}}
        onMove={(t) => put({ minute: parse(t) })}
        reveal={false}
      />
    </div>
  );
  return (
    <div ref={self} className={"rd rd-" + look} role="group" aria-label="Ripeti">
      <div className="rd-line">
        <Lead of={{ place: "piano" }} />
        {look === "a3" ? clock : <Days days={days} onFlip={flip} />}
        {look !== "a1" && keys}
      </div>
      {look === "a1" && (
        <div className="rd-line">
          <Lead of={{ ui: "time" }} />
          {clock}
          {PARTS.map((p) => (
            <button
              key={p.key}
              type="button"
              className="rd-chip sun"
              aria-pressed={!timed && at.part === p.key}
              aria-label={p.word}
              onClick={() => put({ part: p.key })}
            >
              <Sun f={p.sun} />
            </button>
          ))}
          {keys}
        </div>
      )}
      {look === "a2" && (
        <div className="rd-line">
          <Lead of={{ ui: "time" }} />
          <SkyRuler at={at} hour={hour} onAt={put} />
        </div>
      )}
      {opened}
      {look === "a3" &&
        PARTS.map((p) => (
          <div key={p.key} className={"rd-line rd-week" + (part === p.key ? " on" : "")}>
            <button
              type="button"
              className="rd-lead"
              aria-label={p.word}
              aria-pressed={!timed && part === p.key}
              onClick={() => put({ part: p.key })}
            >
              <Sun f={p.sun} />
            </button>
            {WORDS.recurrence.days.map((d, i) => (
              <button
                key={d}
                type="button"
                className="rd-cell"
                aria-label={WORDS.recurrence.daysLong[i] + ", " + p.word}
                aria-pressed={part === p.key && days.includes(i + 1)}
                onClick={() => (part === p.key ? flip(i + 1) : put({ part: p.key }))}
              >
                {part === p.key ? d[0]!.toUpperCase() : ""}
              </button>
            ))}
          </div>
        ))}
    </div>
  );
}
