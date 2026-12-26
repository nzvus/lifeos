// PAT-108, PAT-13, VIS-111 (Q-100 (a), his «yc» 29 Nov; his W-22): a route's values are
// tiles changed where they are — ATT-88 way, ATT-89 km, ATT-90 duration, ATT-91 a feet.
import { describe, expect, it, vi } from "vitest";
import { at, planBox } from "@/features/box/plan";
import { objects } from "@/i18n/objects";
import { routeFacts, type RouteRow } from "./route-box";

const plain = (s: string) => s.replace(/ /g, " ");
const home: RouteRow = {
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
    const f = routeFacts({ ...home, walkingM: null });
    expect(f.map((x) => [x.label, plain(x.shown)])).toEqual([
      ["Modo", "misto"],
      ["Distanza", "3,2 km"],
      ["Durata", "18 min"],
      ["A piedi", "—"],
      ["Link alla mappa", "—"],
    ]);
    // read only without a save: no tile pretends it can be changed
    expect(f.every((x) => !x.edit && !x.choose && !x.text)).toBe(true);
  });

  it("held, the modo is a drop-down and a number is typed: each saves its own key (PAT-13)", async () => {
    const save = vi.fn(async () => null);
    const f = routeFacts(home, save);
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

  it("its map is typed too, only a Google Maps link (W-42)", async () => {
    const save = vi.fn(async () => null);
    const map = routeFacts(home, save).at(-1)!;
    expect(await map.text!.save("javascript:alert(1)")).toBe(objects.route.noMap);
    expect(save).not.toHaveBeenCalled();
    expect(await map.text!.save("https://maps.app.goo.gl/abc")).toBeNull();
    expect(save).toHaveBeenCalledWith("mapsUrl", "https://maps.app.goo.gl/abc");
  });

  it("goes through the one door: every tile under its row's slot (PAT-108)", () => {
    const facts = routeFacts(home).flatMap((f) => at(f.key, [f]));
    expect(planBox("route", { facts }).facts).toHaveLength(5);
    expect(() =>
      planBox("route", { facts: at("colour", [routeFacts(home)[0]!]) }),
    ).toThrow(/colour/);
  });
});

it("metres and minutes take the dot of the thousands, km never (door-7)", () => {
  const f = routeFacts(home, async () => null);
  expect(f.map((x) => x.edit?.grouped ?? false)).toEqual([
    false,
    false,
    true,
    true,
    false,
  ]);
});
