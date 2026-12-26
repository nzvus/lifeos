// door-7: a goal's steps typed as the app writes them, «10.000»; a weight's dot is a decimal.
import { describe, expect, it, vi } from "vitest";
import { saveGoal } from "./actions";

const made = vi.hoisted(() => [] as { kind: string; value: string }[]);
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

const save = (kind: string, value: string) => {
  const f = new FormData();
  f.set("kind", kind);
  f.set("value", value);
  return saveGoal({ errors: {}, values: {}, n: 0 }, f);
};

describe("a new goal's number", () => {
  it("«10.000» steps are ten thousand; a weight of «72.125» is not", async () => {
    await expect(save("steps", "10.000")).rejects.toThrow("redirect");
    expect(made).toMatchObject([{ kind: "steps", value: "10000" }]);
    expect((await save("weight", "72.125")).errors).toHaveProperty("value");
  });
});
