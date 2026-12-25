// W-42 (PAT-60, PAT-13, FD-64): an assunzione and a percorso made in place, and every field their
// old forms wrote then changed by the box's own edits.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { readRoutes } from "@lifeos/core/movement/routes";
import { food } from "@/i18n/food";
import { objects } from "@/i18n/objects";
import { objectEdit } from "./actions";
import { estimateSet, newIntake } from "./food-actions";
import { foodView } from "./food-view";
import { newRoute } from "./route-actions";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "a-secret-only-for-this-test-0123456789" }),
}));
vi.mock("@/app/_server/clock", async () => ({
  ownerToday: async () => "2026-12-24",
  ownerClock: async () => ({
    clock: { zone: "Europe/Rome", dayStartMinute: 0 },
    weights: {},
  }),
}));

let db: Awaited<ReturnType<typeof createTestDb>>["db"];
let close: () => Promise<void>;
let a: Owner;
let b: Owner;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  a = ownerFromVerifiedSession(await createTestUser(db, "a"));
  b = ownerFromVerifiedSession(await createTestUser(db, "b"));
  state.db = db;
  state.owner = a;
});
afterAll(() => close());

const DAY = "2026-12-24";
const intakes = async (owner = a) =>
  (await readFoodChoices(db, owner, DAY)).filter((c) => c.intake);
const routes = (owner = a) => readRoutes(db, owner, "2026-09-25", DAY);

describe("«+ Nuova assunzione»", () => {
  it("makes one from its name and its dose, as the old form did", async () => {
    expect(await newIntake("Caffè moka 7,2 g")).toEqual({ made: "Caffè moka" });
    expect(await intakes()).toMatchObject([
      {
        name: "Caffè moka",
        unit: "g",
        per100: { kcal: "0.0000" },
        intake: { dose: "7.2", doseName: null, chosen: true },
      },
    ]);
  });
  it("refuses in words: no dose, one he has; nothing made", async () => {
    expect(await newIntake("Magnesio")).toEqual({ refused: food.make.noDose });
    expect(await newIntake("Caffè moka 5 g")).toEqual({ refused: food.make.taken });
    expect(await intakes()).toHaveLength(1);
  });
  it("its dose, the dose's name, caffeina and creatina are changed in its box", async () => {
    const id = (await intakes())[0]!.foodId!;
    for (const [key, value] of [
      ["dose", 8],
      ["doseName", "capsula"],
      ["kcal", 2],
    ] as const)
      expect(await objectEdit("food", id, key, value), key).toMatchObject({ ok: true });
    for (const [field, value] of [
      ["caffeine", 1000],
      ["creatine", 1],
    ] as const)
      expect(await estimateSet(id, field, value), field).toMatchObject({ ok: true });
    expect(await intakes()).toMatchObject([
      { per100: { kcal: "2.0000" }, intake: { dose: "8", doseName: "capsula" } },
    ]);
    // what the open box reads
    expect((await foodView(id))!.food.intake).toEqual({
      doseName: "capsula",
      per100: { caffeine: 1000, creatine: 1 },
    });
  });
});

describe("«+ Nuovo percorso»", () => {
  it("makes one with its name, on foot, nothing else guessed", async () => {
    expect(await newRoute(" Casa  → palestra ")).toEqual({ made: "Casa → palestra" });
    expect(await routes()).toMatchObject([
      {
        name: "Casa → palestra",
        mode: "walk",
        distanceKm: null,
        durationMin: null,
        walkingM: null,
        mapsUrl: null,
      },
    ]);
  });
  it("refuses in words: no name, one he has", async () => {
    expect(await newRoute("x")).toEqual({ refused: objects.route.make.noName });
    expect(await newRoute("Casa → palestra")).toEqual({
      refused: objects.route.make.taken,
    });
    expect(await routes()).toHaveLength(1);
  });
  it("every field of the old form is changed in its box, its map only a Maps link", async () => {
    const { id } = (await routes())[0]!;
    const set = {
      mode: "bike",
      distanceKm: 1.4,
      durationMin: 9,
      walkingM: 100,
      mapsUrl: "https://maps.app.goo.gl/abc",
    };
    for (const [key, value] of Object.entries(set))
      expect(await objectEdit("route", id, key, value), key).toMatchObject({ ok: true });
    expect(await objectEdit("route", id, "mapsUrl", "javascript:x")).toMatchObject({
      ok: false,
    });
    expect(await routes()).toMatchObject([set]);
  });
});

it("both are only the maker's", async () => {
  expect([await intakes(b), await routes(b)]).toEqual([[], []]);
});
