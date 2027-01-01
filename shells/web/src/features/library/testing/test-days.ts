// The box of a scheda run whole for its tests (W-219): a day of each state of days.tsv, and the box
// with its server faked and counted. A test that uses it mocks `react` with the kit's small one.
import { createElement } from "react";
import { afterEach, beforeAll, beforeEach, vi } from "vitest";
import type { ThingDay, ThingRepeat } from "@lifeos/core/plans/thing-days";
import type { IsoDate } from "@lifeos/core/engines/time";
import { Go } from "@lifeos/kit";
import { holdReset } from "../../../../../../packages/kit/src/hold";
import { loadInside } from "../../../../../../packages/kit/src/inside-late";
import { onPage, page, type El } from "../../../../../../packages/kit/src/test-react";
import { kept } from "@/features/day/kept";
import { RoutinePlanBox } from "../routine-box";
import type { DayAsk, DayDid, DaysRead } from "../thing-day";

export type Props = Record<string, unknown>;
export type Fn = (e?: unknown) => void;

export const TODAY = "2026-12-16" as IsoDate;
export const BLOCK = "b0000000-0000-4000-8000-000000000000";
export const d = (n: number) => `2026-12-${String(n).padStart(2, "0")}` as IsoDate;
export const use = (id: string, over: Partial<ThingDay["uses"][number]> = {}) => ({
  ...{ id, status: "done" as const, running: false, inside: null, blockId: null },
  ...{ minute: 1080, part: null, ...over },
});
export const planned = { status: "planned" as const };
export const fill = { blockId: BLOCK, inside: null, minute: 1140, part: null };
export const day = (n: number, over: Partial<ThingDay>): ThingDay => ({
  ...{ day: d(n), uses: [], fills: [], off: [] },
  ...over,
});
/** It comes back on Fridays at 19:00. */
export const FRIDAYS: ThingRepeat[] = [
  { blockId: BLOCK, days: [5], at: { minute: 1140 }, from: null, inside: null },
];

