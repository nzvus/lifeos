// MOD-02, PAT-04: one type's own words on its box come from one map by type key; every key
// of it is a type of the registry, so a renamed or removed type cannot leave a dead entry.
import { describe, expect, it } from "vitest";
import { BUILTIN_KINDS, kindSchema } from "@lifeos/core/kinds";
import { OWN } from "./boxes";

describe("a type's own box words (MOD-02, PAT-04)", () => {
  it("names only types of the registry", () => {
    const keys = new Set(BUILTIN_KINDS.map((k) => k.key));
    expect(Object.keys(OWN).filter((k) => !keys.has(k))).toEqual([]);
  });

  it("a kind's head names one of its own fields (MOD-01)", () => {
    const bad = {
      key: "x",
      family: "body",
      domain: "body",
      shape: "instant",
      entry: "quick",
    };
    expect(() => kindSchema.parse({ ...bad, fields: [], head: { field: "kg" } })).toThrow(
      /head field/,
    );
    expect(
      kindSchema.parse({
        ...bad,
        fields: [{ key: "kg", type: "number" }],
        head: { field: "kg" },
      }).head,
    ).toEqual({ field: "kg" });
  });
});
