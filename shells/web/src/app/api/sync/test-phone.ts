/**
 * Devices and a server with the routes' real handlers between them, for the sync's tests (DT-66,
 * ADR-0070): a device as the worker makes it — PGlite in memory, the repo's migrations, the loop
 * of `@lifeos/app/device/device` — reached through the worker's own `overHttp`, the network faked.
 * Only tests import it. (`device.db.test.ts`, slice 7, keeps its own: a phone alone.)
 */
import { PGlite } from "@electric-sql/pglite";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { Device, overHttp } from "@lifeos/app/device/device";
import { migrateDevice } from "@lifeos/app/device/migrate";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { ownedBy, type Owner } from "@lifeos/core/identity/owner";
import { ownerTables } from "@lifeos/core/verbs/property";

/** What happens to a send: lost before it lands, landed unheard, or landing later. */
export type Fault = "lost" | "answer-lost" | "late" | null;

/** The routes' handlers, and how the test says whose session a request has. */
export type Routes = {
  POST: (r: Request) => Promise<Response>;
  GET: () => Promise<Response>;
  signIn: (o: Owner) => void;
};

export async function phone(o: Owner, routes: Routes) {
  const client = new PGlite();
  const db = drizzle(client, { schema: s }) as unknown as Db;
  await migrateDevice(db);
  const net = {
    fault: (): Fault => null,
    late: [] as Request[],
    sends: 0,
    /** The held sends land now, in the order `next` picks, their answers unheard. */
    async land(next: (n: number) => number = () => 0) {
      while (net.late.length) {
        const [req] = net.late.splice(next(net.late.length), 1);
        routes.signIn(o);
        await routes.POST(req!);
      }
    },
  };
  const get = (async (url: string, init?: RequestInit) => {
    routes.signIn(o);
    if (url === "/api/sync/load") return routes.GET();
    const req = new Request("http://localhost" + url, init);
    net.sends++;
    const f = net.fault();
    if (f === "lost") throw new TypeError("lost");
    if (f === "late") {
      net.late.push(req);
      throw new TypeError("timed out");
    }
    const res = await routes.POST(req);
    if (f === "answer-lost") throw new TypeError("answer lost");
    return res;
  }) as typeof fetch;
  // the test drives the clock: a retry never runs by itself
  const device = new Device(db, overHttp(get), { later: () => () => {} });
  await device.open();
  const outbox = () =>
    db
      .select()
      .from(s.changes)
      .where(and(ownedBy(s.changes, o), eq(s.changes.device, device.id)));
  /** Every held send lands, then syncs till the outbox is empty, then one more to pull. */
  const settle = async () => {
    net.fault = () => null;
    await net.land();
    for (let k = 0; k < 6 && (await outbox()).length; k++) await device.kick();
    await device.kick();
  };
  return { db, device, net, outbox, settle, close: () => client.close() };
}
export type Phone = Awaited<ReturnType<typeof phone>>;

/** His tables but `timings`, which a device never holds (Q-592 (a)): each row as its JSON. */
export async function drawn(db: Db, o: Owner) {
  const { timings: _t, ...rest } = await ownerTables(db, o);
  return rest;
}

/** Each table's rows by id: how many, no id twice. */
export async function ids(db: Db, o: Owner) {
  const out: Record<string, string[]> = {};
  for (const [name, rows] of Object.entries(await drawn(db, o))) {
    const all = rows.map((x) => JSON.parse(x) as Record<string, unknown>);
    if (all.length && all.every((x) => typeof x["id"] === "string"))
      out[name] = all.map((x) => x["id"] as string).sort();
  }
  return out;
}
