/**
 * A pasto kept in the Elenco on a device and on the server before a sync (Q-647 (a), DT-66,
 * W-237): what it makes beside the dish — the typed line's thing, one more ricetta — is joined to
 * the one there too, nothing set aside. Made-up data; the other joins: `day.db.test.ts`.
 */
import { and, eq, isNotNull } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { logicalDay } from "@lifeos/core/engines/time";
import { addEntryLine } from "@lifeos/core/entries";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { toLibrary } from "@lifeos/core/food/to-library";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { readAside } from "@lifeos/core/sync/outbox";
import { logEstimate } from "@lifeos/core/things/log";
import { furnish } from "./test-acts";
import { drawn, ids, phone, type Phone } from "./test-phone";

const state = vi.hoisted(() => ({ db: null as unknown, session: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));
const { POST } = await import("./route");
const { GET } = await import("./load/route");

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-22T09:00:00Z");
const TODAY = logicalDay(now, clock);
let server: Db;
const closes: (() => Promise<unknown>)[] = [];
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  closes.push(t.close);
  state.db = server = t.db as unknown as Db;
});
afterAll(async () => {
  for (const c of closes) await c();
});

let people = 0;
async function person(): Promise<Owner> {
  const o = ownerFromVerifiedSession(
    await createTestUser(server as never, `twin${++people}@example.test`),
  );
  await server.insert(s.settings).values({ userId: o.id, timezone: "Europe/Rome" });
  return o;
}
async function phoneOf(o: Owner): Promise<Phone> {
  const signIn = (x: Owner) => void (state.session = { user: { id: x.id } });
  const p = await phone(o, { POST, GET, signIn });
  closes.push(p.close);
  return p;
}
const ctx = async (db: Db, o: Owner) => ({
  clock,
  now,
  today: TODAY,
  choices: await readFoodChoices(db, o, TODAY),
});
/** Sent and taken, and the two sides hold the same. */
async function after(o: Owner, p: Phone) {
  await p.settle();
  expect(p.device.state).toMatchObject({ at: "synced", outbox: 0 });
  expect(await ids(p.db, o)).toEqual(await ids(server, o));
  expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
}

it.each(["auto", "way"] as const)(
  "a pasto with a typed line kept on both (%s): one of the line's thing, nothing aside",
  async (as) => {
    const o = await person();
    await furnish(server, o, TODAY);
    const p = await phoneOf(o);
    // «Colazione», of the Elenco, eaten with a line typed by hand
    const [made] = await server
      .select({ id: s.entries.id })
      .from(s.entries)
      .where(
        and(
          ownedBy(s.entries, o),
          eq(s.entries.kind, "meal"),
          isNotNull(s.entries.itemId),
        ),
      );
    if (!made) throw new Error("no pasto");
    await addEntryLine(server, o, made.id, {
      itemId: null,
      productId: null,
      name: "Riga",
      quantity: "100",
      unit: "g",
      per100: { kcal: "100" },
    });
    await p.device.kick();
    const there = await toLibrary(server, o, made.id, undefined, as);
    const here = await toLibrary(p.db, o, made.id, undefined, as);
    if (!there.ok || !here.ok) throw new Error("refused");
    await after(o, p);
    expect(await readAside(p.db, o)).toEqual([]);
    const items = await server
      .select()
      .from(s.catalogItems)
      .where(ownedBy(s.catalogItems, o));
    expect(items.filter((x) => x.name === "Riga")).toHaveLength(1);
    const [e] = await server.select().from(s.entries).where(eq(s.entries.id, made.id));
    expect(e!.itemId).toBe(there.itemId);
  },
);

it("a dish kept on both under one name, one more ricetta of it kept here: under the one there", async () => {
  const o = await person();
  await furnish(server, o, TODAY);
  const pizza = { name: "Pizza", day: TODAY, minute: null };
  const first = await logEstimate(server, o, pizza, await ctx(server, o));
  if (!first.ok) throw new Error("refused");
  const p = await phoneOf(o);
  await p.device.kick();
  const there = await toLibrary(server, o, first.id);
  await toLibrary(p.db, o, first.id);
  const other = await logEstimate(p.db, o, pizza, await ctx(p.db, o));
  if (!there.ok || !other.ok) throw new Error("refused");
  const [rice] = await server
    .select({ id: s.catalogItems.id })
    .from(s.catalogItems)
    .where(and(ownedBy(s.catalogItems, o), eq(s.catalogItems.name, "Riso")));
  await addEntryLine(p.db, o, other.id, {
    itemId: rice!.id,
    productId: null,
    name: "Riso",
    quantity: "70",
    unit: "g",
    per100: { kcal: "350" },
  });
  const way = await toLibrary(p.db, o, other.id, undefined, "way");
  if (!way.ok) throw new Error("refused");
  await after(o, p);
  expect(await readAside(p.db, o)).toEqual([]);
  const [item] = await server
    .select()
    .from(s.catalogItems)
    .where(eq(s.catalogItems.id, way.itemId));
  expect([item!.catalog, item!.parentId]).toEqual(["recipe_way", there.itemId]);
  const [e] = await server.select().from(s.entries).where(eq(s.entries.id, other.id));
  expect(e!.itemId).toBe(way.itemId);
});
