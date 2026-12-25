import { describe, expect, it } from "vitest";
import { called } from "./called";

describe("what a toast calls an entry (W-56)", () => {
  it("a meal is its name, never its moment", () => {
    expect(called({ title: "Cena", meta: "Toast due · al ristorante" })).toBe(
      "Toast due",
    );
  });
  it("with no name, or titled by it already, its title: a note is no name", () => {
    expect(called({ title: "Cena" })).toBe("Cena");
    expect(called({ title: "Toast due", meta: "al ristorante" })).toBe("Toast due");
    expect(called({ title: "Allenamento", meta: "30 serie" })).toBe("Allenamento");
  });
});
