// The days of a scheda in its own box (W-219, PAT-13): every row of days.tsv that is one thing's,
// touched on the box itself. What opens, which keys, and no write but by a key; each key once, with
// its «Annulla». No DOM in node: the box runs whole on the kit's small React (`onPage`).
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThingDay, ThingRepeat } from "@lifeos/core/plans/thing-days";
import type { IsoDate } from "@lifeos/core/engines/time";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));

import { Go } from "@lifeos/kit";
import { HOLD_MS, holdReset } from "../../../../../packages/kit/src/hold";
import { loadInside } from "../../../../../packages/kit/src/inside-late";
import {
  draw,
  leave,
  onPage,
  page,
  type El,
} from "../../../../../packages/kit/src/test-react";
import { kept } from "@/features/day/kept";
import { useObjectVerbs, type VerbServer } from "@/features/objects/use-object-verbs";
import { RoutinePlanBox } from "./routine-box";
import type { DayAsk, DayDid, DaysRead } from "./thing-day";

type Props = Record<string, unknown>;
type Fn = (e?: unknown) => void;

const TODAY = "2026-12-16" as IsoDate;
const BLOCK = "b0000000-0000-4000-8000-000000000000";
const d = (n: number) => `2026-12-${String(n).padStart(2, "0")}` as IsoDate;
const use = (id: string, over: Partial<ThingDay["uses"][number]> = {}) => ({
  ...{ id, status: "done" as const, running: false, inside: null, blockId: null },
  ...{ minute: 1080, part: null, ...over },
});
const planned = { status: "planned" as const };
const fill = { blockId: BLOCK, inside: null, minute: 1140, part: null };
const day = (n: number, over: Partial<ThingDay>): ThingDay => ({
  ...{ day: d(n), uses: [], fills: [], off: [] },
  ...over,
});
/** It comes back on Fridays at 19:00. */
const FRIDAYS: ThingRepeat[] = [
  { blockId: BLOCK, days: [5], at: { minute: 1140 }, from: null, inside: null },
];

