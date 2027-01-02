import { describe, expect, it } from "vitest";
import { macroRings } from "./macro-rings";
import { microSky } from "./micro-sky";
import type { MicroItem } from "./micro-item";
import type { NutrientsData } from "./nutrient-rows";
import { microSaid, ringSaid } from "./nutrient-says";

const read = (x: { title: string; text: string } | null) =>
  x && (x.title + ": " + x.text).replace(/\u00a0/g, " ").replace(/: $/, "");
type Limit = NonNullable<NutrientsData["limits"]>[number];
const bar = (i: Partial<MicroItem>, reading: "day" | "food" = "day") =>
  microSky(
    {
      summary: "",
      groups: [
        {
          name: "M",
          items: [{ key: "fe", name: "Ferro", v: 8, t: 14, unit: "mg", ...i }],
        },
      ],
    },
    undefined,
    reading,
  ).bars[0]!;
const iron = (i: Partial<MicroItem>) => read(microSaid(bar(i), true));
const salt = (l: Partial<Limit>, reading: "day" | "food" = "day") =>
  read(
    microSaid(
      microSky(undefined, [{ key: "salt", v: 3, t: 5, ...l }], reading).bars[0]!,
      reading === "day",
    ),
  );
const ring = (
  m: Partial<NutrientsData["macros"][number]>,
  limits: Limit[] = [],
  others?: number,
) =>
  read(
    ringSaid(
      macroRings({ macros: [{ key: "protein", v: 90, ...m }], limits })[0]!,
      others,
    ),
  );
const zones = [
  { from: 0, level: "bad" as const },
  { from: 14, level: "good" as const },
  { from: 45, level: "danger" as const },
];

describe("protein past 3 g/kg (FD-31, R-61)", () => {
  it("says more shows little use, only past that line", () => {
    const z = [
      { from: 0, level: "bad" as const },
      { from: 128, level: "good" as const },
      { from: 176, level: "fair" as const, far: 240 },
    ];
    expect(ring({ v: 250, zones: z })).toMatch(
      / Oltre 240 g l’utilità è poco dimostrata\.$/,
    );
    expect(ring({ v: 240, zones: z })).not.toContain("utilità");
  });
});

describe("a micro's bar says its signs (PAT-115, W-284 (5))", () => {
  it("done and planned against the need, its advised range", () => {
    expect(iron({ planned: 4.2, zones })).toBe(
      "In tutto 12 mg: ferro 8 e previsto 4,2. 2 sotto il fabbisogno del giorno, consigliato 14. La fascia consigliata 14–45.",
    );
  });
  it("only what is there: no plan, no range; only planned", () => {
    expect(iron({})).toBe(
      "Ferro 8 mg: 6 sotto il fabbisogno del giorno, consigliato 14.",
    );
    expect(iron({ v: 0, planned: 3 })).toMatch(/^Previsto 3 mg: /);
    expect(iron({ t: null })).toBe("Ferro 8 mg");
  });
  it("not known is said, and not judged; a floor is not called under", () => {
    expect(iron({ unknown: true })).toBe(
      "Ferro non so: il fabbisogno del giorno consigliato 14 mg.",
    );
    expect(iron({ atLeast: true })).toBe(
      "Ferro 8 mg: il fabbisogno del giorno consigliato 14. È il minimo, di qualche cibo non si sa.",
    );
    expect(iron({ atLeast: true, v: 20 })).toContain("6 sopra il fabbisogno");
  });
  it("a limit: sale with the week's mean and its days, caffeine; a letter is a vitamin", () => {
    expect(salt({ planned: 1, mean: 6.24, meanDays: 6 })).toBe(
      "In tutto 4 g: sale 3 e previsto 1. 1 sotto il limite del giorno, consigliato 5. La media della settimana (6 giorni) 6,2.",
    );
    expect(salt({ v: 0.25 })).toContain("Sale 0,25 g: 4,8 sotto il limite");
    const caf = { name: "Caffeina", v: 480, t: 400, limit: true };
    expect(iron(caf)).toBe(
      "Caffeina 480 mg: 80 sopra il limite del giorno, consigliato 400.",
    );
    expect(iron({ name: "B12", v: 2, unit: "µg", t: 4 })).toMatch(/^Vitamina B12 2 µg: /);
  });
  it("judged on the week: no gap on the day, its own sentence last (EPA+DHA, FD-65)", () => {
    const fish = { name: "EPA + DHA", v: 0, t: 250, unit: "mg", mean: 257, meanDays: 7 };
    const said = iron({ ...fish, byMean: true, says: "Si giudica sulla media." });
    expect(said).toMatch(
      /media della settimana \(7 giorni\) 257\. Si giudica sulla media\.$/,
    );
    expect(said).not.toContain("sotto");
  });
  it("alcohol's limit is never «consigliato»: 0 is best (FD-65)", () => {
    const wine = { key: "alcohol", name: "Alcol", v: 45, t: 24, unit: "g", limit: true };
    expect(iron(wine)).toBe("Alcol 45 g: 21 sopra il limite del giorno, 24.");
  });
  it("in a food: silent with no sign; not known, or changed by a prep, said", () => {
    expect(microSaid(bar({}, "food"), false)).toBeNull();
    expect(salt({}, "food")).toBeNull();
    expect(read(microSaid(bar({ unknown: true }, "food"), false))).toMatch(
      /^Ferro non so/,
    );
    expect(read(microSaid(bar({ v: 6 }, "food"), false, 75))).toBe(
      "Ferro 6 mg: prima della preparazione stimato 8. Il fabbisogno del giorno consigliato 14.",
    );
  });
});

describe("a macro's ring says its signs (PAT-115, W-284 (5))", () => {
  const range = [
    { from: 0, level: "bad" as const },
    { from: 120.4, level: "good" as const },
    { from: 165, level: "fair" as const },
  ];
  it("under, inside and over its advised range, the planned in it", () => {
    expect(ring({ planned: 20.4, zones: range })).toBe(
      "In tutto 110 g: proteine 90 e previsto 20. 10 sotto la fascia consigliata, 120–165.",
    );
    expect(ring({ v: 130, zones: range })).toBe(
      "Proteine 130 g: dentro la fascia consigliata, 120–165.",
    );
    expect(ring({ v: 170, zones: range })).toContain("5 sopra la fascia consigliata");
  });
  it("a least with no top; what its whole holds beside it: no gap of its own", () => {
    const least = [
      { from: 0, level: "fair" as const },
      { from: 18, level: "good" as const },
    ];
    expect(ring({ v: 12, zones: least })).toBe(
      "Proteine 12 g: 6 sotto il minimo, consigliato 18.",
    );
    expect(ring({ v: 12, zones: least }, [], 30)).toBe(
      "Proteine 12 g: il minimo consigliato 18.",
    );
  });
  it("the week's mean of the limit it carries; not known; a floor; no sign, nothing", () => {
    const sat: Limit = { key: "sat", v: 13, t: 22, mean: 18.3, meanDays: 5 };
    expect(ring({ key: "fat", v: 50 }, [sat])).toBe(
      "Grassi 50 g: saturi, la media della settimana (5 giorni) 18,3.",
    );
    expect(ring({ unknown: true })).toBe("Proteine non so");
    expect(ring({ atLeast: true, zones: range })).toBe(
      "Proteine 90 g: la fascia consigliata 120–165. È il minimo, di qualche cibo non si sa.",
    );
    expect(ring({})).toBeNull();
  });
});
