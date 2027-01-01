// The address of a thing deleted from its own page (W-216 (5)): its day takes its place in the
// history, and what still has the old address, a step back or a reload, is sent to that day too;
// «Annulla» and the same address opens it again. Deleted there or anywhere else.
import { isValidElement } from "react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import { createTestDb, createTestUser, type TestDb } from "@lifeos/core/db/test-db";
import { restoreEntry, trashEntry } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { createMovement } from "@lifeos/core/money";
import { startSession } from "@lifeos/core/training";
import GymPage from "./[area]/sessione/[id]/page";
import { removeMovement } from "./aggiungi/spesa/actions";
import { removeGym } from "./palestra/actions";
import EntryEditPage from "./voce/[id]/page";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Map(),
  cookies: async () => new Map(),
}));
vi.mock("next/navigation", async (orig) => ({
  ...(await orig<object>()),
  redirect: (to: string, how = "push") => {
    throw new Error(how + " " + to);
  },
  notFound: () => {
    throw new Error("no page");
  },
}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));

const DAY = "2026-12-20";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let other: Owner;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
  state.db = db;
  const person = async (email: string) =>
    ownerFromVerifiedSession(await createTestUser(db as TestDb, email));
  a = await person("gone@example.test");
  other = await person("other@example.test");
});
afterAll(() => close());
beforeEach(() => void (state.owner = a));

const at = new Date("2026-12-20T17:00:00Z");
/** The things with a page of their own and a bin on it. */
const THINGS = [
  {
    name: "a session",
    make: () =>
      startSession(db, a, {
        ...{ day: DAY, startAt: at, tappedAt: at },
        ...{ routineId: null, exerciseIds: [] },
      }),
    bin: (id: string) => removeGym(DAY, id),
    page: (id: string) => GymPage({ params: Promise.resolve({ area: "corpo", id }) }),
  },
  {
    name: "a movement",
    make: () =>
      createMovement(db, a, {
        ...{ day: DAY, startAt: at, cents: -1250, categoryId: null },
        ...{ shop: "Mercato", method: "card", note: "" },
      }),
    bin: (id: string) => removeMovement(id, DAY),
    page: (id: string) => EntryEditPage({ params: Promise.resolve({ id }) }),
  },
];

describe.each(THINGS)("$name", ({ make, bin, page }) => {
  it("deleted on its page: its day takes the page's place, and the address leads there", async () => {
    const id = await make();
    expect(isValidElement(await page(id))).toBe(true);
    await expect(bin(id)).rejects.toThrow("replace /oggi/" + DAY);
    await expect(page(id)).rejects.toThrow("push /oggi/" + DAY);
  });

  it("deleted on its day, then «Annulla»: the address opens it again", async () => {
    const id = await make();
    await trashEntry(db, a, id);
    await expect(page(id)).rejects.toThrow("/oggi/" + DAY);
    await restoreEntry(db, a, id);
    expect(isValidElement(await page(id))).toBe(true);
  });

  it("another person's, in the trash or not, is no page", async () => {
    const id = await make();
    state.owner = other;
    await expect(page(id)).rejects.toThrow("no page");
    await trashEntry(db, a, id);
    await expect(page(id)).rejects.toThrow("no page");
  });
});
