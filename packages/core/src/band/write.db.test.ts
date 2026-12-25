// W-233, BD-44, PAT-24: `putBand` through the door — the checks, one person's rows only, what a
// second reading writes (nothing), how many rows a day costs, do then undo. Made-up rows.
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { restoreEntry, setEntryNum, trashEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { DEVICE_VERBS } from "../verbs/all";
import { call, run, type Verb } from "../verbs/door";
import { ownerTables, seeded, undoLoop, type Seeded } from "../verbs/property";
import { bandFacts, nightIn, SEAL, type BandRows, type Fact } from ".";
import { day, minutes, night, none, ROME } from "./test-band";
import { factId } from "./id";
import { putBandVerb, type Put } from "./write";

const NOW = new Date("2026-06-13T10:00Z");
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
});
afterAll(() => close());
beforeEach(async () => {
  await db.delete(entries);
});

const factsOf = (o: Owner, more: Partial<BandRows>) =>
  bandFacts({ ...none, ...more }, { owner: o.id, clock: ROME });
const put = (o: Owner, facts: readonly Fact[], now = NOW): Promise<Put> =>
  call(db, o, putBandVerb, { facts: [...facts], now });
const rowsOf = (o: Owner) => db.select().from(entries).where(eq(entries.userId, o.id));
const valuesOf = (o: Owner) =>
  db.select().from(entryValues).where(eq(entryValues.userId, o.id));

/** A full day: every minute, some hours with steps, the summary's six numbers, the night. */
const fullDay = {
  minutes: minutes("2026-06-10T22:00Z", "2026-06-12T03:00Z", {
    "2026-06-11T06:10Z": 300,
    "2026-06-11T11:10Z": 900,
    "2026-06-11T17:10Z": 1200,
  }),
  days: [
    day(
      "2026-06-10T22:00Z",
      2500,
      { hrRest: 55, hrMean: 70, hrMax: 120, hrMin: 50, stressMean: 30, spo2Mean: 97 },
      8,
    ),
  ],
  nights: [night("2026-06-10T21:00Z", "2026-06-11T05:00Z")],
} satisfies Partial<BandRows>;

