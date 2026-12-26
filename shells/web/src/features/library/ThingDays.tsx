"use client";
/**
 * The days of a thing in its box (W-219, PAT-13, VIS-05; change 2026-12-26-front-map): kit `Time`,
 * read by pages, and what the opened day says with its keys, all in tiles. Which keys is core's
 * answer (`readDayKeys`): nothing here asks what the thing is. **Looking never writes:** only a key
 * does, once, with its «Annulla»; what is chosen and not saved is kept (`day/kept.ts`), there again
 * when the day is opened. It comes late (`useLater`), with all that a day draws.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { F, Key, stored, Time, useInside, WORDS, type TimeLevel } from "@lifeos/kit";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import {
  emptyDay,
  readDayKeys,
  repeatsFor,
  usualMinute,
  type DayRead,
} from "@lifeos/core/plans/day-keys";
import type { ThingDay, ThingPage } from "@lifeos/core/plans/thing-days";
import { askOnce } from "@/features/day/ask-once";
import { kept } from "@/features/day/kept";
import { common } from "@/i18n/common";
import { days as W } from "@/i18n/days";
import { repeat as R } from "@/i18n/repeat";
import { DayKeys, when, type Did, type Write } from "./DayKeys";
import { markOf, type DaysRead, type DaysServer } from "./thing-day";

/** What is held of the days read; `from`…`to` the row's. */
type Held = Omit<DaysRead, "days" | "later" | "more"> & {
  days: ReadonlyMap<string, ThingDay>;
};

/** The most days read again at once. */
const MOST = 1000;
const min = (a: IsoDate, b: IsoDate) => (a < b ? a : b);
const max = (a: IsoDate, b: IsoDate) => (a > b ? a : b);

/** A page's days in place of those held of its span; `whole`: in place of all. */
function held(
  was: Held | null,
  r: DaysRead,
  whole = false,
): ReadonlyMap<string, ThingDay> {
  const kept = [...(was && !whole ? was.days : [])].filter(
    ([d]) => d < r.from || d > r.to,
  );
  const own = [...r.days, ...(r.later ? [r.later] : [])];
  return new Map([...kept, ...own.map((d) => [d.day, d] as const)]);
}

const STATE = {
  ...{ done: WORDS.status.done, planned: WORDS.status.planned },
  ...{ fill: WORDS.status.planned, running: W.running },
};

