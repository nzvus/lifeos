import { describe, expect, it } from "vitest";
import { intakeOf, per100Of, perDose, typedIntake } from "./intake";

// FD-64 (Q-132 (a), Q-145 (a)): one mark «presa a dosi», proposed by a compound (FD-65).
describe("what is an «assunzione» (FD-64)", () => {
  it("the capsule (caffeine) is proposed, its dose his usual 7,2 g", () => {
    expect(
      intakeOf({
        compounds: { caffeine: "1389" },
        stored: {},
        lastQty: "7.200",
      }),
    ).toEqual({ dose: "7.2", doseName: null, chosen: false });
  });
  it("creatine he marked, its «Di solito» named", () => {
    expect(
      intakeOf({
        compounds: { creatine: "100" },
        stored: { intake: true, dose: "3", doseName: "misurino" },
        lastQty: "3.41",
      }),
    ).toEqual({ dose: "3", doseName: "misurino", chosen: true });
  });
  it("FD-65: alcohol and EPA+DHA never propose it: a beer, a salmon", () => {
    const f = (compounds: Record<string, string>) =>
      intakeOf({ compounds, stored: {}, lastQty: "330" });
    expect(f({ alcohol: "4" })).toBeNull();
    expect(f({ epa_dha: "1800" })).toBeNull();
  });
  it("FD-65: a compound proposes it whatever its kcal (an energy drink: taurine)", () => {
    expect(
      intakeOf({ compounds: { taurine: "400" }, stored: {}, lastQty: "250" }),
    ).toEqual({ dose: "250", doseName: null, chosen: false });
  });
  it("Q-145 (a): no kcal guess — Sale, Gran Brodo, Coca-Cola Zero are not proposed", () => {
    expect(intakeOf({ stored: {}, lastQty: "5" })).toBeNull();
  });
  it("Q-145 (a): a «Di solito» alone does not make one (Noci); his mark does (Magnesio)", () => {
    expect(intakeOf({ stored: { dose: "30" }, lastQty: "30" })).toBeNull();
    expect(intakeOf({ stored: { intake: true, dose: "2" }, lastQty: null })).toEqual({
      dose: "2",
      doseName: null,
      chosen: true,
    });
  });
  it("he can say no to a coffee; with no quantity yet nothing is offered", () => {
    expect(
      intakeOf({
        compounds: { caffeine: "40" },
        stored: { intake: false },
        lastQty: "30",
      }),
    ).toBeNull();
    expect(
      intakeOf({ compounds: { caffeine: "40" }, stored: {}, lastQty: null }),
    ).toBeNull();
  });
});

describe("an assunzione typed with its dose (W-42)", () => {
  it("its name, then what one dose weighs", () => {
    expect(typedIntake("Magnesio 3 g")).toEqual({
      name: "Magnesio",
      dose: "3",
      unit: "g",
    });
    expect(typedIntake(" Vitamina B12  0,5g ")).toEqual({
      name: "Vitamina B12",
      dose: "0.5",
      unit: "g",
    });
    expect(typedIntake("Sciroppo 15 ML")).toMatchObject({ dose: "15", unit: "ml" });
  });
  it("no weight, no dose: never a guessed one", () => {
    for (const t of [
      "Magnesio",
      "Vitamina B12",
      "Magnesio 0 g",
      "3 g",
      "Magnesio 3 kg",
      "",
    ])
      expect(typedIntake(t), t).toBeNull();
  });
  it("what a dose carries is kept per 100 eaten and read back", () => {
    expect(per100Of(80, 7.2)).toBeCloseTo(1111.111, 3);
    expect(perDose(per100Of(80, 7.2), 7.2)).toBe(80);
    // the share eaten of what is weighed (FD-09)
    expect(perDose(per100Of(3, 5, 50), 5, 50)).toBe(3);
  });
});
