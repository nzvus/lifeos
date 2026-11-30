import { describe, expect, it } from "vitest";
import { intakeOf } from "./intake";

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
