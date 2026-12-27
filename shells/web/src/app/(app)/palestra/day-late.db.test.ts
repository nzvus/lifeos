// A set changed from Oggi, its request on its way as the tab closes (ADR-0070, TR-07, TR-13, W-279):
// landed late, it never goes over a newer number of the same phone, nor on another set.
import { afterAll, beforeAll, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("@/features/training/test-tabs")).fake.react,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: () => {},
  useRouter: () => ({ refresh: () => {} }),
}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));

import { asc } from "drizzle-orm";
import type { CubeData } from "@lifeos/kit";
import type { Db } from "@lifeos/core/db/db";
import { trainingSets } from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readEntry } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import {
  addSet,
  createExercise,
  finishSession,
  removeSet,
  startSession,
} from "@lifeos/core/training";
import { useSessionGround } from "@/features/day/set-fix";
import { doneSetsOf } from "@/features/training/done-set";
import { ordered } from "@/features/training/gym-order";
import { exercise, part } from "@/features/training/test-gym";
import { fake } from "@/features/training/test-tabs";
import { changeGymSet, changeGymSide } from "./actions";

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

const EIGHT = {
  reps: 8,
  loadKg: "40",
  rir: 3,
  durationS: null,
  warmup: false,
  loadEntry: "total" as const,
};
const ago = (s: number) => new Date(Date.now() - s * 1000);
let n = 0;

/** A finished session of one set, on Oggi; `tap`: its «+», the request held till it is called. */
async function onDay(pair: boolean) {
  vi.useRealTimers();
  await db.delete(trainingSets);
  const sides = "both" as const;
  const none = { pattern: null, equipment: null };
  const x = await createExercise(db, a, "Rematore " + n++, { ...none, sides });
  if (x === "taken") throw new Error("taken");
  const session = await startSession(db, a, {
    day: "2026-12-23",
    startAt: ago(600),
    routineId: null,
    exerciseIds: [x.id],
  });
  const entryId = (await readEntry(db, a, session))!.children[0]!.id;
  const id = crypto.randomUUID();
  const two = {
    startedAt: ago(90),
    sides: { leftEnd: ago(60), rightStart: ago(50), left: 8, right: 8 },
  };
  await addSet(db, a, id, entryId, 0, EIGHT, ago(10), pair ? two : {});
  await finishSession(db, a, session, new Date());

  // the set as the day reads it
  const { children } = (await readEntry(db, a, session))!;
  const [sets] = doneSetsOf(children);
  const e = exercise({ entryId, exerciseId: x.id, done: sets! });
  const cube = {
    parts: [part(e)],
    groups: [],
    sessions: [{ work: 0, today: true, parts: {} }],
    words: { done: "", plan: "", last: "" },
  } as unknown as CubeData;
  let late: (() => Promise<unknown>) | undefined;
  /** Sent, and not landed. */
  const held = <Q extends unknown[]>(act: (...q: Q) => Promise<unknown>) =>
    ((...q: Q) => ((late = () => act(...q)), new Promise(() => {}))) as never;
  const see = () =>
    fake.draw(() =>
      useSessionGround({
        cube,
        serie: { [part(e).key]: { ...e, sets: sets! } },
        pauses: { warmupRestS: 60, transitionS: 90 },
        title: "Schiena",
        actions: { change: held(changeGymSet), side: held(changeGymSide) },
        failed: () => {},
      }),
    )!;
  const tap = (key: string) => {
    see().card.serie!.onPick!(0);
    const tiles = see().steps!.steps as unknown as {
      key: string;
      more: { onClick: () => void };
    }[];
    tiles.find((t) => t.key === key)!.more.onClick();
    fake.leave();
    return late!;
  };
  const reps = async () =>
    (await db.select().from(trainingSets).orderBy(asc(trainingSets.position))).map(
      (s) => s.reps,
    );
  return { entryId, id, tap, reps };
}
const gym = ordered({ change: changeGymSet, side: changeGymSide });

it("the gym says 12 since: Oggi's 9 lands and 12 stays", async () => {
  const { entryId, id, tap, reps } = await onDay(false);
  const late = tap("reps");
  expect(await gym.change(entryId, 0, { reps: "12" }, id)).toBeNull();
  await late();
  expect(await reps()).toEqual([12]);
});

it("the same of one side of a pair", async () => {
  const { entryId, id, tap, reps } = await onDay(true);
  const late = tap("repsDx");
  expect(await gym.side(entryId, 0, "right", 12, id)).toBe(true);
  await late();
  expect(await reps()).toEqual([8, 12]);
});

it("the set taken off since, another in its place: that one keeps its numbers", async () => {
  const { entryId, id, tap, reps } = await onDay(false);
  const late = tap("reps");
  await removeSet(db, a, entryId, 0, id);
  await addSet(db, a, crypto.randomUUID(), entryId, 0, { ...EIGHT, reps: 5 }, new Date());
  await late();
  expect(await reps()).toEqual([5]);
});
