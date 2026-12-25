/**
 * The device's weather (W-237): only signed in, only the owner's own city, the same values the
 * server's page draws; the weather service answered here, never asked.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";

const state = vi.hoisted(() => ({
  db: null as unknown,
  session: null as { user: { id: string } } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));
const { GET } = await import("./route");

const asked: string[] = [];
let answers = true;
const ask = (day: string) => GET(new Request("http://localhost/api/meteo?giorno=" + day));
const place = (name: string, latitude: number) => ({ name, latitude, longitude: 11.3 });
let close: () => Promise<unknown>;
const ids: Record<string, string> = {};

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-16T17:30:00Z") });
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url);
    if (!answers) throw new TypeError("no answer");
    const day = new URL(url).searchParams.get("end_date")!;
    const time = Array.from(
      { length: 24 },
      (_, h) => `${day}T${String(h).padStart(2, "0")}:00`,
    );
    return Response.json({ hourly: { time, temperature_2m: time.map((_, h) => h) } });
  });
  const t = await createTestDb();
  close = t.close;
  state.db = t.db;
  const db = t.db as unknown as Db;
  for (const [who, prefs] of [
    ["a", { place: place("Bologna", 44.5) }],
    ["b", { place: place("Palermo", 38.1) }],
    ["c", {}],
  ] as const) {
    ids[who] = await createTestUser(t.db, who + "@example.test");
    await db
      .insert(s.settings)
      .values({ userId: ids[who]!, timezone: "Europe/Rome", prefs });
  }
}, 60_000);
afterEach(() => {
  asked.length = 0;
  answers = true;
  state.session = null;
});
afterAll(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await close();
});
const as = (who: string) => (state.session = { user: { id: ids[who]! } });

describe("/api/meteo", () => {
  it("nobody signed in: 401, and the weather service is not asked", async () => {
    expect((await ask("2026-12-16")).status).toBe(401);
    expect(asked).toEqual([]);
  });

  it("today at the hour it is, another day at midday; the owner's city, never another's", async () => {
    as("a");
    const r = await ask("2026-12-16");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(await r.json()).toMatchObject({ p: place("Bologna", 44.5), hour: 18 });
    expect(await (await ask("2026-12-15")).json()).toMatchObject({ hour: 12 });
    expect(asked.every((u) => u.includes("latitude=44.5"))).toBe(true);
    as("b");
    expect(await (await ask("2026-12-16")).json()).toMatchObject({
      p: place("Palermo", 38.1),
    });
    expect(asked.at(-1)).toContain("latitude=38.1");
  });

  it("no city, a day too far, a service that does not answer: null; no day: 400", async () => {
    as("c");
    expect(await (await ask("2026-12-16")).json()).toBeNull();
    as("a");
    expect(await (await ask("2027-02-01")).json()).toBeNull();
    expect(asked).toEqual([]);
    answers = false;
    expect(await (await ask("2026-12-16")).json()).toBeNull();
    for (const day of ["", "oggi", "2026-12-16T00:00"])
      expect((await ask(day)).status).toBe(400);
  });
});
