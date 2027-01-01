// The day's toast (W-280): each save of the day refused, and each one whose answer never came, says
// which of the two it was, on the day on screen when it comes, turned meanwhile or not. The real
// day and dock, drawn by the kit's small React.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
  useTransition: () => [false, (f: () => unknown) => void f()],
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./water-here", () => ({ useWaterHere: () => null }));
vi.mock("@/features/add/pending", async (orig) => {
  const real = await orig<typeof import("@/features/add/pending")>();
  return { ...real, usePending: vi.fn(real.usePending) };
});

import { undoLast } from "../../../../../packages/kit/src/keys";
import { draw, leave } from "../../../../../packages/kit/src/test-react";
import { WORDS } from "../../../../../packages/kit/src/words";
import { heldHere, KeyToast } from "@lifeos/kit";
import { food } from "@/i18n/food";
import { repeat as W } from "@/i18n/repeat";
import { AddThings } from "@/features/add/AddThings";
import { usePending } from "@/features/add/pending";
import { DayDock } from "./DayDock";
import { DayView, type DayActions } from "./DayView";
import type { DayWays } from "./day-ways";
import { EntryRow } from "./EntryRow";
import { sayOf, useDayToast } from "./day-toast";
import { tapPlanned } from "./plan-tap";
import { SayDay } from "./SayDay";
import { WaterRow } from "./WaterRow";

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
  leave();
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
/** The toast on screen, as a hand finds it; never two. */
function toastOf(els: El[]) {
  const shown = els.filter((e) => e.type === KeyToast);
  expect(shown.length).toBeLessThan(2);
  const toast = shown[0]?.props as
    { text: string; keys: { label: string; onPress: () => void }[] } | undefined;
  return {
    text: toast?.text,
    keys: toast?.keys.map((k) => k.label) ?? [],
    press: (label: string) => toast!.keys.find((k) => k.label === label)!.onPress(),
  };
}

