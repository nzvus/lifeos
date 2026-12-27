// A scheda's day taken out from Oggi and from its box in the Elenco is one act (PL-44, W-219): the
// swipe and «Togli» leave the same rows, and the «Annulla» of either gives the day back whole.
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { removeEntry } from "@/app/(app)/oggi/day-acts";
import { skipRepeat } from "@/app/(app)/oggi/repeat-acts";
import {
  asks,
  EVENING,
  BY_HAND,
  NIGHT,
  NOW,
  planBed,
  stands,
} from "@/app/(app)/oggi/test-planned";
import type { DayDid } from "@/features/library/thing-day";
import { readClock } from "@lifeos/core/day";
import type { Db } from "@lifeos/core/db/db";
import { trainingSets } from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import type { IsoDate } from "@lifeos/core/engines/time";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { clock, on, TODAY } from "@lifeos/core/plans/test-repeat";
import { writeDayPlan } from "@lifeos/core/plans/write-day";
import { finishSession } from "@lifeos/core/training";
import { undo } from "@lifeos/core/verbs";
import { ownerTables } from "@lifeos/core/verbs/property";
import { objectUndo } from "./actions";
import { thingDayAct, thingDays } from "./thing-days";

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
  ownerClock: async () => readClock(state.db as Db, state.owner as Owner),
}));

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
const bed = planBed(() => ({ db, a }));
const { repeat, both, place, kept, written, filled } = bed;
type Thing = Awaited<ReturnType<typeof bed.thing>>;
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  state.db = db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  const user = await createTestUser(db as never, `parity${(n += 1)}@example.test`);
  state.owner = a = ownerFromVerifiedSession(user);
});
afterEach(() => vi.useRealTimers());

/** «Togli» on the part of the day at that hour, as the box draws it. */
async function key(t: Thing, day: IsoDate, minute: number): Promise<DayDid> {
  const d = (await thingDays(t.id, { from: day, to: day }))!.days[0]!;
  const use = d.uses.find((u) => u.minute === minute);
  const fill = d.fills.find((f) => f.minute === minute);
  const part = use
    ? { key: use.id, state: use.running ? ("running" as const) : use.status }
    : { key: "fill:" + fill!.blockId, state: "fill" as const };
  const by = { id: crypto.randomUUID(), lost: [] };
  return thingDayAct(t.id, { day, part, act: { do: "out" }, by });
}
const back = async (did: DayDid) =>
  expect(await objectUndo((did as { undo: string }).undo)).toMatchObject({ ok: true });
/** Every row of the user's, but when the database last touched it. */
const rows = async () =>
  JSON.stringify(await ownerTables(db, a)).replace(
    /\\"updated_?[aA]t\\":\\"[^"]*\\"/g,
    "",
  );

const CASES = [
  {
    ...{ name: "planned by hand alone", hour: BY_HAND, after: [] },
    set: (t: Thing, day: IsoDate) => t.put(day, BY_HAND),
  },
  {
    ...{ name: "by hand over a repeat", hour: BY_HAND, after: [] },
    set: async (t: Thing, day: IsoDate) => {
      await repeat(t, EVENING);
      return t.put(day, BY_HAND);
    },
  },
  {
    ...{ name: "written by the repeat", hour: EVENING, after: [] },
    set: async (t: Thing, day: IsoDate) =>
      written(await repeat(t, EVENING), day, EVENING),
  },
  {
    ...{ name: "by hand over one of two repeats", hour: EVENING, after: [NIGHT] },
    set: async (t: Thing, day: IsoDate) => {
      await repeat(t, EVENING);
      await repeat(t, NIGHT);
      return t.put(day, EVENING);
    },
  },
];
const DAYS = [
  ["today", TODAY],
  ["a coming day", on(3)],
] as const;

