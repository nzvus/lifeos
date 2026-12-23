// BD-40, BD-44, Q-660 (a), PRD-31: Oggi's day with the band's look off and on (`BAND_SHOWN`).
// Off, or on a day the band wrote nothing of, the page is the same, byte for byte and read for
// read; on, the hours, the phases and the body's day ride on what the page already reads.
// Made-up values (the repo is public).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import { entries, entryValues } from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { putBandVerb } from "@lifeos/core/band/write";
import { bandFacts } from "@lifeos/core/band";
import { day, minutes, night, none, ROME } from "@lifeos/core/band/test-band";
import { call } from "@lifeos/core/verbs/door";

const state = vi.hoisted(() => ({
  shown: false,
  vitals: false,
  db: null as unknown,
  owner: null as unknown,
  memo: new Map<unknown, unknown>(),
}));
vi.mock("server-only", () => ({}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: (fn: (...a: unknown[]) => unknown) => () => {
    if (!state.memo.has(fn)) state.memo.set(fn, fn());
    return state.memo.get(fn);
  },
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/features/band/writes", () => ({
  BAND_WRITES: false,
  get BAND_SHOWN() {
    return state.shown;
  },
}));

vi.mock("@lifeos/core/band/shown", async (orig) => {
  const real = await orig<typeof import("@lifeos/core/band/shown")>();
  return {
    get VITALS_SHOWN() {
      return state.vitals;
    },
    unseen: (kind: string) => !state.vitals && real.unseen(kind),
  };
});

const NOW = new Date("2026-06-13T10:00Z");
/** The band's whole day, one with its body's numbers alone, one it wrote nothing of. */
const BAND = "2026-06-11";
const BODY = "2026-06-08";
const TYPED = "2026-06-12";

/** One person's days: typed steps, nights and «Come stai»; the band's on some. */
async function seed(db: Db, owner: Owner) {
  let made = 0;
  const add = async (
    kind: string,
    on: string,
    values: Record<string, number>,
    span: [string, string] | null = null,
  ) => {
    const [row] = await db
      .insert(entries)
      .values({
        userId: owner.id,
        kind,
        day: on,
        status: "done",
        // one after the other: the untimed ones stand in the order they were made
        createdAt: new Date(NOW.getTime() + made++),
        ...(span ? { startAt: new Date(span[0]), endAt: new Date(span[1]) } : {}),
      })
      .returning({ id: entries.id });
    for (const [field, n] of Object.entries(values))
      await db
        .insert(entryValues)
        .values({ userId: owner.id, entryId: row!.id, field, num: String(n) });
  };
  for (const d of ["01", "02", "03", "04", "05", "06", "12"]) {
    await add("steps", "2026-06-" + d, { steps: 7000 + Number(d) * 100 });
    await add("checkin", "2026-06-" + d, { mood: 3 });
  }
  await add("sleep", TYPED, { quality: 4 }, ["2026-06-11T21:30Z", "2026-06-12T05:00Z"]);
  const body = (d: string, hrRest: number | null, steps: number | null) =>
    day(
      `2026-06-${d}T22:00Z`,
      steps,
      { hrRest, hrMean: 70, hrMax: 120, spo2Mean: 97 },
      8,
    );
  const facts = bandFacts(
    {
      ...none,
      minutes: minutes("2026-06-10T22:00Z", "2026-06-12T03:00Z", {
        "2026-06-11T06:10Z": 300,
        "2026-06-11T11:10Z": 900,
      }),
      days: [
        body("06", 58, null),
        body("07", 57, null),
        body("08", 56, null),
        body("09", 55, null),
        body("10", 54, 1200),
      ],
      nights: [night("2026-06-10T21:00Z", "2026-06-11T05:00Z")],
    },
    { owner: owner.id, clock: ROME },
  );
  const put = await call(db, owner, putBandVerb, { facts, now: NOW });
  expect(put).toMatchObject({ ok: true });
}

