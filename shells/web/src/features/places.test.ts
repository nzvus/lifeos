import { describe, expect, it } from "vitest";
import { DOMAINS } from "@lifeos/core/kinds/kind";
import { areaOf, isDomainArea, placeHrefs } from "./places";

describe("map D", () => {
  it("puts every domain in one area (ADR-0059)", () => {
    for (const d of DOMAINS) expect(areaOf(d)).not.toBeNull();
    expect(areaOf("training")).toBe("corpo");
    expect(areaOf("food")).toBe("cibo");
    expect(areaOf("home")).toBe("mente");
    expect(areaOf("money")).toBe("soldi");
  });

  it("the bar keeps the area when he changes place (PAT-95, PAT-03)", () => {
    expect(placeHrefs("cibo")).toEqual({
      elenco: "/cibo/elenco",
      piano: "/cibo/piano",
      oggi: "/oggi",
      andamento: "/cibo/andamento",
      obiettivi: "/oggi/andamento/obiettivi",
    });
    expect(isDomainArea("oggi")).toBe(false);
    expect(isDomainArea("corpo")).toBe(true);
  });
});
