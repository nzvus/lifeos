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
/** The sky band's own drawing (`DayPart`), small: the sun on the day's arc, half set by evening. */
function Sun({ part }: { part: Part }) {
  const f = part.sun;
  return (
    <svg className={"rd-sun " + part.key} viewBox="0 0 36 21" aria-hidden="true">
      <path className="arc" d="M4 18 A14 13 0 0 1 32 18" />
      {part.key === "evening" ? (
        <path className="sun" d="M22 17.5 A5 5 0 0 1 32 17.5 Z" />
      ) : (
        <circle
          className="sun"
          cx={4 + 28 * f}
          cy={18 - 13 * Math.sin(Math.PI * f)}
          r="4"
        />
      )}
      <line className="hz" x1="1" x2="35" y1="18" y2="18" />
    </svg>
  );
}

/** A slider in a row a finger moves aside keeps its finger: else the row's swipe deletes it. */
const own = {
  "data-own-swipe": "",
  onPointerDown: (e: PointerEvent) => e.stopPropagation(),
};

/** The tile that begins a line; the days' own holds the whole week, seven dots, the chosen lit. */
const Lead = ({ of, days }: { of: GlyphOf; days?: number[] }) => (
  <span className="rd-lead">
    <Glyph of={of} size="s" decorative />
    {days && (
      <span className="rd-dots" aria-hidden="true">
        {WORDS.recurrence.days.map((d, i) => (
          <i key={d} className={days.includes(i + 1) ? "on" : undefined} />
        ))}
      </span>
    )}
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
        const d = {
          ArrowLeft: -5,
          ArrowDown: -5,
          ArrowRight: 5,
          ArrowUp: 5,
          PageDown: -60,
          PageUp: 60,
        }[e.key];
        const end = { Home: FROM, End: FROM - 5 }[e.key];
        if (d === undefined && end === undefined) return;
        e.preventDefault();
        onAt({ minute: end ?? (hour + d! + 1440) % 1440 });
      }}
      data-own-swipe=""
      onPointerDown={(e) => {
        e.stopPropagation();
        const t = (e.target as Element).closest<HTMLElement>("[data-sky]");
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = { x: e.clientX, moved: false, part: t?.dataset["sky"] ?? null };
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
        // a sky tapped: the whole part; tapped again, or the flag: back to the hour
        if (p.part && (timed || p.part !== at.part)) onAt({ part: p.part as RedrawPart });
        else onAt({ minute: hour });
      }}
      onPointerCancel={() => (press.current = null)}
    >
      {PARTS.map((p) => (
        <span
          key={p.key}
          data-sky={p.key}
          className={"rd-skypart " + p.key + (!timed && at.part === p.key ? " on" : "")}
          style={{ flexGrow: p.to - p.from }}
        >
          <Sun part={p} />
        </span>
      ))}
      {[360, 720, 1080, 1440].map((m) => (
        <span
          key={m}
          className="rd-tick"
          style={{ left: ((m - FROM) / 1440) * 100 + "%" }}
        >
          {pad((m / 60) % 24)}
        </span>
      ))}
      <span className="rd-pin" />
      {timed && <span className="rd-flag">{show(hour)}</span>}
    </div>
  );
}

/** The week as the plan draws it: a day a column, what repeats a block at its hour or part. */
function Week({
  days,
  at,
  onFlip,
}: {
  days: number[];
  at: RedrawAt;
  onFlip: (n: number) => void;
}) {
  const p = "part" in at ? PARTS.find((x) => x.key === at.part)! : null;
  const from = p
    ? p.from
    : FROM + ((("minute" in at ? at.minute : 0) - FROM + 1440) % 1440);
  const y = (m: number) => (((m - FROM) / 1440) * 100).toFixed(1) + "%";
  const place = {
    "--y": y(from),
    "--tall": p ? y(p.to - p.from + FROM) : "0%",
  } as CSSProperties;
  return (
    <div className="rd-days" role="group" aria-label="In che giorni">
      {WORDS.recurrence.days.map((d, i) => (
        <button
          key={d}
          type="button"
          className="rd-col"
          aria-pressed={days.includes(i + 1)}
          aria-label={WORDS.recurrence.daysLong[i]}
          onClick={() => onFlip(i + 1)}
        >
          {d[0]!.toUpperCase()}
          <span style={place}>{days.includes(i + 1) && <i />}</span>
        </button>
      ))}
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
  const flip = (n: number) => {
    setDays(days.includes(n) ? days.filter((x) => x !== n) : [...days, n].sort());
  };
  const timed = "minute" in at;
  // one place, one key: what repeats untouched can be stopped, a change (or a new one) is said
  const stops = repeats && JSON.stringify([days, at]) === JSON.stringify([d0, a0]);
  const keys = (
    <button
      type="button"
      className={"rd-key save" + (stops ? " on" : "")}
      aria-pressed={stops}
      disabled={!days.length}
      aria-label={stops ? "Si ripete: tocca per smettere" : "Ripeti"}
      onClick={() => (stops ? onStop() : onSave(days, at))}
    >
      <Glyph of={{ ui: "done" }} size="s" decorative />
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
    <div className="rd-ruler" {...own}>
      <ClockPicker
        value={show(hour)}
        onSave={() => {}}
        onCancel={() => {}}
        onMove={(t) => put({ minute: parse(t) })}
        reveal={false}
      />
    </div>
  );
  const time = (
    <div className="rd-line">
      <Lead of={{ ui: "time" }} />
      {look === "a2" ? (
        <SkyRuler at={at} hour={hour} onAt={put} />
      ) : (
        <>
          {clock}
          {PARTS.map((p) => {
            const on = !timed && at.part === p.key;
            return (
              <button
                key={p.key}
                type="button"
                className="rd-chip sun"
                aria-pressed={on}
                aria-label={p.word}
                onClick={() => put(on ? { minute: hour } : { part: p.key })}
              >
                <Sun part={p} />
              </button>
            );
          })}
          {keys}
        </>
      )}
    </div>
  );
  return (
    <div ref={self} className={"rd rd-" + look} role="group" aria-label="Ripeti">
      <div className="rd-line">
        <Lead of={{ place: "piano" }} {...(look === "a3" ? {} : { days })} />
        {look === "a3" ? (
          <Week days={days} at={at} onFlip={flip} />
        ) : (
          <Days days={days} onFlip={flip} />
        )}
        {look === "a2" && keys}
      </div>
      {time}
      {opened}
    </div>
  );
}
