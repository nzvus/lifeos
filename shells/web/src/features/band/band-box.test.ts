// BD-44: a tile of the Smartband row is the door to its thing's row in Oggi, on the day the tile
// speaks of; the day's own tile is no thing. Made-up values.
import { expect, it } from "vitest";
import { tilesOf } from "./BandBox";

const names = { steps: "Passi", sleep: "Sonno", vitals: "Parametri vitali" };

it("each thing's tile opens its row on its own day, if it has one on screen; what the band did not give has no tile", () => {
  const last = {
    day: "2026-06-11",
    steps: { n: 1200 },
    night: { from: new Date("2026-06-10T21:00Z"), to: new Date("2026-06-11T05:00Z") },
    vital: { field: "hrRest" as const, n: 55 },
  };
  const at = (readOn: string) =>
    tilesOf(last, readOn, names, { hrRest: "Battito a riposo" });
  expect(at("2026-06-12").map((t) => [t.key, t.href])).toEqual([
    ["day", undefined],
    ["steps", "/oggi/2026-06-11?apri=steps"],
    ["night", "/oggi/2026-06-11?apri=sleep"],
    // its row is on no screen yet (`VITALS_SHOWN`): a tile, no door
    ["vitals", undefined],
  ]);
  expect(tilesOf({ ...last, night: null }, last.day, names, {})[1]!.key).toBe("vitals");
});
