// PAT-108, PAT-30, VIS-102 (Q-75 (a)): a type's box hands everything by slot key, in a kit
// piece's shape; what its plan does not name is in a baseline that only shrinks.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACTS,
  at,
  BOX_TYPES,
  grownField,
  hands,
  missingSlots,
  odd,
  planBox,
  slotOfField,
  unplanned,
  entryType,
} from "./plan";

const nutrients = { macros: [{ key: "protein" as const, v: 13 }] };
const tile = (key: string) => ({ key, label: key, shown: "1" });
const BASELINE = join(__dirname, "box-baseline.json");

describe("planBox: the doors (PAT-30, VIS-102)", () => {
  it("keeps the plan's order, not the place's, and labels from i18n", () => {
    // the Library's meal: its context still words (the day's is an entry: tiles, ATT-144)
    const s = planBox("recipe", {
      doors: { context: { words: ["a"] }, servings: { word: "2" } },
    }).slots;
    expect(s.map((x) => x.key)).toEqual(["servings", "context"]);
    expect(s[0]?.label).toBe("Porzioni");
  });

  it("leaves out what the place has no data for (PRD-22) and names it", () => {
    expect(planBox("food", {}).slots).toEqual([]);
    // the food's level 1 since ORCA's Define (§356): uses, usual, price and doubts too
    expect(missingSlots("food", { nutrients: { nutrients } })).toEqual([
      // FD-94: where it comes from
      "origin",
      "nova",
      "uses",
      "usual",
      "price",
      "doubts",
      // types-left (ATT-149, ATT-156): its packs, its limiti per 100
      "packs",
      "limits",
      // FD-09: its «parte edibile»
      "edible",
      // an assunzione's dose (W-42)
      "doseName",
      "caffeine",
      "creatine",
      // one that was a typed pasto goes back (W-56)
      "turn",
    ]);
  });

  it("refuses a door that is not in the type's list", () => {
    expect(() => planBox("food", { doors: { usedIn: { word: "3" } } })).toThrow(/usedIn/);
    expect(() => planBox("exercise", { doors: { e1rm: { word: "85 kg" } } })).toThrow(
      /e1rm/,
    );
  });

  it("a composition may list its members by name (a scheda's esercizi)", () => {
    const s = planBox("routine", { doors: { exercises: { words: ["Squat"] } } }).slots;
    expect(s[0]?.label).toBe("Esercizi");
  });
});

describe("planBox: everything else by slot key (PAT-108)", () => {
  it("gives back the kit's props as handed: same order, the slot key gone", () => {
    const got = planBox("food", {
      misure: { slot: "nutrients", nutrients },
      facts: [...at("usual", [tile("usual")]), ...at("nova", [tile("nova")])],
      bands: [{ slot: "doubts", key: "doubts", note: { text: "x" } }],
    });
    expect(got.misure).toEqual({ nutrients });
    expect(got.facts).toEqual([tile("usual"), tile("nova")]);
    expect(got.bands).toEqual([{ key: "doubts", note: { text: "x" } }]);
    // nothing handed, nothing given back: the box's own defaults stay
    expect(Object.keys(planBox("food", {}))).toEqual(["slots"]);
  });

  it("refuses a slot key the type's list does not hold", () => {
    expect(() => planBox("food", { facts: at("sleepHours", [tile("x")]) })).toThrow(
      /food hands «sleepHours» as tile/,
    );
  });

  it("refuses a piece that is not the slot's shape", () => {
    // a food's nutrients are its measures cells, never a tile
    expect(() => planBox("food", { facts: at("nutrients", [tile("kcal")]) })).toThrow(
      /«nutrients» as tile/,
    );
    expect(() =>
      planBox("water", { bands: [{ slot: "week", key: "w", steps: [] }] }),
    ).toThrow(/«week» as steps/);
  });

  it("a voce's field goes under its plan's row when the plan names the field", () => {
    // ATT-28 «conditions» is the weigh-in's `fasted`
    expect(slotOfField("weigh_in", "fasted")).toBe("conditions");
    expect(hands("weigh_in")["conditions"]).toBe("tile");
    expect(slotOfField("weigh_in", "neckCm")).toBe("neckCm");
    // R3: a row that names several fields covers each of them (ATT-28, three conditions)
    expect(slotOfField("weigh_in", "afterToilet")).toBe("conditions");
    expect(slotOfField("weigh_in", "afterTraining")).toBe("conditions");
  });
});

