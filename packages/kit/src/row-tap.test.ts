// The day's rows, the clock and «Ripeti» say their signs where they are touched (PAT-115, W-267):
// the tap still does what it did. No DOM in node: the small React.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { El } from "./test-react";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));

beforeEach(async () => {
  vi.resetModules();
  await import("react");
  vi.stubGlobal("window", small.it!.page);
  const page = { querySelector: () => null, documentElement: { style: {} } };
  vi.stubGlobal("document", Object.assign(new EventTarget(), page));
  // no stylesheet: what shuts shuts at once (`leaveMs`)
  // what follows a tile as it shuts turns at the browser’s pace: nothing turns here
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  await (await import("./inside-late")).loadInside();
});
afterEach(() => {
  small.it!.leave();
  vi.unstubAllGlobals();
});

/** What a ref is given: a bar 1440 px wide, at the page's left. */
const element = () => ({
  contains: () => false,
  matches: () => false,
  querySelector: () => null,
  closest: () => null,
  getBoundingClientRect: () => ({ left: 0, width: 1440 }),
});

type Draw = (h: typeof import("react").createElement) => unknown;
/** A piece on the page, its state its own. */
async function onPage(piece: Draw) {
  const { createElement } = await import("react");
  const { InfoTile } = await import("./InfoTile");
  const page = small.it!.onPage(() => piece(createElement));
  const all = () => {
    const drawn = page.draw();
    for (const { props } of drawn) {
      const ref = props["ref"] as { current: unknown } | undefined;
      if (ref) ref.current ??= element();
    }
    return drawn;
  };
  const find = (name: string): El =>
    all().find(
      (e) =>
        typeof e.type === "string" &&
        (e.props["aria-label"] === name ||
          String(e.props["className"]).split(" ").includes(name)),
    )!;
  const call = (name: string, on: string, e: object = {}) =>
    (find(name).props[on] as (e: unknown) => void)({
      ...{ currentTarget: {}, target: { closest: () => null }, isPrimary: true },
      ...{ nativeEvent: {}, pointerId: 1, clientX: 0, clientY: 0, ...e },
    });
  return {
    all,
    find,
    call,
    tap: (name: string) => call(name, "onClick"),
    open: (name: string) => find(name).props["aria-expanded"],
    /** The sentences that stand on the page. */
    said: () =>
      all()
        .filter((e) => e.type === InfoTile)
        .map((e) => (e.props["title"] + ": " + e.props["text"]).replace(/\u00a0/g, " ")),
  };
}

describe("a tile with no tap of its own grows, once, and shuts", () => {
  it("the line of now", async () => {
    const { OnRail } = await import("./OnRail");
    const p = await onPage((h) => h(OnRail, { as: "now", label: "14:32" }));
    expect([p.said(), p.open("k-now")]).toEqual([[], false]);
    p.tap("k-now");
    expect(p.said()).toHaveLength(1);
    expect(p.said()[0]).toContain("Adesso, 14:32");
    expect(p.open("k-now")).toBe(true);
    p.tap("k-now");
    expect([p.said(), p.open("k-now")]).toEqual([[], false]);
  });
  it("hours with nothing: the dashed bar says them, the key beside it only adds", async () => {
    const { EmptyTime } = await import("./DayPart");
    const onOpen = vi.fn();
    const p = await onPage((h) =>
      h(EmptyTime, { label: "2 h 08 senza niente", what: "+ Pranzo", onOpen }),
    );
    p.tap("Pranzo: 2 h 08 senza niente");
    expect([p.said(), onOpen.mock.calls.length]).toEqual([[], 1]);
    p.tap("k-gapsay");
    expect(p.said()).toEqual(["2 h 08 senza niente: tocca «Pranzo» per aggiungere qui."]);
    p.tap("k-gapsay");
    expect([p.said(), onOpen.mock.calls.length]).toEqual([[], 1]);
  });
  it("an hour only read", async () => {
    const { HourTile } = await import("./HourTile");
    const p = await onPage((h) =>
      h(HourTile, { state: "planned", label: "x", children: "08:00" }),
    );
    p.tap("k-timehour");
    expect(p.said()).toEqual(["Previsto: alle 08:00, non ancora segnato."]);
    expect(p.open("k-timehour")).toBe(true);
    p.tap("k-timehour");
    expect(p.said()).toEqual([]);
  });
});

