// The days of one thing (W-219, PAT-13): what the row folds, what a day says, and every row of
// days.tsv that is the piece's: whatever is touched, it opens or moves and calls nothing else. The
// scroll, the ground and a real finger are the browser's: `e2e/time.spec.ts`.
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draw, leave, page } from "./test-react";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));

import { HOLD_MS, holdReset } from "./hold";
import { MoreKey } from "./List";
import { MonthGrid } from "./MonthGrid";
import { Months, MonthTile } from "./Months";
import { Swipe } from "./Swipe";
import { Time } from "./Time";
import { daySaid, rowTiles, type TimeDay, type TimeDays } from "./time-days";

const TODAY = "2026-12-16";
const span = { from: "2026-12-01", to: "2026-12-20", today: TODAY, open: null };

describe("the row's tiles", () => {
  const said = (days: TimeDays, over = {}) =>
    rowTiles(days, { ...span, ...over }).map((t) =>
      t.folded ? `(${t.folded})` : t.day.slice(8) + (t.month ? "m" : ""),
    );
  const used = { times: 1 };

  it("more than three empty past days are one tile; three are three; those to come never fold", () => {
    expect(said({ "2026-12-01": used, "2026-12-05": used, "2026-12-10": used })).toEqual(
      "01m 02 03 04 05 (4) 10m (5) 16 17 18 19 20".split(" "),
    );
  });
  it("a day planned and never ticked, and the day opened, are never folded away", () => {
    const days = { "2026-12-01": used, "2026-12-08": { planned: true } };
    expect(said(days)).toEqual("01m (6) 08m (7) 16 17 18 19 20".split(" "));
    expect(said(days, { open: "2026-12-14" })).toEqual(
      "01m (6) 08m (5) 14 15 16 17 18 19 20".split(" "),
    );
  });
  it("a count folds no day", () => {
    expect(
      said({ "2026-12-01": { count: { v: 8000, goal: 8000, unit: "passi" } } }),
    ).toHaveLength(20);
  });
});

it("a day says its state in words", () => {
  const say = (day: string, d?: TimeDay) => daySaid(day, d, TODAY);
  expect(say("2026-12-18", { planned: true })).toBe("venerdì 18 dicembre, previsto");
  expect(say("2026-12-09", { times: 2 })).toBe("mercoledì 9 dicembre, fatto 2 volte");
  expect(say(TODAY, { times: 1 })).toBe("mercoledì 16 dicembre, oggi, fatto");
  expect(say("2025-12-09")).toBe("martedì 9 dicembre 2025");
  expect(
    say("2026-12-05", {
      count: { v: 8100, goal: 8000, unit: "passi" },
      said: "8.100 passi",
    }),
  ).toBe("sabato 5 dicembre, 8.100 passi");
});

it("what comes back signs its weekday in the month's head, and says so", () => {
  const signed = draw(() =>
    Time({
      days: {},
      from: TODAY,
      to: TODAY,
      today: TODAY,
      startLevel: 1,
      repeats: [2],
      children: () => null,
    }),
  );
  const drawn = all(signed);
  expect(drawn.filter((e) => e.props["className"] === "h again")).toHaveLength(1);
  expect(drawn.filter((e) => e.props["said"] === "Si ripete")).toHaveLength(1);
});

type Props = Record<string, unknown>;
type El = { type: unknown; props: Props };
/** Every element drawn, the kit's own pieces in it drawn too. */
function all(tree: unknown): El[] {
  if (Array.isArray(tree)) return tree.flatMap(all);
  const e = tree as El | null;
  if (!e?.props) return [];
  const own = [MoreKey, MonthGrid, Months, MonthTile, Swipe].includes(e.type as never);
  return own
    ? [e, ...all((e.type as (p: Props) => unknown)(e.props))]
    : [e, ...all(e.props["children"])];
}

