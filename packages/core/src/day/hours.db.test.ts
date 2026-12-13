import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { BAND_OWN_MIN, asleepBand, bandOf, readAsleepBand, readEntryBand } from "./hours";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const today = "2026-12-12";
const eqId = (id: string) => eq(s.entries.id, id);
// Rome is UTC+1 in December: 08:30 local is 07:30Z
const at = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+01:00`);

// Q-493 C3 (VIS-86, W-133): the clock's band is his own hours for that thing
describe("his hours for a voce's clock (Q-493 C3, VIS-86)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let porridge: string;
  let other: string;
  const ids: string[] = [];

  const entry = async (
    who: Owner,
    kind: string,
    day: string,
    start: string,
    end: string | null,
    itemId: string | null,
    status: "done" | "planned" = "done",
  ) => {
    const [row] = await db
      .insert(s.entries)
      .values({
        userId: who.id,
        kind,
        day,
        status,
        itemId,
        startAt: at(day, start),
        endAt: end ? at(day, end) : null,
      })
      .returning({ id: s.entries.id });
    ids.push(row!.id);
    return row!.id;
  };

  beforeAll(async () => {
    ({ db, close } = (await createTestDb()) as never as {
      db: Db;
      close: () => Promise<void>;
    });
    a = ownerFromVerifiedSession(await createTestUser(db as never, "a@example.invalid"));
    b = ownerFromVerifiedSession(await createTestUser(db as never, "b@example.invalid"));
    const item = async (name: string) =>
      (
        await db
          .insert(s.catalogItems)
          .values({ userId: a.id, catalog: "recipe", name })
          .returning({ id: s.catalogItems.id })
      )[0]!.id;
    porridge = await item("Porridge");
    other = await item("Pasta");
  }, 60000);
  afterAll(async () => close());

  it("counts by hour, as shares of the busiest hour", () => {
    const band = bandOf([
      { hour: 9, n: 4 },
      { hour: 10, n: 2 },
    ])!;
    expect(band[9]).toBe(1);
    expect(band[10]).toBe(0.5);
    expect(band.filter((x) => x > 0)).toHaveLength(2);
    expect(bandOf([])).toBeNull();
  });

  it("a thing done 5 times reads its own hours; fewer, its kind's", async () => {
    for (let d = 1; d <= BAND_OWN_MIN; d++)
      await entry(a, "meal", `2026-12-0${d}`, "09:15", null, porridge);
    const pasta = await entry(a, "meal", "2026-12-06", "13:30", null, other);
    await entry(a, "meal", "2026-12-07", "20:00", null, other);
    // planned, deleted-free, other users' and old ones never count
    await entry(a, "meal", "2026-12-08", "03:00", null, porridge, "planned");
    await entry(a, "meal", "2026-08-01", "03:00", null, porridge);
    await entry(b, "meal", "2026-12-08", "04:00", null, null);

    const own = (await readEntryBand(db, a, ids[0]!, "time", clock, today))!;
    expect(own[9]).toBe(1);
    expect(own.filter((x) => x > 0)).toHaveLength(1);

    const kind = (await readEntryBand(db, a, pasta, "time", clock, today))!;
    expect(kind[9]).toBe(1); // the 5 porridges
    expect(kind[13]).toBe(0.2);
    expect(kind[20]).toBe(0.2);
    expect(kind[3]).toBe(0);
    expect(kind[4]).toBe(0); // b's meal is not a's
  });

  it("another user's voce gives nothing (per-user isolation)", async () => {
    expect(await readEntryBand(db, b, ids[0]!, "time", clock, today)).toBeNull();
  });

  it("a night: its start's hours, its end's hours, and the share of nights asleep", async () => {
    const n1 = await entry(a, "sleep", "2026-12-09", "00:30", null, null);
    await db
      .update(s.entries)
      .set({ startAt: at("2026-12-08", "23:30"), endAt: at("2026-12-09", "07:10") })
      .where(eqId(n1));
    const n2 = await entry(a, "sleep", "2026-12-10", "00:40", "07:50", null);
    const bed = (await readEntryBand(db, a, n2, "start", clock, today))!;
    expect(bed[23]).toBe(1);
    expect(bed[0]).toBe(1);
    const wake = (await readEntryBand(db, a, n2, "end", clock, today))!;
    expect(wake[7]).toBe(1);
    const asleep = (await readAsleepBand(db, a, ["sleep", "nap"], clock, today))!;
    expect(asleep[23]).toBe(0.5);
    expect(asleep[3]).toBe(1);
    expect(asleep[7]).toBe(1);
    expect(asleep[12]).toBe(0);
    expect(await readAsleepBand(db, b, ["sleep", "nap"], clock, today)).toBeNull();
  });

  it("a nap under 3 hours is not a night", () => {
    expect(
      asleepBand(
        [{ start: at("2026-12-01", "14:00"), end: at("2026-12-01", "15:00") }],
        "Europe/Rome",
      ),
    ).toBeNull();
  });
});
