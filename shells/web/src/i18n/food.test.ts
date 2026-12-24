import { describe, expect, it } from "vitest";
import { originWord } from "./food";

describe("originWord: where a cibo's number comes from, in his words (his §224; VIS-23)", () => {
  it("a named table is its name; an estimate is «stima» even when it names a table (his Q-54)", () => {
    expect(originWord("typed")).toBe("tuo");
    expect(originWord("off")).toBe("etichetta");
    expect(originWord("Open Food Facts 4335619031630")).toBe("etichetta");
    expect(originWord("USDA SR Legacy 170393 «Carrots, raw»")).toBe("USDA");
    expect(
      originWord("estimate: valori tipici (CREA, CIQUAL, USDA), stima dell'agente"),
    ).toBe("stima");
    expect(originWord("estimate: USDA SR Legacy 168108 nearest generic")).toBe("stima");
  });
});
