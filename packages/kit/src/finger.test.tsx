// The clock under a finger (VIS-86; the user, 24 Dec), «Ripeti»'s block (PL-44) and the day's whole
// food (BD-46): the real pieces drawn by a small React — state by its place, no effects — and their own handlers called.
import { afterEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => {
  let slots: { v: unknown }[] = [];
  let at = 0;
  const slot = (v: unknown) => (slots[at++] ??= { v });
  return {
    react: {
      useState: (init: unknown) => {
        const s = slot(typeof init === "function" ? init() : init);
        return [s.v, (v: unknown) => void (s.v = typeof v === "function" ? v(s.v) : v)];
      },
      useRef: (v: unknown) => slot({ current: v }).v,
      useEffect: () => {},
      useSyncExternalStore: (_: unknown, now: () => unknown) => now(),
    },
    draw: <T,>(f: () => T): T => ((at = 0), f()),
    leave: () => (slots = []),
  };
});
vi.mock("react", async (orig) => ({ ...(await orig<object>()), ...fake.react }));

const said = vi.hoisted(() => [] as string[]);
vi.mock("./Toast", () => ({
  // the page's word, never the clock's own toast: that one goes with the clock
  sayPage: (t: string) => void said.push(t),
  useToast: () => ({ say: () => {}, toast: null }),
}));

import { ClockPicker } from "./ClockPicker";
import {
  DayTotal,
  dayTotalMarks,
  dayTotalTop,
  type DayPulled,
  type DaySaid,
} from "./DayTotal";
import { SwipeRow } from "./SwipeRow";
import { dragShift, nearOwn, type Drag } from "./swipe-axis";
import { Repeat, type RepeatAt, type RepeatDraft } from "./Repeat";

afterEach(() => fake.leave());

type Props = Record<string, unknown>;
/** One of its handlers called. */
const call = (p: Props, on: string, e?: unknown) => (p[on] as (e?: unknown) => void)(e);
/** The props of every element of a drawn tree. */
function all(tree: unknown): Props[] {
  if (Array.isArray(tree)) return tree.flatMap(all);
  const p = (tree as { props?: Props } | null)?.props;
  return p ? [p, ...all(p["children"])] : [];
}