describe("putBand (W-233)", () => {
  it("a full day of everything the band writes is at most 14 rows, their quality with it", async () => {
    const done = await put(a, factsOf(a, fullDay));
    expect(done).toMatchObject({ ok: true, added: 3 });
    const [e, v] = [await rowsOf(a), await valuesOf(a)];
    expect(e.map((x) => [x.kind, x.day, x.source, x.status]).sort()).toEqual([
      ["sleep", "2026-06-11", "device", "done"],
      ["steps", "2026-06-11", "device", "done"],
      ["vitals", "2026-06-11", "device", "done"],
    ]);
    expect(e.length + v.length).toBe(13);
    const nightRow = e.find((x) => x.kind === "sleep")!;
    await setEntryNum(db, a, nightRow.id, "quality", 4);
    expect((await rowsOf(a)).length + (await valuesOf(a)).length).toBeLessThanOrEqual(14);
    // each other sleep of the day, 2 more (the bound: 14 + 2 for each)
    const nap = night("2026-06-11T13:00Z", "2026-06-11T13:40Z");
    await put(a, factsOf(a, { ...fullDay, nights: [...fullDay.nights, nap] }));
    expect((await rowsOf(a)).length + (await valuesOf(a)).length).toBe(14 + 2);
    // steps whose minutes are lost are in the day's count, with no row more
    expect(v.find((x) => x.field === "steps")!.num).toMatch(/^2500(\.0+)?$/);
  });

  it("read again nothing is written; a fresher file completes the same rows; an older one undoes nothing", async () => {
    const early = {
      ...fullDay,
      minutes: fullDay.minutes.filter(
        (m) => m.at < Date.parse("2026-06-11T12:00Z") / 1000,
      ),
    };
    await put(a, factsOf(a, early));
    const ids = (await rowsOf(a)).map((x) => x.id).sort();
    const more = await put(a, factsOf(a, fullDay));
    expect(more).toMatchObject({ added: 0, changed: 2, same: 1 });
    expect((await rowsOf(a)).map((x) => x.id).sort()).toEqual(ids);
    const after = await ownerTables(db, a);
    expect(await put(a, factsOf(a, fullDay))).toMatchObject({
      added: 0,
      changed: 0,
      same: 3,
    });
    expect(await ownerTables(db, a)).toEqual(after);
    expect(await put(a, factsOf(a, early))).toMatchObject({ changed: 0, left: 2 });
    expect(await ownerTables(db, a)).toEqual(after);
  });

  it("«Qualità» on the band's night stays, and the night still completes, its start moved too", async () => {
    const cut = [night("2026-06-10T21:00Z", "2026-06-11T02:00Z", { ended: 0 })];
    await put(a, factsOf(a, { nights: cut }));
    const [row] = await rowsOf(a);
    await setEntryNum(db, a, row!.id, "quality", 4);
    const whole = [night("2026-06-10T20:50Z", "2026-06-11T05:00Z", { deepMin: 77 })];
    expect(await put(a, factsOf(a, { nights: whole }))).toMatchObject({ changed: 1 });
    const [now, ...others] = await rowsOf(a);
    expect(others).toEqual([]);
    expect(now).toMatchObject({ id: row!.id, endAt: new Date("2026-06-11T05:00Z") });
    const v = await valuesOf(a);
    expect(Number(v.find((x) => x.field === "quality")!.num)).toBe(4);
    expect(nightIn(v.find((x) => x.field === SEAL)!.text)).toMatchObject({ deepMin: 77 });
  });

  it("two bands with the same night, the file read twice: nothing written, nothing thrown", async () => {
    const n = night("2026-06-10T21:00Z", "2026-06-11T05:00Z");
    const facts = factsOf(a, {
      devices: [
        { device: 1, key: "one" },
        { device: 2, key: "two" },
      ],
      nights: [n, { ...n, device: 2 }],
    });
    expect(await put(a, facts)).toMatchObject({ added: 2 });
    expect(await put(a, facts)).toMatchObject({ added: 0, changed: 0, same: 2 });
  });

  it("the user moves the night's start back over the nap: the next read leaves both", async () => {
    const facts = factsOf(a, {
      nights: [
        night("2026-06-10T17:00Z", "2026-06-10T18:00Z"),
        night("2026-06-10T21:00Z", "2026-06-11T05:00Z"),
      ],
    });
    await put(a, facts);
    const start = new Date("2026-06-10T17:30Z");
    const main = facts.find((f) => f.day === "2026-06-11")!;
    await db.update(entries).set({ startAt: start }).where(eq(entries.id, main.id));
    expect(await put(a, facts)).toMatchObject({ ok: true, added: 0, same: 1, left: 1 });
    expect(await put(a, facts)).toMatchObject({ ok: true, added: 0, changed: 0 });
    const now = (await rowsOf(a)).filter((e) => !e.deletedAt);
    expect(now).toHaveLength(2);
    expect(now.find((e) => e.id === main.id)!.startAt).toEqual(start);
  });

  it("a night in two pieces, then whole: the quality said on a piece goes with it", async () => {
    const pieces = [
      night("2026-06-10T21:00Z", "2026-06-10T23:00Z"),
      night("2026-06-11T01:00Z", "2026-06-11T05:00Z"),
    ];
    const whole = [night("2026-06-10T21:00Z", "2026-06-11T05:00Z")];
    const quality = async () =>
      (await valuesOf(a))
        .filter((v) => v.field === "quality")
        .map((v) => [v.entryId, Number(v.num)]);
    const of = async (day: string) =>
      (await rowsOf(a)).find((e) => e.startAt!.toISOString().startsWith(day))!.id;
    await put(a, factsOf(a, { nights: pieces }));
    const [one, two] = [await of("2026-06-10"), await of("2026-06-11")];
    await setEntryNum(db, a, two, "quality", 4);
    expect(await put(a, factsOf(a, { nights: whole }))).toMatchObject({ binned: 1 });
    expect(await quality()).toContainEqual([one, 4]);
    expect(await put(a, factsOf(a, { nights: whole }))).toMatchObject({
      changed: 0,
      binned: 0,
      same: 1,
    });
    // both have one: the row's own stays, and the other is not binned
    await db.delete(entries);
    await put(a, factsOf(a, { nights: pieces }));
    await setEntryNum(db, a, one, "quality", 2);
    await setEntryNum(db, a, two, "quality", 4);
    expect(await put(a, factsOf(a, { nights: whole }))).toMatchObject({ binned: 0 });
    expect(await quality()).toEqual(
      expect.arrayContaining([
        [one, 2],
        [two, 4],
      ]),
    );
  });

  it("a night joined from two pieces grows; a piece the user restores and bins again is theirs (band-5)", async () => {
    const cut = (bed: string, wake: string) =>
      night(`2026-06-${bed}Z`, `2026-06-11T${wake}Z`, { ended: 0 });
    const live = async () => (await rowsOf(a)).filter((e) => !e.deletedAt);
    const facts = (...nights: BandRows["nights"]) => factsOf(a, { nights });
    const pieces = facts(cut("10T21:00", "00:00"), cut("11T00:30", "03:00"));
    const joined = facts(cut("10T21:05", "03:30"));
    await put(a, pieces);
    expect(await put(a, joined)).toMatchObject({ changed: 1, binned: 1 });
    const longer = facts(cut("10T21:05", "05:00"));
    expect(await put(a, longer)).toMatchObject({ changed: 1, left: 0 });
    expect((await live()).map((e) => e.endAt)).toEqual([new Date("2026-06-11T05:00Z")]);

    // the joined night again; its piece out of the bin and in again, by the user
    await db.delete(entries);
    await put(a, pieces);
    await put(a, joined);
    const piece = (await rowsOf(a)).find((e) => e.deletedAt)!;
    await restoreEntry(db, a, piece.id);
    await trashEntry(db, a, piece.id);
    expect(await put(a, longer)).toMatchObject({ changed: 0, left: 1 });
  });

  it("a row of the band's in the bin stays there", async () => {
    await put(a, factsOf(a, fullDay));
    await db.update(entries).set({ deletedAt: NOW }).where(eq(entries.userId, a.id));
    expect(await put(a, factsOf(a, fullDay))).toMatchObject({ added: 0, left: 3 });
    const live = await db
      .select()
      .from(entries)
      .where(and(eq(entries.userId, a.id), isNull(entries.deletedAt)));
    expect(live).toEqual([]);
  });

  it("another person's rows are never read or written: their facts, their ids", async () => {
    await put(b, factsOf(b, fullDay));
    const theirs = await ownerTables(db, b);
    // the same band's file read by two people: ids of their own
    expect(await put(a, factsOf(a, fullDay))).toMatchObject({ ok: true, added: 3 });
    expect(await ownerTables(db, b)).toEqual(theirs);
    // b's facts under a's name: refused, nothing written
    const mine = await ownerTables(db, a);
    const [stolen] = factsOf(b, fullDay);
    expect(await put(a, [stolen!])).toEqual({ ok: false, refused: "id", id: stolen!.id });
    expect(await ownerTables(db, a)).toEqual(mine);
    expect(await ownerTables(db, b)).toEqual(theirs);
  });

  it("one fact that does not hold refuses them all, before a row is written", async () => {
    const facts = factsOf(a, fullDay);
    const of = (kind: string) => facts.find((f) => f.kind === kind)!;
    const [steps, sleep, vitals] = [of("steps"), of("sleep"), of("vitals")];
    if (!("hours" in steps.more)) throw new Error("no hours");
    const later = (d: Date) => new Date(d.getTime() + 3_600_000);
    const cases: [string, Fact, string][] = [
      ["another id", { ...steps, id: factId(a.id, "another", "steps", 0) }, "id"],
      ["another day", { ...steps, day: "2026-06-10" }, "id"],
      ["a count that is not its parts", { ...steps, values: { steps: 5 } }, "values"],
      ["over the bounds", { ...vitals, values: { hrRest: 999 } }, "values"],
      ["a field not the band's", { ...sleep, values: { quality: 5 } }, "values"],
      ["a night's text on steps", { ...steps, more: sleep.more }, "values"],
      ["steps with an hour of their own", { ...steps, endAt: NOW }, "day"],
      [
        "a day that starts elsewhere",
        { ...steps, more: { ...steps.more, from: steps.more.from + 3600 } },
        "day",
      ],
      ["not whole, said whole", { ...steps, whole: false }, "day"],
      ["a night filed on another day", { ...sleep, day: "2026-06-12" }, "day"],
      [
        "a night of 15 hours",
        { ...sleep, endAt: later(new Date("2026-06-11T11:00Z")) },
        "day",
      ],
      ["a night that ends before it starts", { ...sleep, endAt: sleep.startAt }, "day"],
    ];
    for (const [what, bad, refused] of cases) {
      const good = facts.filter((f) => f.kind !== bad.kind);
      expect(await put(a, [...good, bad]), what).toEqual({
        ok: false,
        refused,
        id: bad.id,
      });
    }
    expect(await put(a, [steps, steps])).toMatchObject({ refused: "twice" });
    // the future, and a day the bin may have forgotten
    expect(await put(a, facts, new Date("2026-06-11T10:00Z"))).toMatchObject({
      refused: "day",
    });
    expect(await put(a, facts, new Date("2026-07-20T10:00Z"))).toMatchObject({
      refused: "day",
    });
    expect(await rowsOf(a)).toEqual([]);
    expect(await put(a, facts)).toMatchObject({ ok: true });
  });

  it("its answer holds counts, and its changes are the rows every device is sent", async () => {
    const done = await run(db, a, putBandVerb, { facts: factsOf(a, fullDay), now: NOW });
    if (!done.ok) throw new Error("refused");
    expect(done.changes.map((c) => c.table).sort()).toEqual(["entries", "entry_values"]);
    expect(done.changes.flatMap((c) => c.after)).toHaveLength(13);
  });
});

