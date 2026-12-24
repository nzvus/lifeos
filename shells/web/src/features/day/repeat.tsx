"use client";
/**
 * «Ripeti» on an entry (PL-44; PAT-15, PAT-100, PAT-101): an icon key of its actions row that opens,
 * in place under the row, the kit's `Repeat` — every day at its own hour, so a second tap is
 * enough. On one that repeats already the same key shows how, changes it and stops it. It shuts
 * once the server has it: a save that failed leaves what was chosen on the screen.
 */
import { useState } from "react";
import { recurrenceText, Repeat, stored, type PlanAction } from "@lifeos/kit";
import type { RepeatNow, RepeatWhen } from "@lifeos/core/plans/repeat";
import { repeat as W } from "@/i18n/repeat";
import type { RepeatRow } from "./repeat-row";

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const text = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const minuteOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** Where one with no hour starts: 08:00. */
const MORNING = 480;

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
  const [saving, setSaving] = useState(false);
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
    save: () => Promise<T | null>,
    said: (done: T) => string,
  ) => {
    setSaving(true);
    await stored(
      async () => {
        const done = await save();
        if (!done) return false;
        setOpen(false);
        p.say(said(done), done.undo);
        return true;
      },
      (why) => p.say(why, null),
    );
    setSaving(false);
  };
  const hour = entry.time ? minuteOf(entry.time) : MORNING;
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
              <Repeat
                days={now?.days ?? EVERY_DAY}
                at={now?.at ?? { minute: hour }}
                hour={hour}
                repeats={!!now}
                differs={!!now?.differs}
                saving={saving}
                onSave={(days, at, amounts) =>
                  void write(
                    () => p.actions.save(id, { days, at }, amounts),
                    (d) => W[d.did](title, daysText(days), atText(at)),
                  )
                }
                onStop={() =>
                  void write(
                    () => p.actions.stop(id),
                    () => W.stopped(title),
                  )
                }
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
