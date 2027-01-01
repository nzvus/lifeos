"use client";
/**
 * «Ripeti»'s open block (PL-44; the user, 24 Dec: «scorrere tranquillamente su un'unica riga e
 * iniziare la riga con una piccola icona»): two lines, no word. The days on one that slides, its
 * icon holding the whole week as seven dots; under it when — the hour (a tap on the lit one opens
 * the clock below) or a part of the day by its sun — and the tick. What is chosen is planned: the
 * previsto's hatch (VIS-22). Its one tick saves what is new or changed; lit, it repeats as shown
 * and a tap stops it. The scale and the suns say what they now do when they are tapped (PAT-115). It
 * keeps its fingers (`OWN_FINGER`). It knows no entry: its place saves.
 */
import { useEffect, useRef, useState } from "react";
import { ClockPicker, useHourKey } from "./ClockPicker";
import { PartSun } from "./DayPart";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { useGrown } from "./grown";
import type { RowSign } from "./row-says";
import { OWN_FINGER } from "./swipe-axis";
import { WORDS } from "./words";

const W = WORDS.repeat;
/** What is chosen and not saved yet. */
export type RepeatDraft = {
  days: number[];
  at: RepeatAt;
  /** The hour a part of the day goes back to. */
  hour: number;
  amounts: boolean;
};
const PARTS = ["morning", "afternoon", "evening"] as const;
/** A clock minute (0…1439) or a part of the day. */
export type RepeatAt = { minute: number } | { part: (typeof PARTS)[number] };

const pad = (n: number) => String(n).padStart(2, "0");
const show = (m: number) => pad(Math.floor(m / 60)) + ":" + pad(m % 60);
const minuteOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The whole week as seven dots, lit on its days: on the days' line, and on a key that opens it. */
export const WeekDots = ({ days }: { days: readonly number[] }) => (
  <span className="k-repeat-week" aria-hidden="true">
    {WORDS.recurrence.days.map((d, i) => (
      <i key={d} className={days.includes(i + 1) ? "on" : undefined} />
    ))}
  </span>
);

/** The tile a line begins with; the days' holds the whole week, what slides away is still told. */
const Lead = ({ of, days }: { of: GlyphOf; days?: readonly number[] }) => (
  <span className="k-mtile icon" aria-hidden="true">
    <Glyph of={of} size="s" decorative />
    {days && <WeekDots days={days} />}
  </span>
);

/** The block while how it repeats is read: its two lines, as high as they will be. */
export const RepeatWait = () => (
  <div className="k-repeat" aria-busy="true" {...OWN_FINGER}>
    <div className="k-skel" />
    <div className="k-skel" />
  </div>
);

