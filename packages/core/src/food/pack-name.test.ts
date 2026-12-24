import { describe, expect, it } from "vitest";
import { isPackName } from "./pack-name";

describe("a confezione's name is its weight (W-201)", () => {
  it.each(["500 g", "4.000\u00a0g", "1 kg", "1,5 L", "8,5 g", "0,5 l", "750ml", "33 cl"])(
    "takes %s",
    (n) => expect(isPackName(n)).toBe(true),
  );
  it.each([
    "confezione",
    "gnocchi",
    "gnocchi 500 g",
    "500 g grosso",
    "500",
    "g",
    "0 g",
    "6 uova",
    "",
  ])("refuses «%s»", (n) => expect(isPackName(n)).toBe(false));
});
