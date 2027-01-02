// The taps that save and whose answer never comes (the audit of 24 Dec; W-279): each says so.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { repeat as REPEAT } from "@/i18n/repeat";
import { WORDS } from "../../../../packages/kit/src/words";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../packages/kit/src/test-react")).react,
}));
vi.mock("next/navigation", async (orig) => ({
  ...(await orig<object>()),
  useRouter: () => ({ refresh: () => {} }),
}));

import { draw, leave, page } from "../../../../packages/kit/src/test-react";
import { AddThings } from "./add/AddThings";
import { useDayToast } from "./day/day-toast";
import { EntryRow } from "./day/EntryRow";
import { WaterRow } from "./day/WaterRow";
import { FoodPlanBox } from "./library/boxes";
import { Library } from "./library/Library";
import type { LibraryRow } from "./library/library";
import { MakeInPlace } from "./library/MakeInPlace";
import { PantryActions } from "./library/PantryActions";
import { useShelf } from "./library/use-shelf";
import { useJoin } from "./library/way-of";
import { useObjectVerbs } from "./objects/use-object-verbs";
import { ThisTime } from "./plan/ThisTime";
import { WeightsForm } from "./progress/WeightsForm";
import { StartButton } from "./training/StartButton";
import { usePoi } from "./training/use-poi";

const FAILED = WORDS.form.failed;
const LOST = WORDS.form.unanswered;
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const settled = () => new Promise((r) => setTimeout(r));
type Bag = Record<string, unknown>;
type Fn = (...a: unknown[]) => unknown;

/** The first thing drawn, at any depth, that `is` picks: a panel or an action is a prop too. */
function deep(tree: unknown, is: (o: Bag) => boolean): Bag {
  const seen = new Set<unknown>();
  const queue = [tree];
  while (queue.length) {
    const o = queue.shift();
    if (!o || typeof o !== "object" || seen.has(o)) continue;
    seen.add(o);
    if (is(o as Bag)) return o as Bag;
    queue.push(...Object.values(o));
  }
  throw new Error("not drawn");
}
const said = (tree: unknown) =>
  expect(() => deep(tree, (o) => o["text"] === LOST)).not.toThrow();

beforeEach(() => {
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", page);
  vi.stubGlobal("location", { hash: "" });
});
afterEach(() => {
  leave();
  vi.unstubAllGlobals();
});