describe("a tap that opens something says it there", () => {
  it("a box opened by its sign; opened elsewhere it says none, a done one has none", async () => {
    const { ThingBox } = await import("./ThingBox");
    const box = (over: object) =>
      onPage((h) =>
        h(ThingBox, {
          entry: { fam: "food", title: "Cena", time: "20:30", ...over },
          doors: [],
        }),
      );
    /** The finger on the box's icon tile, where its sign is, or on its name; then the head opens. */
    const touch = (b: Awaited<ReturnType<typeof box>>, clientX: number) => {
      const lead = { left: 10, right: 50, top: 10, bottom: 50 };
      const on = { querySelector: () => ({ getBoundingClientRect: () => lead }) };
      b.call("k-box", "onClickCapture", { currentTarget: on, clientX, clientY: 30 });
      b.tap("k-head");
    };
    const p = await box({ planned: true, late: true });
    expect([p.said(), p.open("k-head")]).toEqual([[], "false"]);
    touch(p, 30);
    expect(p.open("k-head")).toBe("true");
    expect(p.said()).toEqual(["Previsto: alle 20:30, l’ora è passata e non è segnato."]);
    // one still to come has its hour beside it, whose clock says it: no words that always stand
    const ahead = await box({ planned: true });
    touch(ahead, 30);
    expect([ahead.open("k-head"), ahead.said()]).toEqual(["true", []]);
    const done = await box({});
    touch(done, 30);
    expect([done.open("k-head"), done.said()]).toEqual(["true", []]);
    const star = await box({ mark: "fav", markLabel: "preferito" });
    touch(star, 30);
    expect(star.said()).toEqual([expect.stringContaining("Preferito: ")]);
    // opened by its name it holds no words of its sign: none that always stand
    star.tap("k-head");
    touch(star, 200);
    expect([star.open("k-head"), star.said()]).toEqual(["true", []]);
    const away = await box({ mark: "away", markLabel: "disusato" });
    touch(away, 30);
    expect(away.said()).toEqual([]);
  });
  it("a folded part: opened by the tap it counts its planned; open from the start it says none", async () => {
    const { DayPart } = await import("./DayPart");
    const day = { open: false };
    const icon = (planned: boolean) => ({ fam: "food", planned });
    const p = await onPage((h) =>
      h(DayPart, {
        ...{ name: "Sera", when: "dalle 18:30", summary: "3 voci", open: day.open },
        icons: day.open ? [] : [icon(true), icon(false), icon(true)],
        onToggle: () => void (day.open = !day.open),
      }),
    );
    p.tap("k-part");
    expect([day.open, p.said()]).toEqual([
      true,
      ["2 previste su 3: non ancora segnate."],
    ]);
    p.tap("k-part");
    expect([day.open, p.said()]).toEqual([false, []]);
    day.open = true;
    expect(p.said()).toEqual([]);
  });
  it("an hour that is a key: said while its clock is open", async () => {
    const { HourTile } = await import("./HourTile");
    const at = { open: false };
    const p = await onPage((h) =>
      h(HourTile, {
        ...{ state: "running", label: "x", children: "18:05", open: at.open },
        onPress: () => void (at.open = !at.open),
      }),
    );
    p.tap("k-timehour");
    expect([at.open, p.said()]).toEqual([true, ["In corso: dalle 18:05, non è finito."]]);
    p.tap("k-timehour");
    expect([at.open, p.said()]).toEqual([false, []]);
  });
  it("a variant not written: picked and said, said too where it is only shown", async () => {
    const { VariantRow } = await import("./VariantRow");
    for (const still of [false, true]) {
      const onPick = vi.fn();
      const p = await onPage((h) =>
        h(VariantRow, {
          items: [
            { key: "a", label: "Barilla" },
            { key: "b", label: "Coop", planned: true },
          ],
          ...{
            on: undefined,
            onPick,
            still,
            words: { row: "Marche", add: "", name: "" },
          },
        }),
      );
      p.tap("planned");
      expect(p.said()).toEqual([
        "Coop: una marca non ancora salvata, resta solo se confermi.",
      ]);
      expect([p.open("planned"), onPick.mock.calls.length]).toEqual([
        true,
        still ? 0 : 1,
      ]);
      p.tap("planned");
      expect([p.said(), p.open("planned")]).toEqual([[], false]);
    }
  });
});

describe("the clock's advised hours (Q-505 (A))", () => {
  async function clock(over: object = {}) {
    const { ClockPicker } = await import("./ClockPicker");
    const p = await onPage((h) =>
      h(ClockPicker, {
        ...{ value: "07:00", reveal: false, onSave: () => {}, onCancel: () => {} },
        ...{ advised: [{ from: 720, to: 840, sure: false }], ...over },
      }),
    );
    const send = (on: string, x: number) => p.call("k-clock-ruler", on, { clientX: x });
    return {
      p,
      at: () => p.find("k-clock-ruler").props["aria-valuetext"],
      tap: (x: number) => (send("onPointerDown", x), send("onPointerUp", x)),
      drag: (a: number, b: number) => (
        send("onPointerDown", a),
        send("onPointerMove", b),
        send("onPointerUp", b)
      ),
    };
  }
  it("a tap moves the time and says them; a drag only moves; the same place again shuts", async () => {
    const { p, at, tap, drag } = await clock();
    drag(420, 600);
    expect([at(), p.said()]).toEqual(["10:00", []]);
    tap(780);
    expect([at(), p.said()]).toEqual([
      "13:00",
      ["Ore consigliate: 12:00–14:00 a stima. 13:00 è dentro, a stima."],
    ]);
    tap(900);
    expect(p.said()).toEqual(["Ore consigliate: 12:00–14:00 a stima. 15:00 è fuori."]);
    tap(900);
    expect([at(), p.said()]).toEqual(["15:00", []]);
  });
  it("with none drawn a tap only moves; a planned one's clock says it is", async () => {
    const none = await clock({ advised: [] });
    none.tap(780);
    expect([none.at(), none.p.said()]).toEqual(["13:00", []]);
    const plan = await clock({ advised: [], planned: { late: true } });
    expect(plan.p.said()).toEqual(["Previsto: l’ora è passata e non è segnato."]);
  });
});

