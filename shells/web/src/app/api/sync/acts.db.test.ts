/**
 * Each of Oggi's writes run on a device and on the server from the same start (W-237 A3, ADR-0070):
 * the worker's own road (`Asks`, `app/device/acts.ts`) against the server's action, the sync route
 * between two PGlite. The answers are the same, the rows left the same, both sides equal after a
 * sync, and «Annulla» puts every row back on both. The device remembers (`memory.ts`), and after
 * each write the day asked of it is the one its database holds.
 */
import type { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { setActs, type Acted } from "@lifeos/app/device/acts";
import { Asks } from "@lifeos/app/device/asks";
import { Memory } from "@lifeos/app/device/memory";
import { readClock } from "@lifeos/core/day/read";
import type { Db } from "@lifeos/core/db/db";
import { keepFor } from "@lifeos/core/db/kept";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { seeded } from "@lifeos/core/verbs/property";
import { revert, revive, type Change } from "@lifeos/core/verbs/writer";
import { deviceActs } from "@/features/day/device-acts";
import { DAY_ACTS } from "../../(app)/oggi/day-acts";
import { dayActions } from "../../(app)/oggi/day-actions";
import { loadDay } from "../../(app)/oggi/day-load";
import { ACTS, DRAWS, furnish, type ActName } from "./test-acts";
import { drawn, phone, type Phone } from "./test-phone";

const state = vi.hoisted(() => ({
  db: null as unknown,
  owner: null as unknown,
  asked: null as ((act: never) => Promise<unknown>) | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: (fn: unknown) => fn,
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/app/_server/env", () => ({ env: () => ({ BETTER_AUTH_SECRET: "a test" }) }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({
  requireOwner: async () => state.owner,
  getSession: async () => ({ user: { id: (state.owner as Owner).id } }),
}));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@lifeos/app/device/start", () => ({
  askAct: (act: never) => state.asked!(act),
}));
const { POST } = await import("./route");
const { GET } = await import("./load/route");
const actions = {
  ...(await import("../../(app)/oggi/[[...day]]/actions")),
  ...(await import("../../(app)/oggi/[[...day]]/plan-actions")),
  ...(await import("../../(app)/oggi/[[...day]]/repeat-actions")),
  ...(await import("../../(app)/palestra/actions")),
} as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;

const TODAY = "2026-12-22";
const now = new Date(`${TODAY}T09:00:00Z`);
let server: Db;
let owner: Owner;
let p: Phone;
let plain: Db;
let asks: Asks;
let kicks = 0;
const closes: (() => Promise<unknown>)[] = [];

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now });
  setActs(DAY_ACTS as never);
  const t = await createTestDb({ reads: "plain" });
  closes.push(t.close);
  server = t.db as unknown as Db;
  state.db = server;
  owner = ownerFromVerifiedSession(await createTestUser(t.db, "acts@example.test"));
  state.owner = owner;
  await server.insert(s.settings).values({ userId: owner.id, timezone: "Europe/Rome" });
  await furnish(server, owner, TODAY);
  p = await phone(owner, { POST, GET, signIn: () => {} });
  closes.push(p.close);
  const client = (p.db as unknown as { $client: PGlite }).$client;
  const query = client.query.bind(client);
  plain = drizzle({ query } as unknown as PGlite, { schema: s }) as unknown as Db;
  const memory = new Memory(client);
  keepFor(p.db, memory.tools());
  await memory.look();
  await p.device.kick();
  asks = new Asks(
    p.db,
    () => p.device.owner(),
    () => void kicks++,
  );
  state.asked = (act) => asks.answerAct(act);
}, 120_000);
afterAll(async () => {
  vi.useRealTimers();
  for (const c of closes) await c();
});

const here = (name: string, args: unknown[]) =>
  asks.answerAct({ name, args, now: now.toISOString() });
const answerOf = (a: Acted) => {
  if (!("value" in a)) throw new Error(JSON.stringify(a));
  return a;
};
const inStep = async (what: string) => {
  await p.settle();
  expect(p.device.state, what).toMatchObject({ at: "synced", outbox: 0 });
  const rows = await drawn(server, owner);
  expect(await drawn(p.db, owner), what).toEqual(rows);
  return rows;
};
const day = async (db: Db) =>
  loadDay(db, owner, {
    date: TODAY,
    now,
    area: "oggi",
    known: await readClock(db, owner),
    write: false,
  });