describe("VIS-86: a finger on the clock", () => {
  /** A ruler 240 px wide from x 0 (6 minutes a px), at 12:00 (x 120). */
  function clock() {
    const moves: string[] = [];
    const see = () =>
      all(fake.draw(() => ClockPicker({ value: "12:00", onMove: (t) => moves.push(t) })));
    const ruler = () => see().find((p) => p["role"] === "slider")!;
    (ruler()["ref"] as { current: unknown }).current = {
      getBoundingClientRect: () => ({ left: 0, width: 240 }),
    };
    const send = (on: string, x: number, y: number, over: object = {}) =>
      call(ruler(), on, {
        ...{ clientX: x, clientY: y, isPrimary: true, pointerId: 1 },
        target: { closest: () => null },
        currentTarget: {},
        ...over,
      });
    return { see, send, moves, at: () => ruler()["aria-valuetext"] as string };
  }
  const drag = (c: ReturnType<typeof clock>, points: [number, number][]) => {
    c.send("onPointerDown", ...points[0]!);
    for (const p of points.slice(1)) c.send("onPointerMove", ...p);
  };

  it("up or down never moves the time: not as it lands, not on the way, not lifted or taken", () => {
    for (const end of ["onPointerUp", "onPointerCancel"]) {
      for (const way of [-1, 1]) {
        const c = clock();
        drag(c, [
          [30, 50],
          [31, 50 + 6 * way],
          [33, 50 + 40 * way],
          [90, 50 + 120 * way],
        ]);
        c.send(end, 90, 50 + 120 * way);
        expect([c.at(), c.moves]).toEqual(["12:00", []]);
        fake.leave();
      }
    }
  });

  it("a crooked start the page then takes gives the time back", () => {
    const c = clock();
    drag(c, [
      [30, 50],
      [36, 53],
    ]);
    expect(c.at()).toBe("03:35");
    c.send("onPointerCancel", 36, 70);
    expect([c.at(), c.moves.at(-1)]).toEqual(["12:00", "12:00"]);
  });

  it("sideways the time follows at once, from the ruler and from the time, and stays there", () => {
    for (const onTime of [false, true]) {
      const c = clock();
      c.send("onPointerDown", 120, 50, { target: { closest: () => onTime || null } });
      expect(c.at()).toBe("12:00");
      c.send("onPointerMove", 150, 52);
      expect(c.at()).toBe("15:00");
      c.send("onPointerMove", 60, 90);
      c.send("onPointerUp", 60, 90);
      expect([c.at(), c.moves]).toEqual(["06:00", ["15:00", "06:00"]]);
      fake.leave();
    }
  });

  it("a tap jumps there; on the time it types; a second finger is nobody's", () => {
    const c = clock();
    drag(c, [
      [30, 50],
      [31, 52],
    ]);
    c.send("onPointerMove", 200, 50, { isPrimary: false });
    c.send("onPointerUp", 200, 50, { isPrimary: false });
    c.send("onPointerUp", 30, 50);
    expect(c.at()).toBe("03:00");
    c.send("onPointerDown", 30, 50, { target: { closest: () => ({}) } });
    c.send("onPointerUp", 30, 50);
    expect(c.see().some((p) => p["inputMode"] === "numeric")).toBe(true);
    expect(c.at()).toBe("03:00");
  });

  it("keeps its fingers and its arrows from the row and the page under it", () => {
    const c = clock();
    const root = c.see()[0]!;
    expect(root).toHaveProperty("data-own-swipe");
    const stopPropagation = vi.fn();
    call(root, "onPointerDown", { stopPropagation });
    const ruler = c.see().find((p) => p["role"] === "slider")!;
    call(ruler, "onKeyDown", {
      key: "ArrowRight",
      preventDefault: () => {},
      stopPropagation,
    });
    expect(stopPropagation).toHaveBeenCalledTimes(2);
    expect(c.at()).toBe("12:05");
  });

  it("dragged past its right end it is the day's last step, never its start again", () => {
    const c = clock();
    drag(c, [
      [120, 50],
      [200, 50],
      [240, 50],
      [400, 50],
    ]);
    expect(c.at()).toBe("23:55");
    c.send("onPointerMove", -30, 50);
    expect(c.at()).toBe("00:00");
  });

  it("typed, no time: the field stays, refused, till it is right; left so, the old one and why", () => {
    const c = clock();
    const field = () => c.see().find((p) => p["inputMode"] === "numeric");
    const select = vi.fn();
    const type = () => {
      c.send("onPointerDown", 120, 50, { target: { closest: () => ({}) } });
      c.send("onPointerUp", 120, 50);
    };
    const key = (k: string, value: string) =>
      call(field()!, "onKeyDown", { key: k, currentTarget: { value, select } });
    type();
    expect(field()!["aria-invalid"]).toBeUndefined();
    key("Enter", "2575");
    expect([field()!["aria-invalid"], c.at(), c.moves]).toEqual([true, "12:00", []]);
    expect(select).toHaveBeenCalledOnce();
    call(field()!, "onChange");
    expect(field()!["aria-invalid"]).toBeUndefined();
    key("Enter", "715");
    expect([field(), c.at(), said]).toEqual([undefined, "07:15", []]);
    type();
    call(field()!, "onBlur", { currentTarget: { value: "99" } });
    expect([field(), c.at(), said.splice(0)]).toEqual([
      undefined,
      "07:15",
      ["Scrivi un’ora, come 8:30"],
    ]);
    type();
    key("Enter", "x");
    key("Escape", "x");
    expect([field(), c.at(), said]).toEqual([undefined, "07:15", []]);
  });

  it("where its place saves it draws no key", () => {
    expect(
      clock()
        .see()
        .some((p) => p["className"] === "k-clock-acts"),
    ).toBe(false);
  });
});

