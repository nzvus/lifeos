"use client";
/**
 * The days of a thing in its box (W-219, PAT-13, VIS-05; change 2026-12-26-front-map): kit `Time`,
 * read by pages, and the opened day, a thin line a use (`DayKeys`). Which keys is core's
 * answer (`readDayKeys`): nothing here asks what the thing is. **Looking never writes:** only a key
 * does, once, with its «Annulla»; what is chosen and not saved is kept (`day/kept.ts`), there again
 * when the day is opened. It comes late (`useLater`), with all that a day draws.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  F,
  focusBack,
  focusOnDay,
  Key,
  stored,
  Time,
  useInside,
  WORDS,
  type OnDay,
} from "@lifeos/kit";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import {
  emptyDay,
  linesOf,
  readDayKeys,
  repeatsFor,
  usualMinute,
  type DayKey,
  type DayPart,
  type DayRead,
} from "@lifeos/core/plans/day-keys";
import type { ThingPage } from "@lifeos/core/plans/thing-days";
import { askOnce } from "@/features/day/ask-once";
import { kept } from "@/features/day/kept";
import { common } from "@/i18n/common";
import { days as W } from "@/i18n/days";
import { repeat as R } from "@/i18n/repeat";
import { DayKeys, when, type Did, type Write } from "./DayKeys";
import { daysOf, max, min, putBack, type DaysHeld, type Now } from "./days-held";
import { KEY, markOf, type DaysServer } from "./thing-day";

const STATE = {
  ...{ done: WORDS.status.done, planned: WORDS.status.planned },
  ...{ fill: WORDS.status.planned, running: W.running },
};

/** Where the focus was when a key was pressed, and which key of which use it was. */
type Pressed = OnDay & { day: string; part: string | undefined; key: DayKey };

export type ThingDaysProps = {
  id: string;
  title: string;
  /** The ricetta on, by its id: the one that is put. */
  as?: string | undefined;
  /** There is nothing in it to do: it is not planned. */
  empty?: boolean;
  server: DaysServer;
  /** A key's toast, its «Annulla» with it; `undone`: told once it is put back. */
  told: (text: string, undo: string | null, undone?: () => void) => void;
  /** The day opened, read; null: none is. */
  onRead: (day: { day: string; today: string; read: DayRead } | null) => void;
  /** Something was written, or put back. */
  onWrote: () => void;
  /** Its place while the days are read. */
  waiting: ReactNode;
};

