// PAT-108, PAT-30, VIS-102 (Q-75 (a)): a type's box hands everything by slot key, in a kit
// piece's shape; what its plan does not name is in a baseline that only shrinks.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  at,
  BOX_TYPES,
  hands,
  missingSlots,
  planBox,
  slotOfField,
  unplanned,
} from "./plan";

const nutrients = { macros: [{ key: "protein" as const, v: 13 }] };
const trend = { x: ["a", "b"], y: [80, 85], unit: "kg", lo: 80, hi: 85 };
const tile = (key: string) => ({ key, label: key, shown: "1" });
const BASELINE = join(__dirname, "box-baseline.json");

describe("planBox: the doors (PAT-30, VIS-102)", () => {
  it("keeps the plan's order, not the place's, and labels from i18n", () => {
    const s = planBox("meal", {
      doors: { context: { words: ["a"] }, servings: { word: "2" } },
    }).slots;
    expect(s.map((x) => x.key)).toEqual(["servings", "context"]);
    expect(s[0]?.label).toBe("Porzioni");
  });

  it("leaves out what the place has no data for (PRD-22) and names it", () => {
    expect(planBox("food", {}).slots).toEqual([]);
    // the cibo's level 1 since ORCA's Define (§356): uses, usual, price and doubts too
    expect(missingSlots("food", { nutrients: { nutrients } })).toEqual([
      "nova",
      "uses",
      "usual",
      "price",
      "doubts",
    ]);
  });

  it("refuses a door that is not in the type's list", () => {
    expect(() => planBox("food", { doors: { usedIn: { word: "3" } } })).toThrow(/usedIn/);
    expect(() =>
      planBox("exercise", { doors: { e1rm: { trend, value: "85 kg" } } }),
    ).toThrow(/e1rm/);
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
    // a cibo's nutrients are its misure cells, never a tile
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
        (f) => f.endsWith(".tsx") && !f.includes(".test.") && !/\(app\)\/kit\//.test(f),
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
