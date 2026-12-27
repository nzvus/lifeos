"use client";
/**
 * The keys of one use of a thing's day, or of the day itself (W-219, PAT-13): what each does, says
 * and opens under itself. It comes late, with `ThingDays`.
 */
import { Fragment, useState } from "react";
import {
  ClockPicker,
  F,
  Key,
  recurrenceText,
  Repeat,
  useGo,
  type RepeatDraft,
  type useInside,
} from "@lifeos/kit";
import { isoWeekday, type IsoDate } from "@lifeos/core/engines/time";
import type { DayKey, DayPart } from "@lifeos/core/plans/day-keys";
import type { RepeatWhen } from "@lifeos/core/plans/repeat";
import type { ThingRepeat } from "@lifeos/core/plans/thing-days";
import { kept } from "@/features/day/kept";
import { common } from "@/i18n/common";
import { days as W } from "@/i18n/days";
import { repeat as R } from "@/i18n/repeat";
import { training } from "@/i18n/training";
import type { DayAct, DayDid } from "./thing-day";

type Inside = NonNullable<ReturnType<typeof useInside>>;
export type Did = Extract<DayDid, { ok: true }>;
/** One key's write, kept under `key` till it is answered; null: nothing was written. */
export type Write = (
  day: string,
  part: DayPart | null,
  act: DayAct,
  key: string,
  /** What its toast says; null: none. */
  said: (d: Did) => string | null,
) => Promise<Did | null>;

/** Where one with no hour starts: 08:00. */
const MORNING = 480;
const minuteOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** «alle 18:00», «di sera», or nothing. */
export const when = (at: { minute: number | null; part: DayPart["part"] }) =>
  at.minute !== null ? R.at(F.time(at.minute)) : at.part ? R.inPart[at.part] : "";
/** The same of a repeat; null: placed by another. */
const comes = (at: ThingRepeat["at"]) => when({ minute: null, part: null, ...at });

/** «Total body» lunedì e giovedì alle 18:00, da lunedì 21 dicembre. */
function saidRepeat(title: string, { repeat: r }: Did, at: RepeatWhen["at"]): string {
  const on = recurrenceText({ type: "weekdays", days: r?.days ?? [] });
  const say = r?.did === "changed" ? R.changed : W.did.made;
  return say(title, on, comes(at)) + (r?.first ? W.did.from(r.first) : "");
}

type Panel = "hour" | "repeat" | null;

/** The last key of the line the key `i` of `n` is on: two a line, an odd first one alone. */
const lineEnd = (n: number, i: number) => i + ((n - 1 - i) % 2);