// PAT-108, MOD-58 (types-left §2, his «yc» 29 Nov): one rule for every type says when a
// line is as planned; each rule also says what it does not cover.
describe("a line as planned, by rule (PAT-108, MOD-58)", () => {
  it("R1: a voce's stored field with no row is a tile edited in place (PRD-02, PAT-13)", () => {
    expect(odd("session", "rpe", "tile")).toBeNull();
    expect(odd("sleep", "bedAt", "tile")).toBeNull();
    // never another shape, never a key the registry does not hold, never an object
    expect(odd("session", "rpe", "panel")).toBe("no level-1 row");
    expect(odd("session", "madeUp", "tile")).toBe("no level-1 row");
    expect(odd("food", "madeUp", "tile")).toBe("no level-1 row");
  });

  it("R2: a grown value is drawn open by its panel, the same row over time", () => {
    expect(odd("weigh_in", "weightKg", "panel")).toBeNull();
    expect(odd("sleep", "hours", "panel")).toBeNull();
    expect(odd("intake", "compound", "panel")).toBeNull();
    // only the type's grown slot: a bar's row is no panel elsewhere
    expect(odd("meal", "compound", "panel")).toBe("its row asks bar");
    expect(odd("sleep", "hours", "tile")).toBe("no level-1 row");
  });

  it("R4: a row of member tiles draws a composition row", () => {
    expect(odd("exercise", "cube", "cube")).toBeNull();
    expect(odd("exercise", "uses", "pick")).toBeNull();
    expect(odd("water", "drinks", "steps")).toBeNull();
    expect(odd("food", "packs", "tile")).toBeNull();
    // a confezione's size, price and value are one member tile (ATT-150)
    for (const slot of ["pack", "packprice", "packvalue"])
      expect(odd("product", slot, "tile")).toBeNull();
    expect(odd("water", "week", "steps")).toBe("its row asks cells");
  });

  it("R5: a band that acts is its row in orca/actions.md, not an attribute", () => {
    expect(odd("food", "code", "barcode")).toBeNull();
    expect(odd("product", "code", "barcode")).toBe("no action row");
    const actions = readFileSync(
      join(__dirname, "../../../../../docs/spec/orca/actions.md"),
      "utf8",
    );
    for (const id of Object.values(ACTS).flatMap((a) => Object.values(a)))
      expect(actions, id).toContain("| " + id + " |");
  });

  it("R6, R8: the sibling type has the same row; a price and a record are a word", () => {
    for (const [type, slot] of [
      ["product", "usual"],
      ["intake", "cost"],
      ["food", "price"],
      ["product", "price"],
      ["exercise", "record"],
    ] as const)
      expect(odd(type, slot, "tile"), type + "." + slot).toBeNull();
    expect(odd("recipe", "servings", "word")).toBeNull();
    expect(odd("recipe", "context", "words")).toBeNull();
  });

  it("R7: a level-0 word is edited on its tile in the open box", () => {
    expect(odd("food", "group", "tile")).toBeNull();
    expect(odd("product", "group", "tile")).toBeNull();
    // a level-0 bar is not: the food's kcal per 100 is no tile
    expect(odd("food", "kcal100", "tile")).toBe("no level-1 row");
  });

  it("every voce is on the door: its fields, what every voce has, its grown value", () => {
    // steps and come stai have no list of their own: their rows give it (types-left §4)
    expect(hands("steps")).toMatchObject({ steps: "panel", level: "tile", note: "note" });
    expect(hands("checkin")).toMatchObject({ mood: "panel", energy: "tile" });
    expect(grownField("steps")).toEqual({
      key: "steps",
      slot: "steps",
      question: "reach",
    });
    expect(grownField("checkin")?.question).toBe("trend");
    // a trip's km is a reach too; a cucinato's porzioni a word: no grown value
    expect(grownField("trip")?.key).toBe("distanceKm");
    expect(grownField("batch")).toBeNull();
    expect(odd("steps", "steps", "panel")).toBeNull();
    expect(odd("checkin", "mood", "panel")).toBeNull();
    // OBJ-79 on every entry, never on an object
    for (const [slot, shape] of [
      ["note", "note"],
      ["estimate", "tile"],
      ["origin", "tile"],
    ] as const)
      expect(odd("trip", slot, shape), slot).toBeNull();
    expect(hands("food")["note"]).toBeUndefined();
    // his own tracker: checked as the bare entry
    expect(entryType("my_tracker")).toBe("voce");
    expect(entryType("steps")).toBe("steps");
    expect(planBox("voce", { facts: at("field", [tile("x")]) }).facts).toEqual([
      tile("x"),
    ]);
  });

  it("Q-100 (a): an amount with no goal of his is a number on its tile (ATT-26, 80, 81, 89…91)", () => {
    for (const [type, slot] of [
      ["steps", "onFeetH"],
      ["steps", "walkingMin"],
      ["trip", "walkingM"],
      ["route", "mode"],
      ["route", "distanceKm"],
      ["route", "durationMin"],
      ["route", "walkingM"],
    ] as const)
      expect(odd(type, slot, "tile"), type + "." + slot).toBeNull();
    // the route is on the door (PAT-108): what it hands, nothing unplanned
    expect(unplanned("route")).toEqual([]);
    // its uses stay cells on the head, never a tile (ATT-113)
    expect(odd("route", "uses", "tile")).toBe("no level-1 row");
    // steps's own count still asks reach: its panel against his goal (ATT-25)
    expect(grownField("steps")?.question).toBe("reach");
  });

  it("R9: what is left waits for a sight — the limiti, the vita, the e1RM", () => {
    expect(BOX_TYPES.flatMap(unplanned).sort()).toEqual([
      "exercise.e1rm:tile",
      "food.salt:tile",
      "food.saturatedFat:tile",
      "food.sugars:tile",
      "product.salt:tile",
      "product.saturatedFat:tile",
      "product.sugars:tile",
      "weigh_in.waistCm:tile",
    ]);
    expect(odd("weigh_in", "waistCm", "tile")).toBe("its row asks line");
  });
});

