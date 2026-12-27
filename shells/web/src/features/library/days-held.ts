/**
 * The days of a thing as its box holds them (W-219): one store a thing, there while a box draws it,
 * so a toast's «Annulla» reaches the days on screen now, not those it was pressed on. **Every answer
 * is as of the last write:** one asked before it says what was, so it is dropped and asked again;
 * and it stands for its own span alone, the days outside it are kept. After a write only what it can
 * have changed is read again: its day, and from today on (a repeat, a ciclo's turn). A read that
 * fails then leaves the days unread (`stale`): the screen says so, and the next touch reads them.
 */
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import type { ThingDay, ThingPage } from "@lifeos/core/plans/thing-days";
import type { DaysRead, DaysServer } from "./thing-day";

/** `from`…`to`: the row's. */
export type Held = Omit<DaysRead, "days" | "later" | "more"> & {
  days: ReadonlyMap<string, ThingDay>;
};
export type Now = {
  /** Null: not read yet; `failed`: nor can it be. */
  held: Held | null;
  failed: boolean;
  /** Written since, and not read again. */
  stale: boolean;
  /** How many writes, and how many times the days were read after one. */
  wrote: number;
  draws: number;
};

/** The most days asked at once. */
const MOST = 1000;
export const min = (a: IsoDate, b: IsoDate) => (a < b ? a : b);
export const max = (a: IsoDate, b: IsoDate) => (a > b ? a : b);

function daysHeld(id: string, server: DaysServer) {
  let now: Now = { held: null, failed: false, stale: false, wrote: 0, draws: 0 };
  /** The last day ever read: a month ahead too. */
  let far = "" as IsoDate;
  /** The days written and not read since. */
  const unread = new Set<IsoDate>();
  const boxes = new Set<(now: Now) => void>();
  const set = (to: Partial<Now>) => {
    now = { ...now, ...to };
    for (const box of boxes) box(now);
  };
  const ask = (page: ThingPage) => server.read(id, page).catch(() => null);

  /** An answer as of the last write; null: none came. */
  const asked = async (page: ThingPage): Promise<DaysRead | null> => {
    const { wrote } = now;
    const r = await ask(page);
    return wrote === now.wrote || !boxes.size ? r : asked(page);
  };
  /** The days held with an answer's in place of those of its span; `row`: the row reaches it. */
  const merged = (was: Held | null, r: DaysRead, row: boolean): Held => {
    far = max(far, r.to);
    const { days, later: _, more: __, ...rest } = r;
    const own = days.map((d) => [d.day, d] as const);
    if (!was) return { ...rest, days: new Map(own) };
    const out = [...was.days].filter(([d]) => d < r.from || d > r.to);
    const { from, to, before } = was;
    return {
      ...{ ...rest, from, to, before, days: new Map([...out, ...own]) },
      ...(row ? { from: min(from, r.from), to: max(to, r.to) } : {}),
      ...(row && r.from < from ? { before: r.before } : {}),
    };
  };

  /** What the writes can have changed, read again. */
  const again = async () => {
    const { held, wrote } = now;
    // the first read is still on its way: it is as of now
    if (!held) return unread.clear();
    const { today } = held;
    const spans: { from: IsoDate; to: IsoDate }[] = [...unread]
      .filter((d) => d < today)
      .map((d) => ({ from: d, to: d }));
    const end = max(held.to, far);
    for (let from = today; from <= end; from = addDays(from, MOST))
      spans.push({ from, to: min(end, addDays(from, MOST - 1)) });
    const got = await Promise.all(spans.map(ask));
    // written again meanwhile: that one's own read is the answer
    if (wrote !== now.wrote || !now.held) return;
    const stale = got.includes(null);
    if (!stale) unread.clear();
    const next = got.reduce((h, r) => (r ? merged(h, r, false) : h), now.held);
    set({ held: next, stale, draws: now.draws + 1 });
  };
  const first = async () => {
    set({ failed: false });
    const r = await asked("open");
    if (r) set({ held: merged(now.held, r, true) });
    else if (!now.held) set({ failed: true });
  };
  const it = {
    first,
    /** More days: those of the row's new span, or only a month's. False: no answer. */
    more: async (page: ThingPage, row: boolean) => {
      const r = await asked(page);
      if (r) set({ held: merged(now.held, r, row) });
      return !!r;
    },
    /** A day was written, put back, or found to be another. */
    changed: (day: string) => {
      unread.add(day as IsoDate);
      set({ wrote: now.wrote + 1 });
      return again();
    },
    /** A touch: days that could not be read are asked for again. */
    touched: () => (now.stale ? again() : undefined),
    /** A box draws it, told of each change; answers how it leaves. */
    join: (box: (now: Now) => void) => {
      boxes.add(box);
      if (now.held) box(now);
      else void first();
      return () => {
        boxes.delete(box);
        // the next box reads them anew
        if (!boxes.size && live.get(id) === it) live.delete(id);
      };
    },
  };
  return it;
}
export type DaysHeld = ReturnType<typeof daysHeld>;

/** By thing, while a box draws its days. */
const live = new Map<string, DaysHeld>();
/** The days of a thing on screen, or those of a box that opens. */
export function daysOf(id: string, server: DaysServer): DaysHeld {
  const it = live.get(id) ?? daysHeld(id, server);
  live.set(id, it);
  return it;
}
/** A day of a thing was put back: the boxes that draw it now read it again. */
export const putBack = (id: string, day: string) => void live.get(id)?.changed(day);
