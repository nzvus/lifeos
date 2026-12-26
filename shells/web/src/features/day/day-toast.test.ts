// The day's toast (W-280): each save of the day refused, and each one whose answer never came, says
// which of the two it was, on the day on screen when it comes, turned meanwhile or not. `DayView` itself, drawn by a small React: state by its place and by its
// day, an effect run once drawn and its end run when the day goes.
import { afterEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => {
  type Slot = { v: unknown; deps?: unknown[]; end?: unknown };
  type Screen = { slots: Slot[]; after: (() => void)[] };
  const fresh = (): Screen => ({ slots: [], after: [] });
  let on = fresh();
  let at = 0;
  const slot = (init: () => unknown) => (on.slots[at++] ??= { v: init() });
  const useState = (init: unknown) => {
    const s = slot(() => (typeof init === "function" ? init() : init));
    const set = (n: unknown) =>
      void (s.v = typeof n === "function" ? (n as (v: unknown) => unknown)(s.v) : n);
    return [s.v, set];
  };
  const useEffect = (run: () => unknown, deps?: unknown[]) => {
    const s = slot(() => null);
    const same = deps && s.deps?.every((d, i) => Object.is(d, deps[i]));
    if (same) return;
    if (deps) s.deps = deps;
    on.after.push(() => {
      if (typeof s.end === "function") s.end();
      s.end = run();
    });
  };
  return {
    react: {
      useState,
      useRef: (v: unknown) => slot(() => ({ current: v })).v,
      useCallback: (f: unknown, deps: unknown) => (deps ? slot(() => f).v : f),
      useMemo: (f: () => unknown) => f(),
      // no provider is drawn: a context's own first value
      useContext: (c: { _currentValue: unknown }) => c._currentValue,
      useEffect,
      useLayoutEffect: useEffect,
    },
    draw: <T>(f: () => T): T => {
      at = 0;
      const tree = f();
      on.after.splice(0).forEach((run) => run());
      return tree;
    },
    leave: () => {
      for (const s of on.slots) if (typeof s.end === "function") s.end();
      on = fresh();
    },
  };
});
vi.mock("react", async (orig) => ({ ...(await orig<object>()), ...fake.react }));

import { undoLast } from "../../../../../packages/kit/src/keys";
import { WORDS } from "../../../../../packages/kit/src/words";
import { heldHere, KeyToast } from "@lifeos/kit";
import { food } from "@/i18n/food";
import { repeat as W } from "@/i18n/repeat";
import { DayView, type DayActions } from "./DayView";
import { EntryRow } from "./EntryRow";

const landed = () => new Promise((r) => setTimeout(r, 0));
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const NOT_SAVED = WORDS.form.failed;

// what `useHeld` tells of its lists, and the filters kept
vi.useFakeTimers({ toFake: ["Date"] });
vi.stubGlobal("document", { cookie: "" });
vi.stubGlobal("location", { protocol: "http:" });
vi.stubGlobal("sessionStorage", { removeItem: () => {} });
afterEach(() => {
  // a day left while its toast showed hands it on: the next test starts later than it waits
  fake.leave();
  vi.setSystemTime(Date.now() + 60_000);
});

type El = { type: unknown; props: Record<string, unknown> };
/** Every element of a drawn tree. */
function all(tree: unknown): El[] {
  if (Array.isArray(tree)) return tree.flatMap(all);
  if (!tree || typeof tree !== "object" || !("props" in tree)) return [];
  const el = tree as El;
  return [el, ...all(el.props["children"])];
}
type Row = Record<string, (...a: unknown[]) => unknown>;