const ID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g;
/** What does not hang on where it ran: a new id, a token, the clock of each database aside. */
function told(x: unknown, known: string): string {
  return JSON.stringify(x, (k, v: unknown) => {
    if (k === "undo") return v === null ? null : "a token";
    if (k === "createdAt" || k === "updatedAt") return undefined;
    if (k === "deletedAt") return v !== null;
    return v;
  })?.replace(ID, (id) => (known.includes(id) ? id : "new"));
}
const rowsTold = (rows: Record<string, string[]>, known: string) =>
  Object.fromEntries(
    Object.entries(rows).map(([t, all]) => [
      t,
      all.map((r) => told(JSON.parse(r), known)).sort(),
    ]),
  );
const tokenOf = (v: unknown) => (v as { undo?: string | null } | null)?.undo ?? null;
/** The last write's rows, from the server's list: the way back of an act with no «Annulla». */
async function lastRows(): Promise<Change[]> {
  const all = await server.select().from(s.changes).where(ownedBy(s.changes, owner));
  return all
    .sort((a, b) => a.seq - b.seq)
    .at(-1)!
    .rows.map((c) => revive(c as Change));
}
/** The acts that answer no token: the screen has no «Annulla» for them. */
const NO_UNDO: ActName[] = [
  "setDrinkMl",
  "saveDockPins",
  "skipStep",
  "entryBand",
  "readEntryRepeat",
  "changeGymSet",
  "changeGymSide",
];

