// PAT-108, PAT-13, VIS-111 (Q-100 (a), his «yc» 29 Nov; his W-22): a percorso's values are
// tiles changed where they are — ATT-88 modo, ATT-89 km, ATT-90 durata, ATT-91 a piedi.
import { describe, expect, it, vi } from "vitest";
import { at, planBox } from "@/features/box/plan";
import { routeFacts, type RouteRow } from "./route-box";

const plain = (s: string) => s.replace(/ /g, " ");
const casa: RouteRow = {
  id: "r1",
  name: "Casa → palestra",
  mode: "mixed",
  distanceKm: 3.2,
  durationMin: 18,
  walkingM: 600,
  mapsUrl: null,
  uses: 3,
};

describe("a percorso's box (PAT-108, ATT-88…91)", () => {
  it("each value a tile with its word and its unit; none set reads «—»", () => {
    const f = routeFacts({ ...casa, walkingM: null });
    expect(f.map((x) => [x.label, plain(x.shown)])).toEqual([
      ["Modo", "misto"],
      ["Distanza", "3,2 km"],
      ["Durata", "18 min"],
      ["A piedi", "—"],
    ]);
    // read only without a save: no tile pretends it can be changed
    expect(f.every((x) => !x.edit && !x.choose)).toBe(true);
  });

  it("held, the modo is a drop-down and a number is typed: each saves its own key (PAT-13)", async () => {
    const save = vi.fn(async () => null);
    const f = routeFacts(casa, save);
    expect(f[0]!.choose?.options.map((o) => o.value)).toContain("bike");
    await f[0]!.choose!.save("bike");
    await f[1]!.edit!.save(4);
    await f[3]!.edit!.save(800);
    expect(save.mock.calls).toEqual([
      ["mode", "bike"],
      ["distanceKm", 4],
      ["walkingM", 800],
    ]);
  });

  it("goes through the one door: every tile under its row's slot (PAT-108)", () => {
    const facts = routeFacts(casa).flatMap((f) => at(f.key, [f]));
    expect(planBox("route", { facts }).facts).toHaveLength(4);
    expect(() =>
      planBox("route", { facts: at("mapsUrl", [routeFacts(casa)[0]!]) }),
    ).toThrow(/mapsUrl/);
  });
});
