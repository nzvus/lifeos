// What a food is, as tiles changed where they are (PAT-13, FD-94; the user's 26 Dec).
import { describe, expect, it } from "vitest";
import { CATALOG_TYPES } from "@lifeos/core/kinds/catalog";
import { ABOUT_FOR_KIT } from "@/i18n/about";
import { natureFacts } from "./nature-facts";

const saved: string[] = [];
const save = async (field: string, value: string) => {
  saved.push(field + "=" + value);
  return null;
};

describe("a food's group and origin on their tiles (PAT-13, FD-94)", () => {
  it("«Origine» after «Gruppo», «—» when not known, each choice with its words", async () => {
    const [group, origin] = natureFacts({ group: "veg" }, save);
    expect([group!.label, group!.shown]).toEqual(["Gruppo", "Verdura"]);
    expect([origin!.label, origin!.shown]).toEqual(["Origine", "—"]);
    expect(origin!.choose!.options.map((o) => o.label)).toEqual([
      "vegetale",
      "animale",
      "misto",
    ]);
    for (const f of [group!, origin!])
      for (const o of f.choose!.options)
        expect(ABOUT_FOR_KIT[f.choose!.of + ":" + o.value]?.what, o.label).toBeTruthy();
    await origin!.choose!.save("animal");
    expect(saved).toEqual(["origin=animal"]);
  });

  it("its choices are the ones the food's field takes", () => {
    const field = CATALOG_TYPES.find((t) => t.key === "food")!.fields.find(
      (f) => f.key === "origin",
    );
    const [, origin] = natureFacts({}, save);
    expect(origin!.choose!.options.map((o) => o.value)).toEqual(field!.choices);
  });

  it("only shown, with no save: what is not known has no tile", () => {
    expect(natureFacts({ origin: "mixed" }).map((f) => f.shown)).toEqual(["misto"]);
  });
});