it.each(DAYS.flatMap(([when, day]) => CASES.map((c) => ({ ...c, when, day }))))(
  "$name, $when: the swipe and the key are one",
  async ({ set, hour, after, day }) => {
    const t = await bed.thing("scheda");
    const id = await set(t, day);
    const before = await rows();
    const swiped = await removeEntry(place(), id);
    const left = await rows();
    expect(left).not.toBe(before);
    expect(await both(t, day)).toEqual(stands(...after));
    expect(await undo(db, a, kept(swiped))).toMatchObject({ ok: true });
    expect(await rows()).toBe(before);
    const pressed = await key(t, day, hour);
    expect(await rows()).toBe(left);
    await back(pressed);
    expect(await rows()).toBe(before);
    // out for good, whoever opens the day
    await key(t, day, hour);
    await writeDayPlan(db, a, day, clock);
    expect(await both(t, day)).toEqual(stands(...after));
  },
);

/** The rows, a new one with no name: each act gives it its own id, and `ownerTables` sorts by it. */
const unnamed = (now: string, before: string) =>
  Object.entries(JSON.parse(now) as Record<string, string[]>).map(([table, rows]) => [
    table,
    rows
      .map((row) =>
        row.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, (id) =>
          before.includes(id) ? id : "new",
        ),
      )
      .sort(),
  ]);
const FILLED = [
  { name: "one repeat", two: false },
  { name: "one of two repeats", two: true },
];

it.each(DAYS.flatMap(([when, day]) => FILLED.map((c) => ({ ...c, when, day }))))(
  "only filled by $name, $when: the swipe and the key are one",
  async ({ two, day }) => {
    const t = await bed.thing("scheda");
    const blockId = await repeat(t, EVENING);
    if (two) await repeat(t, NIGHT);
    const more = two ? [NIGHT] : [];
    const before = await rows();
    // the row as Oggi has it, and what its swipe asks
    const row = (await filled(day)).find((x) => x.id === "block:" + blockId);
    expect(row?.comesBack).toBe(true);
    const swiped = await skipRepeat(place(), blockId, day, asks());
    const left = await rows();
    expect(left).not.toBe(before);
    expect(await both(t, day)).toEqual(stands(...more));
    expect(await undo(db, a, kept(swiped))).toMatchObject({ ok: true });
    expect(await rows()).toBe(before);
    const pressed = await key(t, day, EVENING);
    expect(unnamed(await rows(), before)).toEqual(unnamed(left, before));
    expect(await both(t, day)).toEqual(stands(...more));
    await back(pressed);
    expect(await rows()).toBe(before);
    expect(await both(t, day)).toEqual(stands(EVENING, ...more));
    // out for good, whoever opens the day; the day after still has it
    await key(t, day, EVENING);
    await writeDayPlan(db, a, day, clock);
    expect(await both(t, day)).toEqual(stands(...more));
    expect(await both(t, on(4))).toEqual(stands(EVENING, ...more));
  },
);

it("one done: the swipe and the key are one", async () => {
  const t = await bed.thing("scheda");
  const id = await t.put(TODAY, 480);
  await finishSession(db, a, id, NOW);
  const before = await rows();
  const swiped = await removeEntry(place(), id);
  const left = await rows();
  expect(await undo(db, a, kept(swiped))).toMatchObject({ ok: true });
  const pressed = await key(t, TODAY, 480);
  expect(pressed).toMatchObject({ ok: true });
  expect(await rows()).toBe(left);
  await back(pressed);
  expect(await rows()).toBe(before);
});

it("one that runs: the Elenco has no key for it, a press of an old one writes nothing", async () => {
  const t = await bed.thing("scheda");
  const id = await t.put(TODAY, 480);
  const lift = await db.query.entries.findFirst({
    where: (e, { eq }) => eq(e.parentId, id),
  });
  await db.insert(trainingSets).values({
    ...{ userId: a.id, entryId: lift!.id, position: 0, reps: 8 },
  });
  const before = await rows();
  expect(await key(t, TODAY, 480)).toMatchObject({ ok: false });
  expect(await rows()).toBe(before);
});