describe("each act on the device and on the server (W-237 A3)", () => {
  it.each(ACTS)("%s", async (name) => {
    let wrote = 0;
    let undone = 0;
    // an entry ticked, so there is a time to swap back
    if (name === "swapTime") {
      const all = await p.db.select().from(s.entries).where(ownedBy(s.entries, owner));
      const meal = all.find((e) => e.kind === "meal" && e.status === "planned")!;
      expect(await actions["changeStatus"]!(meal.id, "done")).toMatchObject({
        was: "planned",
      });
    }
    for (let seed = 1; seed <= 12 && (seed <= 4 || !wrote); seed++) {
      const start = await inStep("the start");
      const known = JSON.stringify(start);
      const args = await DRAWS[name](p.db, owner, seeded(seed * 911), TODAY);
      if (!args) continue;
      const what = `${name} ${JSON.stringify(args)}`;

      const mine = answerOf(await here(name, args));
      expect(await day(p.db), `${what}: the day asked again`).toEqual(await day(plain));
      const left = await inStep(what);
      const changed = JSON.stringify(left) !== known;
      if (changed) expect(mine.wrote, what).toBe(true);
      const back = async (value: unknown, undo: (t: string) => Promise<unknown>) => {
        const token = tokenOf(value);
        if (token) {
          undone++;
          expect(await undo(token), `${what}: undone`).toBe(true);
        } else if (changed) {
          // a stima's first number has no «Annulla» either (Q-387 (a))
          if (name !== "saveEntryNum") expect(NO_UNDO, what).toContain(name);
          expect(await revert(server, owner, await lastRows())).toEqual({ ok: true });
        }
        expect(await inStep(`${what}: put back`), what).toEqual(start);
      };
      await back(
        mine.value,
        async (t) => answerOf(await here("revert", [t])).value as boolean,
      );

      // another tap: a command has its own id, else it is the one stored before
      const tap = args.map((x) =>
        typeof x === "object" && x && "lost" in x ? { ...x, id: crypto.randomUUID() } : x,
      );
      const theirs = await actions[name]!(...tap);
      expect(told(theirs, known), what).toBe(told(mine.value, known));
      expect(rowsTold(await inStep(what), known), what).toEqual(rowsTold(left, known));
      await back(theirs, (t) => actions["revertChange"]!(t));
      if (changed) wrote++;
    }
    if (name === "entryBand" || name === "readEntryRepeat") return;
    expect(wrote, "runs that wrote").toBeGreaterThan(0);
    if (!NO_UNDO.includes(name)) expect(undone).toBeGreaterThan(0);
  });

  it("a name not handed over answers off; a server's token, or a stranger's, is not undone", async () => {
    for (const name of ["chooseStep", "toString", "__proto__", "constructor"])
      expect(await here(name, [])).toEqual({ off: true });
    const made = (await actions["addWater"]!(TODAY, 250)) as { undo: string };
    await p.device.kick();
    expect(await here("revert", [made.undo])).toMatchObject({
      value: false,
      wrote: false,
    });
    expect(await actions["revertChange"]!(made.undo)).toBe(true);
    const mine = answerOf(await here("addWater", [TODAY, 250]));
    expect(await actions["revertChange"]!(tokenOf(mine.value))).toBe(false);
    expect(answerOf(await here("revert", [tokenOf(mine.value)])).value).toBe(true);
    await inStep("after");
  });

  it("a command asked again, its answer lost: «Annulla» puts back what the first wrote (ADR-0070)", async () => {
    const start = await inStep("the start");
    const by = { id: crypto.randomUUID(), lost: [] };
    const say = () => deviceActs.sayDay(TODAY, { low: 900, high: 1400 }, by);
    await say();
    const again = await say();
    expect(again).toMatchObject({ undo: expect.any(String) });
    expect(await deviceActs.revert(again!.undo!)).toBe(true);
    expect(await inStep("put back")).toEqual(start);
  });

  it("«Ripeti» as the page asks it: made, read, asked again, stopped, each put back (PL-44)", async () => {
    const start = await inStep("the start");
    const lines = await p.db
      .select()
      .from(s.entryLines)
      .where(ownedBy(s.entryLines, owner));
    const meal = { id: lines[0]!.entryId };
    const { read, save, stop } = deviceActs.repeat!;
    expect(await read(meal.id)).toBeNull();
    const when = { days: [2, 4], at: { minute: 480 } };
    const by = { id: crypto.randomUUID(), lost: [] };
    const made = await save(meal.id, when, false, by);
    expect(made).toMatchObject({ did: "made", days: [2, 4], undo: expect.any(String) });
    expect(await read(meal.id)).toEqual({ ...when, differs: false });
    // the same command again, its answer lost: the one repeat, and its «Annulla» is the first's
    const again = await save(meal.id, when, false, by);
    expect(again).toMatchObject({ did: "made", days: [2, 4], undo: expect.any(String) });
    const repeats = await inStep("made");
    expect(await actions["readEntryRepeat"]!(meal.id)).toEqual({
      ...when,
      differs: false,
    });
    const stopped = await stop(meal.id, { id: crypto.randomUUID(), lost: [] });
    expect(await read(meal.id)).toBeNull();
    expect(await deviceActs.revert(stopped!.undo!)).toBe(true);
    expect(await inStep("stopped, put back")).toEqual(repeats);
    expect(await deviceActs.revert(again!.undo!)).toBe(true);
    expect(await inStep("put back")).toEqual(start);
    // not known here: the page says it could not read it, never «it does not repeat»
    const real = state.asked;
    state.asked = async () => ({ off: true });
    await expect(read(meal.id)).rejects.toThrow();
    expect(await save(meal.id, when, false, by)).toBeNull();
    state.asked = real;
  });

  it("arguments off their shape write nothing, as on the server", async () => {
    const start = await inStep("the start");
    for (const name of ACTS)
      for (const args of [
        ["x", "y", "z", "w"],
        [null, null, null],
        [TODAY, -1, {}],
      ]) {
        if (name === "saveDockPins") continue; // it cleans what it is given
        const theirs = await actions[name]!(...args).catch(() => "thrown");
        const mine = await here(name, args).catch(() => ({ value: "thrown" }));
        expect(
          "value" in mine && told(mine.value, ""),
          `${name} ${JSON.stringify(args)}`,
        ).toBe(told(theirs, ""));
      }
    expect(await inStep("after")).toEqual(start);
  });

  it("the page's object: the names of the server's, each write lands, the outbox sent", async () => {
    expect(Object.keys(deviceActs)).toEqual(
      expect.arrayContaining(Object.keys(dayActions)),
    );
    const before = kicks;
    const made = await deviceActs.addWater(TODAY, 250);
    expect(made).toMatchObject({ id: expect.any(String), undo: expect.any(String) });
    expect(kicks - before).toBe(1);
    expect(await deviceActs.revert("a server's")).toBe(false);
    expect(await deviceActs.revert(made!.undo!)).toBe(true);
    expect(kicks - before).toBe(2);
    expect(await deviceActs.removeEntry("not an id")).toBeNull();
    expect(kicks - before).toBe(2);
    // every name it asks for is an act of the shell's
    const names: string[] = [];
    state.asked = async (a: { name: string }) => (names.push(a.name), { off: true });
    const { add, serie: sets, repeat, ...own } = deviceActs;
    for (const [k, f] of [own, add, sets!, repeat!].flatMap((o) => Object.entries(o)))
      if (typeof f === "function" && k !== "revert")
        await (f as () => Promise<unknown>)().catch((e: Error) =>
          expect(e.message).toBe("not saved on the device"),
        );
    expect(new Set(names)).toEqual(new Set(ACTS));
    // the gym is the server's page: a session is never started here, so the add has no way to it
    expect(add.start).toBeUndefined();
    // an «Annulla» lost on its way is no refusal: it throws, so the page offers it again
    for (const lost of [{ off: true }, { failed: true }] as const) {
      state.asked = async () => lost;
      await expect(deviceActs.revert(made!.undo!)).rejects.toThrow("not saved");
    }
    state.asked = (act) => asks.answerAct(act);
    await inStep("after");
  });
});