describe("a row that slides, with such a piece in it", () => {
  it("a finger landing level with the piece, beside it too, never starts the row; above and below it does", () => {
    const down = vi.fn();
    const finger = { down, move: () => {}, up: () => {}, drag: { current: null } };
    const row = SwipeRow({
      ref: { current: null },
      ...{ by: 0, under: { right: undefined, left: "Elimina" }, finger, children: null },
    }).props as Props;
    const box = { left: 40, right: 340, top: 200, bottom: 276 };
    vi.stubGlobal("document", {
      querySelectorAll: () => [{ getBoundingClientRect: () => box }],
    });
    // the clock need not be in the row
    const currentTarget = { querySelectorAll: () => [] };
    const at = (clientX: number, clientY: number) =>
      call(row, "onPointerDown", { currentTarget, clientX, clientY });
    for (const y of [188, 199, 240, 277, 288]) at(180, y);
    for (const x of [28, 39, 341, 352]) at(x, 240);
    expect(down).not.toHaveBeenCalled();
    for (const y of [150, 187, 289]) at(180, y);
    for (const x of [27, 353]) at(x, 240);
    expect(down).toHaveBeenCalledTimes(5);
    vi.unstubAllGlobals();
  });
});

describe("a finger on a row of tiles in an entry (W-219 (8))", () => {
  it("with more to show it is the row's from the start, and the entry's with none, or by a mouse", () => {
    vi.stubGlobal("document", { querySelectorAll: () => [] });
    vi.stubGlobal("getComputedStyle", (e: { ox?: string }) => ({
      overflowX: e.ox ?? "visible",
    }));
    const down = vi.fn();
    const row = SwipeRow({
      ref: { current: null },
      ...{ by: 0, under: { right: undefined, left: "Elimina" }, children: null },
      finger: { down, move: () => {}, up: () => {}, drag: { current: null } },
    }).props as Props;
    // the page round it slides as well: that is not a row in it
    const page = { ox: "auto", scrollWidth: 900, clientWidth: 360, parentElement: null };
    const entry = { parentElement: page };
    const on = (scrollWidth: number, pointerType: string) =>
      call(row, "onPointerDown", {
        ...{ clientX: 180, clientY: 50, pointerType, currentTarget: entry },
        target: {
          parentElement: {
            ox: "auto",
            scrollWidth,
            clientWidth: 300,
            parentElement: entry,
          },
        },
      });
    on(500, "touch");
    expect(down).not.toHaveBeenCalled();
    on(300, "touch");
    on(500, "mouse");
    expect(down).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });
});

describe("a finger taken away in the middle of its slide (W-219 (8))", () => {
  it("lifted it takes the row out; taken by a row in it or by the phone's «back», it does nothing", () => {
    vi.stubGlobal("document", { querySelectorAll: () => [] });
    const out = vi.fn();
    let d: Drag | null = null;
    const row = SwipeRow({
      ref: { current: null },
      ...{ by: 0, under: { right: undefined, left: "Elimina" }, children: null },
      // as an entry's
      finger: {
        down: (e) => void (d = { x: e.clientX, y: e.clientY, axis: null }),
        move: (e) => void dragShift(d, e),
        up: () => {
          if ((d?.dx ?? 0) < -100) out();
          d = null;
        },
        drag: { current: d },
      },
    }).props as Props;
    const at = (on: string, clientX: number) =>
      call(row, on, {
        ...{ clientX, clientY: 50, pointerId: 1 },
        currentTarget: { setPointerCapture: () => {} },
      });
    for (const [end, times] of [
      ["onPointerCancel", 0],
      ["onPointerUp", 1],
    ] as const) {
      at("onPointerDown", 300);
      at("onPointerMove", 140);
      at(end, 140);
      expect(out, end).toHaveBeenCalledTimes(times);
    }
    vi.unstubAllGlobals();
  });
});

