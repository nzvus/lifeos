// W-233, BD-44, DT-67, PAT-21: the road from the band's file to the rows — off, on, and between
// two people. Made-up rows (the repo is public).
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import { entries, entryValues } from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { restoreEntry, trashEntry } from "@lifeos/core/entries";
import { day, minutes, night, none, ROME } from "@lifeos/core/band/test-band";
import type { BandRows, Fact } from "@lifeos/core/band";
import { bandRun, RUN_EVERY_MS } from "@/features/band/run";
import { answered, fileOf, handOf, keptOf } from "@/features/band/test-hand";

const state = vi.hoisted(() => ({
  on: true,
  shown: false,
  db: null as unknown,
  owner: null as unknown,
  agent: "",
  touched: 0,
  drawn: 0,
}));
vi.mock("server-only", () => ({}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: (fn: unknown) => fn,
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": state.agent }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => void state.drawn++ }));
vi.mock("@/features/band/writes", () => ({
  get BAND_WRITES() {
    return state.on;
  },
  get BAND_SHOWN() {
    return state.shown;
  },
}));
vi.mock("@/app/_server/runtime", () => ({
  getDb: async () => (state.touched++, state.db),
}));
vi.mock("@/app/_server/owner", () => ({
  requireOwner: async () => (state.touched++, state.owner),
}));

const { putBand } = await import("./band-actions");
const { bandUser } = await import("@/app/_server/band");

const NOW = new Date("2026-06-13T10:00Z");
const PHONE =
  "Mozilla/5.0 (Linux; Android 16; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/158.0.0.0 Mobile Safari/537.36";
const ROWS: BandRows = {
  ...none,
  minutes: minutes("2026-06-10T22:00Z", "2026-06-12T03:00Z", {
    "2026-06-11T06:10Z": 300,
    "2026-06-11T11:10Z": 900,
  }),
  days: [day("2026-06-10T22:00Z", 1200, { hrRest: 55, spo2Mean: 97 }, 8)],
  nights: [night("2026-06-10T21:00Z", "2026-06-11T05:00Z")],
};

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
});
afterAll(async () => {
  vi.useRealTimers();
  await close();
});
beforeEach(async () => {
  await db.delete(entries);
  Object.assign(state, {
    on: true,
    shown: false,
    db,
    owner: a,
    agent: PHONE,
    touched: 0,
    drawn: 0,
  });
});

const rowsOf = async (o: Owner) => ({
  entries: (await db.select().from(entries).where(eq(entries.userId, o.id))).sort(
    (x, y) => x.id.localeCompare(y.id),
  ),
  values: (await db.select().from(entryValues).where(eq(entryValues.userId, o.id))).sort(
    (x, y) => (x.entryId + x.field).localeCompare(y.entryId + y.field),
  ),
});
/** A phone signed in as `owner`, its runs an hour apart; `seen`: the facts it sent. */
function phone(owner: Owner, files: BandRows[] = [ROWS]) {
  const { hand } = handOf(
    files.map((f) => fileOf(f)),
    answered(files.length > 1 ? "silent" : "yes"),
  );
  const seen: Fact[][] = [];
  let at = NOW.getTime() - RUN_EVERY_MS;
  const kept = keptOf();
  const run = (remembered = kept) =>
    bandRun({
      hand,
      owner: owner.id,
      clock: ROME,
      writes: true,
      send: (facts) => (seen.push(facts), putBand(facts)),
      now: () => at,
      kept: remembered,
      say: () => {},
    });
  return { seen, run, next: (k = kept) => ((at += RUN_EVERY_MS), run(k)) };
}

describe("the band's road to the rows (BD-44, DT-67, W-233)", () => {
  it("off, the server refuses before it reads the session or the database", async () => {
    state.on = false;
    const p = phone(a);
    await p.next();
    expect(p.seen).toHaveLength(1);
    expect(await putBand(p.seen[0]!)).toEqual({ is: "off" });
    expect([state.touched, state.drawn]).toEqual([0, 0]);
    expect((await rowsOf(a)).entries).toEqual([]);
  });

  it("on, the file becomes a day's three voci and the page is drawn again; twice is the same rows", async () => {
    const p = phone(a);
    await p.next();
    const stored = await rowsOf(a);
    expect(stored.entries.map((e) => [e.kind, e.day, e.source]).sort()).toEqual([
      ["sleep", "2026-06-11", "device"],
      ["steps", "2026-06-11", "device"],
      ["vitals", "2026-06-11", "device"],
    ]);
    expect(Number(stored.values.find((v) => v.field === "steps")!.num)).toBe(1200);
    expect(state.drawn).toBe(1);
    // the next hour: nothing new, no request
    await p.next();
    expect(p.seen).toHaveLength(1);
    // a phone that remembers nothing sends it all again: the same rows, no page drawn again
    await p.next(keptOf());
    expect(p.seen).toHaveLength(2);
    expect(await rowsOf(a)).toEqual(stored);
    expect(state.drawn).toBe(1);
  });

  it("a day binned while half made and restored once it is whole gets the whole count (band-2)", async () => {
    const noon = {
      ...ROWS,
      days: [],
      nights: [],
      minutes: ROWS.minutes.filter((m) => m.at < Date.parse("2026-06-11T10:00Z") / 1000),
    };
    const p = phone(a, [noon, ROWS]);
    const count = async () =>
      (await rowsOf(a)).values
        .filter((v) => v.field === "steps")
        .map((v) => Number(v.num));
    await p.next();
    const [row] = (await rowsOf(a)).entries;
    expect(await count()).toEqual([300]);
    await trashEntry(db, a, row!.id);
    await p.next();
    await p.next();
    expect(await count()).toEqual([300]); // still in the bin
    expect(
      (await rowsOf(a)).entries.find((e) => e.id === row!.id)!.deletedAt,
    ).not.toBeNull();
    await restoreEntry(db, a, row!.id);
    await p.next();
    expect(await count()).toEqual([1200]);
    // taken now: no request more
    const sent = p.seen.length;
    await p.next();
    expect(p.seen).toHaveLength(sent);
  });

  it("another person's facts are refused, and no row of either is written (PAT-21)", async () => {
    await phone(b).next(); // b's facts, sent in a's session
    expect(state.touched).toBeGreaterThan(0);
    expect((await rowsOf(a)).entries).toEqual([]);
    expect((await rowsOf(b)).entries).toEqual([]);
    state.owner = b;
    await phone(b).next();
    const theirs = await rowsOf(b);
    expect(theirs.entries).toHaveLength(3);
    state.owner = a;
    await phone(a).next();
    expect((await rowsOf(a)).entries).toHaveLength(3);
    expect(await rowsOf(b)).toEqual(theirs);
  });

  it("only a web view is told whose the facts are; a browser costs no read", async () => {
    expect(await bandUser()).toEqual({ owner: a.id, clock: ROME, send: putBand });
    state.touched = 0;
    state.agent = PHONE.replace("; wv", "");
    expect(await bandUser()).toBeNull();
    expect(state.touched).toBe(0);
  });

  it("both switches off: no page knows of the band; the look alone, it is read and not written", async () => {
    state.on = false;
    state.touched = 0;
    expect(await bandUser()).toBeNull();
    expect(state.touched).toBe(0);
    state.shown = true;
    expect(await bandUser()).toEqual({ owner: a.id, clock: ROME, send: putBand });
    expect(await putBand([])).toEqual({ is: "off" });
  });
});