export type Case = {
  /** The day touched, and what stands on it. */
  on: ThingDay;
  repeats?: ThingRepeat[];
  /** A line a use: what it says whole, then its keys by their words, in their one order. */
  opened: string[];
  /** What the box's own panel draws of it; null: as with no day opened. */
  panel: string | null;
};
/** A day of each state of days.tsv for a scheda; the two that are not one thing's are named. */
export const STATES: Record<string, Case | "Oggi" | "no day"> = {
  "past, done": {
    on: day(15, { uses: [use("u1")] }),
    opened: ["martedì 15 fatto alle 18:00", "Togli", "Segna fatto", "Vai al giorno"],
    panel: "u1",
  },
  "past, empty": {
    on: day(15, {}),
    opened: ["martedì 15", "Segna fatto", "Vai al giorno"],
    panel: null,
  },
  "past, planned and never ticked": {
    on: day(14, { uses: [use("u1", planned)] }),
    opened: ["lunedì 14 previsto alle 18:00", "Segna fatto", "Togli", "Vai al giorno"],
    panel: "next",
  },
  "day not closed (everything's calendar)": "Oggi",
  "today, nothing": {
    on: day(16, {}),
    opened: ["mercoledì 16", "Ripeti"],
    panel: null,
  },
  "today, planned": {
    on: day(16, { uses: [use("u1", planned)] }),
    opened: [
      "mercoledì 16 previsto alle 18:00",
      ...["Cambia ora", "Ripeti", "Inizia", "Togli"],
    ],
    panel: "next",
  },
  "today, its session running": {
    on: day(16, { uses: [use("u1", { ...planned, running: true })] }),
    opened: ["mercoledì 16 in corso alle 18:00", "Riprendi"],
    panel: "u1",
  },
  "today, only a repeat fills it: Oggi not opened yet": {
    on: day(16, { fills: [fill] }),
    repeats: FRIDAYS,
    opened: [
      "mercoledì 16 previsto alle 19:00",
      ...["Cambia ora", "Ripeti", "Inizia", "Togli"],
    ],
    panel: "next",
  },
  "today, done": {
    on: day(16, { uses: [use("u1")] }),
    opened: ["mercoledì 16 fatto alle 18:00", "Ripeti", "Togli"],
    panel: "u1",
  },
  "coming, empty": {
    on: day(19, {}),
    opened: ["sabato 19", "Prevedi alle 18:00", "Ripeti", "Vai al giorno"],
    panel: "next",
  },
  "coming, planned by hand": {
    on: day(18, { uses: [use("u1", planned)] }),
    opened: [
      "venerdì 18 previsto alle 18:00",
      ...["Cambia ora", "Ripeti", "Togli"],
      ...["Prevedi un’altra volta alle 19:00", "Vai al giorno"],
    ],
    panel: "next",
  },
  "coming, only a repeat fills it": {
    on: day(18, { fills: [fill] }),
    repeats: FRIDAYS,
    opened: [
      "venerdì 18 previsto alle 19:00",
      ...["Cambia ora", "Ripeti", "Togli", "Vai al giorno"],
    ],
    panel: "next",
  },
  "coming, planned by hand and also repeated": {
    on: day(18, { uses: [use("u1", { ...planned, blockId: BLOCK })] }),
    repeats: FRIDAYS,
    opened: [
      "venerdì 18 previsto alle 18:00",
      ...["Cambia ora", "Ripeti", "Togli", "Vai al giorno"],
    ],
    panel: "next",
  },
  "coming, the repeat taken off that day": {
    on: day(18, { off: [BLOCK] }),
    repeats: FRIDAYS,
    opened: ["venerdì 18", "Prevedi alle 18:00", "Vai al giorno"],
    panel: "next",
  },
  "two uses or more on one day": {
    on: day(18, {
      uses: [use("u1", { ...planned, minute: 600 }), use("u2", planned)],
    }),
    opened: [
      ...["venerdì 18 previsto alle 10:00", "Cambia ora"],
      ...["Ripeti", "Togli"],
      ...["venerdì 18 previsto alle 18:00", "Cambia ora", "Ripeti", "Togli"],
      ...["venerdì 18", "Prevedi un’altra volta alle 19:00", "Vai al giorno"],
    ],
    panel: "next",
  },
  "no day: a blank cell, a weekday's letter": "no day",
};
/** Those on the page: each is taken off after its test. */
const boxes: { leave: () => void }[] = [];

