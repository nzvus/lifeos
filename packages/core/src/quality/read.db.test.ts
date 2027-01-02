import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import { counting, createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readQualityEntries, readQualityKinds, type QualityAsk } from "./read";

describe("what E9 reads of a kind (PAT-114, PRD-31, DT-30)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let sent: ReturnType<typeof counting>;
  let a: Owner;
  const frame = ["2026-11-01", "2026-11-03", "America/New_York"] as const;

  const put = async (
    day: string,
    kind: string,
    values: Record<string, string> = {},
    more: Partial<typeof entries.$inferInsert> = {},
  ) => {
    const row = { userId: a.id, kind, day, status: "done" as const, ...more };
    const [e] = await db.insert(entries).values(row).returning({ id: entries.id });
    for (const [field, num] of Object.entries(values))
      await db
        .insert(entryValues)
        .values({ userId: row.userId, entryId: e!.id, field, num });
    return e!.id;
  };
  const at = (iso: string) => ({ startAt: new Date(iso) });

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as unknown as Db;
    close = t.close;
    sent = counting(t.client);
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  });
  afterAll(() => close());

  it("each ask its done live top voci in order, in one statement; one kind alone the same", async () => {
    const b = await createTestUser(db as never, "b@example.test");
    // 12:30 and 06:10 in New York (UTC−5); the later one written first
    const lunch = await put("2026-11-02", "meal", {}, at("2026-11-02T17:30:00Z"));
    const early = await put("2026-11-02", "meal", {}, at("2026-11-02T11:10:00Z"));
    const guessed = await put(
      "2026-11-03",
      "weigh_in",
      { weightKg: "80.5" },
      { ...at("2026-11-03T12:00:00Z"), confidence: "0.5" },
    );
    const untimed = await put("2026-11-01", "weigh_in", { weightKg: "81" });
    // no weight, and the steps' field: a weigh-in by its presence alone
    const waist = await put("2026-11-02", "weigh_in", { waistCm: "90", steps: "7" });
    const walked = await put("2026-11-01", "steps", { steps: "5000", weightKg: "70" });
    // none of these: a voce inside another, a planned, one in the trash, the days around, hers
    const weight = { weightKg: "60" };
    await put("2026-11-02", "meal", {}, { parentId: lunch });
    await put("2026-11-02", "weigh_in", weight, { parentId: lunch });
    await put("2026-11-02", "weigh_in", weight, { status: "planned" });
    await put("2026-11-02", "weigh_in", weight, { deletedAt: new Date() });
    await put("2026-10-31", "weigh_in", weight);
    await put("2026-11-04", "weigh_in", weight);
    await put("2026-11-02", "weigh_in", weight, { userId: b });

    const entry = (id: string, day: string, minute?: number, value = 1) => ({
      ...{ id, day, minute, value, estimated: id === guessed },
    });
    const asked: [QualityAsk, ReturnType<typeof entry>[]][] = [
      [
        { kind: "weigh_in", field: "weightKg" },
        [
          entry(untimed, "2026-11-01", undefined, 81),
          entry(guessed, "2026-11-03", 420, 80.5),
        ],
      ],
      [
        { kind: "meal", field: null },
        [entry(early, "2026-11-02", 370), entry(lunch, "2026-11-02", 750)],
      ],
      [{ kind: "steps", field: "steps" }, [entry(walked, "2026-11-01", undefined, 5000)]],
      [{ kind: "nap", field: null }, []],
      // a kind asked twice: by its presence too
      [
        { kind: "weigh_in", field: null },
        [
          entry(untimed, "2026-11-01"),
          entry(waist, "2026-11-02"),
          entry(guessed, "2026-11-03", 420),
        ],
      ],
    ];
    const asks = asked.map(([ask]) => ask);
    sent.n = 0;
    expect(await readQualityKinds(db, a, asks, ...frame)).toEqual(
      asked.map(([, answer]) => answer),
    );
    expect(sent.n).toBe(1);
    for (const [{ kind, field }, answer] of asked)
      expect(await readQualityEntries(db, a, kind, field, ...frame)).toEqual(answer);
  });

  it("no ask, no statement", async () => {
    sent.n = 0;
    expect(await readQualityKinds(db, a, [], ...frame)).toEqual([]);
    expect(sent.n).toBe(0);
  });
});
