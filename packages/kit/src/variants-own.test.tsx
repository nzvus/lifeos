import { describe, expect, it } from "vitest";
import { nextPick } from "./PlanBox";

describe("a variants row's own (ADR-0068, W-188: a cibo's marche and their mean)", () => {
  it("the lit tile tapped again is none: the thing's own shows (Q-194 (a); ADR-0068, W-188)", () => {
    expect(nextPick("b", "b")).toBeUndefined();
    expect(nextPick("b", "a")).toBe("a");
    expect(nextPick(undefined, "a")).toBe("a");
  });
});