const DAY = "2026-12-23";
/** A day with one untimed entry, its actions these. */
function day(actions: Partial<DayActions>, date = DAY, id = "a") {
  const entry = { id, title: "Mela", type: "meal", fam: "food", status: "planned" };
  const props = {
    rows: heldHere([]),
    untimed: heldHere([{ ...entry, time: "08:00" }]),
    now: { minute: 600, label: "10:00" },
    actions,
    clock: {
      date,
      gone: false,
      boundaryMin: 240,
      roleBounds: { lunchFrom: 690, dinnerFrom: 1110 },
      roles: [],
    },
  } as unknown as Parameters<typeof DayView>[0];
  const see = () => {
    const els = all(fake.draw(() => DayView(props)));
    const toast = els.find((e) => e.type === KeyToast)?.props as
      { text: string; keys: { label: string; onPress: () => void }[] } | undefined;
    return {
      row: els.find((e) => e.type === EntryRow)?.props as Row | undefined,
      clear: els.find((e) => e.props["onPress"] && e.props["rank"] === "act")?.props as
        Row | undefined,
      text: toast?.text,
      keys: toast?.keys.map((k) => k.label) ?? [],
      press: (label: string) => toast!.keys.find((k) => k.label === label)!.onPress(),
    };
  };
  see();
  return see;
}

type See = ReturnType<typeof day>;
const row =
  (key: string, ...a: unknown[]) =>
  (see: See) =>
    see().row![key]!(...a);
/** What is saved, its action, the tap; what a refusal says, when not the kit's own. */
const CASES: [string, string, (see: See) => unknown, string?][] = [
  ["deleted", "removeEntry", row("onIntent", "remove")],
  ["ticked", "changeStatus", row("onIntent", "done")],
  ["servings", "setServings", row("onServings", "2")],
  ["a line added", "addLine", row("onAddLine", "food:x", "Pera")],
  ["a line taken out", "removeLine", row("onRemoveLine", "l", "Pera")],
  ["the planned cleared", "removePlanned", (see) => see().clear!["onPress"]!()],
  ["a line's amount", "setLineQuantity", row("onLine", "l", "Pera", 20, "20 g")],
  [
    "a line's brand",
    "setLineBrand",
    row("onBrand", "l", "Pera", "k", null, null, "Orto"),
    food.brands.gone,
  ],
  ["its time", "setTime", row("onTime", "09:00")],
  ["one end", "setEnd", row("onEnd", "start", "23:00")],
  ["a number", "saveEntryNum", row("onField", "f", "Peso", 3), "Non salvato"],
  ["a choice", "saveEntryChoice", row("onChoice", "f", "Fame", true), "Non salvato"],
  ["its note", "saveEntryNote", row("onNote", "buona"), "Non salvato"],
];

describe("a save of the day says what really happened", () => {
  for (const [what, action, tap, refusal = NOT_SAVED] of CASES) {
    /** What the tap says when its action answers so: by the toast, or by its field. */
    const says = async (answer: () => Promise<unknown>) => {
      // a line is added where one can be taken out too
      const lines = { addLine: async () => null, removeLine: async () => null };
      const see = day({ ...lines, [action]: answer });
      const told = await tap(see);
      await landed();
      return typeof told === "string" ? told : see().text;
    };
    it(what + ": refused, it is not saved", async () => {
      const no = action === "removePlanned" ? { gone: [], undo: null } : null;
      expect(await says(async () => no)).toBe(refusal);
    });
    it(what + ": no answer, nobody knows", async () => {
      expect(await says(lost)).toBe(W.unanswered);
    });
  }

  for (const [how, answer, text] of [
    ["refused", async () => null, NOT_SAVED],
    ["no answer", lost, W.unanswered],
  ] as const)
    it("«tieni le 08:00»: " + how, async () => {
      const changeStatus = async () => ({ was: "planned" as const, undo: null });
      const see = day({ changeStatus, swapTime: answer });
      await row("onIntent", "done")(see);
      see().press("tieni le 08:00");
      await landed();
      expect(see().text).toBe(text);
    });

  it("«Annulla»: no answer, said so and offered again; refused, its own word", async () => {
    const revert = vi.fn<DayActions["revert"]>().mockImplementation(lost);
    const see = day({ removeEntry: async () => ({ undo: "t" }), revert });
    await row("onIntent", "remove")(see);
    see().press("Annulla");
    await landed();
    expect([see().text, see().keys]).toEqual([W.unanswered, ["Annulla"]]);
    revert.mockResolvedValue(false);
    see().press("Annulla");
    await landed();
    expect([see().text, see().keys]).toEqual([WORDS.undone, []]);
  });
});