export function ThingDays(p: ThingDaysProps) {
  const { id, server } = p;
  const inside = useInside(true);
  const [now, setNow] = useState<Now | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [saving, setSaving] = useState<{ part: string | undefined; key: DayKey } | null>(
    null,
  );
  const acting = useRef(false);
  const live = useRef(true);
  const store = useRef<DaysHeld | null>(null);
  /** The key pressed: each answer draws the keys anew, dead till a finger touches again. */
  const pressed = useRef<Pressed | null>(null);

  useEffect(() => {
    live.current = true;
    store.current = daysOf(id, server);
    const off = store.current.join(setNow);
    return () => {
      live.current = false;
      off();
    };
  }, [id]);
  const { held: got = null, failed = false, stale = false, draws = 0 } = now ?? {};
  // written, or put back: what the box draws of it is read again
  const wrote = now?.wrote ?? 0;
  useEffect(() => {
    if (wrote) p.onWrote();
  }, [wrote]);
  /** More days, by a touch: with no answer it says so. */
  const more = async (page: Exclude<ThingPage, "open">, row: boolean) => {
    void store.current!.touched();
    if (!(await store.current!.more(page, row)) && live.current)
      p.told(common.net.none, null);
  };

  const usual = got && usualMinute([...got.days.values()], got.boundary);
  const asked = (day: string) =>
    got &&
    readDayKeys(got.days.get(day) ?? emptyDay(day as IsoDate), {
      ...{ day, today: got.today, catalog: got.catalog, repeats: got.repeats },
      ...{ usual, now: got.now },
      ...(p.empty ? { empty: true } : {}),
    });
  // the box's own panel draws the opened day: told again when what is on it changes
  const opened = open && !stale ? asked(open) : null;
  const on = JSON.stringify([open, opened?.parts.map((x) => [x.key, x.state])]);
  useEffect(() => {
    p.onRead(
      open && got && opened ? { day: open, today: got.today, read: opened } : null,
    );
  }, [on]);

  // the key pressed was drawn anew: the focus it had goes to it, else to the day's cell
  useLayoutEffect(() => {
    const was = pressed.current;
    pressed.current = null;
    if (!was) return;
    const keys = stale
      ? []
      : linesOf(asked(was.day)!).flatMap(({ x, own }) => own.map((k) => ({ x, k })));
    // one more is another key than the one that put the first
    const same = keys.filter(({ k }) => k === was.key && k !== "put");
    const to = same.find(({ x }) => x?.key === was.part) ?? same[0];
    focusBack(was, was.day, to ? keys.indexOf(to) : -1);
  }, [draws]);

  const retry = (onPress: () => void) => (
    <Key rank="act" wide onPress={onPress}>
      {common.verbs.retry}
    </Key>
  );
  if (failed) return retry(() => void store.current!.first());
  if (!got || !inside) return p.waiting;

  const write: Write = async (day, part, act, key, said) => {
    // two fast taps: the second finds the first on its way
    if (acting.current) return null;
    acting.current = true;
    setSaving({ part: part?.key, key: KEY[act.do] });
    const on = focusOnDay();
    pressed.current = on && { ...on, day, part: part?.key, key: KEY[act.do] };
    let did: Did | null = null;
    let why: string | null = null;
    // chosen while it was on its way: still to save
    let later: Parameters<typeof kept.days.set>[1] | undefined;
    // the same choice of the same day as it is drawn: asked again, it is one command
    const what = JSON.stringify([
      act,
      part?.key,
      part?.state,
      p.as,
      got.days.get(day)?.uses.length,
    ]);
    const send = () =>
      askOnce(kept.days, key, { lost: [] }, what, async (by) => {
        const ask = {
          day,
          part: part && { key: part.key, state: part.state },
          act,
          by,
          ...(p.as ? { as: p.as } : {}),
        };
        const chosen = kept.days.get(key);
        const r = await server.act(id, ask);
        const now = kept.days.get(key);
        if (now?.hour !== chosen?.hour || now?.repeat !== chosen?.repeat) later = now;
        if (r.ok) return r;
        why = W.refused[r.refused];
        return null;
      });
    await stored(
      async () => ((did = await send()), did ? true : (why ?? W.refused.cannot)),
      (no) => p.told(no, null),
      R.unanswered,
    );
    if (did && later) kept.days.set(key, { ...later, lost: [] });
    if ((did as Did | null)?.started) {
      // it leaves for the gym
      acting.current = false;
      setSaving(null);
      return did;
    }
    const text = did && said(did);
    if (did && text) p.told(text, (did as Did).undo, () => putBack(id, day));
    await store.current!.changed(day);
    acting.current = false;
    if (live.current) setSaving(null);
    return did;
  };

  const { GrownPart, ReadTile } = inside;
  const saidOf = (day: string, x: DayPart | null) =>
    [
      F.day(day),
      x && STATE[x.state],
      x && when(x),
      x?.inside?.name && W.inside(x.inside.name),
      x?.state === "fill" && !x.blockId && !x.inside && W.cycle,
    ]
      .filter(Boolean)
      .join(" ");
  const onDay = (day: string | null) => {
    void store.current!.touched();
    setOpen(day);
    // one far back, or ahead, opened in the month: the row reaches it
    if (day && (day < got.from || day > got.to)) {
      const d = day as IsoDate;
      void more({ from: min(d, got.from), to: max(d, got.to) }, true);
    }
  };
  return (
    <Time
      days={Object.fromEntries([...got.days].map(([d, x]) => [d, markOf(x)]))}
      from={got.from}
      to={got.to}
      today={got.today}
      before={got.before}
      after={got.after}
      repeats={[...new Set(got.repeats.flatMap((r) => r.days))]}
      onDay={onDay}
      onMore={(side) =>
        void more(side === "before" ? { before: got.from } : { after: got.to }, true)
      }
      onLevel={() => void store.current!.touched()}
      onMonth={(m) => {
        const from = m as IsoDate;
        const to = addDays((addDays(from, 31).slice(0, 8) + "01") as IsoDate, -1);
        void more({ from, to }, false);
      }}
    >
      {(day) => {
        if (stale)
          return (
            <GrownPart key={draws + ":unread"} label={F.day(day)}>
              <ReadTile name={F.day(day)}>{common.net.none}</ReadTile>
              {retry(() => void store.current!.touched())}
            </GrownPart>
          );
        const read = asked(day)!;
        const { parts, put, puts } = read;
        return linesOf(read).map(({ x, own }) => (
          <DayKeys
            key={draws + ":" + day + ":" + (x ? x.key + x.state : "day")}
            {...{ inside, title: p.title, day, x, own, put, puts, usual }}
            thing={id}
            late={
              day < got.today ||
              (day === got.today && !!x && x.minute !== null && x.minute < got.now)
            }
            said={saidOf(day, x)}
            saving={
              saving && saving.part === (x?.keys.includes(saving.key) ? x.key : undefined)
                ? saving.key
                : null
            }
            more={!x && parts.length > 0}
            planned={parts.some((y) => y.state === "planned")}
            repeats={repeatsFor(x, got.repeats)}
            write={write}
          />
        ));
      }}
    </Time>
  );
}
