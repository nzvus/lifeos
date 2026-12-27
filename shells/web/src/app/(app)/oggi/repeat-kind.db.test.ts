// A pesata repeated, on Oggi's own page and by its acts (W-283, PL-44): it comes back empty, asks
// for its number, and until one is typed what the page says of the weight is what it says with no
// repeat; the day's voto has only whether the plan was kept («abitudini»), as of any planned
// thing. Made-up data.
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { instantAt, type IsoDate } from "@lifeos/core/engines/time";
import { createEntry } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { clock, EVERY_DAY, on, TODAY } from "@lifeos/core/plans/test-repeat";
import { undo } from "@lifeos/core/verbs";
import { ownerTables } from "@lifeos/core/verbs/property";
import { changeStatus, logPick, removeEntry, saveEntryNum } from "./day-acts";
import { loadDay as openDay } from "./day-load";
import { entryRepeat, saveEntryRepeat, skipRepeat } from "./repeat-acts";
import { asks, planBed } from "./test-planned";

vi.mock("server-only", () => ({}));

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
const { thing, repeat, place, kept } = planBed(() => ({ db, a }));
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());
const user = async () =>
  ownerFromVerifiedSession(
    await createTestUser(db as never, `again${(n += 1)}@example.test`),
  );
beforeEach(async () => {
  a = await user();
});

const TEN = 600;
const at10 = { days: EVERY_DAY, at: { minute: TEN } };
/** A day opened as Oggi opens it, at 11:00 of that day. */
const page = async (day: IsoDate, now = instantAt(day, 660, clock)) =>
  openDay(db, a, {
    ...{ date: day, now, area: "oggi", known: await readClock(db, a), write: true },
  });
/** Weighed at 10:00 on the two days before, each a done one of 83,4 kg. */
const weighed = async (day: IsoDate) =>
  createEntry(db, a, {
    ...{ kind: "weigh_in", day, status: "done", endAt: null, note: "" },
    ...{
      startAt: instantAt(day, TEN, clock),
      values: [{ field: "weightKg", num: "83.4" }],
    },
  });
const row = async (day: IsoDate) =>
  (await page(day)).rows.find((r) => r.type === "weigh_in")!;
/** What the page says of the weight, no row; and the parts of the day's voto. */
const says = async (day: IsoDate) => {
  const d = await page(day);
  return JSON.stringify([d.voti, d.rhythm, d.energy, d.facts]);
};
const score = async (day: IsoDate) =>
  (await page(day)).score?.parts.map((x) => [x.key, x.score]) ?? [];

it("a pesata: a coming day shows it by its name, its own day has it empty, and it asks", async () => {
  const id = await weighed(TODAY);
  expect(await saveEntryRepeat(place(), id, at10, false, asks())).toMatchObject({
    did: "made",
  });
  expect(await entryRepeat(place(), id)).toMatchObject({ ...at10, differs: false });
  const [ahead] = (await page(on(3), instantAt(TODAY, 660, clock))).planned;
  expect(ahead).toMatchObject({ title: "Pesata", time: "10:00", meta: "" });
  const its = await row(on(1));
  expect(its).toMatchObject({ status: "planned", asks: true, repeat: true });
  expect(JSON.stringify(its)).not.toContain("83,4");
  expect(its).not.toHaveProperty("score");
});

it("planned, then ticked, the page's numbers are those with no repeat; typed, it is there", async () => {
  const last = await weighed(TODAY);
  const without = await says(on(1));
  await saveEntryRepeat(place(), last, at10, false, asks());
  expect(await says(on(1))).toEqual(without);
  expect(await score(on(1))).toEqual([["habits", 0]]);
  const { id } = await row(on(1));
  const at = { ...place(), now: instantAt(on(1), 660, clock) };
  expect(await changeStatus(at, id, "done")).toMatchObject({ was: "planned" });
  expect(await says(on(1))).toEqual(without);
  expect(await score(on(1))).toEqual([["habits", 1]]);
  const done = await row(on(1));
  expect(done).toMatchObject({ status: "done" });
  expect(done).not.toHaveProperty("asks");
  expect(done.details!.stats[0]).toMatchObject({ key: "weightKg", value: "—" });
  expect(await saveEntryNum(at, id, "weightKg", 82.9)).toBeTruthy();
  expect((await row(on(1))).details!.stats[0]).toMatchObject({ num: 82.9 });
});

it("one day taken out, written or not, by the swipe's acts: that day alone, one «Annulla»", async () => {
  await saveEntryRepeat(place(), await weighed(TODAY), at10, false, asks());
  const blockId = (await page(on(2), instantAt(TODAY, 660, clock))).planned[0]!.block!.id;
  const { id } = await row(on(1));
  for (const out of [
    () => removeEntry(place(), id),
    () => skipRepeat(place(), blockId, on(2), asks()),
  ]) {
    const before = await ownerTables(db, a);
    const done = await out();
    expect(await ownerTables(db, a)).not.toEqual(before);
    expect(await undo(db, a, kept(done))).toMatchObject({ ok: true });
    expect(await ownerTables(db, a)).toEqual(before);
    await out();
  }
  expect((await page(on(1))).rows).toEqual([]);
  expect((await page(on(2))).rows).toEqual([]);
  expect((await row(on(3))).status).toBe("planned");
});