type Case = {
  /** The day touched, and what stands on it. */
  on: ThingDay;
  repeats?: ThingRepeat[];
  /** What is read of it, then its keys, a line a use. */
  opened: string[];
  /** What the box's own panel draws of it; null: as with no day opened. */
  panel: string | null;
};
/** A day of each state of days.tsv for a scheda; the two that are not one thing's are named. */
const STATES: Record<string, Case | "Oggi" | "no day"> = {
  "past, done": {
    on: day(15, { uses: [use("u1")] }),
    opened: ["martedì 15 | fatto alle 18:00", "Togli", "Vai al giorno"],
    panel: "u1",
  },
  "past, empty": {
    on: day(15, {}),
    opened: ["martedì 15 |", "Vai al giorno"],
    panel: null,
  },
  "past, planned and never ticked": {
    on: day(14, { uses: [use("u1", planned)] }),
    opened: ["lunedì 14 | previsto alle 18:00", "Togli", "Vai al giorno"],
    panel: "next",
  },
  "day not closed (everything's calendar)": "Oggi",
  "today, nothing": {
    on: day(16, {}),
    opened: ["mercoledì 16 |", "Ripeti"],
    panel: null,
  },
  "today, planned": {
    on: day(16, { uses: [use("u1", planned)] }),
    opened: [
      "mercoledì 16 | previsto alle 18:00",
      ...["Inizia", "Cambia ora", "Ripeti", "Togli"],
    ],
    panel: "next",
  },
  "today, its session running": {
    on: day(16, { uses: [use("u1", { ...planned, running: true })] }),
    opened: ["mercoledì 16 | in corso alle 18:00", "Riprendi"],
    panel: "u1",
  },
  "today, only a repeat fills it: Oggi not opened yet": {
    on: day(16, { fills: [fill] }),
    repeats: FRIDAYS,
    opened: [
      "mercoledì 16 | previsto alle 19:00",
      ...["Inizia", "Cambia ora", "Ripeti", "Togli"],
    ],
    panel: "next",
  },
  "today, done": {
    on: day(16, { uses: [use("u1")] }),
    opened: ["mercoledì 16 | fatto alle 18:00", "Ripeti", "Togli"],
    panel: "u1",
  },
  "coming, empty": {
    on: day(19, {}),
    opened: ["sabato 19 |", "Prevedi alle 18:00", "Ripeti", "Vai al giorno"],
    panel: "next",
  },
  "coming, planned by hand": {
    on: day(18, { uses: [use("u1", planned)] }),
    opened: [
      "venerdì 18 | previsto alle 18:00",
      ...["Cambia ora", "Ripeti", "Togli"],
      ...["Prevedi un’altra volta alle 18:00", "Vai al giorno"],
    ],
    panel: "next",
  },
  "coming, only a repeat fills it": {
    on: day(18, { fills: [fill] }),
    repeats: FRIDAYS,
    opened: [
      "venerdì 18 | previsto alle 19:00",
      ...["Cambia ora", "Ripeti", "Togli", "Vai al giorno"],
    ],
    panel: "next",
  },
  "coming, planned by hand and also repeated": {
    on: day(18, { uses: [use("u1", { ...planned, blockId: BLOCK })] }),
    repeats: FRIDAYS,
    opened: [
      "venerdì 18 | previsto alle 18:00",
      ...["Cambia ora", "Ripeti", "Togli", "Vai al giorno"],
    ],
    panel: "next",
  },
  "coming, the repeat taken off that day": {
    on: day(18, { off: [BLOCK] }),
    repeats: FRIDAYS,
    opened: ["venerdì 18 |", "Prevedi alle 18:00", "Vai al giorno"],
    panel: "next",
  },
  "two uses or more on one day": {
    on: day(18, {
      uses: [use("u1", { ...planned, minute: 600 }), use("u2", planned)],
    }),
    opened: [
      ...["venerdì 18 | previsto alle 10:00", "Cambia ora", "Ripeti", "Togli"],
      ...["previsto | alle 18:00", "Cambia ora", "Ripeti", "Togli"],
      ...["Prevedi un’altra volta alle 18:00", "Vai al giorno"],
    ],
    panel: "next",
  },
  "no day: a blank cell, a weekday's letter": "no day",
};
const folder = ["", "archive/"]
  .map((x) => `../../../../../docs/spec/changes/${x}2026-12-26-front-map/days.tsv`)
  .map((f) => path.resolve(import.meta.dirname, f))
  .find((f) => fs.existsSync(f))!;
const ROWS = fs
  .readFileSync(folder, "utf8")
  .trim()
  .split("\n")
  .slice(1)
  .map((l) => l.split("\t"));

