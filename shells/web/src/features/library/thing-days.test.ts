// The days of a scheda in its own box (W-219, PAT-13): every row of days.tsv that is one thing's,
// touched on the box itself. What opens, which keys, and no write but by a key; each key once, with
// its «Annulla». No DOM in node: the box runs whole on the kit's small React (`onPage`).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));

import { HOLD_MS } from "../../../../../packages/kit/src/hold";
import { draw, leave, page } from "../../../../../packages/kit/src/test-react";
import { kept } from "@/features/day/kept";
import { useObjectVerbs, type VerbServer } from "@/features/objects/use-object-verbs";
import {
  at,
  BLOCK,
  d,
  day,
  fill,
  FRIDAYS,
  onAPage,
  open,
  planned,
  STATES,
  use,
  type Box,
  type Fn,
  type Props,
} from "./testing/test-days";
import type { DayAsk } from "./thing-day";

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

onAPage();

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

describe("a day opened says its hatch, in the same tap (PAT-115)", () => {
  const SAID: Record<string, string[]> = {
    "past, done": [],
    "past, planned and never ticked": [
      "Previsto: alle 18:00, l’ora è passata e non è segnato.",
    ],
    "today, nothing": [],
    "today, planned": ["Previsto: alle 18:00, non ancora segnato."],
    "today, its session running": ["In corso: dalle 18:00, non è finito."],
    "coming, only a repeat fills it": ["Previsto: alle 19:00, non ancora segnato."],
    "two uses or more on one day": [
      "Previsto: alle 10:00, non ancora segnato.",
      "Previsto: alle 18:00, non ancora segnato.",
    ],
  };
  const saidOn = (b: Box) =>
    b
      .now()
      .filter((e) => (e.type as { name?: string }).name === "InfoTile")
      .map((e) => e.props["title"] + ": " + e.props["text"]);
  for (const [state, said] of Object.entries(SAID))
    it(state, async () => {
      const b = await open(at(state));
      expect(saidOn(b)).toEqual([]);
      b.tap(b.cell());
      await b.settle();
      expect(saidOn(b)).toEqual(said);
      expect(b.acts).toEqual([]);
      b.tap(b.cell());
      await b.settle();
      expect(saidOn(b)).toEqual([]);
    });
  it("today, its hour gone; its clock open says it once; «Ripeti» open says its own", async () => {
    const b = await open({
      on: day(16, { uses: [use("u1", { ...planned, minute: 480 })] }),
    });
    b.tap(b.cell());
    await b.settle();
    const late = ["Previsto: alle 08:00, l’ora è passata e non è segnato."];
    expect(saidOn(b)).toEqual(late);
    b.tap(b.key("Cambia ora"));
    await b.settle();
    expect(saidOn(b)).toEqual(late);
    b.tap(b.key("Ripeti"));
    await b.settle();
    expect(saidOn(b)).toEqual([]);
  });
});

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
      "Prevedi un’altra volta alle 19:00",
      { do: "put", minute: 1140 },
      "«Push» previsto venerdì 18 dicembre alle 19:00",
    ],
    ["past, done", "Togli", { do: "out" }, "Eliminato"],
    [
      "past, empty",
      "Segna fatto",
      { do: "put", minute: null },
      "«Push» fatto martedì 15 dicembre",
    ],
    [
      "past, planned and never ticked",
      "Segna fatto",
      { do: "done" },
      "«Push» fatto lunedì 14 dicembre",
    ],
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
      expect(b.reads.length).toBeGreaterThan(n);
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

  it("stopped, the toast says one planned by hand stays; its «Annulla» is the same", async () => {
    const b = await open(at("coming, only a repeat fills it"));
    b.server.act.mockResolvedValue({ ok: true, undo: "token", stays: d(22) });
    b.tap(b.cell());
    await b.settle();
    b.tap(b.key("Ripeti"));
    panel(b).onStop();
    await b.settle();
    expect(b.toasts).toMatchObject([
      {
        text: "«Push» non si ripete più; resta previsto martedì 22 dicembre",
        undo: "token",
      },
    ]);
  });

  /** The keys as they stand, the one lit in brackets, and where what it opened is. */
  const lines = (b: Box) =>
    b.now().flatMap((e) => {
      if ((e.props["onMove"] && "value" in e.props) || e.props["onStop"])
        return ["PANEL"];
      if (e.type !== "button" || !/^k-btn act/.test(String(e.props["className"])))
        return [];
      const said = b.named(e.props);
      return [e.props["aria-pressed"] === true ? `[${said}]` : said];
    });

  it("what a key opens stands right under its line, no key moved, and the key is lit", async () => {
    const b = await open(at("coming, planned by hand"));
    b.tap(b.cell());
    await b.settle();
    const [again, to] = ["Prevedi un’altra volta alle 19:00", "Vai al giorno"];
    b.tap(b.key("Cambia ora"));
    expect(lines(b)).toEqual(["[Cambia ora]", "Ripeti", "Togli", again, to, "PANEL"]);
    expect(b.key("Cambia ora")["hidden"]).toBe(false);
    b.tap(b.key("Ripeti"));
    // its own hour is the one that counts now: said once
    expect(b.key("Cambia ora")["hidden"]).toBe(true);
    expect(lines(b)).toEqual(["Cambia ora", "[Ripeti]", "Togli", again, to, "PANEL"]);
    b.tap(b.key("Ripeti"));
    expect(lines(b)).toEqual(["Cambia ora", "Ripeti", "Togli", again, to]);
    b.leave();
    // with one key less, the others in their order
    const four = await open(at("coming, only a repeat fills it"));
    four.tap(four.cell());
    await four.settle();
    four.tap(four.key("Cambia ora"));
    expect(lines(four)).toEqual(["[Cambia ora]", "Ripeti", "Togli", to, "PANEL"]);
  });

  it("«Ripeti» has the week's dots, lit on the days it comes back, and says them", async () => {
    // the calendar's own level has a lit dot too, always one
    const lit = (b: Box) =>
      b
        .now()
        .filter((e) => e.type === "i" && e.props["className"] === "on")
        .slice(1);
    const none = await open(at("coming, empty"));
    none.tap(none.cell());
    await none.settle();
    expect(lit(none)).toHaveLength(0);
    expect(none.key("Ripeti")["aria-label"]).toBe("Ripeti");
    none.leave();
    const b = await open(at("coming, only a repeat fills it"));
    b.tap(b.cell());
    await b.settle();
    expect(lit(b)).toHaveLength(1);
    expect(b.key("Ripeti")["aria-label"]).toBe("Ripeti: ven, alle 19:00");
  });

  it("a part of the day with no hour is its sun on the hour's tile, its words in the name", async () => {
    const evening = { ...fill, minute: null, part: "evening" as const };
    const b = await open({ on: day(18, { fills: [evening] }), repeats: FRIDAYS });
    b.tap(b.cell());
    await b.settle();
    expect(b.key("Cambia ora")["aria-label"]).toBe("Cambia ora, di sera");
    expect(b.now().some((e) => e.props["className"] === "k-partsun evening")).toBe(true);
  });

  it("with two uses, it stands under the keys of its own use", async () => {
    const b = await open(at("two uses or more on one day"));
    b.tap(b.cell());
    await b.settle();
    const second = b
      .now()
      .filter((e) => e.type === "button" && b.named(e.props) === "Cambia ora")[1]!;
    b.tap(second.props as Record<string, Fn>);
    expect(lines(b)).toEqual([
      ...["Cambia ora", "Ripeti", "Togli"],
      ...["[Cambia ora]", "Ripeti", "Togli", "PANEL"],
      ...["Prevedi un’altra volta alle 19:00", "Vai al giorno"],
    ]);
  });

  it("with two repeats, a key each by its hour, none opened for the user", async () => {
    const two = { ...FRIDAYS[0]!, blockId: BLOCK.replace("b", "c"), at: { minute: 420 } };
    const b = await open({ on: day(19, {}), repeats: [...FRIDAYS, two] });
    b.tap(b.cell());
    await b.settle();
    b.tap(b.key("Ripeti"));
    expect(() => panel(b)).toThrow("not drawn");
    b.tap(b.key("alle 07:00"));
    expect(lines(b)).toEqual([
      ...["Prevedi alle 18:00", "[Ripeti]", "Vai al giorno"],
      ...["alle 19:00", "[alle 07:00]", "PANEL"],
    ]);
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
    b.leave();
    for (const [state, key, to] of [
      ["today, its session running", "Riprendi", "/corpo/sessione/u1"],
      ["past, empty", "Vai al giorno", "/oggi/2026-12-15"],
    ] as const) {
      const x = await open(at(state));
      x.tap(x.cell());
      await x.settle();
      x.tap(x.key(key));
      expect([x.gone, x.acts]).toEqual([[to], []]);
      x.leave();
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
  expect(b.opened()).toEqual(["sabato 19", "Vai al giorno"]);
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
