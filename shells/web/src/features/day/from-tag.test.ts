import { describe, expect, it } from "vitest";
import { fromTag } from "./from-tag";
import { plan } from "@/i18n/plan";

const day = "2026-12-01";
const cycles = [{ cycle: "PPLCR", label: "Legs", cycleId: "c1", blockIds: ["b1"] }];

describe("fromTag — where a previsto comes from (PAT-97, Q-180 (a))", () => {
  it("a previsto put by hand says nothing: no «solo questo giorno» (his 1 Dec «scritta fantasma»)", () => {
    expect(fromTag({ status: "planned", blockId: null }, cycles, day)).toBeNull();
  });

  it("a ciclo's step names the ciclo and opens it on that day", () => {
    expect(fromTag({ status: "planned", blockId: "b1" }, cycles, day)).toEqual({
      t: "PPLCR · Legs",
      href: "/oggi/ciclo/c1?giorno=" + day,
    });
  });

  it("a blocco outside a ciclo opens its blocco", () => {
    expect(fromTag({ status: "planned", blockId: "b2" }, cycles, day)).toEqual({
      t: plan.day.fromPlan,
      href: "/oggi/blocco/b2",
    });
  });

  it("a voce that is not a previsto has no origin", () => {
    expect(fromTag({ status: "done", blockId: "b1" }, cycles, day)).toBeNull();
  });
});
