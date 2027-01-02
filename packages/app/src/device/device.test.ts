/**
 * The device closed when a newer tab's worker takes the store (DT-60, `hold.ts`; change
 * `2026-12-18-acqua-local`, slice 9 «Seen on the way»): no send after it, the wait's timer dropped.
 * The sync itself is tested between a phone and a server in `app/api/sync/device.db.test.ts`.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import { createTestDb } from "@lifeos/core/db/test-db";
import { Device, type Transport } from "./device";

describe("Device.close (DT-60)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  beforeAll(async () => void (t = await createTestDb({ reads: "plain" })));
  afterAll(() => t.close());

  it("sends nothing after it and drops the wait's timer", async () => {
    const calls: string[] = [];
    const net: Transport = {
      sync: async () => (calls.push("sync"), { status: 500, body: null }),
      load: async () => (calls.push("load"), { status: 500, body: null }),
    };
    let dropped = 0;
    const later = () => () => void dropped++;
    const d = new Device(t.db as unknown as Db, net, { later });
    await d.open();
    // open, it asks the server; its error leaves a wait, the timer set
    await d.sync();
    expect(calls.splice(0)).toEqual(["load"]);
    await d.close();
    expect(dropped).toBe(1);
    await d.sync();
    await d.kick();
    expect(calls).toEqual([]);
  });
});
