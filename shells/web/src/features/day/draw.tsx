"use client";
/**
 * PICTURES ONLY (W-283 (4)), never merged: the keys Oggi's timeline lacks, in three looks, picked by
 * `localStorage.draw` (1, 2, 3; none: the app as it is). Nothing here writes.
 * 1 «column»: the hour is the rail's, everywhere. 2 «keys»: the hour is a key of the opened row, the
 * «+» stands on the now line. 3 «hour tiles»: the rail is a column of #789's hour tiles.
 */
import { useState, useSyncExternalStore, type ReactNode } from "react";
import {
  ClockPicker,
  F,
  Glyph,
  HourTile,
  Key,
  Repeat,
  WeekDots,
  type PlanAction,
} from "@lifeos/kit";
import { repeat as R } from "@/i18n/repeat";
import { days as W } from "@/i18n/days";

export type Draw = 0 | 1 | 2 | 3;
const listen = () => () => {};
const read = () => Number(localStorage.getItem("draw") ?? 0) as Draw;
export const useDraw = (): Draw => useSyncExternalStore(listen, read, () => 0);

const minuteOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const EVERY = [1, 2, 3, 4, 5, 6, 7];
/** #789's own ground and rules, with no box of its own. */
const Bare = ({ children }: { children: ReactNode }) => (
  <span className="k-timeground draw-bare">{children}</span>
);

/** An empty stretch: one thin tile, #789's «+». */
export function Stretch({
  what,
  open,
  onOpen,
  draw,
  hour,
}: {
  what: string;
  open: boolean;
  onOpen: () => void;
  draw: Draw;
  /** Open on what is still to come: its hour, in the «+»'s place (look 3: in the hours' column). */
  hour?: ReactNode;
}) {
  return (
    <div className={"draw-gap" + (draw === 3 ? " wide" : "")} data-draw>
      {draw === 3 && hour ? (
        <span className="hour">
          {hour}
          <span className="bar" />
        </span>
      ) : (
        <span className="bar" />
      )}
      {draw !== 3 && hour ? (
        hour
      ) : (
        <Bare>
          <Key rank="act" label={what} on={open} onPress={onOpen}>
            <Glyph of={{ ui: "add" }} size="xs" decorative />
            {what.replace(/^\+ /, "").replace(/^./, (c) => c.toUpperCase())}
          </Key>
        </Bare>
      )}
    </div>
  );
}

/** Look 2: the now line ends in the «+» of what is still to come. */
export function NowAdd({
  label,
  open,
  onOpen,
}: {
  label: string;
  open: boolean;
  onOpen: () => void;
}) {
  return (
    <div className="draw-now" data-draw>
      <div className="k-now" aria-label={"Adesso, " + label}>
        <span className="t">{label}</span>
        <span className="line" />
      </div>
      <Bare>
        <Key rank="act" label="Aggiungi più tardi" on={open} onPress={onOpen}>
          <Glyph of={{ ui: "add" }} decorative />
        </Key>
      </Bare>
    </div>
  );
}

/** The add of a stretch still to come: its hour in sight before anything is put, then the search. */
export function LaterAdd({
  at,
  head = (hour) => hour,
  children,
}: {
  at: number;
  /** Where its hour stands. */
  head?: (hour: ReactNode) => ReactNode;
  children: (at: number) => ReactNode;
}) {
  const [minute, setMinute] = useState(Math.round(at / 15) * 15);
  const [clock, setClock] = useState(false);
  return (
    <div className="draw-later">
      {head(
        <span className="k-timeground draw-line" data-draw>
          <HourTile
            state="planned"
            label={W.hour + ", " + F.time(minute)}
            open={clock}
            onPress={() => setClock(!clock)}
          >
            {F.time(minute)}
          </HourTile>
        </span>,
      )}
      {clock && (
        <ClockPicker value={F.time(minute)} onMove={(t) => setMinute(minuteOf(t))} />
      )}
      {children(minute)}
    </div>
  );
}

/** The keys an opened row gains. `time`: its hour, null for none. */
export function useDrawKeys(
  draw: Draw,
  { time, ghost, untimed }: { time: string | null; ghost: boolean; untimed: boolean },
): PlanAction[] {
  const [panel, setPanel] = useState<"hour" | "repeat" | null>(null);
  const [hour, setHour] = useState<string | null>(null);
  if (!draw) return [];
  const toggle = (to: "hour" | "repeat") => setPanel((p) => (p === to ? null : to));
  const out: PlanAction[] = [];
  if (draw === 2 && (ghost || untimed) && panel !== "repeat")
    out.push({
      key: "hour",
      label: W.hour,
      node: (
        <Bare>
          <HourTile
            state={untimed ? "none" : "planned"}
            label={hour ? W.hourTo(minuteOf(hour)) : W.hour}
            open={panel === "hour"}
            changed={hour !== null}
            onPress={() => toggle("hour")}
          >
            {hour ?? (untimed ? "—" : <Glyph of={{ ui: "time" }} size="s" decorative />)}
          </HourTile>
        </Bare>
      ),
      ...(panel === "hour"
        ? { opened: <ClockPicker value={hour ?? time} onMove={setHour} /> }
        : {}),
    });
  if (ghost)
    out.push({
      key: "again",
      label: R.key,
      node: (
        <Bare>
          <Key
            rank="act"
            label={R.key + ": ogni giorno"}
            on={panel === "repeat"}
            onPress={() => toggle("repeat")}
          >
            <Glyph of={{ ui: "refresh" }} decorative />
            {panel === "repeat" ? R.key : <WeekDots days={EVERY} />}
          </Key>
        </Bare>
      ),
      ...(panel === "repeat"
        ? {
            opened: (
              <Repeat
                days={EVERY}
                at={{ minute: time ? minuteOf(time) : 480 }}
                hour={time ? minuteOf(time) : 480}
                repeats
                onSave={() => {}}
                onStop={() => {}}
              />
            ),
          }
        : {}),
    });
  return out;
}