describe("a finger on what stands over the page (W-219 (8))", () => {
  it("is not near a piece under it, only near one of its own", () => {
    const piece = {
      getBoundingClientRect: () => ({ left: 40, right: 340, top: 600, bottom: 676 }),
    };
    vi.stubGlobal("document", { querySelectorAll: () => [piece] });
    const dock = (holds: boolean) => ({ contains: () => holds }) as unknown as Element;
    expect(nearOwn(180, 640)).toBe(true);
    expect(nearOwn(180, 640, dock(false))).toBe(false);
    expect(nearOwn(180, 640, dock(true))).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe("PAT-13: a clock's ✓", () => {
  it("is not pressed by a drag begun beside it that lifts over it", () => {
    const save = vi.fn();
    const see = () =>
      all(
        fake.draw(() =>
          ClockPicker({ value: "12:00", onSave: save, onCancel: () => {} }),
        ),
      );
    const key = () => see().find((p) => String(p["className"]).includes("k-clock-save"))!;
    const down = () =>
      see()[0]!["onPointerDownCapture"] as ((e: object) => void) | undefined;
    down()?.({ pointerId: 3 });
    call(key(), "onClick", { nativeEvent: { pointerId: 3 } });
    expect(save).not.toHaveBeenCalled();
    down()?.({ pointerId: 4 });
    call(key(), "onPointerDown");
    call(key(), "onClick", { nativeEvent: { pointerId: 4 } });
    expect(save).toHaveBeenCalledExactlyOnceWith("12:00");
  });
});

describe("PL-44: «Ripeti»'s block", () => {
  function block(over: Partial<Parameters<typeof Repeat>[0]> = {}) {
    const saved: [number[], RepeatAt, boolean][] = [];
    const stopped = vi.fn();
    const see = () =>
      all(
        fake.draw(() =>
          Repeat({
            days: [1, 2, 3, 4, 5, 6, 7],
            at: { minute: 490 },
            hour: 490,
            repeats: false,
            onSave: (...a) => saved.push(a),
            onStop: stopped,
            ...over,
          }),
        ),
      );
    const key = (name: string) => see().find((p) => p["aria-label"] === name);
    const tick = () =>
      see().find((p) => /k-repeat-key tick/.test(String(p["className"])))!;
    const save = () => call(tick(), "onClick");
    return {
      save,
      see,
      key,
      tap: (name: string) => call(key(name)!, "onClick"),
      tick,
      saved,
      stopped,
    };
  }

  it("a drag begun beside its tick that lifts over it is no press of it; its own press is", () => {
    const b = block();
    const at = (id: number) => ({ nativeEvent: { pointerId: id } });
    const around = () =>
      b.see().find((p) => p["className"] === "k-repeat")!["onPointerDownCapture"] as
        ((e: object) => void) | undefined;
    around()?.({ pointerId: 7 });
    call(b.tick(), "onClick", at(7));
    expect(b.saved).toEqual([]);
    around()?.({ pointerId: 8 });
    call(b.tick(), "onPointerDown");
    call(b.tick(), "onClick", at(8));
    expect(b.saved).toHaveLength(1);
    // the keyboard's click is no finger's
    around()?.({ pointerId: 9 });
    call(b.tick(), "onClick", at(-1));
    expect(b.saved).toHaveLength(2);
  });

  it("new: its tick saves the days and the hour shown", () => {
    const b = block();
    expect(b.tick()["aria-pressed"]).toBe(false);
    b.tap("martedì");
    b.save();
    expect(b.saved).toEqual([[[1, 3, 4, 5, 6, 7], { minute: 490 }, false]]);
  });

  it("no day left: nothing to save", () => {
    const b = block({ days: [2] });
    b.tap("martedì");
    expect(b.tick()["disabled"]).toBe(true);
    b.tap("domenica");
    b.tap("lunedì");
    expect(b.tick()["disabled"]).toBe(false);
    b.save();
    expect(b.saved[0]![0]).toEqual([1, 7]);
  });

  it("a part in place of the hour, one lit at a time; tapped again the hour is back", () => {
    const b = block();
    b.tap("Sera");
    expect(b.key("A un’ora, 08:10")!["aria-pressed"]).toBe(false);
    b.save();
    b.tap("Sera");
    b.save();
    expect(b.saved.map((s) => s[1])).toEqual([{ part: "evening" }, { minute: 490 }]);
  });

  it("repeating: the tick is lit and stops it; a change is saved; changed back, it stops again", () => {
    const b = block({ repeats: true });
    expect(b.tick()["aria-pressed"]).toBe(true);
    b.save();
    expect([b.stopped.mock.calls.length, b.saved.length]).toEqual([1, 0]);
    b.tap("domenica");
    expect(b.tick()["aria-pressed"]).toBe(false);
    b.save();
    expect([b.stopped.mock.calls.length, b.saved.length]).toEqual([1, 1]);
    b.tap("domenica");
    expect(b.tick()["aria-pressed"]).toBe(true);
  });

  it("pressed with no hour in the clock's field, the tick neither stops nor saves", () => {
    const b = block({ repeats: true });
    const field = { value: "2575" as string };
    let there: typeof field | null = field;
    (b.see()[0]!["ref"] as { current: unknown }).current = { querySelector: () => there };
    const press = () => {
      call(b.tick(), "onPointerDown");
      b.save();
    };
    press();
    expect([b.stopped.mock.calls.length, b.saved.length]).toEqual([0, 0]);
    // the field left, the next press is the tick's own; so is one with an hour typed
    there = null;
    press();
    there = { value: "2110" };
    press();
    expect(b.stopped).toHaveBeenCalledTimes(2);
  });

  it("«con le quantità di qui» only where they differ, and it is a change", () => {
    expect(block({ repeats: true }).key("Con le quantità di qui")).toBeUndefined();
    fake.leave();
    const b = block({ repeats: true, differs: true });
    b.tap("Con le quantità di qui");
    b.save();
    expect(b.saved[0]![2]).toBe(true);
  });

  it("what is chosen and left is told to its place, and it opens on it", () => {
    const told: RepeatDraft[] = [];
    const b = block({ onDraft: (d) => told.push(d) });
    b.tap("martedì");
    b.tap("Sera");
    const left = told.at(-1)!;
    expect(left).toMatchObject({ days: [1, 3, 4, 5, 6, 7], at: { part: "evening" } });
    fake.leave();
    const again = block({ draft: () => left });
    expect(again.key("martedì")!["aria-pressed"]).toBe(false);
    again.save();
    expect(again.saved).toEqual([[[1, 3, 4, 5, 6, 7], { part: "evening" }, false]]);
  });

  it("while a save is on its way its tick waits", () => {
    expect(block({ saving: true }).tick()["disabled"]).toBe(true);
  });
});

describe("BD-46: the day's whole food on its bar", () => {
  /** A bar 800 px wide from x 0 (10 kcal a px), 1.640 logged. */
  function bar(from: DaySaid = null, kcal = 1640, draft?: DayPulled) {
    const day = { said: from, kcal, saving: false, fails: false };
    const told: DaySaid[] = [];
    const kept = { draft };
    const see = () =>
      all(
        fake.draw(() =>
          DayTotal({
            meals: [{ key: "a", kcal: day.kcal, moment: "lunch" }],
            said: day.said,
            saving: day.saving,
            draft: () => kept.draft,
            onDraft: (x) => void (kept.draft = x ?? undefined),
            onSay: (x) => {
              told.push(x);
              if (!day.fails) day.said = x;
            },
          }),
        ),
      );
    const of = (cls: string) =>
      see().find((p) => String(p["className"]).startsWith(cls))!;
    (of("k-daytotal-bar")["ref"] as { current: unknown }).current = {
      getBoundingClientRect: () => ({ left: 0, width: 800 }),
    };
    const send = (on: string, x: number, y = 50, isPrimary = true) =>
      call(of("k-daytotal-bar"), on, {
        ...{ clientX: x, clientY: y, isPrimary, pointerId: 1, currentTarget: {} },
      });
    const drag = (from: number, to: number) => {
      send("onPointerDown", from);
      send("onPointerMove", (from + to) / 2);
      send("onPointerMove", to);
      send("onPointerUp", to);
    };
    const ends = () =>
      see()
        .filter((p) => p["role"] === "slider")
        .map((p) => p["aria-valuenow"]);
    let now = 0;
    /** Its key tapped, `after` ms from the tap before. */
    const tick = (after = 1000, pointerId = 2) =>
      call(of("k-repeat-key"), "onClick", {
        timeStamp: (now += after),
        nativeEvent: { pointerId },
      });
    const name = () => of("k-repeat-key")["aria-label"];
    return { day, kept, told, see, of, send, drag, ends, tick, name };
  }

  it("untouched its tick says all logged; lit, it opens the day again", () => {
    const b = bar();
    expect([b.ends(), b.name()]).toEqual([
      [1640, 1640],
      "Chiudi la giornata: ho segnato tutto",
    ]);
    b.tick();
    expect(b.name()).toBe("Riapri la giornata");
    b.tick();
    expect(b.told).toEqual(["whole", null]);
  });

  it("pulled, the high end first, it says the range; opened to be changed its ends stay", () => {
    const b = bar();
    b.drag(164, 300);
    expect(b.ends()).toEqual([1640, 3000]);
    b.drag(170, 250);
    expect(b.ends()).toEqual([2400, 3000]);
    expect(b.name()).toBe("Segna circa 2.400–3.000 kcal");
    b.tick();
    b.tick();
    const said = { low: 2400, high: 3000 };
    expect([b.told, b.day.said, b.ends()]).toEqual([[said], said, [2400, 3000]]);
    expect(b.name()).toBe("Segna circa 2.400–3.000 kcal");
    // ticked unchanged it is lit again, nothing said
    b.tick();
    expect([b.told.length, b.name()]).toEqual([1, "Riapri la giornata"]);
    // changed, the new one is said over it; put back by «Annulla», the old one is lit
    b.tick();
    b.drag(300, 400);
    expect(b.day.said).toEqual(said);
    b.tick();
    b.see();
    expect(b.told[1]).toEqual({ low: 2400, high: 4000 });
    b.day.said = said;
    expect([b.name(), b.ends()]).toEqual(["Riapri la giornata", [2400, 3000]]);
  });

  it("opened and pulled back to the log it is «all logged»; one not saved stays open, as pulled", () => {
    const b = bar({ low: null, high: 3000 });
    b.tick();
    b.drag(300, 164);
    expect(b.name()).toBe("Chiudi la giornata: ho segnato tutto");
    b.tick();
    expect(b.told).toEqual(["whole"]);
    fake.leave();
    const c = bar({ low: null, high: 3000 });
    c.tick();
    c.drag(300, 500);
    c.day.fails = true;
    c.tick();
    expect([c.ends(), c.name()]).toEqual([[1640, 5000], "Segna circa 1.640–5.000 kcal"]);
  });

  it("a low end never pulled, or put back, is said as the log's, not as a number", () => {
    const b = bar(null, 9016);
    b.drag(601, 733);
    b.tick();
    expect(b.told).toEqual([{ low: null, high: 11_000 }]);
    b.day.kcal = 1640;
    expect(b.ends()[0]).toBe(1640);
    fake.leave();
    const c = bar();
    c.drag(164, 400);
    c.drag(170, 250);
    c.drag(250, 100);
    c.tick();
    expect(c.told).toEqual([{ low: null, high: 4000 }]);
  });

  it("what was pulled and not said is there again; on a range said, once it is opened", () => {
    const b = bar();
    b.drag(164, 400);
    fake.leave();
    const c = bar(null, 1640, b.kept.draft);
    expect([c.ends(), c.name()]).toEqual([[1640, 4000], "Segna circa 1.640–4.000 kcal"]);
    c.drag(400, 164);
    expect([c.kept.draft, c.ends()]).toEqual([undefined, [1640, 1640]]);
    fake.leave();
    const d = bar({ low: 2000, high: 3000 }, 1640, { low: null, high: 5000 });
    expect(d.ends()).toEqual([2000, 3000]);
    d.tick();
    expect(d.ends()).toEqual([1640, 5000]);
  });

  it("a press on an end holds it where it is; the number moves with the finger, never by the tap", () => {
    const b = bar({ low: 3000, high: 5000 });
    b.tick();
    for (const x of [289, 300, 311, 489, 500, 511]) {
      b.send("onPointerDown", x);
      b.send("onPointerMove", x + 3);
      b.send("onPointerUp", x);
      expect(b.ends()).toEqual([3000, 5000]);
    }
    b.send("onPointerDown", 530);
    b.send("onPointerUp", 530);
    expect(b.ends()).toEqual([3000, 5300]);
  });

  it("a pull that lifts over the tick is no press of it; the next tap there is", () => {
    const b = bar();
    b.drag(164, 400);
    // the browser's click there has the pull's own finger
    b.tick(1000, 1);
    expect(b.told).toEqual([]);
    call(b.of("k-repeat-key"), "onPointerDown");
    b.tick(1000, 1);
    expect(b.told).toEqual([{ low: null, high: 4000 }]);
  });

  it("while it saves the tick waits, and keeps the focus: it is never `disabled` (W-266)", () => {
    const b = bar();
    expect(b.of("k-repeat-key")["aria-disabled"]).toBe(false);
    b.day.saving = true;
    expect(b.of("k-repeat-key")).toMatchObject({ "aria-disabled": true });
    expect(b.of("k-repeat-key")).not.toHaveProperty("disabled");
    b.tick();
    expect(b.told).toEqual([]);
    b.day.saving = false;
    b.tick();
    expect(b.told).toEqual(["whole"]);
  });

  it("← → anywhere on it, its tick too, never turn the day; other keys go on (W-266)", () => {
    const b = bar();
    b.tick();
    const root = b.of("k-daytotal");
    const stopped = (key: string) => {
      const stopPropagation = vi.fn();
      call(root, "onKeyDown", { key, stopPropagation });
      return stopPropagation.mock.calls.length;
    };
    expect(["ArrowLeft", "ArrowRight", "z", "Escape"].map(stopped)).toEqual([1, 1, 0, 0]);
    expect(b.ends()).toEqual([1640, 1640]);
  });

  it("the ends never cross, nor go under the log or past the bar's end", () => {
    const b = bar();
    b.drag(164, 2000);
    expect(b.ends()).toEqual([1640, 8000]);
    b.drag(164, 400);
    b.drag(800, 100);
    expect(b.ends()).toEqual([4000, 4000]);
    // both at one place: the way the finger goes picks the end
    b.drag(400, 300);
    b.drag(300, 0);
    expect(b.ends()).toEqual([1640, 4000]);
  });

  it("a tap brings the nearest end there; a second finger is nobody's", () => {
    const b = bar();
    b.send("onPointerDown", 400);
    b.send("onPointerMove", 700, 50, false);
    b.send("onPointerUp", 700, 50, false);
    b.send("onPointerUp", 400);
    expect(b.ends()).toEqual([1640, 4000]);
    b.send("onPointerDown", 200);
    b.send("onPointerUp", 200);
    expect(b.ends()).toEqual([2000, 4000]);
  });

  it("up or down moves nothing, lifted or taken by the page; a crooked start goes back", () => {
    for (const end of ["onPointerUp", "onPointerCancel"]) {
      const b = bar();
      b.send("onPointerDown", 164);
      b.send("onPointerMove", 166, 70);
      b.send("onPointerMove", 260, 170);
      b.send(end, 260, 170);
      expect([b.ends(), b.name()]).toEqual([
        [1640, 1640],
        "Chiudi la giornata: ho segnato tutto",
      ]);
      fake.leave();
    }
    const b = bar();
    b.send("onPointerDown", 164);
    b.send("onPointerMove", 190, 55);
    expect(b.ends()).toEqual([1640, 1900]);
    b.send("onPointerCancel", 190, 90);
    expect(b.ends()).toEqual([1640, 1640]);
  });

  it("said, no finger moves it; the second tap of a double one is not an answer", () => {
    const b = bar({ low: 3000, high: 4000 });
    b.drag(300, 500);
    expect(b.ends()).toEqual([3000, 4000]);
    b.tick();
    b.tick(150);
    // opened, and not shut again
    expect([b.told, b.name()]).toEqual([[], "Segna circa 3.000–4.000 kcal"]);
  });

  it("food logged since moves the low end up, never lowers the high; untouched it follows", () => {
    const b = bar({ low: 2000, high: 3000 });
    b.day.kcal = 2500;
    expect(b.ends()).toEqual([2500, 3000]);
    b.day.kcal = 3300;
    expect(b.ends()).toEqual([3300, 3300]);
    // still a range said, never «all logged»
    expect(b.of("k-daytotal said")["className"]).toMatch(/ rough/);
    fake.leave();
    const c = bar();
    c.day.kcal = 1900;
    c.tick();
    expect([c.ends(), c.told]).toEqual([[1900, 1900], ["whole"]]);
  });

  it("there is always somewhere to pull, up to 20.000", () => {
    expect([0, 6900, 7200, 8400, 19_500, 23_000].map((x) => dayTotalTop(x))).toEqual([
      8000, 8000, 10_000, 10_000, 20_000, 23_000,
    ]);
    expect(dayTotalTop(1000, 9000)).toBe(10_000);
  });

  it("no number of the scale touches the next, nor the tick, whatever was eaten (W-266)", () => {
    expect([8000, 12_000, 20_000, 23_000].map(dayTotalMarks)).toEqual([
      [0, 2000, 4000, 6000],
      [0, 2000, 4000, 6000, 8000, 10_000],
      [0, 4000, 8000, 12_000, 16_000],
      [0, 8000, 16_000],
    ]);
    // measured at 320: the bar 208 px, the tile 8 more; a number by its digits
    const BAR = 208;
    const wide = (v: number) => (v < 1000 ? 6 : v < 10_000 ? 27 : v < 100_000 ? 33 : 39);
    const bad: number[] = [];
    for (let eaten = 0; eaten <= 150_000; eaten += 50) {
      const top = dayTotalTop(eaten);
      let end = wide(0);
      for (const v of dayTotalMarks(top).slice(1)) {
        const at = (v / top) * BAR;
        if (at - wide(v) / 2 - end < 4) bad.push(eaten);
        end = at + wide(v) / 2;
      }
      if (end > BAR + 8) bad.push(eaten);
    }
    expect(bad).toEqual([]);
  });

  it("keeps its fingers and its arrows from the row and the page under it", () => {
    const b = bar();
    const stopPropagation = vi.fn();
    const root = b.of("k-daytotal");
    expect(root).toHaveProperty("data-own-swipe");
    call(root, "onPointerDown", { stopPropagation });
    const key = (name: string) =>
      call(b.of("k-daytotal-end high"), "onKeyDown", {
        ...{ key: name, stopPropagation, preventDefault: () => {} },
      });
    key("ArrowRight");
    key("PageUp");
    expect([b.ends(), stopPropagation.mock.calls.length]).toEqual([[1640, 2200], 3]);
    key("End");
    expect(b.ends()).toEqual([1640, 8000]);
    key("Home");
    key("a");
    expect([b.ends(), stopPropagation.mock.calls.length]).toEqual([[1640, 1640], 5]);
  });
});