export function Repeat({
  days: days0,
  at: at0,
  hour: hour0,
  repeats,
  differs = false,
  saving = false,
  draft,
  onDraft,
  reveal = true,
  clock = false,
  onSave,
  onStop,
}: {
  /** ISO weekdays, Monday 1 … Sunday 7, in order. */
  days: readonly number[];
  at: RepeatAt;
  /** The hour a part of the day goes back to: a minute. */
  hour: number;
  /** It repeats already, as `days` and `at` say. */
  repeats: boolean;
  /** Its amounts are not the ones that repeat: a key takes them. */
  differs?: boolean;
  /** A save is on its way: its tick waits. */
  saving?: boolean;
  /** What was chosen and left unsaved, asked as it opens; `onDraft` is told each choice. */
  draft?: () => RepeatDraft | undefined;
  onDraft?: (draft: RepeatDraft) => void;
  /** Opened by a tap: brought into view. false where it is drawn open (the gallery). */
  reveal?: boolean;
  /** The clock open at first (the gallery). */
  clock?: boolean;
  onSave: (days: number[], at: RepeatAt, amounts: boolean) => void;
  onStop: () => void;
}) {
  const [chosen, setChosen] = useState<RepeatDraft>(
    () =>
      draft?.() ?? {
        ...{ days: [...days0], at: at0, amounts: false },
        hour: "minute" in at0 ? at0.minute : hour0,
      },
  );
  const { days, at, hour } = chosen;
  const amounts = differs && chosen.amounts;
  const choose = (part: Partial<RepeatDraft>) => {
    const next = { ...chosen, ...part };
    setChosen(next);
    onDraft?.(next);
  };
  const [clockOpen, setClockOpen] = useState(clock);
  const self = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reveal) self.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [reveal]);

  const timed = "minute" in at;
  const toHour = (minute: number) => choose({ hour: minute, at: { minute } });
  const flip = (n: number) =>
    choose({
      days: days.includes(n) ? days.filter((d) => d !== n) : [...days, n].sort(),
    });
  // one place, one key: untouched it stops, a change or a new one is saved
  const stops = repeats && !amounts && same([days, at], [days0, at0]);
  const tick = useHourKey(self, () => (stops ? onStop() : onSave(days, at, amounts)));
  // a key that only lights says what it now does; tapped back, it shuts (PAT-115)
  const grown = useGrown();
  const { inside } = grown;
  const lit = inside ? grown.key : null;
  const says = (sign: RowSign) =>
    inside && <inside.SignPart key={lit} grown={grown} said={inside.rowSaid(sign)} />;
  const key = (of: string) => "k-repeat-key" + (lit === of ? " k-grown" : "");
  return (
    <div
      ref={self}
      className="k-repeat"
      role="group"
      aria-label={W.block}
      {...OWN_FINGER}
      {...tick.around}
    >
      <div className="k-repeat-line">
        <Lead of={{ place: "piano" }} days={days} />
        <div className="k-hrow" role="group" aria-label={W.days}>
          {WORDS.recurrence.days.map((d, i) => (
            <button
              key={d}
              type="button"
              className="k-repeat-key"
              aria-pressed={days.includes(i + 1)}
              aria-label={WORDS.recurrence.daysLong[i]}
              onClick={() => flip(i + 1)}
            >
              {d}
            </button>
          ))}
        </div>
        {differs && (
          <button
            type="button"
            className={key("amounts")}
            aria-pressed={amounts}
            aria-expanded={lit === "amounts"}
            aria-label={W.amounts}
            {...grown.tile("amounts")}
            onClick={() => {
              choose({ amounts: !amounts });
              grown.toggle("amounts");
            }}
          >
            <Glyph of={{ icon: "scale-outline" }} size="s" decorative />
          </button>
        )}
      </div>
      {differs &&
        lit === "amounts" &&
        says({ sign: "amounts", here: amounts, saved: stops })}
      <div className="k-repeat-line">
        <Lead of={{ ui: "time" }} />
        <button
          type="button"
          className="k-repeat-key k-editable"
          aria-pressed={timed}
          aria-expanded={timed && clockOpen}
          aria-label={W.hour(show(hour))}
          onClick={() => (timed ? setClockOpen((x) => !x) : toHour(hour))}
        >
          {show(hour)}
        </button>
        {PARTS.map((part) => {
          const on = !timed && at.part === part;
          return (
            <button
              key={part}
              type="button"
              className={key(part)}
              aria-pressed={on}
              aria-expanded={lit === part}
              aria-label={W.parts[part]}
              {...grown.tile(part)}
              onClick={() => {
                if (on) toHour(hour);
                else choose({ at: { part } });
                grown.toggle(part);
              }}
            >
              <PartSun part={part} />
            </button>
          );
        })}
        <button
          type="button"
          className="k-repeat-key tick"
          aria-pressed={stops}
          disabled={saving || days.length === 0}
          aria-label={stops ? W.stop : W.save}
          {...tick.key}
        >
          <Glyph of={{ ui: "done" }} size="s" decorative />
        </button>
      </div>
      {lit !== null &&
        lit !== "amounts" &&
        says({
          sign: "when",
          part: timed ? null : at.part,
          hour: show(hour),
          saved: stops,
        })}
      {timed && clockOpen && (
        <ClockPicker
          value={show(hour)}
          onMove={(t) => toHour(minuteOf(t))}
          reveal={reveal}
        />
      )}
    </div>
  );
}
