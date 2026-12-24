import { describe, expect, it } from "vitest";
import {
  buildThings,
  daysOf,
  isLine,
  isTraining,
  itemKey,
  kindKey,
  lastNumbers,
  rankNow,
} from "./things";

const things = buildThings({
  items: [
    { id: "porridge", name: "Porridge", type: "recipe" },
    { id: "noci", name: "Noci", type: "food" },
    { id: "creatina", name: "Creatina", type: "intake" },
  ],
  kinds: [{ key: "weigh_in", name: "Peso" }],
  uses: [
    { key: itemKey("porridge"), day: "2026-11-28", minute: 7 * 60 },
    { key: itemKey("porridge"), day: "2026-11-29", minute: 7 * 60 + 30 },
    { key: itemKey("noci"), day: "2026-11-27", minute: 16 * 60 },
    { key: itemKey("noci"), day: "2026-11-28", minute: 16 * 60 },
    { key: itemKey("noci"), day: "2026-11-29", minute: 16 * 60 },
    { key: kindKey("weigh_in"), day: "2026-11-29", minute: 6 * 60 + 50 },
    { key: itemKey("gone"), day: "2026-11-29", minute: 9 * 60 },
  ],
});

describe("one list of things (PAT-109, Q-264 (a))", () => {
  it("every item and kind once, keyed the same everywhere, its uses newest first", () => {
    expect(things.map((t) => t.key)).toEqual([
      "item:porridge",
      "item:noci",
      "item:creatina",
      "kind:weigh_in",
    ]);
    expect(things[0]!.uses).toEqual([
      { day: "2026-11-29", minute: 450 },
      { day: "2026-11-28", minute: 420 },
    ]);
    expect(things[2]!.uses).toEqual([]);
  });

  it("counts days, and days near a minute across midnight (MOD-51's ± 90 min)", () => {
    expect(daysOf(things[0]!, 8 * 60)).toEqual({ all: 2, near: 2 });
    expect(daysOf(things[0]!, 8 * 60 + 59)).toEqual({ all: 2, near: 1 });
    const late = buildThings({
      items: [{ id: "x", name: "X", type: "food" }],
      kinds: [],
      uses: [{ key: "item:x", day: "2026-11-29", minute: 23 * 60 + 30 }],
    });
    expect(daysOf(late[0]!, 30).near).toBe(1);
  });
});

describe("«Adesso» (PAT-42)", () => {
  it("near the hour first, then use, then the name", () => {
    expect(rankNow(things, 7 * 60).map((t) => t.name)).toEqual([
      "Porridge",
      "Peso",
      "Noci",
      "Creatina",
    ]);
    expect(rankNow(things, 16 * 60).map((t) => t.name)).toEqual([
      "Noci",
      "Porridge",
      "Peso",
      "Creatina",
    ]);
  });

  it("his preferiti first, in his order (Q-135 (a))", () => {
    expect(
      rankNow(things, 7 * 60, ["item:creatina", "item:noci"]).map((t) => t.name),
    ).toEqual(["Creatina", "Noci", "Porridge", "Peso"]);
  });
});

describe("lastNumbers: what one tap logs again, on a kind's row (PAT-107, PAT-60)", () => {
  it("the newest voce's number, today's included; a newest one with none gives none", () => {
    const n = lastNumbers([
      // newest first, as `readUses` gives them
      { key: itemKey("noci"), day: "2026-11-30", minute: 960 },
      { key: kindKey("water"), day: "2026-11-30", minute: 480, value: 300 },
      { key: kindKey("water"), day: "2026-11-30", minute: 420, value: 750 },
      { key: kindKey("weigh_in"), day: "2026-11-30", minute: 400 },
      { key: kindKey("water"), day: "2026-11-29", minute: 600, value: 500 },
      { key: kindKey("weigh_in"), day: "2026-11-28", minute: 400, value: 76.4 },
    ]);
    expect([...n]).toEqual([[kindKey("water"), 300]]);
  });
});

describe("the schede and esercizi in the add (Q-296 (a), PAT-109, MOD-51)", () => {
  const things = buildThings({
    items: [
      { id: "f", name: "Avena", type: "food" },
      { id: "r", name: "Push", type: "routine" },
      { id: "x", name: "Pulley row", type: "exercise" },
    ],
    kinds: [],
    uses: [
      { key: itemKey("r"), day: "2026-11-28", minute: 18 * 60 },
      { key: itemKey("r"), day: "2026-11-25", minute: 18 * 60 + 30 },
      { key: itemKey("x"), day: "2026-11-27", minute: 18 * 60 },
      // a session with no clock time: counted in its days, never near now
      { key: itemKey("x"), day: "2026-11-24", minute: NaN },
    ],
  });
  it("a scheda and an esercizio are things, one chip apart from the righe", () => {
    expect(things.filter(isTraining).map((t) => t.name)).toEqual(["Push", "Pulley row"]);
    expect(things.filter(isLine).map((t) => t.name)).toEqual(["Avena"]);
  });
  it("ranked «Adesso» with the rest: at 18:00 the scheda, then the esercizio, then the cibo", () => {
    expect(rankNow(things, 18 * 60).map((t) => t.name)).toEqual([
      "Push",
      "Pulley row",
      "Avena",
    ]);
    expect(daysOf(things[2]!, 18 * 60)).toEqual({ all: 2, near: 1 });
  });
});
