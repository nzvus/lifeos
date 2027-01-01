// IN-05 of `food-cases.tsv` (W-286): «Uniscili» answers the token its toast's «Annulla» sends back, and
// with it every row is as it was.
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { act } from "@lifeos/core/verbs";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import type { Db } from "@lifeos/core/db/db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { ownerTables } from "@lifeos/core/verbs/property";
import { revertToken } from "@/app/_server/undo";
import { asOne } from "./actions";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "a-secret-only-for-this-test-0123456789" }),
}));

let db: Db;
let close: () => Promise<void>;
let a: Owner;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "twins@example.test"));
  Object.assign(state, { db, owner: a });
});
afterAll(() => close());

it("IN-05: two joined, and back", async () => {
  const made = async (name: string) => {
    const r = await act(db, a, "create", "food", null, { name, values: { kcal: 50 } });
    if (!r.ok) throw new Error(r.refused);
    return r.id;
  };
  const [keep, gone] = [await made("Kiwi"), await made("Kiwi 2")];
  const before = await ownerTables(db, a);
  const r = await asOne(keep, gone);
  if (!r.ok || !r.undo) throw new Error(JSON.stringify(r));
  expect(await ownerTables(db, a)).not.toEqual(before);
  expect(await revertToken(r.undo)).toBe(true);
  expect(await ownerTables(db, a)).toEqual(before);
  expect(await asOne(keep, crypto.randomUUID())).toEqual({
    ok: false,
    refused: "not_found",
  });
});