type Node = { type?: unknown; key?: unknown; props?: Record<string, unknown> };
/** What the page hands to the phone, as text; ids by their order, a function by its name. */
function textOf(tree: unknown): string {
  const ids = new Map<string, string>();
  const plain = (v: unknown): unknown => {
    if (typeof v === "function") return "ƒ " + v.name;
    if (v === undefined) return "undefined";
    if (v === null || typeof v !== "object") return v;
    if (Array.isArray(v)) return v.map(plain);
    if (v instanceof Date) return v.toISOString();
    if (v instanceof Map || v instanceof Set) return [...v].map(plain);
    const el = v as Node;
    if ("$$typeof" in v && el.props)
      return { type: plain(el.type), key: el.key, props: plain(el.props) };
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  };
  return JSON.stringify(plain(tree)).replace(
    // an id, and the mark of a list that holds one (`core/held.ts`)
    /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|(?<=")[0-9a-f]{12}(?=")/g,
    (id) => ids.get(id) ?? (ids.set(id, "id" + ids.size), ids.get(id)!),
  );
}
const find = (n: unknown, name: string): Node | null => {
  if (Array.isArray(n)) {
    for (const x of n) {
      const f = find(x, name);
      if (f) return f;
    }
    return null;
  }
  const el = n as Node | null;
  if (!el || typeof el !== "object" || !el.props) return null;
  if (typeof el.type === "function" && el.type.name === name) return el;
  return find(el.props["children"], name);
};

type Mode = { db: Db; owner: Owner; close: () => Promise<void>; reads: () => number };
let off: Mode;
let on: Mode;
/** As it goes live: the rows and the address, the body's day written and on no screen. */
let live: Mode;
/** Its own database for each: a kept piece is remembered by its database (`kept.ts`). */
async function mode(shown: boolean): Promise<Mode> {
  let n = 0;
  const t = await createTestDb();
  const owner = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  const db = t.db as unknown as Db;
  state.shown = shown;
  await seed(db, owner);
  const query = t.client.query.bind(t.client);
  t.client.query = ((...a: Parameters<typeof query>) => (
    n++,
    query(...a)
  )) as typeof query;
  return { db, owner, close: t.close, reads: () => n };
}
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  off = await mode(false);
  on = await mode(true);
  live = await mode(true);
});
afterAll(async () => {
  vi.useRealTimers();
  await off?.close();
  await on?.close();
  await live?.close();
});

/** Oggi on a day, the second visit's (the first writes the week's targets). */
async function page(m: Mode, date: string, query: Record<string, string> = {}) {
  Object.assign(state, { shown: m !== off, vitals: m === on, db: m.db, owner: m.owner });
  const { DayPage } = await import("./day-page");
  const open = () => {
    state.memo.clear();
    return DayPage({
      params: Promise.resolve({ day: [date] }),
      searchParams: Promise.resolve(query),
    });
  };
  await open();
  const was = m.reads();
  const tree = await open();
  return { text: textOf(tree), view: find(tree, "DayView")!, reads: m.reads() - was };
}

type Row = {
  id: string;
  type: string;
  value?: string;
  grown: unknown;
  grownFacts: { label: string; shown: string }[];
  band?: unknown;
};
const rowsOf = (view: Node, list: "rows" | "untimed") => {
  const { ms, add } = view.props![list] as { ms: string[]; add: Record<string, Row> };
  return ms.map((m) => add[m]!);
};

