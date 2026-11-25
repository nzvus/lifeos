import { describe, expect, it } from "vitest";
import { equipmentOf, learnStep, sidesOf, stepFor } from "./equipment";

describe("an esercizio's facts (target.md §7.4, TR-02)", () => {
  it("his 25 Nov: with no step set, the one his own loads show (TR-02)", () => {
    // Shoulder press at 25 · 30 kg and the pec deck at 35 · 40 · 45 · 50: his machines step by 5;
    // the default 2,5 proposed 32,5 kg three sessions in a row.
    expect(learnStep([35, 40, 45, 50, 45])).toBe(5);
    expect(learnStep([55, 60, 62.5])).toBe(2.5);
    expect(learnStep([25, 30])).toBeNull(); // two loads cannot say
    expect(stepFor({ equipment: null, learntStepKg: 5 }, 30)).toBe(5);
    expect(stepFor({ equipment: null, loadStepKg: 2.5, learntStepKg: 5 }, 30)).toBe(2.5);
    expect(stepFor({ equipment: "dumbbell", learntStepKg: 5 }, 30)).toBe(4);
  });
  it("the load step: his own first, else by equipment", () => {
    expect(stepFor({ equipment: "machine", loadStepKg: 7 }, 50)).toBe(7);
    expect(stepFor({ equipment: "machine" }, 50)).toBe(5);
    expect(stepFor({ equipment: "cable" }, 10)).toBe(2.5);
    expect(stepFor({ equipment: "dumbbell" }, 30)).toBe(4); // 2 × 15 kg → 2 × 17 kg
    expect(stepFor({ equipment: "barbell" }, 60)).toBe(2.5);
    expect(stepFor({ equipment: null }, 10)).toBe(1);
  });
  it("older Italian equipment words read as their key", () => {
    expect(equipmentOf("Manubri")).toBe("dumbbell");
    expect(equipmentOf("macchina")).toBe("machine");
    expect(equipmentOf("barbell")).toBe("barbell");
    expect(equipmentOf("trave")).toBeNull();
  });
  it("sides: the new field wins, else the old yes/no", () => {
    expect(sidesOf("per_side", false)).toBe("per_side");
    expect(sidesOf(null, true)).toBe("one_at_a_time");
    expect(sidesOf(undefined, false)).toBe("both");
  });
});
