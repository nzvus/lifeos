// PAT-108, VIS-111 (types-left task 8, movimento task 7): an entry on the door shows no sentence
// and no pill — every fact a tile of its box or in its panel, said once (rule 03).
import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { kindRegistry } from "@lifeos/core/kinds";
import { FIELDS } from "./words";
import { SHOWN_ELSEWHERE } from "@/features/box/plan";
import { details } from "./details";
import { present } from "./present";
import { entryFace } from "./entry-face";
import { rowValue } from "./entry-grown";

const reg = kindRegistry();
const item = (kind: string, over: Partial<DayItem> = {}): DayItem => ({
  id: "x",
  kind: reg.get(kind),
  family: reg.get(kind).family,
  subcategory: null,
  status: "done",
  start: null,
  end: null,
  minute: null,
  item: null,
  blockId: null,
  values: {},
  lines: [],
  children: [],
  sets: [],
  money: null,
  fulfils: null,
  tags: [],
  source: "typed",
  confidence: "1",
  note: "",
  ...over,
});
const face = (i: DayItem, own = false) =>
  entryFace(present(i), { own, dose: null, head: rowValue(i) });

describe("a voce's line after its rows (PAT-108, VIS-111)", () => {
  it("a tragitto says its modo once: no sentence beside the tile (ATT-78)", () => {
    const trip = item("trip", {
      values: { mode: "mixed", distanceKm: "3", walkingM: "750" },
      start: new Date("2026-11-05T08:00:00Z"),
      end: new Date("2026-11-05T08:18:00Z"),
      note: "con la pioggia",
    });
    expect(present(trip).meta).toContain("misto");
    const f = face(trip);
    expect(f).not.toHaveProperty("meta");
    expect(f).not.toHaveProperty("pills");
    // its way and its note are in its box: a tile and a band
    const d = details(trip);
    expect(d.stats.map((s) => s.label)).toContain("Modo");
    expect(d.voce.note).toBe("con la pioggia");
  });

  it("no pill for what a tile says: stima, saltato, a digiuno, contesto (OBJ-79, ATT-144)", () => {
    const weighIn = item("weigh_in", {
      values: { weightKg: "76.3", fasted: true },
      confidence: "0.8",
      status: "skipped",
      tags: ["pre-workout"],
    });
    expect(present(weighIn).pills?.length).toBeGreaterThanOrEqual(4);
    expect(face(weighIn)).not.toHaveProperty("pills");
    const d = details(weighIn);
    expect(d.voce.estimate).toBeDefined();
    expect(d.voce.context).toBe("prima dell’allenamento");
    expect(d.stats.map((s) => s.key)).toContain("fasted");
  });

  it("a previsto's origin is no pill: it is a tile of its action row (PAT-97, Q-180)", () => {
    const f = entryFace(present(item("checkin", { status: "planned" })), {
      own: false,
      dose: null,
    });
    expect(f).not.toHaveProperty("pills");
  });

  it("a come stai under four readings says its umore on the head, from its row (ATT-34)", () => {
    const stai = item("checkin", { values: { mood: "4", energy: "3" } });
    expect(rowValue(stai)).toBe("4/5");
    expect(face(stai).value).toBe("4/5");
    // a number's row says nothing here: the type's own line does (steps, a weighIn)
    expect(rowValue(item("steps", { values: { steps: "9000" } }))).toBeNull();
    expect(rowValue(item("trip", { values: { distanceKm: "3" } }))).toBeNull();
  });

  it("a grown value is the head's when the type's own line says none", () => {
    const dose = { gauge: { share: 0.5, label: "x" }, value: "5/5" };
    const f = entryFace(present(item("checkin")), { own: false, dose });
    expect(f.value).toBe("5/5");
    expect(f.gauge).toEqual(dose.gauge);
  });

  it("a pasto keeps its dish, no pill: its contesto is a tile, as every voce's (ATT-144)", () => {
    const meal = item("meal", {
      subcategory: "lunch",
      values: { label: "Pasta al ragù", servings: "1.5" },
      tags: ["post-workout"],
    });
    const f = face(meal, true);
    expect(f.meta).toBe("Pasta al ragù");
    expect(f).not.toHaveProperty("pills");
    expect(details(meal).voce.context).toBe("dopo l’allenamento");
  });
});

describe("no raw field on a box (PAT-81; types-left weak point 4, «Tags book»)", () => {
  it("every field of a built-in type a box can show has its word", () => {
    // what `details` hands as a tile: a meal's and the water's box are their own
    const bare = reg.all
      .filter((k) => !["meal", "water"].includes(k.key))
      .flatMap((k) =>
        k.fields
          .filter((f) => !f.internal && f.type !== "ref" && !f.label)
          .filter((f) => !SHOWN_ELSEWHERE.has(f.key) && FIELDS[f.key] === undefined)
          .map((f) => k.key + "." + f.key),
      );
    expect(bare).toEqual([]);
  });
});
