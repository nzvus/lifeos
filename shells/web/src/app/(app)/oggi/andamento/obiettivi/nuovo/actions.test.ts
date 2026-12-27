// door-7: a goal's steps typed as the app writes them, «10.000»; a weight's dot is a decimal.
import { describe, expect, it, vi } from "vitest";
import { saveGoal } from "./actions";

const made = vi.hoisted(() => [] as { kind: string; value: string; goalKind?: string }[]);
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("redirect");
  },
}));
vi.mock("@/app/_server/clock", () => ({ ownerToday: async () => "2026-12-26" }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => ({}) }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => ({}) }));
vi.mock("@lifeos/core/goals", async (real) => ({
  ...(await real<typeof import("@lifeos/core/goals")>()),
  createGoal: async (_db: unknown, _owner: unknown, g: (typeof made)[number]) =>
    made.push(g),
}));

const save = (kind: string, value: string, goalKind = "") => {
  const f = new FormData();
  f.set("kind", kind);
  f.set("value", value);
  f.set("goalKind", goalKind);
  return saveGoal({ errors: {}, values: {}, n: 0 }, f);
};

describe("a new goal's number", () => {
  it("«10.000» steps are ten thousand; a weight of «72.125» is not", async () => {
    await expect(save("steps", "10.000")).rejects.toThrow("redirect");
    expect(made).toMatchObject([{ kind: "steps", value: "10000" }]);
    expect((await save("weight", "72.125", "lose")).errors).toHaveProperty("value");
  });

  it("W-271 (1): a weight goal says its kind: kept as picked, asked for when missing", async () => {
    for (const kind of ["lose", "gain", "maintain", "recomp"]) {
      await expect(save("weight", "72,5", kind)).rejects.toThrow("redirect");
      expect(made.at(-1)).toMatchObject({
        kind: "weight",
        goalKind: kind,
        value: "72.5",
      });
    }
    expect((await save("weight", "72,5")).errors).toHaveProperty("goalKind");
  });
});
