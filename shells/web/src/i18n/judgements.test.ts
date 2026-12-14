import { describe, expect, it } from "vitest";
import { REGISTRY } from "@lifeos/core/engines/judgements";
import { criterionNote } from "./judgements";

describe("a criterion's colour is its place in its model (PAT-51, VIS-113; Q-318 (a))", () => {
  it("every criterion of every model carries its index in the model", () => {
    for (const m of REGISTRY)
      m.parts.forEach((p, i) => expect(criterionNote(m.id, p.key).place).toBe(i));
  });
  it("an unknown criterion has no place: the voto falls back to its row", () => {
    expect(criterionNote("food", "nope").place).toBeUndefined();
  });
});