describe("the box's baseline (PAT-108, PRD-31): only shrinks", () => {
  const now = BOX_TYPES.flatMap(unplanned).sort();
  if (process.env["BOX_BASELINE_UPDATE"] === "seed")
    writeFileSync(BASELINE, JSON.stringify(now, null, 2) + "\n");
  const kept = JSON.parse(readFileSync(BASELINE, "utf8")) as string[];

  it("no new line the plan does not name", () => {
    expect(now.filter((x) => !kept.includes(x))).toEqual([]);
  });
  it("a line now as planned leaves the baseline", () => {
    expect(kept.filter((x) => !now.includes(x))).toEqual([]);
  });
});

describe("no box drawn around the door (PAT-108)", () => {
  // every `<PlanBox>` and `<MealBox>` of a feature or a page takes its data props from
  // `planBox` (spread), never written by hand; the gallery shows the kit's own samples
  const roots = [join(__dirname, ".."), join(__dirname, "../../app")];
  const files = roots.flatMap((r) =>
    (readdirSync(r, { recursive: true }) as string[])
      .filter(
        (f) => f.endsWith(".tsx") && !f.includes(".test.") && !/\(gallery\)\/kit\//.test(f),
      )
      .map((f) => join(r, f)),
  );
  it("slots, misure, instruments, facts and bands are never a hand-written attribute", () => {
    const found: string[] = [];
    for (const f of files) {
      const lines = readFileSync(f, "utf8").split("\n");
      lines.forEach((l, i) => {
        const m = /^(\s*)<(PlanBox|MealBox)$/.exec(l);
        if (!m) return;
        const end = lines.findIndex((x, j) => j > i && x === m[1] + "/>");
        for (const a of lines.slice(i, end))
          if (
            new RegExp("^" + m[1] + "  (slots|misure|instruments|facts|bands)=").test(a)
          )
            found.push(f.split("/src/")[1] + ": " + a.trim().slice(0, 40));
      });
    }
    expect(found).toEqual([]);
  });
  it("finds the boxes it checks", () => {
    const n = files.filter((f) => /<(PlanBox|MealBox)\n/.test(readFileSync(f, "utf8")));
    expect(n.length).toBeGreaterThanOrEqual(6);
  });
});