/** The box on the page, its server faked and counted. */
function box(c: Pick<Case, "on" | "repeats">, over: { exercises?: string[] } = {}) {
  // used at 18:00 before: its usual hour
  const days = [day(12, { uses: [use("u0")] }), c.on].filter(
    (x) => x.uses.length + x.fills.length + x.off.length,
  );
  const answer: DaysRead = {
    ...{ catalog: "routine", from: d(5), to: d(23), days, more: true, later: null },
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
  /** What the opened day reads and its keys, as drawn. */
  const opened = () => {
    const all = now();
    if (!all.some((e) => e.props["className"] === "k-timeground")) return [];
    const from = all.findIndex((e) => e.props["className"] === "k-timeground");
    return all.slice(from).flatMap((e) => {
      if (e.props["className"] === "k-readtile") {
        const [b, , ...rest] = e.props["children"] as unknown[];
        return [(words(b) + " | " + words(rest)).trim()];
      }
      return isKey(e.props, e) ? [words(e.props["children"])] : [];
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
  return {
    ...{ acts, reads, picks, gone, toasts, server, exercise, now, settle, one, opened },
    ...{ at, move, tap, leave: on.leave },
    cell: (x: string = c.on.day) => one((p) => p["data-day"] === x && p["onClick"]),
    title: () => one((p) => p["className"] === "k-timehead"),
    key: (label: string) => one((p, e) => isKey(p, e) && words(p["children"]) === label),
    shown: () =>
      now().find((e) => e.props["aria-expanded"] === true && e.props["data-day"])?.props[
        "data-day"
      ],
  };
}
type Box = ReturnType<typeof box>;
const boxes: Box[] = [];
const open = async (c: Pick<Case, "on" | "repeats">, over = {}) => {
  const b = box(c, over);
  boxes.push(b);
  await b.settle();
  return b;
};

beforeAll(async () => {
  await loadInside();
  await import("./ThingDays");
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

describe("days.tsv, on the box of a scheda: looking never writes", () => {
  it("every state of the table has its day here", () => {
    expect([...new Set(ROWS.map((r) => r[0]))]).toEqual(Object.keys(STATES));
    expect(ROWS).toHaveLength(16 * 7);
  });

  for (const [state, , touch] of ROWS) {
    const c = STATES[state!];
    // Oggi's own week and month: `DateNav`
    if (!c || c === "Oggi") continue;
    it(`${state} · ${touch}`, async () => {
      const blank = c === "no day";
      const b = await open(blank ? { on: day(19, {}) } : c);
      const said = blank ? [] : c.opened;
      expect(b.opened()).toEqual([]);
      if (blank) {
        b.tap(b.title());
        await b.settle();
        const none = b
          .now()
          .filter((e) => /^(h|c out)$/.test(String(e.props["className"])));
        expect(none.length).toBeGreaterThanOrEqual(7);
        for (const e of none)
          expect(Object.keys(e.props).filter((k) => k.startsWith("on"))).toEqual([]);
        b.tap(b.title());
      } else if (touch !== "tap" && touch !== "hold") {
        b.tap(b.cell());
        await b.settle();
        expect(b.opened()).toEqual(said);
      }
      const reads = b.reads.length;
      switch (touch) {
        case "tap":
          if (blank) break;
          b.tap(b.cell());
          await b.settle();
          expect(b.opened()).toEqual(c.opened);
          expect(b.picks.at(-1)).toBe(c.panel);
          b.tap(b.cell());
          await b.settle();
          expect([b.opened(), b.picks.at(-1)]).toEqual([[], null]);
          break;
        case "hold":
          if (blank) break;
          b.cell()["onPointerDown"]!(b.at(100));
          vi.advanceTimersByTime(HOLD_MS + 250);
          expect(b.opened()).toEqual([]);
          b.move("pointerup");
          await b.settle();
          expect(b.opened()).toEqual(c.opened);
          break;
        case "swipe": {
          const cell = b.cell();
          cell["onPointerDown"]!(b.at(100));
          b.move("pointermove", 20);
          b.move("pointercancel", 20);
          cell["onClick"]!(b.at(20));
          await b.settle();
          expect(b.opened()).toEqual(said);
          break;
        }
        case "+N":
          b.tap(b.one((p) => p["className"] === "k-chip k-hchip k-listnext"));
          await b.settle();
          expect(b.reads.slice(reads)).toEqual([{ before: d(5) }]);
          expect(b.opened()).toEqual(said);
          break;
        case "title":
          b.tap(b.title());
          await b.settle();
          expect(b.opened()).toEqual(said);
          expect(b.reads.slice(reads)).toEqual([{ from: d(1), to: d(31) }]);
          b.tap(b.title());
          expect(b.opened()).toEqual(said);
          break;
        case "tap outside":
          for (const t of ["pointerdown", "mousedown", "pointerup", "click"]) b.move(t);
          await b.settle();
          expect(b.opened()).toEqual(said);
          break;
        case "back":
          page.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
          await b.settle();
          expect(b.opened()).toEqual([]);
          break;
        default:
          throw new Error("a touch of the table not tried: " + touch);
      }
      expect(b.server.act).not.toHaveBeenCalled();
      expect(b.exercise).not.toHaveBeenCalled();
      expect([b.toasts, b.gone]).toEqual([[], []]);
    });
  }
});

const at = (state: string) => STATES[state] as Case;

describe("a key acts once, says the state it was drawn for, and has its «Annulla»", () => {
  type Did = [state: string, key: string, act: DayAsk["act"], toast: string];
  const DID: Did[] = [
    [
      "coming, empty",
      "Prevedi alle 18:00",
      { do: "put", minute: 1080 },
      "«Push» previsto sabato 19 dicembre alle 18:00",
    ],
    [
      "coming, planned by hand",
      "Prevedi un’altra volta alle 18:00",
      { do: "put", minute: 1080 },
      "«Push» previsto venerdì 18 dicembre alle 18:00",
    ],
    ["past, done", "Togli", { do: "out" }, "Eliminato"],
    [
      "coming, only a repeat fills it",
      "Togli",
      { do: "out" },
      "«Push» tolto per questo giorno",
    ],
    [
      "coming, planned by hand and also repeated",
      "Togli",
      { do: "out" },
      "«Push» tolto per questo giorno",
    ],
  ];
  for (const [state, key, act, toast] of DID)
    it(`${state} · ${key}`, async () => {
      const c = at(state);
      const b = await open(c);
      b.tap(b.cell());
      await b.settle();
      const k = b.key(key);
      b.tap(k);
      // the second of two fast taps
      b.tap(k);
      await b.settle();
      expect(b.acts).toHaveLength(1);
      const part = act.do === "put" ? null : (c.on.uses[0] ?? c.on.fills[0])!;
      expect(b.acts[0]).toMatchObject({
        ...{ day: c.on.day, act },
        part: part && {
          key: c.on.uses[0]?.id ?? "fill:" + BLOCK,
          state: c.on.uses[0]?.status ?? "fill",
        },
      });
      expect(b.toasts).toMatchObject([{ text: toast, undo: "token" }]);
      // put back, its days and the session drawn are read again
      const n = b.reads.length;
      b.toasts[0]!.undone!();
      await b.settle();
      expect(b.reads.length).toBe(n + 1);
      expect(b.acts).toHaveLength(1);
    });

  it("the hour: opened and moved it writes nothing; kept by its day, its key says and saves it", async () => {
    const c = at("today, planned");
    const b = await open(c);
    b.tap(b.cell());
    await b.settle();
    b.tap(b.key("Cambia ora"));
    const clock = () => b.one((p) => p["onMove"] && "value" in p) as unknown as Props;
    expect(clock()["value"]).toBe("18:00");
    (clock()["onMove"] as (t: string) => void)("19:30");
    b.tap(b.cell());
    await b.settle();
    expect(b.opened()).toEqual([]);
    expect(b.acts).toEqual([]);
    b.tap(b.cell());
    await b.settle();
    expect(clock()["value"]).toBe("19:30");
    b.tap(b.key("Sposta alle 19:30"));
    await b.settle();
    expect(b.acts.map((a) => a.act)).toEqual([{ do: "hour", minute: 1170 }]);
    expect(b.toasts).toMatchObject([
      { text: "«Push» spostato alle 19:30, mercoledì 16 dicembre", undo: "token" },
    ]);
    expect(b.opened()).toContain("Cambia ora");
    expect(kept.days.size).toBe(0);
  });

  const panel = (b: Box) =>
    b.one((p) => p["onStop"] && p["onSave"]) as unknown as Props & {
      onSave: (days: number[], at: object, amounts: boolean) => void;
      onStop: () => void;
      onDraft: (d: object) => void;
    };

  it("«Ripeti» opens on that day's weekday; its tick makes it, the toast says from when", async () => {
    const b = await open(at("coming, empty"));
    b.server.act.mockImplementation(async (_, ask) => {
      b.acts.push(ask);
      const repeat = { did: "made" as const, days: [6], first: d(19) };
      return { ok: true, undo: "token", repeat };
    });
    b.tap(b.cell());
    await b.settle();
    b.tap(b.key("Ripeti"));
    expect(panel(b)).toMatchObject({ days: [6], at: { minute: 1080 }, repeats: false });
    expect(b.acts).toEqual([]);
    panel(b).onSave([6], { minute: 1080 }, false);
    panel(b).onSave([6], { minute: 1080 }, false);
    await b.settle();
    const when = { days: [6], at: { minute: 1080 } };
    expect(b.acts.map((a) => [a.part, a.act])).toEqual([
      [null, { do: "repeat", blockId: null, when }],
    ]);
    expect(b.toasts[0]!.text).toMatch(/^«Push» .*alle 18:00, da sabato 19 dicembre$/);
  });

  it("where it repeats the panel is lit on that repeat; stopped by its tick", async () => {
    const b = await open(at("coming, only a repeat fills it"));
    b.tap(b.cell());
    await b.settle();
    b.tap(b.key("Ripeti"));
    expect(panel(b)).toMatchObject({ days: [5], at: { minute: 1140 }, repeats: true });
    panel(b).onStop();
    await b.settle();
    expect(b.acts.map((a) => a.act)).toEqual([{ do: "stop", blockId: BLOCK }]);
    expect(b.toasts[0]!.text).toBe("«Push» non si ripete più");
  });

  it("with two repeats, a key each by its hour, none opened for the user", async () => {
    const two = { ...FRIDAYS[0]!, blockId: BLOCK.replace("b", "c"), at: { minute: 420 } };
    const b = await open({ on: day(19, {}), repeats: [...FRIDAYS, two] });
    b.tap(b.cell());
    await b.settle();
    b.tap(b.key("Ripeti"));
    expect(() => panel(b)).toThrow("not drawn");
    b.tap(b.key("alle 07:00"));
    expect(panel(b)).toMatchObject({ days: [5], at: { minute: 420 }, repeats: true });
    expect(b.acts).toEqual([]);
  });

  it("«Inizia» goes to the session it began; «Riprendi» and «Vai al giorno» write nothing", async () => {
    const b = await open(at("today, only a repeat fills it: Oggi not opened yet"));
    b.server.act.mockResolvedValue({ ok: true, undo: "token", started: "s9" });
    b.tap(b.cell());
    await b.settle();
    b.tap(b.key("Inizia"));
    await b.settle();
    expect([b.gone, b.toasts]).toEqual([["/corpo/sessione/s9"], []]);
    for (const [state, key, to] of [
      ["today, its session running", "Riprendi", "/corpo/sessione/u1"],
      ["past, empty", "Vai al giorno", "/oggi/2026-12-15"],
    ] as const) {
      const x = await open(at(state));
      x.tap(x.cell());
      await x.settle();
      x.tap(x.key(key));
      expect([x.gone, x.acts]).toEqual([[to], []]);
    }
  });

  it("refused, it says why and the day is read again; no answer, the same command is asked again", async () => {
    const b = await open(at("coming, empty"));
    b.server.act.mockResolvedValueOnce({ ok: false, refused: "changed" });
    b.tap(b.cell());
    await b.settle();
    const n = b.reads.length;
    b.tap(b.key("Prevedi alle 18:00"));
    await b.settle();
    expect(b.toasts).toMatchObject([
      { text: "Quel giorno è cambiato: non ho scritto niente.", undo: null },
    ]);
    expect(b.reads.length).toBe(n + 1);
    const ids: string[] = [];
    b.server.act.mockImplementation(async (_, ask) => {
      ids.push(ask.by.id);
      if (ids.length === 1) throw new TypeError("Failed to fetch");
      return { ok: true, undo: "token" };
    });
    for (let i = 0; i < 2; i++) {
      b.tap(b.key("Prevedi alle 18:00"));
      await b.settle();
    }
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
  });
});

it("a scheda with no exercise is only looked at: nothing to plan", async () => {
  const b = await open({ on: day(19, {}) }, { exercises: [] });
  b.tap(b.cell());
  await b.settle();
  expect(b.opened()).toEqual(["sabato 19 |", "Vai al giorno"]);
});

it("the toast's «Annulla» sends its token back, and tells the box only once it is put back", async () => {
  const revert = vi.fn(async (token: string) =>
    token === "old" ? { ok: false, refused: "changed" } : { ok: true, undo: null },
  );
  const undone = vi.fn();
  const now = () =>
    draw(() => useObjectVerbs({ revert } as unknown as VerbServer)) as unknown as {
      told: (text: string, undo: string | null, undone?: () => void) => void;
      toast: {
        props: { toast: { n: number; undoable: boolean }; onUndo: (n: number) => void };
      };
    };
  const putBack = async (token: string | null) => {
    now().told("Eliminato", token, undone);
    const { toast, onUndo } = now().toast.props;
    if (toast.undoable) onUndo(toast.n);
    await new Promise((r) => setImmediate(r));
    return toast.undoable;
  };
  expect([await putBack("old"), undone.mock.calls.length]).toEqual([true, 0]);
  expect([await putBack("token"), undone.mock.calls.length]).toEqual([true, 1]);
  expect(await putBack(null)).toBe(false);
  expect(revert.mock.calls).toEqual([["old"], ["token"]]);
  leave();
});
