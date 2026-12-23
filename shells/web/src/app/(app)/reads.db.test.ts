/**
 * The reads a page makes, counted (the review of 29 Nov, §2 and §9: «Oggi makes about 14 reads
 * one after another»; his W-10 «l'elenco è molto lento a caricarsi», W-03 «slow»). Each page's
 * own function is run on an empty account and every statement sent to the database is counted;
 * `reads-baseline.json` holds each page's ceiling, which only shrinks (PRD-31).
 * A server component nested in what the page returns is run too (`settle`: an async function
 * is a server component; a client one is never async). What it does not count: reads that
 * happen only when a row exists (a box read on open).
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import { keptCounts } from "@lifeos/core/db/kept";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";

const state = vi.hoisted(() => ({
  db: null as unknown,
  owner: null as unknown,
  memo: new Map<unknown, unknown>(),
}));

vi.mock("server-only", () => ({}));
// React's `cache` is one value per request; outside a render it is a plain call, so the test
// keeps one value per page run, as a request does.
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: (fn: (...a: unknown[]) => unknown) => () => {
    if (!state.memo.has(fn)) state.memo.set(fn, fn());
    return state.memo.get(fn);
  },
}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
// A page load: no header of the app's own script, no cookie — every held list goes whole (DT-62).
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined }),
}));

/** Runs every async (server) component found in a tree, as the render would. */
async function settle(node: unknown): Promise<void> {
  if (Array.isArray(node)) {
    for (const n of node) await settle(n);
    return;
  }
  if (node === null || typeof node !== "object") return;
  const el = node as { type?: unknown; props?: Record<string, unknown> };
  if (el.props === undefined) return;
  if (typeof el.type === "function" && el.type.constructor.name === "AsyncFunction") {
    await settle(await (el.type as (p: unknown) => Promise<unknown>)(el.props));
    return;
  }
  await settle(el.props.children);
}

const CEILINGS = JSON.parse(readFileSync("reads-baseline.json", "utf8")) as Record<
  string,
  number | string
>;

describe("a page's reads stay under its ceiling (PRD-31; reads-baseline.json)", () => {
  let close: () => Promise<void>;
  let reads = 0;
  /** The statements whose answer carried rows, not only an md5. */
  const carried: string[] = [];

  beforeAll(async () => {
    // a Sunday at noon: the week is whole, so a page that reads once per day of the week
    // (Today's targets) is counted at its most, the same on every run
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-29T12:00:00Z") });
    // `wire`: what really goes to the database under the conditional layer (W-183)
    const t = await createTestDb({
      reads: {
        verify: true,
        wire: (text, answer) => {
          const one =
            answer.rows.length === 1 && (answer.rows[0] as unknown[]).length === 1;
          if (!one) carried.push(text.slice(0, 80));
        },
      },
    });
    close = t.close;
    const owner: Owner = ownerFromVerifiedSession(
      await createTestUser(t.db, "a@example.test"),
    );
    const query = t.client.query.bind(t.client);
    t.client.query = ((...a: Parameters<typeof query>) => {
      reads += 1;
      return query(...a);
    }) as typeof t.client.query;
    state.db = t.db as unknown as Db;
    state.owner = owner;
  });
  afterAll(async () => {
    vi.useRealTimers();
    await close();
  });

  const pages: Record<string, () => Promise<unknown>> = {
    "/oggi": async () =>
      (await import("./oggi/day-page")).DayPage({
        params: Promise.resolve({}),
        searchParams: Promise.resolve({}),
      }),
    "/cibo/elenco": async () =>
      (await import("./[area]/elenco/page")).default({
        params: Promise.resolve({ area: "cibo" }),
        searchParams: Promise.resolve({}),
      }),
    "/corpo/elenco": async () =>
      (await import("./[area]/elenco/page")).default({
        params: Promise.resolve({ area: "corpo" }),
        searchParams: Promise.resolve({}),
      }),
    "/oggi/andamento/come-valutiamo": async () =>
      (await import("./oggi/andamento/come-valutiamo/page")).default({
        searchParams: Promise.resolve({}),
      }),
  };

  it("every counted page has a ceiling, and every ceiling a page", () => {
    expect(
      Object.keys(CEILINGS)
        .filter((k) => k !== "_why")
        .sort(),
    ).toEqual(Object.keys(pages).sort());
  });

  for (const [route, run] of Object.entries(pages))
    it(
      route + " reads no more than its ceiling, and the ceiling is not slack",
      async () => {
        // once to warm what is written on a first visit (a day's plan, the week's targets)
        state.memo.clear();
        await settle(await run());
        state.memo.clear();
        reads = 0;
        carried.length = 0;
        keptCounts.computed = 0;
        keptCounts.kept = 0;
        await settle(await run());
        // nor is a kept piece computed again (kept.ts, DT-63): nothing it read was written
        expect(keptCounts.computed, `${route} computed a kept piece again`).toBe(0);
        // Today keeps the add's list, the day's brands, the value's reference, each of the
        // week's boxes, each day's score and the day's two lists of rows, timed and untimed (a
        // session's views when it has one): 3 + 7 + 7 + 2 on 29 Nov, a Sunday (tasks 5c–5e);
        // `verify` computes the list again to compare it, and that asks its two kept halves
        // (his foods's rows, the gym's; an empty account has no food or meal row): 21; and his
        // foods read once for the page (W-237 A1; their estimates too, when he has any): 22
        if (route === "/oggi") expect(keptCounts.kept).toBe(22);
        // a visit with nothing changed since the last one brings no rows from the database
        // (conditional.ts, W-183): each read is answered by its md5 alone
        expect(carried, `${route} read rows again on a repeat visit`).toEqual([]);
        const ceiling = CEILINGS[route] as number;
        expect(reads, `${route} now makes ${reads} reads`).toBeLessThanOrEqual(ceiling);
        // a ceiling above the count hides the next read added: lower it in reads-baseline.json
        expect(ceiling, `${route} makes ${reads} reads: lower its ceiling`).toBe(reads);
      },
    );
});