const DAY = "2026-12-23";
/** A day with one untimed entry, its actions these. */
function day(actions: Partial<DayActions>, date = DAY, id = "a", more = {}) {
  // a dish of two ricette: a voce of it has them in its box (Q-695 (a))
  const ricetta = (x: string, label: string) => ({
    ...{ key: "item:" + x, id: x, name: "Porridge", type: "recipe", uses: [] },
    ...{ entry: { fam: "food", title: "Porridge" }, way: { of: "w1", label } },
  });
  const entry = {
    details: { way: "w1", stats: [], lines: [], foot: "", voce: {} },
    ...more,
    id,
    title: "Mela",
    type: "meal",
    fam: "food",
    status: "planned",
  };
  const props = {
    rows: heldHere([]),
    untimed: heldHere([{ ...entry, time: "08:00" }]),
    now: { minute: 600, label: "10:00" },
    actions,
    add: { things: heldHere([ricetta("w1", "Liscio"), ricetta("w2", "Ricco")]) },
    clock: {
      date,
      gone: false,
      boundaryMin: 240,
      roleBounds: { lunchFrom: 690, dinnerFrom: 1110 },
      roles: [],
    },
  } as unknown as Parameters<typeof DayView>[0];
  const see = () => {
    const els = all(draw(() => [useDayToast(date), DayView(props)]));
    return {
      row: els.find((e) => e.type === EntryRow)?.props as Row | undefined,
      clear: els.find((e) => e.props["onPress"] && e.props["rank"] === "act")?.props as
        Row | undefined,
      ...toastOf(els),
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
  [
    "servings",
    "setServings",
    async (see) => {
      // the row is told, to put back the ones it drew
      expect(await row("onServings", "2")(see)).toBe(false);
    },
  ],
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
  [
    "another ricetta",
    "setWay",
    async (see) => {
      const { chips } = see().row!["ways"] as unknown as DayWays;
      // not saved: the chip lit before is lit again
      expect(await chips.onPicked("w2")).toBe(false);
    },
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

  it("another ricetta: saved, its name and «Annulla»", async () => {
    const setWay = vi.fn(async () => ({ undo: "t" }));
    const revert = vi.fn<DayActions["revert"]>().mockResolvedValue(true);
    const see = day({ setWay, revert });
    const { chips } = see().row!["ways"] as unknown as DayWays;
    expect(await chips.onPicked("w2")).toBe(true);
    expect(setWay).toHaveBeenCalledWith("a", "w2");
    expect([see().text, see().keys]).toEqual(["«Ricco»", ["Annulla"]]);
    see().press("Annulla");
    await landed();
    expect(revert).toHaveBeenCalledWith("t");
  });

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

it("«Togli i previsti»: a session in progress is not counted, nor offered alone (W-279)", () => {
  const more = { type: "session", running: true };
  expect(day({}, DAY, "a", { running: false })().clear).toBeDefined();
  expect(day({}, DAY, "a", more)().clear).toBeUndefined();
});

describe("a tick opens the box of what is still to be said (W-283)", () => {
  /** The day with its page's own store, as `PendingEntries` keeps it; which rows are open. */
  const ticked = async (more: object, answer: () => Promise<unknown>) => {
    const store = { opened: null as string | null, list: [], drop: () => {} };
    const open = vi.fn((id: string | null) => void (store.opened = id));
    vi.mocked(usePending).mockReturnValue({ ...store, open } as never);
    const see = day({ changeStatus: answer } as Partial<DayActions>, DAY, "a", more);
    expect(see().row).toMatchObject({ startOpen: false });
    await row("onIntent", more && "skip" in more ? "skipped" : "done")(see);
    const opened = open.mock.calls.map(([id]) => id);
    vi.mocked(usePending).mockReturnValue({ ...store, open, opened: opened[0] } as never);
    return [opened, see().row!["startOpen"]];
  };
  afterEach(() => void vi.mocked(usePending).mockReset());
  const yes = async () => ({ was: "planned", undo: "t" });
  it("a reminder done: its box is open, where its number is typed", async () => {
    expect(await ticked({ asks: true }, yes)).toEqual([["a"], true]);
  });
  it("one with nothing to say, one skipped, one not saved or with no answer: shut", async () => {
    expect(await ticked({}, yes)).toEqual([[], false]);
    expect(await ticked({ asks: true, skip: true }, yes)).toEqual([[], false]);
    expect(await ticked({ asks: true }, async () => null)).toEqual([[], false]);
    expect(await ticked({ asks: true }, lost)).toEqual([[], false]);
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
    leave();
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
    ["a delete", "removeEntry", { undo: "t" }, "mer 23 · «Mela» eliminato"],
    [
      "a save",
      "changeStatus",
      { was: "planned", undo: "t" },
      "mer 23 · «Mela» segnato fatto",
    ],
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
      expect([see().text, see().keys]).toEqual(["mer 23 · " + W.unanswered, []]);
    });
  }

  it("turned once it was said: still there, its «Annulla» works once", async () => {
    const revert = vi.fn(async () => true);
    const actions = { removeEntry: async () => ({ undo: "t" }), revert };
    await row("onIntent", "remove")(day(actions));
    leave();
    const see = day(actions, NEXT, "b");
    expect([see().text, see().keys]).toEqual(["mer 23 · «Mela» eliminato", ["Annulla"]]);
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
    leave();
    const see = day(actions, NEXT, "b");
    expect(see().text).toBeUndefined();
    drop(new TypeError("Failed to fetch"));
    await landed();
    expect([see().text, see().keys]).toEqual(["mer 23 · " + W.unanswered, ["Annulla"]]);
    see().press("Annulla");
    await landed();
    expect([see().text, revert.mock.calls.length]).toEqual([undefined, 2]);
  });

  it("no day for a while: a later visit does not hear it", async () => {
    await row("onIntent", "remove")(day({ removeEntry: async () => ({ undo: "t" }) }));
    leave();
    vi.setSystemTime(Date.now() + 11_000);
    expect(day({}, NEXT, "b")().text).toBeUndefined();
  });

  it("one repeated, deleted for its day: said of that day, not of the one on screen", async () => {
    let answer: (v: unknown) => void = () => {};
    const removeEntry = () => new Promise<never>((r) => (answer = r as typeof answer));
    const see = day({ removeEntry }, DAY, "a", { comesBack: true });
    void row("onIntent", "remove")(see);
    leave();
    const next = day({}, NEXT, "b");
    answer({ undo: "t" });
    await landed();
    expect(next().text).toBe("mer 23 · «Mela» tolto per questo giorno");
  });

  it("the day turned to is empty: its dock says it", async () => {
    await row("onIntent", "remove")(day({ removeEntry: async () => ({ undo: "t" }) }));
    leave();
    const see = piece(() => DayDock(dock({}, NEXT)), NEXT);
    expect([see().text, see().keys]).toEqual(["mer 23 · «Mela» eliminato", ["Annulla"]]);
  });

  it("turned again and again, it shows for 5 s in all", async () => {
    vi.useFakeTimers();
    try {
      const actions = { removeEntry: async () => ({ undo: "t" }) };
      await row("onIntent", "remove")(day(actions));
      vi.advanceTimersByTime(3000);
      leave();
      const see = day(actions, NEXT, "b");
      vi.advanceTimersByTime(1900);
      expect(see().text).toBe("mer 23 · «Mela» eliminato");
      vi.advanceTimersByTime(200);
      expect(see().text).toBeUndefined();
      // gone, its «Annulla» is still Ctrl+Z's
      expect(undoLast()).toBe(true);
    } finally {
      vi.useFakeTimers({ toFake: ["Date"] });
    }
  });
});

/** Any piece of the day, and the day's toast. */
function piece(draws: () => unknown, date = DAY) {
  const see = () => {
    const els = all(draw(() => [useDayToast(date), draws()]));
    return { els, ...toastOf(els) };
  };
  see();
  return see;
}
/** The dock of a day: its steps, one «assunzione», the water. */
function dock(actions: object, date = DAY) {
  return {
    day: date,
    row: ["steps", "c", "water"],
    whole: ["steps", "c", "water"],
    all: [{ foodId: "c", name: "Creatina", dose: "3 g" }],
    dock: { pins: [], off: [], step: { steps: 500, water: 250 } },
    steps: 1000,
    water: true,
    actions: { revert: async () => true, ...actions },
  } as unknown as Parameters<typeof DayDock>[0];
}

describe("the day's other pieces say it on the same toast", () => {
  type Chip = { key: string; onTap: () => void };
  for (const [key, action] of [
    ["steps", "logSteps"],
    ["c", "logIntake"],
    ["water250", "addWater"],
  ] as const)
    for (const [answer, text] of [
      [lost, W.unanswered],
      [async () => null, NOT_SAVED],
    ] as const)
      it(`the dock's ${key}: ${text}`, async () => {
        const see = piece(() => DayDock(dock({ [action]: answer })));
        const chips = see().els.find((e) => e.props["chips"])!.props["chips"] as Chip[];
        chips.find((c) => c.key === key)!.onTap();
        await landed();
        expect(see().text).toBe(text);
      });

  it("the dock, its day turned meanwhile: said on the new one", async () => {
    let answer: (v: unknown) => void = () => {};
    const logIntake = () => new Promise((r) => (answer = r));
    const see = piece(() => DayDock(dock({ logIntake })));
    const chips = see().els.find((e) => e.props["chips"])!.props["chips"] as Chip[];
    chips.find((c) => c.key === "c")!.onTap();
    leave();
    const next = day({}, "2026-12-24", "b");
    answer({ id: "n", undo: "t" });
    await landed();
    expect([next().text, next().keys]).toEqual(["mer 23 · Creatina · 3 g", ["Annulla"]]);
  });

  /** The toast alone, for a piece that only says. */
  const only = () => piece(() => null);
  for (const [answer, text] of [
    [lost, W.unanswered],
    [async () => null, NOT_SAVED],
  ] as const) {
    it("a planned row's ring: " + text, async () => {
      const see = only();
      const acts = { pick: answer as never, revert: async () => true };
      const r = { title: "Tè", minute: 480, block: { id: "b", kind: "x" } };
      tapPlanned(r as never, DAY, acts, sayOf(DAY), null, () => {});
      await landed();
      expect(see().text).toBe(text);
    });
    it("«Nell'Elenco»: " + text, async () => {
      const see = day({ toLibrary: answer });
      see().row!["onToLibrary"]!();
      await landed();
      expect(see().text).toBe(text);
    });
    for (const [what, action, key] of [
      ["added", "add", "+250"],
      ["deleted", "remove", "drink-bin"],
    ] as const)
      it(`a drink ${what}: ${text}`, async () => {
        const water = {
          day: DAY,
          entry: { title: "Acqua" },
          minute: 600,
          drinks: [{ id: "w", time: "10:00", ml: 250 }],
          setMl: async () => 250,
          setTime: async () => null,
          revert: async () => true,
          [action]: answer,
        } as unknown as Parameters<typeof WaterRow>[0]["water"];
        const see = piece(() =>
          WaterRow({ water, say: (t, undo) => sayOf(DAY)({ text: t, undo }) }),
        );
        const box = () => see().els.find((e) => e.props["onOpened"])!.props;
        if (action === "remove") open(box());
        const acts = box()["actions"] as { key: string; onClick: () => void }[];
        acts.find((a) => a.key === key)!.onClick();
        await landed();
        expect(see().text).toBe(text);
      });
  }

  it("the day's food said whole, the day turned meanwhile: said of its own day", async () => {
    let answer: (v: unknown) => void = () => {};
    const said = piece(() =>
      SayDay({
        day: DAY,
        meals: [],
        said: null,
        say: () => new Promise((r) => (answer = r as typeof answer)),
        revert: async () => true,
      }),
    );
    void SAY(said());
    leave();
    const next = day({}, "2026-12-24", "b");
    answer({ undo: "t" });
    await landed();
    expect([next().text, next().keys]).toEqual(["mer 23 · Segnato tutto", ["Annulla"]]);
  });
});

describe("the add of the day", () => {
  type Acts = Parameters<typeof AddThings>[0]["acts"];
  const pear = { key: "item:p", id: "p", type: "food", name: "Pera", uses: [] };
  /** The add open on the day, its two ways to log: a pick, and a new thing by its name. */
  const add = (acts: Partial<Acts>) => {
    const things = [{ ...pear, entry: { title: "Pera" }, ahead: true }];
    const props = {
      things,
      pins: [],
      day: DAY,
      rankAt: 600,
      at: 600,
      acts: { pick: async () => null, revert: async () => true, ...acts },
    } as unknown as Parameters<typeof AddThings>[0];
    const see = piece(() => AddThings(props));
    const tile = () => see().els.find((e) => e.props["onPick"])!.props;
    return {
      see,
      pick: () =>
        (tile()["onPick"] as (r: unknown) => void)({ ...pear, thing: things[0] }),
      make: () => (tile()["onMake"] as (name: string) => Promise<string | null>)("Pera"),
    };
  };
  for (const [how, answer, text] of [
    ["refused", async () => ({ refused: "gone" }), NOT_SAVED],
    ["no answer", lost, W.unanswered],
  ] as const) {
    it("a pick: " + how, async () => {
      const { see, pick } = add({ pick: answer });
      pick();
      await landed();
      expect([see().text, see().keys]).toEqual([text, []]);
    });
    it("a new thing: " + how, async () => {
      expect(await add({ make: answer }).make()).toBe(text);
    });
  }

  it("no answer, picked again: the same one asked, stored once", async () => {
    const asked = vi.fn<Acts["pick"]>().mockImplementation(lost);
    const { see, pick } = add({ pick: asked });
    pick();
    await landed();
    asked.mockResolvedValue({ id: "n", undo: "t" });
    pick();
    await landed();
    const [first, again] = asked.mock.calls.map((c) => c[4]!.id);
    expect([first === again, see().text]).toEqual([true, "Pera · aggiunto"]);
  });

  for (const way of ["pick", "make"] as const)
    for (const [how, end, text, keys] of [
      ["stored", "yes", "Pera · aggiunto", ["Annulla"]],
      ["no answer", "no", W.unanswered, []],
    ] as const) {
      // a new thing's own words are its field's: gone with it
      if (way === "make" && end === "no") continue;
      it(`a ${way}, the day turned meanwhile, ${how}: said on the new one`, async () => {
        let yes: (v: unknown) => void = () => {};
        let no: (e: Error) => void = () => {};
        const slow = () => new Promise<never>((y, n) => ([yes, no] = [y as never, n]));
        const revert = vi.fn(async () => true);
        void add({ [way]: slow, revert })[way]();
        leave();
        const next = day({}, "2026-12-24", "b");
        if (end === "yes") yes({ id: "n", undo: "t" });
        else no(new TypeError("Failed to fetch"));
        await landed();
        expect([next().text, next().keys]).toEqual(["mer 23 · " + text, keys]);
        if (end === "no") return;
        next().press("Annulla");
        await landed();
        expect([revert.mock.calls, next().text]).toEqual([[["t"]], undefined]);
      });
    }
});

const SAY = (see: { els: El[] }) =>
  (
    see.els.find((e) => e.props["onSay"])!.props["onSay"] as (
      s: string,
      z: string,
    ) => void
  )("whole", "");
/** The first drink's tile tapped open, where the box holds it. */
function open(x: unknown, seen = new Set<unknown>()): boolean {
  if (!x || typeof x !== "object" || seen.has(x)) return false;
  seen.add(x);
  const s = x as { step?: unknown; onOpen?: (on: boolean) => void };
  if (s.step && s.onOpen) return (s.onOpen(true), true);
  return Object.values(x).some((v) => open(v, seen));
}