/** The box on the page, its server faked and counted. */
export function box(
  c: Pick<Case, "on" | "repeats">,
  over: { exercises?: string[] } = {},
) {
  // used at 18:00 before: its usual hour
  const days = [day(12, { uses: [use("u0")] }), c.on].filter(
    (x) => x.uses.length + x.fills.length + x.off.length,
  );
  const answer: DaysRead = {
    ...{ catalog: "routine", from: d(5), to: d(23), days, more: true, later: null },
    ...{ boundary: 0, now: 600 },
    ...{ repeats: c.repeats ?? [], today: TODAY, before: 10, after: 7 },
  };
  const acts: DayAsk[] = [];
  const reads: unknown[] = [];
  const picks: (string | null)[] = [];
  const gone: string[] = [];
  const toasts: {
    text: string;
    undo: string | null;
    undone?: (() => void) | undefined;
  }[] = [];
  const server = {
    read: vi.fn(async (_: string, p: unknown) => (reads.push(p), answer)),
    act: vi.fn(
      async (_: string, ask: DayAsk): Promise<DayDid> => (
        acts.push(ask),
        { ok: true, undo: "token" }
      ),
    ),
  };
  const exercise = vi.fn();
  const on = onPage(() =>
    createElement(
      Go,
      { to: (to: string) => void gone.push(to) } as never,
      createElement(RoutinePlanBox, {
        r: {
          ...{ id: "s1", name: "Push", uses: 3, done: true },
          exercises: (over.exercises ?? ["Panca"]).map((x) => ({
            exerciseId: x,
            name: x,
          })),
        },
        actions: [],
        startOpen: true,
        server: {
          view: async (_: string, id?: string) => {
            picks.push(id ?? null);
            return { on: id ?? "last", ground: null, voto: null };
          },
          offers: async () => [],
          exercise,
        },
        saved: async () => null,
        refused: () => {},
        days: server,
        told: (text, undo, undone) => void toasts.push({ text, undo, undone }),
      }),
    ),
  );
  const now = () => on.draw();
  const settle = async () => {
    for (let i = 0; i < 6; i++) {
      now();
      await new Promise((r) => setImmediate(r));
    }
    return now();
  };
  const one = (is: (p: Props, e: El) => unknown) => {
    const e = now().find((x) => is(x.props, x));
    if (!e) throw new Error("not drawn");
    return e.props as Record<string, Fn>;
  };
  const words = (n: unknown): string =>
    Array.isArray(n)
      ? n.map(words).join("")
      : typeof n === "string" || typeof n === "number"
        ? String(n)
        : words((n as El | null)?.props?.["children"] ?? "");
  const isKey = (p: Props, e: El) =>
    e.type === "button" && /^k-btn act/.test(String(p["className"]));
  /** A key's words, its use's hour left out: a drawing's are its name for a screen reader. */
  const named = (p: Props) =>
    String(p["aria-label"] ?? words(p["children"])).replace(
      /(: [a-zì ,]+)?(, (alle|di) .*)?$/,
      "",
    );
  /** What the opened day reads and its keys, as drawn. */
  const opened = () => {
    const all = now();
    if (!all.some((e) => e.props["className"] === "k-timeground")) return [];
    const from = all.findIndex((e) => e.props["className"] === "k-timeground");
    return all.slice(from).flatMap((e) => {
      if (e.props["className"] === "k-grownpart alone")
        return [String(e.props["aria-label"])];
      if (e.props["className"] === "k-readtile")
        return [words((e.props["children"] as unknown[]).slice(1)).trim()];
      return isKey(e.props, e) ? [named(e.props)] : [];
    });
  };
  const at = (x: number) => ({ clientX: x, clientY: 0, pointerType: "touch", detail: 1 });
  const move = (type: string, x = 100) =>
    page.dispatchEvent(
      Object.assign(new Event(type, { cancelable: true }), { clientX: x, clientY: 0 }),
    );
  const tap = (k: Record<string, Fn>) => {
    k["onPointerDown"]?.(at(100));
    move("pointerup");
    k["onClick"]!(at(100));
  };
  const it = {
    ...{ acts, reads, picks, gone, toasts, server, exercise, now, settle, one, opened },
    ...{ at, move, tap, named, leave: on.leave },
    cell: (x: string = c.on.day) => one((p) => p["data-day"] === x && p["onClick"]),
    title: () =>
      one(
        (p, e) =>
          e.type === "button" && /^(k-monthtile|on)$/.test(String(p["className"])),
      ),
    key: (label: string) => one((p, e) => isKey(p, e) && named(p) === label),
    shown: () =>
      now().find((e) => e.props["aria-expanded"] === true && e.props["data-day"])?.props[
        "data-day"
      ],
  };
  boxes.push(it);
  return it;
}
export type Box = ReturnType<typeof box>;
export const open = async (c: Pick<Case, "on" | "repeats">, over = {}) => {
  const b = box(c, over);
  await b.settle();
  return b;
};

export const at = (state: string) => STATES[state] as Case;

/** The page the boxes stand on, before and after each test. */
export function onAPage() {
  beforeAll(async () => {
    await loadInside();
    await import("../ThingDays");
  });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", page);
    vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  });
  afterEach(() => {
    for (const b of boxes.splice(0)) b.leave();
    kept.days.clear();
    holdReset();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
}
