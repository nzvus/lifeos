// PAT-101, MOD-20: a catalog object's box draws its verbs as one actions row.
import { describe, expect, it } from "vitest";
import { rowVerbs, saidOf } from "./use-object-verbs";

it("an archived thing's repeat stops, said in the same toast (PA-15 of W-286)", () => {
  expect(saidOf("archive", "Coppa", true)).toBe("Archiviato · «Coppa» non si ripete più");
  expect(saidOf("archive", "Coppa")).toBe("Archiviato");
  expect(saidOf("restore", "Coppa")).toBe("Ripristinato");
});

describe("rowVerbs (PAT-101)", () => {
  it("keeps the type's order, one trash that absorbs «Archivia» (§169), the danger marked", () => {
    expect(
      rowVerbs(["startFrom", "archive", "restore", "delete", "trash", "merge"], true),
    ).toEqual([
      { verb: "startFrom", danger: false },
      { verb: "delete", danger: true },
      { verb: "merge", danger: false },
    ]);
  });
  it("no «Unisci» without another of its type", () => {
    expect(rowVerbs(["merge", "archive"], false).map((x) => x.verb)).toEqual(["archive"]);
  });
});
