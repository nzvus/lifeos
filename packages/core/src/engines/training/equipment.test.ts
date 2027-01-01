import { describe, expect, it } from "vitest";
import {
  equipmentOf,
  learnStep,
  parseRack,
  rackFor,
  rackNext,
  rackStep,
  rackText,
  sidesOf,
  stepFor,
} from "./equipment";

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

  describe("his rack (Q-361 (a), TR-02)", () => {
    // His 4 Dec: 2–10, 12,5, 14, 15, 17,5, 20, then every 2,5.
    const rack = parseRack("2-10 12,5 14 15 17,5 20 22,5 25 27,5")!;
    it("reads his words as kg each, sorted, and writes them back", () => {
      expect(rack).toEqual([
        2, 3, 4, 5, 6, 7, 8, 9, 10, 12.5, 14, 15, 17.5, 20, 22.5, 25, 27.5,
      ]);
      expect(rackText(rack)).toBe("2–10 12,5 14 15 17,5 20 22,5 25 27,5");
      expect(parseRack("2, 4, 6")).toEqual([2, 4, 6]);
      expect(parseRack("tanti")).toBeNull();
      expect(parseRack("10")).toBeNull();
      expect(parseRack("10 12 250")).toBeNull();
      expect(parseRack("0 5 10")).toBeNull();
      // «10,12» alone is ten and twelve hundredths: a list with commas only is refused (W-279)
      expect(parseRack("10,12,14")).toBeNull();
    });
    it("up and down go to the next dumbbell he has, on the total", () => {
      const up = (total: number) => total + rackStep(rack, total);
      const down = (total: number) => total - rackStep(rack, total - 0.01);
      expect(up(35)).toBe(40); // 17,5 → 20, not 19,5
      expect(up(25)).toBe(28); // 12,5 → 14
      expect(up(28)).toBe(30); // 14 → 15
      expect(up(18)).toBe(20); // 9 → 10
      expect(down(35)).toBe(30); // 17,5 → 15
      expect(down(25)).toBe(20); // 12,5 → 10
      expect(up(55)).toBe(60); // beyond the list: its last gap
    });
    it("is read only for dumbbells, and his own step still wins", () => {
      expect(stepFor({ equipment: "dumbbell" }, 35, rack)).toBe(5);
      expect(stepFor({ equipment: "dumbbell" }, 35)).toBe(4);
      expect(stepFor({ equipment: "dumbbell", loadStepKg: 2.5 }, 35, rack)).toBe(2.5);
      expect(stepFor({ equipment: "machine" }, 35, rack)).toBe(5);
    });
    it("the next dumbbell from the one held, either way; none past its ends (W-222)", () => {
      expect(rackNext(rack, 10, false)).toBe(9); // never 7,5: the gap above 10
      expect(rackNext(rack, 10, true)).toBe(12.5);
      expect(rackNext(rack, 7.5, false)).toBe(7); // a load off the rack: the pair beside it
      expect(rackNext(rack, 7.5, true)).toBe(8);
      expect(rackNext(rack, 2, false)).toBeNull();
      expect(rackNext(rack, 27.5, true)).toBeNull();
      expect(rackFor({ equipment: "dumbbell" }, rack)).toBe(rack);
      expect(rackFor({ equipment: "dumbbell", loadStepKg: 2.5 }, rack)).toBeNull();
      expect(rackFor({ equipment: "barbell" }, rack)).toBeNull();
      expect(rackFor({ equipment: "dumbbell" }, null)).toBeNull();
    });
  });
});