describe("a day turned while a save is on its way", () => {
  const NEXT = "2026-12-24";
  /** An action whose answer comes, or is lost, when told; the day it was tapped on is left. */
  const turned = async (
    action: "removeEntry" | "changeStatus",
    end: (answer: (v: unknown) => void, drop: (e: Error) => void) => void,
    { revert = async () => true, gap = false } = {},
  ) => {
    let answer: (v: unknown) => void = () => {};
    let drop: (e: Error) => void = () => {};
    const slow = () => new Promise<unknown>((r, no) => ([answer, drop] = [r, no]));
    const actions = { [action]: slow, revert } as Partial<DayActions>;
    const see = day(actions);
    void row("onIntent", action === "removeEntry" ? "remove" : "done")(see);
    fake.leave();
    const come = async () => {
      end(answer, drop);
      await landed();
    };
    if (gap) await come();
    const next = day(actions, NEXT, "b");
    if (!gap) await come();
    return next;
  };
  const SAVES = [
    ["a delete", "removeEntry", { undo: "t" }, "«Mela» eliminato"],
    ["a save", "changeStatus", { was: "planned", undo: "t" }, "«Mela» segnato fatto"],
  ] as const;

  for (const [what, action, saved, text] of SAVES) {
    for (const gap of [false, true])
      it(`${what}: said on the new day${gap ? ", still loading when it is answered" : ""}, «Annulla» puts back its own`, async () => {
        const revert = vi.fn(async () => true);
        const see = await turned(action, (yes) => yes(saved), { revert, gap });
        // «tieni le 08:00» beside it, on a tick
        expect([see().text?.startsWith(text), see().keys.at(-1)]).toEqual([
          true,
          "Annulla",
        ]);
        see().press("Annulla");
        await landed();
        expect(revert.mock.calls).toEqual([["t"]]);
        expect(see().text).toBeUndefined();
        expect(see().row!["entry"]).toMatchObject({ id: "b" });
      });
    it(what + ": its answer dropped, said on the new day", async () => {
      const see = await turned(action, (_, no) => no(new TypeError("Failed to fetch")));
      expect([see().text, see().keys]).toEqual([W.unanswered, []]);
    });
  }

  it("turned once it was said: still there, its «Annulla» works once", async () => {
    const revert = vi.fn(async () => true);
    const actions = { removeEntry: async () => ({ undo: "t" }), revert };
    await row("onIntent", "remove")(day(actions));
    fake.leave();
    const see = day(actions, NEXT, "b");
    expect([see().text, see().keys]).toEqual(["«Mela» eliminato", ["Annulla"]]);
    see().press("Annulla");
    await landed();
    expect([revert.mock.calls, undoLast()]).toEqual([[["t"]], false]);
  });

  it("turned while «Annulla» is on its way and lost: offered again on the new day", async () => {
    let drop: (e: Error) => void = () => {};
    const revert = vi
      .fn<DayActions["revert"]>()
      .mockImplementationOnce(() => new Promise((_, no) => (drop = no)))
      .mockResolvedValue(true);
    const actions = { removeEntry: async () => ({ undo: "t" }), revert };
    const first = day(actions);
    await row("onIntent", "remove")(first);
    first().press("Annulla");
    fake.leave();
    const see = day(actions, NEXT, "b");
    expect(see().text).toBeUndefined();
    drop(new TypeError("Failed to fetch"));
    await landed();
    expect([see().text, see().keys]).toEqual([W.unanswered, ["Annulla"]]);
    see().press("Annulla");
    await landed();
    expect([see().text, revert.mock.calls.length]).toEqual([undefined, 2]);
  });

  it("no day for a while: a later visit does not hear it", async () => {
    await row("onIntent", "remove")(day({ removeEntry: async () => ({ undo: "t" }) }));
    fake.leave();
    vi.setSystemTime(Date.now() + 11_000);
    expect(day({}, NEXT, "b")().text).toBeUndefined();
  });
});