describe("«Ripeti»'s keys that only light (PL-44)", () => {
  it("each says what it now does, one at a time; tapped back it shuts", async () => {
    const { Repeat } = await import("./Repeat");
    const p = await onPage((h) =>
      h(Repeat, {
        ...{ days: [1], at: { minute: 490 }, hour: 490, repeats: true, differs: true },
        ...{ reveal: false, onSave: () => {}, onStop: () => {} },
      }),
    );
    const on = (k: string) => p.find(k).props["aria-pressed"];
    p.tap("Con le quantità di qui");
    expect([on("Con le quantità di qui"), p.said()]).toEqual([
      true,
      ["Con le quantità di qui: si ripete, da salvare con la spunta."],
    ]);
    p.tap("Mattina");
    expect([on("Mattina"), on("Con le quantità di qui"), p.said()]).toEqual([
      true,
      true,
      ["Mattina: si ripete al mattino, senza un’ora precisa, da salvare con la spunta."],
    ]);
    expect([p.open("Mattina"), p.open("Con le quantità di qui")]).toEqual([true, false]);
    p.tap("Mattina");
    expect([on("Mattina"), p.said()]).toEqual([false, []]);
  });
});

describe("the day's whole food (BD-46)", () => {
  async function day(said: unknown = null) {
    const { DayTotal } = await import("./DayTotal");
    const d = { said };
    const p = await onPage((h) =>
      h(DayTotal, {
        ...{ meals: [{ key: "a", kcal: 1600, moment: null }], said: d.said as never },
        onSay: (x: unknown) => void (d.said = x),
      }),
    );
    const send = (on: string, x: number) => p.call("k-daytotal-bar", on, { clientX: x });
    let now = 0;
    return {
      d,
      p,
      ends: () =>
        p
          .all()
          .filter((e) => e.props["role"] === "slider")
          .map((e) => e.props["aria-valuenow"]),
      tap: (x: number) => (
        send("onPointerDown", x),
        send("onPointerUp", x),
        send("onClick", x)
      ),
      drag: (a: number, b: number) => (
        send("onPointerDown", a),
        send("onPointerMove", b),
        send("onPointerUp", b),
        send("onClick", b)
      ),
      tick: () => p.call("k-repeat-key", "onClick", { timeStamp: (now += 1000) }),
    };
  }
  it("a tap still brings the end there and says it, the next keeps it with its number; a drag says nothing", async () => {
    const { p, ends, tap, drag } = await day();
    drag(288, 432);
    expect([ends(), p.said()]).toEqual([[1600, 2400], []]);
    tap(540);
    expect(ends()).toEqual([1600, 3000]);
    expect(p.said()).toEqual([
      "Detto a grandi linee 1.600–3.000 kcal: segnato 1.600. Da confermare con la spunta.",
    ]);
    tap(648);
    expect(p.said()).toHaveLength(1);
    expect(p.said()[0]).toContain("1.600–3.600 kcal");
    // on an end nothing moves: it shuts
    tap(648);
    expect([ends(), p.said()]).toEqual([[1600, 3600], []]);
  });
  it("its tick says it and what it changes; lit, a tap on the bar reads it; opened again it goes", async () => {
    const { d, p, tick } = await day();
    tick();
    expect([d.said, p.open("k-repeat-key")]).toEqual(["whole", true]);
    expect(p.said()).toEqual(["Segnato 1.600 kcal: è tutto quello che hai mangiato."]);
    tick();
    expect([d.said, p.said(), p.open("k-repeat-key")]).toEqual([null, [], false]);
    const range = await day({ low: 1800, high: 2400 });
    range.tap(100);
    expect(range.p.said()[0]).toContain("I conti della giornata usano il valore a metà.");
    expect(range.d.said).toEqual({ low: 1800, high: 2400 });
    range.tap(700);
    expect(range.p.said()).toEqual([]);
  });
});
