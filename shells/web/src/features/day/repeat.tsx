"use client";
/**
 * «Ripeti» on an entry (PL-44; PAT-15, PAT-100, PAT-101): an icon key of its actions row that opens,
 * in place under the row, the kit's `Repeat` — every day at its own hour, so a second tap is
 * enough. On one that repeats already the same key shows how, changes it and stops it. It shuts
 * once the server has it, unless something else was chosen meanwhile; what was chosen and not
 * saved is kept by the day (`Kept`): there again when the key or its box is opened again, and
 * after a save that failed.
 */
import { useRef, useState } from "react";
import {
  recurrenceText,
  Repeat,
  RepeatWait,
  stored,
  type PlanAction,
  type RepeatDraft,
} from "@lifeos/kit";
import type { Asked, RepeatNow, RepeatWhen } from "@lifeos/core/plans/repeat";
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
    by: Asked,
  ) => Promise<(Undoable & { did: "made" | "changed"; days: number[] }) | null>;
  stop: (id: string, by: Asked) => Promise<Undoable | null>;
};

/** What an entry's panel leaves unsaved, and its commands whose answer never came, in order. */
type Kept = { draft?: RepeatDraft; lost: { what: string; id: string }[] };
/** Held in `kept.ts`, by entry: a row or a box drawn anew finds it. */
export type RepeatsKept = Map<string, Kept>;

/**
 * A command's ids (ADR-0070): the same choice as the last one with no answer is that one asked
 * again, stored once; another is a new one, whose «Annulla» goes back before those lost.
 */
export function askedAgain({ lost }: Kept, what: string): Asked {
  const last = lost.at(-1);
  const again = last?.what === what ? last.id : undefined;
  return {
    id: again ?? crypto.randomUUID(),
    lost: lost.flatMap((l) => (l.id === again ? [] : [l.id])).slice(-20),
  };
}

/** What a row needs to repeat its entry: its actions, the day's toast and its «Annulla». */
export type Repeating = {
  actions: RepeatActions;
  kept: RepeatsKept;
  /** `undone`: called once its «Annulla» has put it back. */
  say: (text: string, undo: string | null, undone?: () => void) => void;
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
  // the panel's own read as it is now: an «Annulla» comes long after the save that offered it
  const again = useRef<() => void>(() => {});
  const { id, title } = entry;
  if (!p || !id || !entry.repeat) return [];
  const mine = (): Kept => p.kept.get(id) ?? { lost: [] };
  const keep = (part: Partial<Kept>) => p.kept.set(id, { ...mine(), ...part });
  const read = () =>
    p.actions.read(id).then(setNow, () => {
      setOpen(false);
      p.say(W.unread, null);
    });
  const load = () => {
    setNow(undefined);
    void read();
  };
  again.current = () => void (open && load());
  const toggle = () => {
    setOpen(!open);
    if (!open) load();
  };
  const write = async <T extends Undoable>(
    what: string,
    save: (by: Asked) => Promise<T | null>,
    said: (done: T) => string,
  ) => {
    setSaving(true);
    const { draft } = mine();
    const by = askedAgain(mine(), what);
    // till it is answered it is one that may be lost
    const lost = mine().lost.filter((l) => l.id !== by.id);
    keep({ lost: [...lost, { what, id: by.id }] });
    await stored(
      async () => {
        const done = await save(by);
        if (!done) {
          keep({ lost });
          return false;
        }
        if (mine().draft === draft) {
          p.kept.delete(id);
          setOpen(false);
        } else {
          // chosen while it was on its way: still to save, over how it repeats now
          keep({ lost: [] });
          void read();
        }
        p.say(said(done), done.undo, () => again.current());
        return true;
      },
      (why) => p.say(why, null),
      W.unanswered,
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
      ...(open
        ? {
            opened:
              now === undefined ? (
                <RepeatWait />
              ) : (
                <Repeat
                  days={now?.days ?? EVERY_DAY}
                  at={now?.at ?? { minute: hour }}
                  hour={hour}
                  repeats={!!now}
                  differs={!!now?.differs}
                  saving={saving}
                  draft={() => mine().draft}
                  onDraft={(draft) => void keep({ draft })}
                  onSave={(days, at, amounts) =>
                    void write(
                      JSON.stringify([days, at, amounts]),
                      (by) => p.actions.save(id, { days, at }, amounts, by),
                      (d) => W[d.did](title, daysText(d.days), atText(at)),
                    )
                  }
                  onStop={() =>
                    void write(
                      "stop",
                      (by) => p.actions.stop(id, by),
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
