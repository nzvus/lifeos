// W-42 (PAT-60, PAT-13, PAT-21): a scheda made in place by its name alone, its exercises added,
// moved and taken off one at a time in its box; empty, it is only where it is filled.
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import type { Db } from "@lifeos/core/db/db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import {
  createExercise,
  readExercises,
  readRoutines,
  startSession,
} from "@lifeos/core/training";
import { training } from "@/i18n/training";
import { startByKey } from "@/app/(app)/palestra/start-thing";
import { objectRename, objectUndo, objectVerb } from "./actions";
import { newRoutine, routineExercise } from "./routine-actions";
import { routineOffers, routineView } from "./routine-view";

const DAY = "2026-12-24";
const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "a-secret-only-for-this-test-0123456789" }),
}));
vi.mock("@/app/_server/clock", () => ({
  ownerClock: async () => ({
    clock: { timeZone: "Europe/Rome", boundaryMin: 240 },
    weights: {},
    rack: null,
  }),
}));

const E = training.routine.errors;
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;
let bench: string;
let squat: string;

const exercise = async (owner: Owner, name: string) => {
  const e = { pattern: null, equipment: null, sides: "both" as const };
  return ((await createExercise(db, owner, name, e)) as { id: string }).id;
};

beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a"));
  b = ownerFromVerifiedSession(await createTestUser(t.db, "b"));
  state.db = db;
  state.owner = a;
  bench = await exercise(a, "Panca");
  squat = await exercise(a, "Squat");
});
afterAll(() => close());

const as = async <T>(owner: Owner, f: () => Promise<T>) => {
  state.owner = owner;
  try {
    return await f();
  } finally {
    state.owner = a;
  }
};
const read = async (empty: boolean, owner = a) =>
  readRoutines(db, owner, DAY, await readExercises(db, owner), { empty });
const push = async () => (await read(true)).find((r) => r.name === "Push")!;
const names = async () => (await push()).exercises.map((x) => x.name);

describe("a scheda from its box (W-42)", () => {
  it("«+ Nuova scheda» makes one of its name alone; refused in words: none, too long, one he has", async () => {
    expect(await newRoutine("  ")).toEqual({ refused: E.name });
    expect(await newRoutine("a".repeat(81))).toEqual({
      refused: training.exercise.make.long,
    });
    expect(await newRoutine(" Push ")).toEqual({ made: "Push" });
    expect(await newRoutine("push")).toEqual({ refused: E.taken });
    expect(await names()).toEqual([]);
  });

  it("empty, it is in no list that starts one, and its box waits for nothing (W-244, PRD-22)", async () => {
    const { id } = await push();
    expect(await read(false)).toEqual([]);
    expect(await startByKey(db, a, DAY, new Date(), "item:" + id)).toBeNull();
    expect(await routineView(id)).toEqual({
      sessions: [],
      on: "next",
      ground: null,
      voto: null,
    });
    // planned with no exercise, it is a session of none: nothing breaks
    const planned = await startSession(db, a, {
      day: DAY,
      startAt: null,
      routineId: id,
      exerciseIds: [],
    });
    expect((await routineView(id))!.sessions).toEqual([]);
    await db.delete(s.entries).where(eq(s.entries.id, planned));
  });

  it("an exercise added, moved, taken off, each with its «Annulla»", async () => {
    const { id } = await push();
    expect((await routineOffers()).map((x) => x.name).sort()).toEqual(["Panca", "Squat"]);
    for (const x of [bench, squat])
      expect(await routineExercise(id, x, "end")).toMatchObject({ ok: true });
    expect(await names()).toEqual(["Panca", "Squat"]);
    // it asks them next time
    expect((await routineView(id))!.ground).not.toBeNull();
    expect(await routineExercise(id, squat, 1)).toMatchObject({ ok: true });
    expect(await names()).toEqual(["Squat", "Panca"]);
    const off = await routineExercise(id, squat, null);
    expect(await names()).toEqual(["Panca"]);
    expect(off.ok && off.undo && (await objectUndo(off.undo))).toMatchObject({
      ok: true,
    });
    expect(await names()).toEqual(["Squat", "Panca"]);
  });

  it("another person's is refused, and what is not an id or a place", async () => {
    const { id } = await push();
    expect(await as(b, () => routineExercise(id, squat, null))).toEqual({
      ok: false,
      refused: "not_found",
    });
    const hers = await exercise(b, "Suo");
    expect(await routineExercise(id, hers, "end")).toMatchObject({ ok: false });
    for (const to of [0, 1.5, "first" as never])
      expect(await routineExercise(id, squat, to)).toMatchObject({ refused: "invalid" });
    expect(await routineExercise("x", squat, 1)).toMatchObject({ refused: "invalid" });
    expect(await names()).toEqual(["Squat", "Panca"]);
    expect(await as(b, routineOffers)).toMatchObject([{ name: "Suo" }]);
    expect(await read(true, b)).toEqual([]);
  });

  it("its name and its bin are the ones every box has", async () => {
    const { id } = await push();
    expect(await objectRename("routine", id, "Spinta")).toMatchObject({ ok: true });
    const gone = await objectVerb("routine", id, "delete");
    expect(gone).toMatchObject({ ok: true });
    expect(await read(true)).toEqual([]);
    expect(gone.ok && gone.undo && (await objectUndo(gone.undo))).toMatchObject({
      ok: true,
    });
    expect((await read(true)).map((r) => [r.name, r.exercises.length])).toEqual([
      ["Spinta", 2],
    ]);
  });
});