describe("Oggi and the band's look (BAND_SHOWN; BD-40, BD-44, Q-660 (a))", () => {
  it("a day the band wrote nothing of: off and on, the same bytes and the same reads", async () => {
    const [a, b] = [await page(off, TYPED), await page(on, TYPED)];
    expect(b.text).toBe(a.text);
    expect(b.reads).toBe(a.reads);
  });

  it("off, no row says more than its number, whatever the address asks", async () => {
    const { view, text } = await page(off, BAND);
    expect(rowsOf(view, "rows").map((r) => r.type)).toEqual(["sleep"]);
    const said = rowsOf(view, "untimed").map((r) => [r.type, r.value]);
    expect(said).toEqual([["steps", "1.200"]]);
    for (const r of [...rowsOf(view, "rows"), ...rowsOf(view, "untimed")])
      expect(r).not.toHaveProperty("band");
    expect((await page(off, BAND, { apri: "steps" })).text).toBe(text);
  });

  it("live, the hours and the phases are there and the body's day is on no row, whatever asks for it", async () => {
    const [a, b] = [await page(off, BAND), await page(live, BAND)];
    expect(rowsOf(b.view, "rows").map((r) => [r.type, "band" in r])).toEqual([
      ["sleep", true],
    ]);
    expect(rowsOf(b.view, "untimed").map((r) => [r.type, "band" in r])).toEqual([
      ["steps", true],
    ]);
    expect(b.reads).toBe(a.reads);
    expect(b.text).not.toMatch(/vitals|hrRest|spo2|Parametri vitali/);
    // the hours and the phases alone cost the page less than a KB
    expect(b.text.length - a.text.length).toBeLessThan(1000);
    expect((await page(live, BAND, { apri: "vitals" })).text).toBe(b.text);
    const steps = (await page(live, BAND, { apri: "steps" })).view;
    expect(steps.props!["opens"]).toBe(rowsOf(steps, "untimed")[0]!.id);
    // a day that holds only its body's numbers reads as a day with nothing
    expect((await page(live, BODY)).text).not.toMatch(/vitals|hrRest/);
  });

  it("on, the hours and the phases come in the rows' own value: no read more", async () => {
    const [a, b] = [await page(off, BAND), await page(on, BAND)];
    expect(b.reads).toBe(a.reads);
    const [sleep] = rowsOf(b.view, "rows");
    expect(sleep!.band).toEqual({
      of: "sleep",
      minutes: { awakeMin: 5, deepMin: 60, lightMin: 200, remMin: 90 },
      unsaid: 125,
    });
    const [steps] = rowsOf(b.view, "untimed");
    expect(steps!.band).toMatchObject({ of: "steps", from: 1781143200 });
  });

  it("on, the body's day right after the night: the pulse, its line, the others as tiles", async () => {
    const [, vitals] = rowsOf((await page(on, BAND)).view, "rows");
    expect(vitals).toMatchObject({ type: "vitals", value: "54\u00a0bpm" });
    expect(JSON.stringify(vitals!.grown)).toContain('"smooth":[58,57,56,55,54]');
    expect(vitals!.grownFacts.map((f) => [f.label, f.shown])).toEqual([
      ["medio", "70\u00a0bpm"],
      ["massimo", "120\u00a0bpm"],
      ["Ossigeno nel sangue", "97\u00a0%"],
    ]);
  });

  it("on, a day with no night keeps it among the untimed; its line is the one read of the grown rows", async () => {
    const [a, b] = [await page(off, BODY), await page(on, BODY)];
    expect(rowsOf(b.view, "rows")).toEqual([]);
    expect(rowsOf(b.view, "untimed").map((r) => r.type)).toEqual(["vitals"]);
    // nothing else on the day grows, so `readNumbersByKind` had nothing to ask
    expect(b.reads - a.reads).toBe(1);
  });

  it("the address opens that type's row; a word it does not know, or no such row, opens the day plainly", async () => {
    const plain = await page(on, BAND);
    expect(plain.view.props).not.toHaveProperty("opens");
    for (const type of ["steps", "sleep", "vitals"]) {
      const { view } = await page(on, BAND, { apri: type });
      const row = [...rowsOf(view, "rows"), ...rowsOf(view, "untimed")].find(
        (r) => r.type === type,
      )!;
      expect([view.props!["opens"], view.key]).toEqual([row.id, row.id]);
    }
    expect((await page(on, BAND, { apri: "no-such" })).text).toBe(plain.text);
    expect((await page(on, BAND, { apri: "checkin" })).text).toBe(plain.text);
  });
});
