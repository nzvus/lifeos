"use client";
/**
 * «Ripeti» on an entry (PL-44; PAT-15, PAT-100, PAT-101): an icon key of its actions row that opens,
 * in place under the row, the pieces already used for days and an hour — every day at its own hour,
 * so a second tap is enough — or a part of the day in place of the hour. On one that repeats
 * already the same key shows how, changes it and stops it.
 */
import { useState } from "react";
import {
  ClockPicker,
  Choices,
  OnRail,
  RedrawRepeat,
  WeekDays,
  recurrenceText,
  type PlanAction,
} from "@lifeos/kit";
import { DAY_PARTS, type DayPart } from "@lifeos/core/entries/day-part";
import type { RepeatNow, RepeatWhen } from "@lifeos/core/plans/repeat";
import { repeat as W } from "@/i18n/repeat";
import { useRedraw } from "./redraw-look";
import type { RepeatRow } from "./repeat-row";

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const text = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const minuteOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

type Undoable = { undo: string | null };
/** The day's server actions for it (`oggi/[[...day]]/repeat-actions.ts`). */
export type RepeatActions = {
  read: (id: string) => Promise<RepeatNow | null>;
  save: (
    id: string,
    when: RepeatWhen,
    amounts: boolean,
  ) => Promise<(Undoable & { did: "made" | "changed" }) | null>;
  stop: (id: string) => Promise<Undoable | null>;
};

/** What a row needs to repeat its entry: its actions, the day's toast and its «Annulla». */
export type Repeating = {
  actions: RepeatActions;
  say: (text: string, undo: string | null) => void;
};

/** The row's key and its panel; none where the entry cannot be repeated. */
export function useRepeat(
  entry: RepeatRow & { id?: string; title: string; time?: string | undefined },
  p: Repeating | undefined,
): PlanAction[] {
  const [open, setOpen] = useState(false);
  // how it repeats now, read as the key opens; undefined until it is known
  const [now, setNow] = useState<RepeatNow | null | undefined>(undefined);
  const { id, title } = entry;
  if (!p || !id || !entry.repeat) return [];
  const failed = () => p.say(W.failed, null);
  const toggle = () => {
    if (open) return setOpen(false);
    setNow(entry.repeat === "kept" ? undefined : null);
    setOpen(true);
    if (entry.repeat === "kept")
      p.actions.read(id).then(setNow, () => {
        setOpen(false);
        failed();
      });
  };
  const write = async <T extends Undoable>(
    saving: Promise<T | null>,
    said: (done: T) => string,
  ) => {
    setOpen(false);
    const done = await saving.catch(() => null);
    if (done) p.say(said(done), done.undo);
    else failed();
  };
  return [
    {
      key: "repeat",
      label: W.key,
      aria: W.aria(title),
      icon: "refresh",
      pressed: open,
      onClick: toggle,
      ...(open && now !== undefined
        ? {
            opened: (
              <RepeatPanel
                now={now}
                time={entry.time ?? null}
                onSave={(when, amounts) =>
                  void write(p.actions.save(id, when, amounts), (d) =>
                    W[d.did](title, daysText(when.days), atText(when.at)),
                  )
                }
                onStop={() => void write(p.actions.stop(id), () => W.stopped(title))}
                onCancel={() => setOpen(false)}
              />
            ),
          }
        : {}),
    },
  ];
}

const daysText = (days: number[]) => recurrenceText({ type: "weekdays", days });
const atText = (at: RepeatWhen["at"]) =>
  "part" in at ? W.inPart[at.part] : W.at(text(at.minute));

function RepeatPanel({
  now,
  time,
  onSave,
  onStop,
  onCancel,
}: {
  now: RepeatNow | null;
  /** The entry's own hour: where a new one starts. */
  time: string | null;
  onSave: (when: RepeatWhen, amounts: boolean) => void;
  onStop: () => void;
  onCancel: () => void;
}) {
  const [days, setDays] = useState(now?.days ?? EVERY_DAY);
  const [part, setPart] = useState<DayPart | null>(
    now?.at && "part" in now.at ? now.at.part : null,
  );
  const [amounts, setAmounts] = useState(false);
  const start = now?.at && "minute" in now.at ? text(now.at.minute) : time;
  const look = useRedraw("a");
  if (look)
    return (
      <RedrawRepeat
        look={look}
        days={days}
        at={now?.at ?? { minute: time ? minuteOf(time) : 480 }}
        repeats={!!now}
        differs={!!now?.differs}
        onSave={(d, at, own) => onSave({ days: d, at }, own)}
        onStop={onStop}
      />
    );
  return (
    <OnRail as="spot">
      <WeekDays name="repeat-day" label={W.days} days={days} onChange={setDays} />
      <Choices
        label={W.when}
        options={[
          { key: "", label: W.hour, on: part === null },
          ...DAY_PARTS.map((x) => ({ key: x, label: W.parts[x], on: part === x })),
        ]}
        onPick={(k) => setPart(DAY_PARTS.find((x) => x === k) ?? null)}
      />
      {now?.differs && (
        <Choices
          options={[{ key: "amounts", label: W.amounts, on: amounts }]}
          onPick={() => setAmounts((x) => !x)}
        />
      )}
      <ClockPicker
        value={start}
        words={W.clock}
        timeless={part !== null}
        onSave={(t) =>
          onSave({ days, at: part ? { part } : { minute: minuteOf(t) } }, amounts)
        }
        {...(now ? { onClear: onStop } : {})}
        onCancel={onCancel}
      />
    </OnRail>
  );
}