it("an acqua planned from the add on a coming day, and repeated from there: its ml come back", async () => {
  const drunk = { kind: "water", day: TODAY, status: "done" as const, note: "" };
  const values = [{ field: "ml", num: "500" }];
  await createEntry(db, a, {
    ...{ ...drunk, values, startAt: instantAt(TODAY, 500, clock), endAt: null },
  });
  const r = await logPick(place(), "kind:water", on(1), TEN);
  if (!("id" in r)) throw new Error(r.refused);
  expect(await saveEntryRepeat(place(), r.id, at10, false, asks())).toMatchObject({
    did: "made",
  });
  const its = (await page(on(2))).rows.find((x) => x.type === "water")!;
  expect(its).toMatchObject({ status: "planned", repeat: true, comesBack: true });
  expect(its.details!.stats[0]).toMatchObject({ key: "ml", num: 500 });
});

it("a pesata planned by hand is its hour alone: ticked it is «—», till its number is typed (MOD-12)", async () => {
  await weighed(TODAY);
  const without = await says(on(1));
  const r = await logPick(place(), "kind:weigh_in", on(1), TEN);
  if (!("id" in r)) throw new Error(r.refused);
  const its = await row(on(1));
  expect(its).toMatchObject({ id: r.id, status: "planned", asks: true });
  expect(JSON.stringify(its)).not.toContain("83,4");
  const at = { ...place(), now: instantAt(on(1), 660, clock) };
  expect(await changeStatus(at, r.id, "done")).toMatchObject({ was: "planned" });
  expect(await says(on(1))).toEqual(without);
  expect((await row(on(1))).details!.stats[0]).toMatchObject({ value: "—" });
  expect(await saveEntryNum(at, r.id, "weightKg", 82.9)).toBeTruthy();
  expect((await row(on(1))).details!.stats[0]).toMatchObject({ num: 82.9 });
});

it("the ring of a type's blocco, a pesata: done with «—», never the last weight", async () => {
  await weighed(TODAY);
  const [b] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "block", name: "Peso" })
    .returning({ id: s.catalogItems.id });
  const text = {
    ...{ kind: "weigh_in", area: "Corpo", recurrence: '{"type":"daily"}' },
    ...{ when: "time", at: "10:00" },
  };
  await db.insert(s.catalogValues).values(
    Object.entries(text).map(([field, t]) => ({
      ...{ userId: a.id, itemId: b!.id, field, text: t },
    })),
  );
  const at = { ...place(), now: instantAt(on(1), 660, clock) };
  const [ring] = (await page(on(1))).planned;
  expect(ring!.block).toEqual({ id: b!.id, kind: "weigh_in" });
  const r = await logPick(at, "kind:weigh_in", on(1), ring!.minute, b!.id);
  if (!("id" in r)) throw new Error(r.refused);
  const its = await row(on(1));
  expect(its).toMatchObject({ id: r.id, status: "done" });
  expect(its.details!.stats[0]).toMatchObject({ key: "weightKg", value: "—" });
});

it("an esercizio, a percorso, one run: the key is there, a coming day's row goes by its swipe", async () => {
  // a run is ticked where it is, its minutes known; an esercizio opens the gym
  for (const [kind, gym] of [
    ["exercise", true],
    ["walk", false],
    ["run", false],
  ] as const) {
    a = await user();
    const t = await thing(kind);
    await repeat(t, TEN);
    const [ahead] = (await page(on(3), instantAt(TODAY, 660, clock))).planned;
    expect(ahead).toMatchObject({ time: "10:00", comesBack: true });
    expect(!!ahead!.session).toBe(gym);
    const [its] = (await page(on(1))).rows;
    const says = { status: "planned", repeat: true, comesBack: true };
    expect(its).toMatchObject({ ...says, running: false, session: gym });
    const byHand = await t.put(on(2), TEN + 60);
    const [there, ...more] = (await page(on(2))).rows;
    expect([there!.id, there!.repeat, more]).toEqual([byHand, true, []]);
    expect(await entryRepeat(place(), byHand)).toMatchObject(at10);
    if (gym) continue;
    const at = { ...place(), now: instantAt(on(1), 660, clock) };
    expect(await changeStatus(at, its!.id, "done")).toMatchObject({ was: "planned" });
    const [done] = (await page(on(1))).rows;
    expect(done).toMatchObject({ id: its!.id, status: "done", running: false });
  }
});