/** A file of some days, as it was at some moment; now and then a fact that does not hold. */
function anInput(r: Seeded) {
  const from = Date.parse("2026-06-09T22:00Z") + r.int(0, 2) * 86_400_000;
  const to = from + r.int(300, 2800) * 60_000;
  const list: BandRows["minutes"] = [];
  // a step a minute: a longer file is only ever more of the same
  for (let at = from; at < to; at += 60_000)
    list.push({ device: 1, at: at / 1000, steps: (at / 60_000) % 7 === 0 ? 11 : 0 });
  const bed = from - r.int(0, 2) * 600_000;
  const facts = factsOf(a, {
    minutes: list,
    days: [
      day(
        new Date(from).toISOString(),
        null,
        { hrRest: r.pick([55, 56, 0]), hrMean: 70, spo2Mean: r.pick([0, 97]) },
        8,
      ),
    ],
    nights: [
      night(
        new Date(bed).toISOString(),
        new Date(Math.min(to, bed + 8 * 3_600_000)).toISOString(),
        { ended: r.pick([0, 1]) },
      ),
    ],
  });
  const bad = r.next() < 0.1;
  return {
    facts: bad ? facts.map((f) => ({ ...f, day: "2026-06-01" })) : facts,
    now: NOW,
  };
}

it("putBand: do then undo leaves every table as it was (PAT-24, PAT-21)", async () => {
  const [verb] = DEVICE_VERBS as unknown as readonly Verb<unknown, unknown>[];
  const r = seeded(656);
  await undoLoop({ db, a, b }, [verb!], verb!, seeded(233), () => anInput(r));
}, 120_000);