/** The keys of one use, or of the day, and what one of them opens under itself. */
export function DayKeys({
  thing,
  title,
  day,
  x,
  own,
  put,
  usual,
  planned,
  repeats,
  saving,
  write,
  GrownPart,
}: {
  GrownPart: Inside["GrownPart"];
  thing: string;
  title: string;
  day: string;
  x: DayPart | null;
  own: readonly DayKey[];
  /** The minute one more is put at. */
  put: number | null;
  usual: number | null;
  planned: boolean;
  repeats: readonly ThingRepeat[];
  saving: boolean;
  write: Write;
}) {
  const go = useGo();
  const at = (...key: string[]) => [thing, day, x?.key ?? "", ...key].join("|");
  /** With two repeats, one is chosen by its hour: none is opened for the user. */
  const only = repeats.length === 1 ? repeats[0]!.blockId : null;
  const left = repeats.find((r) => kept.days.get(at("repeat", r.blockId))?.repeat);
  const [block, setBlock] = useState<string | null>(left?.blockId ?? only);
  const drafted = kept.days.get(at("repeat", block ?? ""))?.repeat;
  const [hour, setHour] = useState(() => kept.days.get(at("hour"))?.hour);
  // chosen and not saved: there again with its day
  const [panel, setPanel] = useState<Panel>(() =>
    hour !== undefined && own.includes("hour")
      ? "hour"
      : drafted && own.includes("repeat")
        ? "repeat"
        : null,
  );
  const keep = (key: string, part: { hour?: number; repeat?: RepeatDraft }) =>
    kept.days.set(key, { lost: [], ...kept.days.get(key), ...part });
  const toggle = (to: Panel) => setPanel((was) => (was === to ? null : to));
  /** The part's own, or the day's: `x` is given to the day's keys too where it is alone. */
  const act = (does: DayAct, said: (d: Did) => string | null, key: string = does.do) =>
    write(day, does.do === "put" ? null : x, does, at(key), said);
  const its = x ? when(x) : "";
  const starts = x?.minute ?? usual ?? MORNING;

  const press: Record<DayKey, () => void> = {
    put: () => void act({ do: "put", minute: put }, () => W.did.put(title, day, put)),
    hour: () =>
      hour === undefined
        ? toggle("hour")
        : void act({ do: "hour", minute: hour }, () => W.did.hour(title, day, hour)),
    start: () =>
      void act({ do: "start" }, () => null).then(
        (d) => d?.started && go("/corpo/sessione/" + d.started),
      ),
    goOn: () => go("/corpo/sessione/" + x!.key),
    repeat: () => toggle("repeat"),
    out: () =>
      void act({ do: "out" }, () =>
        x?.blockId ? R.skipped(title) : common.states.deleted,
      ),
    toDay: () => go("/oggi/" + day),
  };
  const label: Record<DayKey, string> = {
    put: planned ? W.another(put) : W.put(put),
    hour: hour === undefined ? W.hour : W.hourTo(hour),
    start: training.routine.start,
    goOn: training.gym.resume,
    repeat: R.key,
    out: training.routine.box.off,
    toDay: W.toDay,
  };
  const r = repeats.find((y) => y.blockId === block);
  const slot = at("repeat", block ?? "");
  const opener = own.findIndex((k) => k === panel);
  const under = (
    <>
      {panel === "hour" && (
        <ClockPicker
          value={
            hour !== undefined || x?.minute != null ? F.time(hour ?? x!.minute!) : null
          }
          onMove={(t) => {
            setHour(minuteOf(t));
            keep(at("hour"), { hour: minuteOf(t) });
          }}
        />
      )}
      {panel === "repeat" && repeats.length > 1 && (
        <GrownPart label={R.key}>
          {repeats.map((y) => (
            <Key
              key={y.blockId}
              rank="act"
              on={y.blockId === block}
              onPress={() => setBlock(y.blockId)}
            >
              {comes(y.at)}
            </Key>
          ))}
        </GrownPart>
      )}
      {panel === "repeat" && (r || !repeats.length) && (
        <Repeat
          key={block}
          days={r?.days ?? [isoWeekday(day as IsoDate)]}
          at={r?.at ?? (x?.part ? { part: x.part } : { minute: starts % 1440 })}
          hour={starts % 1440}
          repeats={!!r}
          saving={saving}
          draft={() => kept.days.get(slot)?.repeat}
          onDraft={(draft) => void keep(slot, { repeat: draft })}
          onSave={(on, to) =>
            void act(
              {
                do: "repeat",
                blockId: r?.blockId ?? null,
                when: { days: on, at: to },
              },
              (d) => saidRepeat(title, d, to),
              "repeat|" + (block ?? ""),
            )
          }
          onStop={() =>
            void act(
              { do: "stop", blockId: r!.blockId },
              (d) => R.stopped(title) + (d.stays ? W.did.stays(d.stays) : ""),
              "repeat|" + (block ?? ""),
            )
          }
        />
      )}
    </>
  );
  return own.map((k, i) => (
    <Fragment key={k}>
      <Key
        rank={k === "out" ? "danger" : "act"}
        busy={saving}
        label={label[k] + (its && k !== "toDay" && k !== "put" ? ", " + its : "")}
        {...(k === panel ? { on: true } : {})}
        onPress={press[k]}
      >
        {label[k]}
      </Key>
      {/* what a key opens stands right under its own line */}
      {opener >= 0 && i === lineEnd(own.length, opener) && under}
    </Fragment>
  ));
}
