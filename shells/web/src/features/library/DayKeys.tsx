"use client";
/**
 * One use of a thing's day as one thin line (W-219, PAT-13), as the timeline's row of actions: its
 * hour, as wide as the keys leave it, «Ripeti», the bin, then the day's own, one more and where it
 * leads, in one order with no hole. The day's own keys (one more, where it leads) share the line of its one use; with more
 * uses, or none, they have a line of their own, where what is put has the hour's place. A key is its
 * drawing and says its words whole to a screen reader; «Ripeti» has the week's dots, lit where the
 * thing repeats. What a key opens stands under the line; «Ripeti» open takes the hour's place too
 * and says its word: the hour that counts is then its own. It comes late, with `ThingDays`.
 */
import { useState, type ReactNode } from "react";
import {
  ClockPicker,
  F,
  Glyph,
  Key,
  recurrenceText,
  Repeat,
  SaidTile,
  useGo,
  WeekDots,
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
import { KEY, type DayAct, type DayDid } from "./thing-day";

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

const DRAWN: Partial<Record<DayKey, ReactNode>> = {
  toDay: (
    <>
      {W.go}
      <Glyph of={{ ui: "link" }} size="xs" decorative />
    </>
  ),
  start: <Glyph of={{ ui: "start" }} decorative />,
  goOn: <Glyph of={{ ui: "start" }} decorative />,
  done: <Glyph of={{ ui: "done" }} decorative />,
  put: <Glyph of={{ ui: "add" }} decorative />,
  out: <Glyph of={{ ui: "delete" }} decorative />,
};

/** The line of one use, or of a day with none, and what one of its keys opens under it. */
export function DayKeys({
  thing,
  title,
  day,
  x,
  own,
  more = false,
  put,
  puts,
  late,
  usual,
  planned,
  repeats,
  saving,
  write,
  said,
  inside: { GrownPart, HourTile, ReadTile },
}: {
  inside: Pick<Inside, "GrownPart" | "HourTile" | "ReadTile">;
  thing: string;
  title: string;
  day: string;
  x: DayPart | null;
  own: readonly DayKey[];
  /** The day's own line, under its uses. */
  more?: boolean;
  /** The line, read whole: the day, what stands on it and when. */
  said: string;
  /** The minute one more is put at. */
  put: number | null;
  /** What it is once put. */
  puts: "done" | "planned";
  /** Its hour, or its day, is gone. */
  late: boolean;
  usual: number | null;
  planned: boolean;
  repeats: readonly ThingRepeat[];
  /** The key on its way; the others wait for it, as they are. */
  saving: DayKey | null;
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
    write(day, x?.keys.includes(KEY[does.do]) ? x : null, does, at(key), said);
  const its = x ? when(x) : "";
  const starts = x?.minute ?? usual ?? MORNING;

  const press: Record<DayKey, () => void> = {
    put: () =>
      void act({ do: "put", minute: put }, () =>
        puts === "done" ? W.did.done(title, day) : W.did.put(title, day, put),
      ),
    hour: () =>
      hour === undefined
        ? toggle("hour")
        : void act({ do: "hour", minute: hour }, () => W.did.hour(title, day, hour)),
    start: () =>
      void act({ do: "start" }, () => null).then(
        (d) => d?.started && go("/corpo/sessione/" + d.started),
      ),
    done: () => void act({ do: "done" }, () => W.did.done(title, day)),
    goOn: () => go("/corpo/sessione/" + x!.key),
    repeat: () => toggle("repeat"),
    out: () =>
      void act({ do: "out" }, () =>
        x?.blockId ? R.skipped(title) : common.states.deleted,
      ),
    toDay: () => go("/oggi/" + day),
  };
  const label: Record<DayKey, string> = {
    put: puts === "done" ? W.done : planned ? W.another(put) : W.put(put),
    done: W.done,
    hour: hour === undefined ? W.hour : W.hourTo(hour),
    start: training.routine.start,
    goOn: training.gym.resume,
    repeat: R.key,
    out: training.routine.box.off,
    toDay: W.toDay,
  };
  const r = repeats.find((y) => y.blockId === block);
  const slot = at("repeat", block ?? "");
  const written = hour ?? x?.minute ?? null;
  const time = written === null ? null : F.time(written);
  const under = (
    <>
      {/* its hatch, said in the day the tap opened (PAT-115); «Ripeti» open has its own hour */}
      {x && x.state !== "done" && panel !== "repeat" && (
        <SaidTile
          of={
            x.state === "running"
              ? { sign: "running", time }
              : {
                  ...{ sign: "planned", time, part: time ? null : x.part },
                  ...{ moved: hour !== undefined, late },
                }
          }
        />
      )}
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
          saving={!!saving}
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
  /** The weekdays it comes back on, whatever the hour. */
  const week = [...new Set(repeats.flatMap((y) => y.days))].sort();
  const weekly = week.length
    ? ": " + recurrenceText({ type: "weekdays", days: week })
    : "";
  const name = (k: DayKey) =>
    label[k] +
    (k === "repeat" ? weekly : "") +
    (its && k !== "toDay" && k !== "put" ? ", " + its : "");
  const key = (k: DayKey) => (
    <Key
      key={k}
      rank={k === "out" ? "danger" : "act"}
      busy={saving === k}
      label={name(k)}
      {...(k === panel ? { on: true, wide: k === "repeat" } : {})}
      onPress={press[k]}
    >
      {k === "repeat" ? (
        <>
          <Glyph of={{ ui: "refresh" }} decorative />
          {k === panel ? R.key : <WeekDots days={week} />}
        </>
      ) : (
        DRAWN[k]
      )}
    </Key>
  );
  // what holds it says how much of it is there; the thing's own name is the box's title
  const held = x?.inside?.name ? W.inside(x.inside.name) : null;
  const reads: { name: string; says?: string }[] =
    x?.shows?.map((s) => ({
      name: held ?? (s.of && s.of !== title ? s.of : s.unit === "min" ? W.lasts : W.much),
      says: F.num(s.n, s.unit),
    })) ?? (held ? [{ name: held }] : []);
  /** Nothing stands here yet: the first is put in the hour's place, with its hour. */
  const first = !x && own.includes("put");
  return (
    <GrownPart label={said}>
      {(x || !(first || more)) && (
        <HourTile
          hidden={panel === "repeat"}
          state={!x ? "none" : x.state === "fill" ? "planned" : x.state}
          part={hour === undefined && x?.minute === null ? x.part : null}
          {...(own.includes("hour")
            ? {
                label: name("hour"),
                open: panel === "hour",
                changed: hour !== undefined,
                busy: saving === "hour",
                onPress: press.hour,
              }
            : { label: said })}
        >
          {x &&
            [
              hour !== undefined
                ? F.time(hour)
                : x.minute !== null
                  ? F.time(x.minute)
                  : "—",
              x.state === "fill" && !x.blockId && !x.inside && W.cycle,
            ]
              .filter(Boolean)
              .join(" ")}
        </HourTile>
      )}
      {first && (
        <HourTile
          state="add"
          hidden={panel === "repeat"}
          label={name("put")}
          busy={saving === "put"}
          onPress={press.put}
        >
          {put !== null && F.time(put)}
        </HourTile>
      )}
      {own.filter((k) => k !== "hour" && !(first && k === "put")).map(key)}
      {under}
      {reads.map((s, i) => (
        <ReadTile key={i} name={s.name}>
          {s.says}
        </ReadTile>
      ))}
    </GrownPart>
  );
}
