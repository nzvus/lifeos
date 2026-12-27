// The phone's queue on the real actions and a real database (ADR-0070, TR-07): a «Togli» on its way
// when its tab closed never takes off a set «Annulla» put back.
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("@/features/training/test-tabs")).fake.react,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "a-secret-only-for-this-test-0123456789" }),
}));

import type { Db } from "@lifeos/core/db/db";
import { trainingSets } from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readEntry } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { createExercise, startSession } from "@lifeos/core/training";
import { ordered } from "@/features/training/gym-order";
import type { GymActions, GymExercise } from "@/features/training/gym-types";
import { make } from "@/features/training/test-tabs";
import { useSent } from "@/features/training/use-sent";
import { changeGymSet, changeGymSide, tickSet, untickSet } from "./actions";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
beforeAll(async () => {
  const t = await createTestDb();
  state.db = db = t.db as unknown as Db;
  close = t.close;
  state.owner = a = ownerFromVerifiedSession(
    await createTestUser(t.db, "a@example.test"),
  );
});
afterAll(() => close());
const phone = new Map<string, string>();
beforeEach(() => {
  phone.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => phone.get(k) ?? null,
    setItem: (k: string, v: string) => void phone.set(k, v),
    removeItem: (k: string) => void phone.delete(k),
  });
  vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal("navigator", {});
});
afterEach(() => void vi.unstubAllGlobals());

const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const never = () => new Promise<never>(() => {});

it("its tick unanswered, «Togli» hangs, «Annulla», the tab closed: the set stays", async () => {
  const x = await createExercise(db, a, "Rematore", {
    pattern: null,
    equipment: null,
    sides: "both",
  });
  if (x === "taken") throw new Error("taken");
  const sessionId = await startSession(db, a, {
    day: "2026-12-23",
    startAt: new Date(Date.now() - 600_000),
    routineId: null,
    exerciseIds: [x.id],
  });
  const entryId = (await readEntry(db, a, sessionId))!.children[0]!.id;
  const read = [{ entryId, exerciseId: x.id, done: [] }] as unknown as GymExercise[];
  const tab = (over: Partial<GymActions>) => {
    const { draw } = make();
    const acts = { tick: tickSet, change: changeGymSet, side: changeGymSide };
    const actions = ordered({ ...acts, untick: untickSet, ...over });
    return () =>
      draw(() =>
        useSent({ sessionId, read, actions, saved: () => {}, failed: () => {} }),
      );
  };
  const there = async () => (await db.select().from(trainingSets)).map((s) => s.id);
  const id = crypto.randomUUID();

  let answers = 0;
  let late: (() => ReturnType<GymActions["untick"]>) | undefined;
  const closed = tab({
    tick: async (...q) => {
      const r = await tickSet(...q);
      return answers++ === 0 ? lost() : r;
    },
    untick: (...q) => ((late = () => untickSet(...q)), never()),
  });
  closed().add({
    id,
    entryId,
    exerciseId: x.id,
    input: { reps: "8", loadKg: "40", rir: "2", durationS: "", warmup: false },
    startedAt: Date.now() - 60_000,
    endedAt: Date.now() - 30_000,
    sides: null,
  });
  await vi.waitFor(() => expect(answers).toBe(1));
  expect(await there()).toEqual([id]);
  await vi.waitFor(() => expect(closed().exercises[0]!.done[0]!.flown).toBe(true));
  const undo = closed().takeOff({ id })!;
  await vi.waitFor(() => expect(late).toBeDefined());
  undo();

  const open = tab({});
  open().open();
  const waits = () => phone.get("lifeos:gym:" + sessionId)?.includes(id) ?? false;
  await vi.waitFor(() => expect(waits()).toBe(false));
  // sent before the tab closed, it lands only now
  await late!();
  expect(await there()).toEqual([id]);
});