describe("a tap whose save has no answer says so", () => {
  it("«Inizia» on a scheda", async () => {
    const now = () => draw(() => StartButton({ label: "Inizia", start: lost }));
    (deep(now(), (o) => !!o["onClick"])["onClick"] as Fn)();
    await settled();
    said(now());
  });

  it("«Inizia» sent again: the same session's id", async () => {
    const start = vi.fn<Fn>(lost);
    const now = () => draw(() => StartButton({ label: "Inizia", start: start as never }));
    const tap = async () => {
      (deep(now(), (o) => !!o["onClick"])["onClick"] as Fn)();
      await settled();
    };
    await tap();
    await tap();
    const [first, again] = start.mock.calls.map((c) => c[0]);
    expect(first).toEqual(expect.any(String));
    expect(again).toBe(first);
  });

  const time = () =>
    draw(() =>
      ThisTime({
        fam: "train",
        steps: [
          { label: "Spinta", position: 0 },
          { label: "Riposo", position: null },
        ],
        current: 0,
        skipped: false,
        choose: lost,
        skip: lost,
        line: "Spinta",
        at: "18:00",
        moved: true,
        move: lost,
      }),
    );
  const field = (name: string) =>
    deep(time(), (o) => o["name"] === name && !!o["onChange"]);
  it.each<[string, () => void]>([
    ["«Salta»", () => (deep(time(), (o) => !!o["aria"])["onClick"] as Fn)()],
    ["«Passo»", () => (field("passo")["onChange"] as Fn)("rest")],
    ["«Ora»", () => (field("ora")["onChange"] as Fn)("19:30")],
    ["«↺»", () => (deep(time(), (o) => o["children"] === "↺")["onClick"] as Fn)()],
  ])("«Questa volta»: %s", async (what, tap) => {
    vi.useFakeTimers();
    const before = deep(
      time(),
      (o) => "props" in o && (o["props"] as Bag)["name"] === "passo",
    );
    tap();
    await vi.advanceTimersByTimeAsync(800);
    vi.useRealTimers();
    said(time());
    // the list back on the day's step: the same one can be picked again
    const after = deep(
      time(),
      (o) => "props" in o && (o["props"] as Bag)["name"] === "passo",
    );
    expect(after["key"] !== before["key"]).toBe(what === "«Passo»");
  });

  it("«Questa volta»: an hour not saved is still in its field, opened again", async () => {
    vi.useFakeTimers();
    (field("ora")["onChange"] as Fn)("19:30");
    await vi.advanceTimersByTimeAsync(800);
    vi.useRealTimers();
    expect(field("ora")["defaultValue"]).toBe("19:30");
    // «↺» gives the line its own time back: the one typed goes
    (deep(time(), (o) => o["children"] === "↺")["onClick"] as Fn)();
    await settled();
    expect(field("ora")["defaultValue"]).toBe("18:00");
  });

  it("«Valori consigliati»", async () => {
    const now = () =>
      draw(() =>
        WeightsForm({
          model: "day",
          parts: [],
          of: { fam: "food" },
          since: "2026-12-01",
          save: lost,
          reset: lost,
        }),
      );
    (deep(now(), (o) => o["children"] === "Valori consigliati")["onPress"] as Fn)();
    await settled();
    said(now());
  });

  it("a scheda picked in the add, the same session's id when picked again", async () => {
    const start = vi.fn<Fn>(lost);
    const now = () =>
      draw(() => [
        // the toast is the day's, drawn by its page
        useDayToast("2026-12-20"),
        AddThings({
          things: [],
          pins: [],
          day: "2026-12-20",
          rankAt: 600,
          at: null,
          acts: { pick: lost, revert: lost, start: start as never },
        }),
      ]);
    const pick = async (key: string) => {
      (deep(now(), (o) => !!o["onPick"])["onPick"] as Fn)({
        thing: { starts: true, key },
      });
      await settled();
    };
    await pick("item:x");
    // nobody answered: said so, not «not saved» (W-280 (2))
    const shows = (text: string) => () => deep(now(), (o) => o["text"] === text);
    expect(shows(REPEAT.unanswered)).not.toThrow();
    expect(shows(FAILED)).toThrow();
    await pick("item:y");
    await pick("item:x");
    const [first, other, again] = start.mock.calls.map((c) => c[1]);
    expect(first).toEqual(expect.any(String));
    expect(again).toBe(first);
    expect(other).not.toBe(first);
    // refused: its own words
    start.mockImplementation(async () => "gone");
    await pick("item:x");
    expect(shows("gone")).not.toThrow();
  });

  it("«Registra» in the Elenco: said so, and tapped again it is the same one", async () => {
    const log = vi.fn<Fn>(lost);
    const r = { key: "i", foodId: "f", name: "Creatina", sub: "", uses: 0, values: {} };
    const now = () =>
      draw(() => {
        const list = Library({
          server: { log: { now: log, revert: lost } } as never,
          ...{ meals: [], exercises: [], view: "intakes" },
          foods: [{ ...r, intake: true, food: { strip: [] } } as unknown as LibraryRow],
        });
        return (list.type as Fn)(list.props);
      });
    const tap = async () => {
      (deep(now(), (o) => o["key"] === "log")["onClick"] as Fn)();
      await settled();
    };
    const shows = (text: string) => () => deep(now(), (o) => o["text"] === text);
    await tap();
    expect(shows(REPEAT.unanswered)).not.toThrow();
    await tap();
    const sent = () => log.mock.calls.map(([key, by]) => [key, (by as Bag)?.["id"]]);
    expect(sent()[0]).toEqual(["item:f", expect.any(String)]);
    expect(sent()[1]).toEqual(sent()[0]);
    // refused: it is not there, and the next one is another
    log.mockImplementation(async () => ({ refused: "unknown" }));
    await tap();
    expect(shows(FAILED)).not.toThrow();
    log.mockImplementation(async () => ({ id: "x", undo: null }));
    await tap();
    expect(sent()[2]).toEqual(sent()[0]);
    expect(sent()[3]![1]).not.toBe(sent()[0]![1]);
  });

  it("porzioni typed on the day: not stored, the tile goes back and they are sent again", async () => {
    const onServings = vi.fn<(n: string) => Promise<boolean>>(async () => false);
    const entry = { fam: "food", title: "Riso", type: "meal", servings: "1" } as const;
    const row = { entry, status: "done", onIntent: () => {}, onServings } as const;
    const tile = () =>
      deep(
        draw(() => EntryRow(row)),
        (o) => o["key"] === "servings",
      ) as { typed: { value: string; onSet: Fn } };
    const type = async (n: number) => {
      tile().typed.onSet(n);
      const at = tile().typed.value;
      await settled();
      return [at, tile().typed.value];
    };
    expect(await type(1.5)).toEqual(["1,5", "1"]);
    onServings.mockResolvedValue(true);
    expect(await type(1.5)).toEqual(["1,5", "1,5"]);
    // the last ones stored, not those the page was drawn with
    onServings.mockResolvedValue(false);
    expect(await type(2)).toEqual(["2", "1,5"]);
    expect(onServings.mock.calls).toEqual([["1.5"], ["1.5"], ["2"]]);
  });

  it("porzioni: a late no never takes off what was typed after", async () => {
    let no: (stored: boolean) => void = () => {};
    const onServings = vi.fn<(n: string) => Promise<boolean>>(async () => true);
    onServings.mockImplementationOnce(() => new Promise((r) => (no = r)));
    const entry = { fam: "food", title: "Riso", type: "meal", servings: "1" } as const;
    const row = { entry, status: "done", onIntent: () => {}, onServings } as const;
    const tile = () =>
      deep(
        draw(() => EntryRow(row)),
        (o) => o["key"] === "servings",
      ) as { typed: { value: string; onSet: Fn } };
    tile().typed.onSet(1.5);
    tile().typed.onSet(2);
    no(false);
    await settled();
    expect(tile().typed.value).toBe("2");
  });

  it("«+» in the gym: picked again, the same exercise's id; another has its own", async () => {
    const add = vi.fn<Fn>(lost);
    const no = vi.fn();
    const poi = () =>
      draw(() => usePoi({ actions: { add } as never, catalog: [], say: () => {}, no }));
    expect(await poi().add("s", "x")).toBe(false);
    await poi().add("s", "y");
    await poi().add("s", "x");
    expect(no).toHaveBeenCalledTimes(3);
    const [first, other, again] = add.mock.calls.map((c) => c[2]);
    expect(first).toEqual(expect.any(String));
    expect(again).toBe(first);
    expect(other).not.toBe(first);
    // stored: the next one is a new one
    add.mockImplementation(async () => true);
    expect(await poi().add("s", "x")).toBe(true);
    await poi().add("s", "x");
    expect(add.mock.calls[3]![2]).toBe(first);
    expect(add.mock.calls[4]![2]).not.toBe(first);
  });

  it("a drink's time on its clock", async () => {
    const say = vi.fn();
    const now = () =>
      draw(() =>
        WaterRow({
          water: {
            day: "2026-12-20",
            say: {} as never,
            entry: { fam: "drink", title: "Acqua" },
            minute: 600,
            drinks: [{ id: "d", time: "10:00", ml: 250 }],
            add: lost,
            setMl: lost,
            remove: lost,
            setTime: lost,
            revert: lost,
          },
          say,
        }),
      );
    const tap = deep(now(), (o) => !!o["prefixTap"])["prefixTap"] as { onClick: Fn };
    tap.onClick();
    (deep(now(), (o) => !!o["onSave"] && "value" in o)["onSave"] as Fn)("11:00");
    await settled();
    // nobody answered: said so, not «not saved» (W-280 (2))
    expect(say).toHaveBeenCalledWith(REPEAT.unanswered);
  });

  it("a value of the Elenco: nobody knows if it is stored, and its field is told so", async () => {
    const server = { rename: lost, edit: lost, brand: { estimate: lost } } as never;
    const verbs = draw(() => useObjectVerbs(server));
    expect(await verbs.rename!("food", "f", "Riso")).toBe(REPEAT.unanswered);
    expect(await verbs.editValue!("food", "f", "k", 1)).toBe(REPEAT.unanswered);
    expect(await verbs.editEstimate!("f", "kcal", 1)).toBe(REPEAT.unanswered);
  });

  const shelf = (make: Fn) =>
    draw(() =>
      useShelf({
        ...{ type: { key: "route" }, server: {}, words: { add: "", name: "" } },
        ...({ make, verbs: [], away: [], favs: [] } as object),
      } as never),
    ).list.add.make;
  const inPlace = (kind: string) => (make: Fn) =>
    deep(
      draw(() =>
        MakeInPlace({
          ...{ kind, make: { [kind]: make }, query: "", search: "" },
          ...({ onQuery: () => {}, onMade: () => {} } as object),
        } as never),
      ),
      (o) => !!o["onMake"],
    )["onMake"] as (name: string) => Promise<unknown>;
  it.each([
    ["an ingrediente", inPlace("cibo")],
    ["an esercizio", inPlace("exercise")],
    ["an assunzione", inPlace("intake")],
    ["a percorso or a scheda", shelf],
  ])("%s made in place, sent again: its id; another name, another", async (_, by) => {
    const make = vi.fn<Fn>(lost);
    const send = (name: string) => by(make)(name).catch(() => {});
    for (const name of ["Farro", "Farro", "Orzo"]) await send(name);
    const [first, again, other] = make.mock.calls.map((c) =>
      c.find((x) => /^[0-9a-f-]{36}$/.test(String(x))),
    );
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(again).toBe(first);
    expect(other).not.toBe(first);
  });

  /** The Elenco of one ingrediente and one pasto, as its boxes are given their server. */
  const libraryOf = (view: "foods" | "meals", server: Bag) => {
    const r = { key: "r", sub: "", uses: 0, values: {} };
    const food = { ...r, name: "Riso", foodId: "f", food: { strip: [] } };
    const meal = { ...r, name: "Cena", meal: { id: "m", data: {} } };
    const list = draw(() => {
      const drawn = Library({
        ...{ server: server as never, exercises: [], view },
        foods: [food as unknown as LibraryRow],
        meals: [meal as unknown as LibraryRow],
      });
      return (drawn.type as Fn)(drawn.props);
    });
    return list;
  };
  const brand = (send: Bag) =>
    deep(libraryOf("foods", { brand: send }), (o) => !!o["onAddBrand"]);
  /** A code asked in a band, then its «add» tapped: the band drawn by `of`. */
  const byCode = async (of: () => { band: Bag }) => {
    (of().band["onSubmit"] as Fn)("20849054");
    await settled();
    ((of().band["action"] as Bag)["onClick"] as Fn)();
    await settled();
  };
  const lookup = async () => ({ status: "found", name: "Zuppa", brand: "Lidl" });
  const NEW = { ok: true, say: "" };
  it.each<[string, unknown, (send: Fn) => unknown]>([
    ["a marca", null, (add) => (brand({ add })["onAddBrand"] as Fn)("f", "Lidl", null)],
    [
      "a confezione",
      null,
      (addPack) =>
        ((brand({ addPack })["onPack"] as Bag)["addPack"] as Fn)("b", 500, "g"),
    ],
    [
      "a marca by its code",
      NEW,
      (fromCode) => {
        const box = brand({ fromCode, lookup });
        leave();
        return byCode(() => {
          const drawn = draw(() => FoodPlanBox(box as never));
          return { band: deep(drawn, (o) => !!o["onPhoto"]) };
        });
      },
    ],
    [
      "an ingrediente by its code",
      { made: "Zuppa" },
      (foodFromCode) => {
        const head = {
          kind: "cibo",
          make: { foodFromCode },
          lookup,
          query: "",
          search: "",
        };
        const on = { onQuery: () => {}, onMade: () => {} };
        const now = () => draw(() => MakeInPlace({ ...head, ...on } as never));
        (deep(now(), (o) => o["rank"] === "scan")["onPress"] as Fn)();
        const made = deep(now(), (o) => !!(o["make"] as Bag)?.["run"]);
        return ((made["make"] as Bag)["run"] as Fn)("20849054");
      },
    ],
    [
      "a ricetta",
      { ok: true, undo: null, made: "w" },
      (way) => {
        const server = { meal: { way }, rename: lost, edit: lost };
        const verbs = deep(libraryOf("meals", server), (o) => !!o["add"] && !!o["bin"]);
        return (verbs["add"] as Fn)("m", "Al forno", "m");
      },
    ],
  ])(
    "%s: its id until it is answered, hours after too; then another",
    async (_, landed, by) => {
      const send = vi.fn<Fn>(lost);
      const now = vi.spyOn(Date, "now");
      const tap = async (hour: number) => {
        now.mockReturnValue(hour * 3_600_000);
        // each box opened anew
        leave();
        await (async () => by(send))().catch((e) => expect(e).toBeInstanceOf(TypeError));
        return send.mock.calls.at(-1)!.at(-1) as string;
      };
      const first = await tap(1);
      expect(first).toMatch(/^[0-9a-f-]{36}$/);
      expect(await tap(5)).toBe(first);
      send.mockImplementation(async () => landed);
      expect(await tap(9)).toBe(first);
      expect(await tap(9)).not.toBe(first);
      expect(send).toHaveBeenCalledTimes(4);
      now.mockRestore();
    },
  );

  it("an assunzione in place, its dose typed anew: its id, and told so", async () => {
    const make = vi.fn<Fn>(lost);
    const send = (typed: string) => inPlace("intake")(make)(typed).catch(() => {});
    for (const typed of ["Zinco 3 g", "Zinco 3 g", "Zinco 4 ml", "Zinco 4 ml"])
      await send(typed);
    const [first] = make.mock.calls.map((c) => c[1]);
    expect(make.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      [first, false],
      [first, false],
      [first, true],
      // that one's answer may be the lost one: still not the first typed
      [first, true],
    ]);
  });

  it("two meals joined, and its «Annulla» told to the toast", async () => {
    const say = vi.fn();
    const join = vi.fn<Fn>(lost);
    const server = { meal: { join }, revert: lost };
    const dish = { id: "a", title: "Riso", ways: 1 };
    const others = [{ id: "b", name: "Riso 2", node: null, ways: 1 }];
    const row = () => draw(() => useJoin(server as never, say).actions(dish, others));
    const key = (k: string) => row().find((a) => a.key === k) as unknown as Bag;
    (key("join")["onClick"] as Fn)();
    (deep(key("join")["opened"], (o) => !!o["onPick"])["onPick"] as Fn)(others[0]);
    (key("join")["onClick"] as Fn)();
    await settled();
    expect(say).toHaveBeenCalledWith(LOST);
    // tried again: asked again, and what undoes it is the toast's to hear
    join.mockImplementation(async () => ({ ok: true, undo: "t", did: "same" }));
    (key("join")["onClick"] as Fn)();
    await settled();
    const undo = say.mock.calls.at(-1)![1] as () => Promise<unknown>;
    await expect(undo()).rejects.toThrow("Failed to fetch");
  });

  it("«Comprato» in its sheet: said there, what was typed stays", async () => {
    const forms = [{ label: "Comprato", title: "Comprato", submit: "Salva", fields: [] }];
    const now = () =>
      draw(() =>
        PantryActions({ errors: {}, forms: forms.map((f) => ({ ...f, action: lost })) }),
      );
    (deep(now(), (o) => o["children"] === "Comprato")["onClick"] as Fn)();
    const form = () => deep(now(), (o) => !!o["submitLabel"]);
    await (form()["action"] as Fn)(new FormData());
    expect(form()["error"]).toBe(LOST);
  });

  it("«Comprato» sent again is the same purchase; the sheet opened anew, another", async () => {
    const ids: unknown[] = [];
    const action = (data: FormData) => (ids.push(data.get("made")), lost());
    const form = { label: "Comprato", title: "", submit: "Salva", fields: [], action };
    const now = () => draw(() => PantryActions({ errors: {}, forms: [form] }));
    const open = () =>
      (deep(now(), (o) => o["children"] === "Comprato")["onClick"] as Fn)();
    const send = () =>
      (deep(now(), (o) => !!o["submitLabel"])["action"] as Fn)(new FormData());
    open();
    await send();
    await send();
    open();
    await send();
    expect(ids[0]).toEqual(expect.any(String));
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });
});