/** The piece on the page, its touches and all it calls. */
function piece(day: string, d: TimeDay | undefined, startLevel: 0 | 1 = 0) {
  const calls: string[] = [];
  const told =
    (name: string) =>
    (...a: unknown[]) =>
      void calls.push([name, ...a].join(" "));
  const see = () =>
    all(
      draw(() =>
        Time({
          // a use near by: the empty days after it are too few to fold
          days: { "2026-12-12": { times: 1 }, ...(d ? { [day]: d } : {}) },
          from: "2026-12-05",
          to: "2026-12-23",
          today: TODAY,
          before: 10,
          after: 7,
          startLevel,
          onDay: told("onDay"),
          onMore: told("onMore"),
          onLevel: told("onLevel"),
          onMonth: told("onMonth"),
          children: (x) => <p>{"content " + x}</p>,
        }),
      ),
    );
  // drawn again until it stands still: its effects, then what they set
  const now = () => (see(), see());
  const one = (is: (p: Props, e: El) => unknown) => {
    const e = now().find((x) => is(x.props, x));
    if (!e) throw new Error("not drawn");
    return e.props as Record<string, (e: unknown) => void>;
  };
  const cell = (x = day) => one((p) => p["data-day"] === x && p["onClick"]);
  const at = (x: number) => ({ clientX: x, clientY: 0, pointerType: "touch", detail: 1 });
  const lands = (key: Record<string, (e: unknown) => void>) =>
    key["onPointerDown"]!(at(100));
  const move = (type: string, x = 100) =>
    page.dispatchEvent(
      Object.assign(new Event(type, { cancelable: true }), { clientX: x, clientY: 0 }),
    );
  const tap = (key: Record<string, (e: unknown) => void>) => {
    lands(key);
    move("pointerup");
    key["onClick"]!(at(100));
  };
  return {
    calls,
    now,
    one,
    cell,
    at,
    lands,
    move,
    tap,
    said: () => {
      now();
      return calls.splice(0);
    },
    opened: () => {
      const g = now().find((e) => e.props["className"] === "k-timeground");
      return g ? all(g).at(-1)!.props["children"] : null;
    },
    /** The key of the other level: the month's tile, then the lit month. */
    title: () =>
      one((p) => /^(k-monthtile|on)$/.test(String(p["className"])) && p["onClick"]),
    /** The months over the grid, as they read; one of them, as a key. */
    months: () =>
      now()
        .filter((e) => e.type === Months)
        .flatMap((e) => all(Months(e.props as Parameters<typeof Months>[0])))
        .filter((e) => e.type === "button")
        .map((e) => [e.props["children"], e.props["aria-label"]]),
    month: (name: string) => one((p) => p["aria-label"] === name && p["onClick"]),
    more: () => one((p) => p["className"] === "k-chip k-hchip k-listnext"),
  };
}

/** A day of each state of days.tsv; the two that are not one thing's are named. */
const STATES: Record<string, [string, TimeDay | undefined] | "Oggi" | "no day"> = {
  "past, done": ["2026-12-15", { times: 1 }],
  "past, empty": ["2026-12-15", undefined],
  "past, planned and never ticked": ["2026-12-14", { planned: true }],
  "day not closed (everything's calendar)": "Oggi",
  "today, nothing": [TODAY, undefined],
  "today, planned": [TODAY, { planned: true }],
  "today, its session running": [TODAY, { planned: true }],
  "today, only a repeat fills it: Oggi not opened yet": [TODAY, { planned: true }],
  "today, done": [TODAY, { times: 1 }],
  "coming, empty": ["2026-12-19", undefined],
  "coming, planned by hand": ["2026-12-18", { planned: true }],
  "coming, only a repeat fills it": ["2026-12-18", { planned: true }],
  "coming, planned by hand and also repeated": ["2026-12-18", { planned: true }],
  "coming, the repeat taken off that day": ["2026-12-18", undefined],
  "two uses or more on one day": ["2026-12-15", { times: 2 }],
  "no day: a blank cell, a weekday's letter": "no day",
};
const folder = ["", "archive/"]
  .map((d) => `../../../docs/spec/changes/${d}2026-12-26-front-map/days.tsv`)
  .map((f) => path.resolve(import.meta.dirname, f))
  .find((f) => fs.existsSync(f))!;
