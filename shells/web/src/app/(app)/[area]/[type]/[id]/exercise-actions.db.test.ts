// W-42 (PAT-60, PAT-13): an esercizio made in place by its name, and every field the old form
// wrote then changed by the box's own edit.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { readExercises } from "@lifeos/core/training";
import { training } from "@/i18n/training";
import { objectEdit } from "./actions";
import { newExercise } from "./exercise-actions";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "a-secret-only-for-this-test-0123456789" }),
}));

const W = training.exercise.make;
const NAME = "Alzate laterali ai cavi";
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
const mine = async (owner = a) => readExercises(db, owner);

describe("newExercise: «+ Nuovo esercizio» in the Library (W-42)", () => {
  it("makes one with its name, as the old form left empty did", async () => {
    expect(await newExercise("  Alzate  laterali ai cavi ")).toEqual({ made: NAME });
    expect(await mine()).toMatchObject([
      { name: NAME, pattern: null, equipment: null, sides: "both" },
    ]);
  });
  it("refuses in words: no name, too long, one he has", async () => {
    expect(await newExercise("  ")).toEqual({ refused: W.noName });
    expect(await newExercise("a".repeat(81))).toEqual({ refused: W.long });
    expect(await newExercise(NAME)).toEqual({ refused: W.taken });
    expect(await mine()).toHaveLength(1);
  });
  it("its movimento, attrezzo and lati are changed in its box", async () => {
    const [made] = await mine();
    for (const [key, value] of [
      ["pattern", "lateral_raise"],
      ["equipment", "cable"],
      ["sides", "one_at_a_time"],
    ] as const)
      expect(await objectEdit("exercise", made!.id, key, value), key).toMatchObject({
        ok: true,
      });
    expect(await mine()).toMatchObject([
      { pattern: "lateral_raise", equipment: "cable", sides: "one_at_a_time" },
    ]);
  });
  it("is only the maker's", async () => {
    expect(await mine(b)).toEqual([]);
  });
});
