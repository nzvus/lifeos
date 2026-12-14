import { describe, expect, it } from "vitest";
import { CATALOG_TYPES, kindRegistry } from "@lifeos/core/kinds";
import { offered } from "@lifeos/core/entries/check";
import { areaHrefs, areasIn } from "./area-chips";

describe("put away (MOD-02, Q-85 (a)): what he does not use is offered nowhere", () => {
  const kinds = kindRegistry();

  it("the kinds of his 29 Nov list are away, the core (PRD-02) is not", () => {
    const away = kinds.all.filter((k) => k.away).map((k) => k.key);
    expect(away.sort()).toEqual(
      [
        "activity",
        "batch",
        "chore",
        "movement",
        "purchase",
        "reading",
        "stock_count",
      ].sort(),
    );
    for (const core of ["meal", "intake", "water", "session", "steps", "trip"])
      expect(kinds.get(core).away).toBeUndefined();
    expect(CATALOG_TYPES.filter((t) => t.away).map((t) => t.key)).toEqual([
      "tracker",
      "money_category",
    ]);
  });

  it("no put-away kind is offered to enter; a tracker of his own is away with its type", () => {
    expect(kinds.all.filter(offered).some((k) => k.away)).toBe(false);
    expect(offered(kinds.get("chore"))).toBe(false);
    expect(offered(kinds.get("water"))).toBe(true);
    const own = kindRegistry([
      {
        key: "mal_di_testa",
        name: "Mal di testa",
        domain: "mind",
        shape: "instant",
        entryMode: "quick",
        definition: { family: "mind", fields: [] },
        archivedAt: null,
      },
    ]).get("mal_di_testa");
    expect(own.name).toBe("Mal di testa");
    expect(offered(own)).toBe(false);
  });
});

describe("the area chips (PAT-95, PAT-03): an area with nothing to show has no chip", () => {
  it("the Elenco: the areas that hold things, no «Tutto» (W-07), no Mente, no Soldi", () => {
    expect(areasIn("elenco")).toEqual(["cibo", "corpo"]);
    expect(areaHrefs("elenco")).toEqual({
      cibo: "/cibo/elenco",
      corpo: "/corpo/elenco",
    });
  });

  it("the places of il tempo: «Tutto» and the areas with a kind he is offered; Soldi none", () => {
    expect(areasIn("andamento")).toEqual(["oggi", "cibo", "corpo", "mente"]);
    expect(areaHrefs("piano").soldi).toBeUndefined();
    expect(areaHrefs("", "/2026-11-05").cibo).toBe("/cibo/2026-11-05");
  });
});