const ROWS = fs
  .readFileSync(folder, "utf8")
  .trim()
  .split("\n")
  .slice(1)
  .map((l) => l.split("\t"));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", page);
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
});
afterEach(() => {
  leave();
  holdReset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("days.tsv: looking never writes", () => {
  it("every state of the table has its day here", () => {
    expect([...new Set(ROWS.map((r) => r[0]))]).toEqual(Object.keys(STATES));
    expect(ROWS).toHaveLength(16 * 7);
  });

  for (const [state, , touch] of ROWS) {
    const s = STATES[state!];
    // Oggi's own week and month: `DateNav`
    if (!s || s === "Oggi") continue;
    if (s === "no day") {
      if (touch !== "tap" && touch !== "hold") continue;
      it(`${state} · ${touch}`, () => {
        const blank = piece(TODAY, undefined, 1)
          .now()
          .filter((e) => /^(h|c out)$/.test(String(e.props["className"])));
        expect(blank).toHaveLength(8);
        for (const e of blank)
          expect(Object.keys(e.props).filter((k) => k.startsWith("on"))).toEqual([]);
      });
      continue;
    }
    const [day, d] = s;
    for (const level of [0, 1] as const)
      it(`${state} · ${touch} · ${level ? "month" : "row"}`, () => {
        const p = piece(day, d, level);
        if (touch !== "tap" && touch !== "hold") {
          p.tap(p.cell());
          expect(p.said()).toEqual(["onDay " + day]);
        }
        switch (touch) {
          case "tap": {
            const [other] = ["2026-12-13", "2026-12-20"].filter((x) => x !== day);
            p.tap(p.cell());
            expect([p.said(), p.opened()]).toEqual([["onDay " + day], "content " + day]);
            if (level) {
              p.tap(p.cell(other));
              expect([p.said(), p.opened()]).toEqual([
                ["onDay " + other],
                "content " + other,
              ]);
              p.tap(p.cell());
              p.said();
            }
            p.tap(p.cell());
            expect([p.said(), p.opened()]).toEqual([["onDay "], null]);
            break;
          }
          case "hold": {
            p.lands(p.cell());
            vi.advanceTimersByTime(HOLD_MS + 250);
            const menu = new Event("contextmenu", { cancelable: true });
            page.dispatchEvent(menu);
            expect([menu.defaultPrevented, p.said()]).toEqual([true, []]);
            p.move("pointerup");
            // a click that still came is nobody's
            const click = new Event("click", { cancelable: true });
            page.dispatchEvent(click);
            expect([click.defaultPrevented, p.said()]).toEqual([true, ["onDay " + day]]);
            break;
          }
          case "swipe": {
            const cell = p.cell();
            p.lands(cell);
            p.move("pointermove", 20);
            p.move(level ? "pointerup" : "pointercancel", 20);
            cell["onClick"]!(p.at(20));
            expect(p.said()).toEqual([]);
            if (level) {
              const grid = p.one((x) => x["className"] === "k-swipe");
              grid["onPointerDown"]!({ clientX: 200, clientY: 0 });
              grid["onPointerUp"]!({ clientX: 100, clientY: 4 });
              expect(p.said()).toEqual(["onMonth 2027-01-01"]);
            }
            expect(p.opened()).toBe("content " + day);
            break;
          }
          case "+N":
            if (level) expect(() => p.more()).toThrow("not drawn");
            else {
              p.tap(p.more());
              expect(p.said()).toEqual(["onMore before"]);
            }
            expect(p.opened()).toBe("content " + day);
            break;
          case "title":
            p.tap(p.title());
            expect(p.said()).toEqual(
              level ? ["onLevel 0"] : ["onMonth 2026-12-01", "onLevel 1"],
            );
            expect(p.opened()).toBe("content " + day);
            expect(p.cell()["aria-expanded"]).toBe(true);
            break;
          case "tap outside":
            for (const t of ["pointerdown", "mousedown", "pointerup", "click"]) p.move(t);
            vi.advanceTimersByTime(1000);
            expect([p.said(), p.opened()]).toEqual([[], "content " + day]);
            break;
          case "back": {
            const esc = () =>
              page.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
            esc();
            expect([p.said(), p.opened()]).toEqual([["onDay "], null]);
            esc();
            expect(p.said()).toEqual(level ? ["onLevel 0"] : []);
            esc();
            expect(p.said()).toEqual([]);
            break;
          }
          default:
            throw new Error("a touch of the table not tried: " + touch);
        }
      });
  }
});

describe("back, by the browser's own watcher", () => {
  it("the phone's back shuts the day; an Esc typed in a field is the field's", () => {
    const live: { onclose: (() => void) | null }[] = [];
    vi.stubGlobal(
      "CloseWatcher",
      class {
        onclose: (() => void) | null = null;
        constructor() {
          live.push(this);
        }
        destroy() {}
      },
    );
    const p = piece(TODAY, undefined);
    p.tap(p.cell());
    p.said();
    // the field's Esc: heard by the page, then by the watcher
    const esc = Object.assign(new Event("keydown", { cancelable: true }), {
      key: "Escape",
    });
    esc.preventDefault();
    page.dispatchEvent(esc);
    live.at(-1)!.onclose!();
    expect([p.said(), p.opened()]).toEqual([[], "content " + TODAY]);
    vi.runAllTimers();
    live.at(-1)!.onclose!();
    expect([p.said(), p.opened()]).toEqual([["onDay "], null]);
  });
});

it("no more at an end: no «+N» there", () => {
  const html = (before: number, after: number) =>
    all(
      draw(() =>
        Time({
          ...{ days: {}, from: TODAY, to: TODAY, today: TODAY, before, after },
          onMore: () => {},
          children: () => null,
        }),
      ),
    ).filter((e) => e.type === MoreKey).length;
  expect([html(0, 0), html(3, 0), html(3, 4)]).toEqual([0, 1, 2]);
});

describe("the months over the grid (W-219 (7))", () => {
  it("two before, two after; one tapped comes in view, the lit one goes back to the row", () => {
    const p = piece(TODAY, undefined, 1);
    expect(p.months()).toEqual([
      ["ott", "ottobre"],
      ["nov", "novembre"],
      ["dicembre", "dicembre. Tocca per tornare alla riga"],
      ["gen", "gennaio 2027"],
      ["feb", "febbraio 2027"],
    ]);
    p.tap(p.month("febbraio 2027"));
    expect(p.said()).toEqual(["onMonth 2027-02-01"]);
    expect(p.months()[2]![0]).toBe("febbraio 2027");
    p.tap(p.title());
    expect(p.said()).toEqual(["onLevel 0"]);
  });
  it("the day opened is said by its own month's tile while another is in view", () => {
    const p = piece(TODAY, { times: 1 }, 1);
    p.tap(p.cell());
    p.tap(p.month("novembre"));
    expect(p.months()).toContainEqual(["16 dic", "dicembre, mercoledì 16"]);
    expect(p.opened()).toBe("content " + TODAY);
  });
  it("in the row the month is a tile before the days, its whole name said", () => {
    const p = piece(TODAY, undefined);
    expect(p.title()["aria-label"]).toBe("dicembre. Tocca per aprire il mese");
  });
});

describe("the keyboard", () => {
  it("in the month an arrow past its end brings the next one, and never the page's own day", () => {
    const p = piece("2026-12-31", undefined, 1);
    const stopPropagation = vi.fn();
    const key = p.cell();
    const target = { closest: () => ({ dataset: { day: "2026-12-31" } }) };
    const grid = p.one((x) => x["onKeyDown"]);
    expect(key["tabIndex"]).toBe(-1);
    grid["onKeyDown"]!({
      ...{ key: "ArrowRight", target, stopPropagation, preventDefault: () => {} },
    });
    expect(p.said()).toEqual(["onMonth 2027-01-01"]);
    expect(stopPropagation).toHaveBeenCalledOnce();
  });
});
