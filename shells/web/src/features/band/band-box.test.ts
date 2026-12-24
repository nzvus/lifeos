// BD-44: a tile of the Smartband row is the door to its thing's row in Oggi, on the day the tile
// speaks of; the day's own tile is no thing. Made-up values.
import { expect, it } from "vitest";
import { LATE_MS, muteNow, tilesOf } from "./BandBox";

it("who did not answer is said only while what is saved is late", () => {
  const now = Date.parse("2026-06-12T12:00Z");
  const at = (ago: number | null, mute: "gadgetbridge" | null = "gadgetbridge") =>
    muteNow({ mute, to: ago === null ? null : now - ago }, now);
  expect([at(LATE_MS), at(LATE_MS + 1), at(null)]).toEqual([
    null,
    "gadgetbridge",
    "gadgetbridge",
  ]);
  expect(at(null, null)).toBeNull(); // it answered: the band itself has nothing newer
});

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
