/**
 * The ids of the sync's random runs, the same on every run of one seed (DT-66; `day.db.test.ts`):
 * the runs pick rows in the order of their ids, so a red in CI is the same red at home. Every id
 * here comes from the page's `crypto`, the database's too: PGlite's `gen_random_uuid` asks it for
 * its bytes. Only tests import it.
 */
import { onTestFinished } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import { createTestDb } from "@lifeos/core/db/test-db";
import { seeded } from "@lifeos/core/verbs/property";

/**
 * From here on every random byte and id is drawn from `seed`; answers how to stop. Set by hand, not
 * `vi.spyOn`: a spy keeps what it was called with, here a view on each closed database's memory.
 */
function seedIds(seed: number): () => void {
  const r = seeded(seed);
  const fill = (into: ArrayBufferView) => {
    const all = new Uint8Array(into.buffer, into.byteOffset, into.byteLength);
    for (let i = 0; i < all.length; i++) all[i] = r.int(0, 255);
    return into;
  };
  const uuid = () => {
    const b = new Uint8Array(16);
    fill(b);
    b[6] = (b[6]! & 0x0f) | 0x40;
    b[8] = (b[8]! & 0x3f) | 0x80;
    const hex = Buffer.from(b).toString("hex");
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
  };
  const own = { getRandomValues: fill, randomUUID: uuid };
  for (const [name, value] of Object.entries(own))
    Object.defineProperty(crypto, name, { value, configurable: true });
  // the prototype's are there again
  return () => Object.keys(own).forEach((k) => Reflect.deleteProperty(crypto, k));
}

/**
 * Till the test ends, a server and ids that hang on the seed alone, so a run is the same by itself
 * and after others; then `shared` again. Its own database: one there keeps bytes drawn before.
 */
export async function seededServer(seed: number, shared: Db, use: (db: Db) => void) {
  const restore = seedIds(seed);
  const t = await createTestDb({ reads: "plain" });
  use(t.db as unknown as Db);
  onTestFinished(async () => {
    restore();
    use(shared);
    await t.close();
  });
}