export type ThingDaysProps = {
  id: string;
  title: string;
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
  const [got, setGot] = useState<Held | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  // how many answers were drawn: each has its own keys, dead till a finger touches again
  const [drawn, setDrawn] = useState(0);
  const [saving, setSaving] = useState(false);
  const acting = useRef(false);
  const live = useRef(true);
  const month = useRef<string | null>(null);

  /** The days asked, or null: no answer, or the thing is gone. */
  const read = async (page: ThingPage) => {
    const r = await server.read(id, page).catch(() => null);
    return live.current ? r : null;
  };
  const first = async () => {
    setFailed(false);
    const r = await read("open");
    if (r) setGot({ ...r, days: held(null, r) });
    else if (live.current) setFailed(true);
  };
  useEffect(() => {
    live.current = true;
    void first();
    return () => {
      live.current = false;
    };
  }, [id]);
  /** More days: those of the row's new span, or only a month's. */
  const more = async (page: Exclude<ThingPage, "open">, row: boolean) => {
    const r = await read(page);
    if (!r) return live.current && p.told(common.net.none, null);
    setGot(
      (g) =>
        g && {
          ...g,
          days: held(g, r),
          ...(row ? { from: min(g.from, r.from), to: max(g.to, r.to) } : {}),
          ...(row && r.from < g.from ? { before: r.before } : {}),
        },
    );
  };
  const latest = useRef({ got, open });
  latest.current = { got, open };
  /** All that is in view, read again: after a write, or its «Annulla». */
  const again = async () => {
    const now = latest.current;
    if (!now.got) return;
    const { from, to } = now.got;
    const seen = [
      now.open,
      month.current,
      month.current && addDays(month.current as IsoDate, 31),
    ];
    const [lo, hi] = (seen.filter(Boolean) as IsoDate[]).reduce(
      ([a, b], d) => [min(a, d), max(b, d)] as const,
      [from, to] as const,
    );
    const r = await read({ from: max(lo, addDays(hi, -MOST)), to: hi });
    if (r)
      setGot(
        (g) =>
          g && { ...r, from: g.from, to: g.to, before: g.before, days: held(g, r, true) },
      );
    setDrawn((n) => n + 1);
  };

  const asked = (day: string) =>
    got &&
    readDayKeys(got.days.get(day) ?? emptyDay(day as IsoDate), {
      ...{ day, today: got.today, catalog: got.catalog, repeats: got.repeats },
      ...(p.empty ? { empty: true } : {}),
    });
  // the box's own panel draws the opened day: told again when what is on it changes
  const opened = open ? asked(open) : null;
  const on = JSON.stringify([open, opened?.parts.map((x) => [x.key, x.state])]);
  useEffect(() => {
    p.onRead(
      open && got && opened ? { day: open, today: got.today, read: opened } : null,
    );
  }, [on]);

  if (failed)
    return (
      <Key rank="act" wide onPress={() => void first()}>
        {common.verbs.retry}
      </Key>
    );
  if (!got || !inside) return p.waiting;
  const usual = usualMinute([...got.days.values()]);

  const write: Write = async (day, part, act, key, said) => {
    // two fast taps: the second finds the first on its way
    if (acting.current) return null;
    acting.current = true;
    setSaving(true);
    let did: Did | null = null;
    let why: string | null = null;
    // chosen while it was on its way: still to save
    let later: Parameters<typeof kept.days.set>[1] | undefined;
    // the same choice of the same day as it is drawn: asked again, it is one command
    const what = JSON.stringify([
      act,
      part?.key,
      part?.state,
      got.days.get(day)?.uses.length,
    ]);
    const send = () =>
      askOnce(kept.days, key, { lost: [] }, what, async (by) => {
        const ask = { day, part: part && { key: part.key, state: part.state }, act, by };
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
      setSaving(false);
      return did;
    }
    const text = did && said(did);
    const back = () => {
      p.onWrote();
      void again();
    };
    if (did && text) p.told(text, (did as Did).undo, back);
    if (did) p.onWrote();
    await again();
    acting.current = false;
    if (live.current) setSaving(false);
    return did;
  };

  const { GrownPart, ReadTile } = inside;
  const onDay = (day: string | null) => {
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
      onLevel={(l: TimeLevel) => {
        if (l === 0) month.current = null;
      }}
      onMonth={(m) => {
        month.current = m;
        const from = m as IsoDate;
        const to = addDays((addDays(from, 31).slice(0, 8) + "01") as IsoDate, -1);
        void more({ from, to }, false);
      }}
    >
      {(day) => {
        const { parts, keys } = asked(day)!;
        // one use: its keys and the day's stand together; more: each its own, the day's under them
        const rows =
          parts.length > 1
            ? [...parts.map((x) => ({ x, own: x.keys })), { x: null, own: keys }]
            : [{ x: parts[0] ?? null, own: [...(parts[0]?.keys ?? []), ...keys] }];
        return rows.map(({ x, own }, i) =>
          i > 0 && !x && !own.length ? null : (
            <GrownPart
              key={drawn + ":" + day + ":" + (x ? x.key + x.state : "day")}
              label={x ? F.day(day) + " " + STATE[x.state] : F.day(day)}
            >
              {(x || i === 0) && (
                <ReadTile name={i === 0 ? F.day(day) : STATE[x!.state]}>
                  {x &&
                    [
                      i === 0 && STATE[x.state],
                      when(x),
                      x.inside?.name && W.inside(x.inside.name),
                    ]
                      .filter(Boolean)
                      .join(" ")}
                </ReadTile>
              )}
              <DayKeys
                {...{ GrownPart, thing: id, title: p.title, day, x, own, usual, saving }}
                planned={parts.some((y) => y.state === "planned")}
                repeats={repeatsFor(x, got.repeats)}
                write={write}
              />
            </GrownPart>
          ),
        );
      }}
    </Time>
  );
}
