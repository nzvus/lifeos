import { describe, expect, it } from "vitest";
import type { Block } from "./blocks";
import { dayBlocks, lastDone, type PlanEntry } from "./day-blocks";

const block = (id: string, over: Partial<Block> = {}): Block => ({
  id,
  name: id,
  area: "Cibo",
  items: [],
  kind: null,
  defaults: {},
  when: { kind: "none" },
  durationMin: null,
  recurrence: { type: "daily" },
  ...over,
});
const items = (...ids: string[]) => ids.map((itemId) => ({ itemId, quantity: null }));
const KINDS: Record<string, string> = {
  avena: "meal",
  merluzzo: "meal",
  ceci: "meal",
  caffe: "meal",
  push: "session",
};
const kindOf = (id: string) => KINDS[id] ?? null;
let n = 0;
const entry = (over: Partial<PlanEntry>): PlanEntry => ({
  id: "v" + n++,
  day: "2026-11-10",
  kind: "meal",
  itemId: null,
  category: null,
  minute: null,
  status: "done",
  ...over,
});
const DAY = "2026-11-10"; // a Tuesday

describe("the Piano of a day from blocchi (PL-40)", () => {
  it("PL-01 / PL-40: «AVENA · ogni giorno 07:30» is planned at 07:30 until the day has its voce", () => {
    const breakfast = block("colazione", {
      items: items("avena"),
      when: { kind: "time", atMin: 450 },
    });
    const planned = dayBlocks({
      day: DAY,
      blocks: [breakfast],
      kindOf,
      voci: [],
      history: [],
    });
    expect(planned).toMatchObject([
      { key: "block:colazione", itemId: "avena", kind: "meal", minute: 450 },
    ]);
    // Any status covers it: a skipped breakfast is not planned again.
    for (const status of ["done", "planned", "skipped"] as const)
      expect(
        dayBlocks({
          day: DAY,
          blocks: [breakfast],
          kindOf,
          voci: [entry({ itemId: "avena", status, minute: 470 })],
          history: [],
        }),
      ).toEqual([]);
  });

  it("PL-02: a rotation takes the object after the last one done", () => {
    const dinner = block("cena", { items: items("merluzzo", "ceci") });
    const yesterday = entry({ day: "2026-11-09", itemId: "merluzzo", minute: 1200 });
    expect(lastDone([dinner], [yesterday]).get("cena")).toBe("merluzzo");
    const [p] = dayBlocks({
      day: DAY,
      blocks: [dinner],
      kindOf,
      voci: [],
      history: [yesterday],
    });
    expect(p).toMatchObject({ itemId: "ceci" });
    // An archived object leaves the rotation.
    const [q] = dayBlocks({
      day: DAY,
      blocks: [dinner],
      kindOf,
      live: new Set(["merluzzo"]),
      voci: [],
      history: [yesterday],
    });
    expect(q).toMatchObject({ itemId: "merluzzo" });
  });

  it("PL-03: an abitudine is covered by a voce of its type and category, any status", () => {
    const studyBlock = block("studio", {
      area: "Mente",
      kind: "activity",
      defaults: { category: "study" },
    });
    const walk = entry({ kind: "activity", category: "walk" });
    expect(
      dayBlocks({ day: DAY, blocks: [studyBlock], kindOf, voci: [walk], history: [] }),
    ).toMatchObject([{ key: "block:studio", kind: "activity", itemId: null }]);
    const study = entry({ kind: "activity", category: "study", status: "skipped" });
    expect(
      dayBlocks({ day: DAY, blocks: [studyBlock], kindOf, voci: [study], history: [] }),
    ).toEqual([]);
  });

  it("PL-11 / PL-30: caffè 30 min before the session: from its previsto time, then its fatto one", () => {
    const gym = block("palestra", {
      area: "Corpo",
      items: items("push"),
      when: { kind: "time", atMin: 480 },
    });
    const coffee = block("caffe", {
      items: items("caffe"),
      when: { kind: "before", anchorId: "palestra", offsetMin: 30 },
    });
    const ahead = dayBlocks({
      day: DAY,
      blocks: [gym, coffee],
      kindOf,
      voci: [],
      history: [],
    });
    expect(ahead.map((p) => [p.key, p.minute])).toEqual([
      ["block:caffe", 450],
      ["block:palestra", 480],
    ]);
    // The session done at 08:40: the still-previsto caffè moves to 08:10.
    const done = entry({ kind: "session", itemId: "push", minute: 520 });
    expect(
      dayBlocks({
        day: DAY,
        blocks: [gym, coffee],
        kindOf,
        voci: [done],
        history: [],
      }),
    ).toMatchObject([{ key: "block:caffe", minute: 490 }]);
  });

  it("PL-12: no time → the earliest time on the last same weekday he did that blocco, never a fixed hour", () => {
    const lunch = block("pranzo", { items: items("merluzzo") });
    const history = [
      entry({ day: "2026-11-03", itemId: "merluzzo", minute: 790 }),
      entry({ day: "2026-11-03", itemId: "merluzzo", minute: 760 }),
      entry({ day: "2026-11-09", itemId: "merluzzo", minute: 700 }),
    ];
    expect(
      dayBlocks({ day: DAY, blocks: [lunch], kindOf, voci: [], history })[0]!.minute,
    ).toBe(760);
    expect(
      dayBlocks({ day: DAY, blocks: [lunch], kindOf, voci: [], history: [] })[0]!.minute,
    ).toBeNull();
  });

  it("PL-30 / PL-33: a ciclo's step plans its scheda; a session that day covers it", () => {
    const steps = [{ cycleId: "pplcr", label: "Push", itemId: "push" }];
    const lastTuesday = entry({
      day: "2026-11-03",
      kind: "session",
      itemId: "push",
      minute: 1080,
    });
    expect(
      dayBlocks({
        day: DAY,
        blocks: [],
        kindOf,
        voci: [],
        history: [lastTuesday],
        steps,
      }),
    ).toMatchObject([
      { key: "step:pplcr", step: { label: "Push" }, kind: "session", minute: 1080 },
    ]);
    const trained = entry({ kind: "session", itemId: "legs", minute: 600 });
    expect(
      dayBlocks({ day: DAY, blocks: [], kindOf, voci: [trained], history: [], steps }),
    ).toEqual([]);
  });

  it("PL-01: a blocco that holds nothing, or only archived objects, plans nothing", () => {
    const empty = block("vuoto", { when: { kind: "time", atMin: 600 } });
    const gone = block("finito", { items: items("avena") });
    expect(
      dayBlocks({
        day: DAY,
        blocks: [empty, gone],
        kindOf,
        live: new Set(),
        voci: [],
        history: [],
      }),
    ).toEqual([]);
  });

  it("PL-20: a blocco whose frequency does not fall on the day plans nothing", () => {
    const lun = block("lun", {
      items: items("avena"),
      recurrence: { type: "weekdays", days: [1] },
    });
    expect(dayBlocks({ day: DAY, blocks: [lun], kindOf, voci: [], history: [] })).toEqual(
      [],
    );
  });
  it("PL-30 / PL-11 (Q-18 (a)): a step's blocchi «nel ciclo» are planned on its day only, the caffè 30 min before the Push", () => {
    const inCycle = { type: "inCycle" } as const;
    const push = block("b-push", {
      area: "Corpo",
      items: items("push"),
      when: { kind: "time", atMin: 480 },
      recurrence: inCycle,
    });
    const coffee = block("b-caffe", {
      items: items("caffe"),
      when: { kind: "before", anchorId: "b-push", offsetMin: 30 },
      recurrence: inCycle,
    });
    const step = {
      cycleId: "plprr",
      label: "Push",
      itemId: "push",
      blockIds: ["b-push", "b-caffe"],
    };
    const planned = dayBlocks({
      day: DAY,
      blocks: [push, coffee],
      kindOf,
      voci: [],
      history: [],
      steps: [step],
    });
    expect(planned).toMatchObject([
      { key: "block:b-caffe", itemId: "caffe", minute: 450, step: { label: "Push" } },
      { key: "block:b-push", itemId: "push", minute: 480, step: { label: "Push" } },
    ]);
    // On Rest (no step due) a blocco «nel ciclo» plans nothing by itself.
    expect(
      dayBlocks({ day: DAY, blocks: [push, coffee], kindOf, voci: [], history: [] }),
    ).toEqual([]);
    // The session done at 08:40 covers the Push; the caffè follows its done time (PL-11).
    const done = entry({ kind: "session", itemId: "push", minute: 520 });
    expect(
      dayBlocks({
        day: DAY,
        blocks: [push, coffee],
        kindOf,
        voci: [done],
        history: [],
        steps: [step],
      }),
    ).toMatchObject([{ key: "block:b-caffe", minute: 490 }]);
  });

  it("PL-43: «Sposta questa volta» moves one line; what is anchored to it follows, the rest stays", () => {
    const inCycle = { type: "inCycle" } as const;
    const push = block("b-push", {
      area: "Corpo",
      items: items("push"),
      when: { kind: "time", atMin: 480 },
      recurrence: inCycle,
    });
    const coffee = block("b-caffe", {
      items: items("caffe"),
      when: { kind: "before", anchorId: "b-push", offsetMin: 30 },
      recurrence: inCycle,
    });
    const dinner = block("b-cena", {
      items: items("merluzzo"),
      when: { kind: "time", atMin: 1260 },
      recurrence: inCycle,
    });
    const step = {
      cycleId: "plprr",
      label: "Push",
      itemId: "push",
      blockIds: ["b-push", "b-caffe", "b-cena"],
      at: { "b-push": 18 * 60 + 30 },
    };
    const day = (entries: PlanEntry[]) =>
      dayBlocks({
        day: DAY,
        blocks: [push, coffee, dinner],
        kindOf,
        voci: entries,
        history: [],
        steps: [step],
      });
    // The Push at 18:30, the caffè 30 min before it; the dinner of the same step stays at 21:00.
    expect(day([])).toMatchObject([
      { key: "block:b-caffe", minute: 1080 },
      { key: "block:b-push", minute: 1110 },
      { key: "block:b-cena", minute: 1260 },
    ]);
    // The Push done at 08:40: the caffè follows the done time (PL-11), not the move.
    expect(day([entry({ kind: "session", itemId: "push", minute: 520 })])).toMatchObject([
      { key: "block:b-caffe", minute: 490 },
      { key: "block:b-cena", minute: 1260 },
    ]);
    // A step that holds its routine directly moves as «step».
    expect(
      dayBlocks({
        day: DAY,
        blocks: [],
        kindOf,
        voci: [],
        history: [],
        steps: [{ cycleId: "c", label: "Push", itemId: "push", at: { step: 1110 } }],
      }),
    ).toMatchObject([{ key: "step:c", minute: 1110 }]);
  });

  it("PL-30 / PL-11 (Q-24 (a)): a blocco «nel ciclo» anchored to a step's blocco comes with it, chains too; alone it plans nothing", () => {
    const inCycle = { type: "inCycle" } as const;
    const push = block("b-push", {
      items: items("push"),
      when: { kind: "time", atMin: 480 },
      recurrence: inCycle,
    });
    const coffee = block("b-caffe", {
      items: items("caffe"),
      when: { kind: "before", anchorId: "b-push", offsetMin: 30 },
      recurrence: inCycle,
    });
    const oats = block("b-avena", {
      items: items("avena"),
      when: { kind: "before", anchorId: "b-caffe", offsetMin: 30 },
      recurrence: inCycle,
    });
    // A daily blocco anchored to the Push is planned by its own frequency, not by the step.
    const daily = block("b-daily", {
      items: items("merluzzo"),
      when: { kind: "after", anchorId: "b-push", offsetMin: 60 },
      recurrence: { type: "weekdays", days: [1] },
    });
    const all = [push, coffee, oats, daily];
    const step = {
      cycleId: "plprr",
      label: "Push",
      itemId: "push",
      blockIds: ["b-push"],
    };
    expect(
      dayBlocks({
        day: DAY,
        blocks: all,
        kindOf,
        voci: [],
        history: [],
        steps: [step],
      }).map((x) => [x.key, x.minute, x.step?.label]),
    ).toEqual([
      ["block:b-avena", 420, "Push"],
      ["block:b-caffe", 450, "Push"],
      ["block:b-push", 480, "Push"],
    ]);
    // On Rest: none of them.
    expect(dayBlocks({ day: DAY, blocks: all, kindOf, voci: [], history: [] })).toEqual(
      [],
    );
  });
});
