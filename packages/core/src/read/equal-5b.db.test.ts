/**
 * Slice 5b of change 2026-12-19-read-door (PAT-114, MOD-56, DT-30; Q-602 (a); floors.md 5):
 * Oggi reads its weigh-ins once. Before, `day-page.tsx` read them twice — `readNumberFields`
 * (weight and waist, the day −27 … `to`) and `readCreatine`'s `readNumbers` (weight, the day −28
 * … the day). Now it reads weight and waist from the day −28 once, hands the day card, the goal
 * and the week only the day −27 on (`numbersFrom`), and sizes the creatine stores with the same
 * rows (`readCreatineDoses` + the pure `creatineOf`, which keeps only the 28 days to the day).
 * The gym session keeps `readCreatine`, now its two reads and `creatineOf`.
 *
 * The old bodies are pasted whole below as they were before the slice (98e5c265): `oldReadCreatine`
 * and Oggi's two reads in their order (`oldToday`); `newToday` is `day-page.tsx`'s lines as built
 * (the page itself is checked by the replay sample). On random voci of two people, 60 random
 * argument sets give equal answers **unsorted** (every list in the door's day · start · id, both
 * sides through `readNumberFields`). The callers that take one by order, named and compared:
 * `weightOn` and `[...series].reverse().find` (`day-page.tsx`, the day's weight), `creatineOf`'s
 * `.at(-1)` (the stores' size). Never more statements than the old; his rows only. A difference is
 * reported, never tolerated. This copy lives for this step only (the change's step 5).
 */
import { and, eq, gt, gte, isNull, lte } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { catalogValues, entries, entryValues } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, type IsoDate } from "../engines/time";
import {
  CREATINE_WEIGHT_DAYS,
  creatineOf,
  creatineOn,
  type CreatineState,
} from "../food/creatine";
import { readCreatine, readCreatineDoses } from "../food/creatine-read";
import { numbersFrom, readNumberFields, readNumbers } from "../goals/read";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { seeded } from "../verbs/property";
import { FIRST, SPAN, seedEntries } from "./seed";

// ── the old bodies, whole, as before slice 5b (98e5c265) ────────────────────────────────────
/** Without a weigh-in in the 28 days before, the stores are sized for this body. */
const OLD_CREATINE_WEIGHT_KG = 75;

/** The stores on `day` (Today, a session): the doses of the window and the last weigh-in's size. */
async function oldReadCreatine(
  db: Db,
  owner: Owner,
  day: IsoDate,
): Promise<CreatineState | null> {
  const [doses, weights] = await Promise.all([
    readCreatineDoses(db, owner, day),
    readNumbers(db, owner, "weigh_in", "weightKg", addDays(day, -28), day),
  ]);
  if (doses.size === 0) return null;
  const last = [...weights].sort((a, b) => a.day.localeCompare(b.day)).at(-1);
  return creatineOn(doses, day, last?.n ?? OLD_CREATINE_WEIGHT_KG);
}

/** Oggi's two reads of the weigh-ins (`day-page.tsx` on 98e5c265), in the page's order. */
async function oldToday(db: Db, owner: Owner, date: IsoDate, to: IsoDate) {
  const numbers = await readNumberFields(
    db,
    owner,
    "weigh_in",
    ["weightKg", "waistCm"],
    addDays(date, -27),
    to,
  );
  const creatine = await oldReadCreatine(db, owner, date);
  return { numbers, creatine };
}
// ── end of the old bodies ───────────────────────────────────────────────────────────────────

/** `day-page.tsx`'s lines as built in 5b. */
async function newToday(db: Db, owner: Owner, date: IsoDate, to: IsoDate) {
  const weighIns = await readNumberFields(
    db,
    owner,
    "weigh_in",
    ["weightKg", "waistCm"],
    addDays(date, -CREATINE_WEIGHT_DAYS),
    to,
  );
  const numbers = numbersFrom(weighIns, addDays(date, -27));
  const creatine = creatineOf(
    await readCreatineDoses(db, owner, date),
    weighIns["weightKg"] ?? [],
    date,
  );
  return { numbers, creatine };
}

/** The page's callers that pick by order: the day's weight (`weightOn`'s 7 days, else the last). */
function kgNow(numbers: Record<string, { day: IsoDate; n: number }[]>, date: IsoDate) {
  const series = (numbers["weightKg"] ?? [])
    .map((w) => ({ day: w.day, kg: w.n }))
    .sort((a, b) => a.day.localeCompare(b.day));
  const week = series.filter((w) => w.day > addDays(date, -7) && w.day <= date);
  const mean = week.length ? week.reduce((s, w) => s + w.kg, 0) / week.length : null;
  return { mean, last: [...series].reverse().find((w) => w.day <= date)?.kg ?? null };
}

/** b's days with no weigh-in (FIRST + after, until]. */
const GAP = { after: 9, until: 45 };

describe("slice 5b: Oggi's weigh-ins read once answer as before (PAT-114, DT-30)", () => {
  let db: Db;
  let statements = 0;
  let close: () => Promise<void>;
  const people: Owner[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    t.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof t.client.query;
    for (const [email, n] of [
      ["a@example.invalid", 43],
      ["b@example.invalid", 8],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      await seedEntries(db, owner, seeded(n), 160);
      // the seed's 100 g per 100 fills the stores (min 1): the weight would not show; 1 g does
      await db
        .update(catalogValues)
        .set({ num: "1" })
        .where(
          and(
            eq(catalogValues.userId, owner.id),
            eq(catalogValues.field, "creatine"),
            eq(catalogValues.num, "100"),
          ),
        );
      // more weigh-ins than the seed's few, so the 27th and the 28th day before, two on one
      // day (the tie `.at(-1)` takes) and one after the day are met often (done, some not)
      const r = seeded(n + 2);
      for (let d = -40; d < SPAN + 10; d++) {
        if (n === 8 && d > GAP.after && d <= GAP.until) continue;
        for (let k = 0; k < (r.next() < 0.35 ? r.int(1, 2) : 0); k++) {
          const [e] = await db
            .insert(entries)
            .values({
              userId: owner.id,
              kind: "weigh_in",
              day: addDays(FIRST, d),
              status: r.next() < 0.8 ? "done" : "planned",
              startAt:
                r.next() < 0.7 ? new Date(`${addDays(FIRST, d)}T0${k + 6}:00:00Z`) : null,
            })
            .returning({ id: entries.id });
          await db.insert(entryValues).values({
            userId: owner.id,
            entryId: e!.id,
            field: "weightKg",
            num: `${r.int(60, 90)}.${r.int(0, 9)}`,
          });
          if (r.next() < 0.5)
            await db.insert(entryValues).values({
              userId: owner.id,
              entryId: e!.id,
              field: "waistCm",
              num: `${r.int(70, 100)}`,
            });
        }
      }
      if (n === 8) {
        // b weighs on GAP.after, then not until after GAP.until: the 28th day before, then
        // no weigh-in in the 28 days (the 75 kg) are met on the days after it
        await db
          .update(entries)
          .set({ deletedAt: new Date() })
          .where(
            and(
              eq(entries.userId, owner.id),
              eq(entries.kind, "weigh_in"),
              gt(entries.day, addDays(FIRST, GAP.after)),
              lte(entries.day, addDays(FIRST, GAP.until)),
            ),
          );
        const [e] = await db
          .insert(entries)
          .values({
            userId: owner.id,
            kind: "weigh_in",
            day: addDays(FIRST, GAP.after),
            status: "done",
          })
          .returning({ id: entries.id });
        await db
          .insert(entryValues)
          .values({ userId: owner.id, entryId: e!.id, field: "weightKg", num: "81.5" });
      }
      people.push(owner);
    }
  }, 300_000);
  afterAll(() => close());

  /** Most argument sets answer something: an empty answer proves nothing. */
  let answered = 0;
  beforeEach(() => (answered = 0));
  afterEach(() => expect(answered).toBeGreaterThan(60));

  /** His done weigh-ins' weights from…to, counted straight from the tables (his rows only). */
  const hisWeights = async (owner: Owner, from: IsoDate, to: IsoDate) =>
    (
      await db
        .select({ day: entries.day })
        .from(entries)
        .innerJoin(entryValues, eq(entryValues.entryId, entries.id))
        .where(
          and(
            eq(entries.userId, owner.id),
            eq(entryValues.userId, owner.id),
            eq(entries.kind, "weigh_in"),
            eq(entries.status, "done"),
            isNull(entries.deletedAt),
            eq(entryValues.field, "weightKg"),
            gte(entries.day, from),
            lte(entries.day, to),
          ),
        )
    ).length;

  it("Oggi: equal unsorted, the order-picking callers equal, statements fewer, his rows only", async () => {
    const r = seeded(61);
    const seen = {
      creatine: 0,
      day28: 0,
      after: 0,
      tie: 0,
      edge: 0,
      none: 0,
      notFull: 0,
    };
    for (let i = 0; i < 60; i++) {
      // a third of the days after b's gap opens: the 28th day before, then none in 28
      const date = addDays(
        FIRST,
        r.next() < 0.35
          ? r.pick([
              GAP.after + 28,
              GAP.after + 28,
              GAP.after + 29,
              r.int(GAP.after, GAP.until),
            ])
          : r.int(-5, SPAN + 5),
      );
      // `to`: the viewed day, or later (the week's Sunday or today)
      const to = addDays(date, r.pick([0, 0, r.int(1, 6)]));
      for (const owner of people) {
        statements = 0;
        const now = await newToday(db, owner, date, to);
        const nowCount = statements;
        statements = 0;
        const was = await oldToday(db, owner, date, to);
        expect(nowCount, "statements fewer").toBeLessThan(statements);
        expect(now).toEqual(was);
        expect(kgNow(now.numbers, date)).toEqual(kgNow(was.numbers, date));
        expect(now.numbers["weightKg"]!.length).toBe(
          await hisWeights(owner, addDays(date, -27), to),
        );
        const weights = (now.numbers["weightKg"] ?? []).length;
        if (weights > 0) answered += 1;
        if (now.creatine) seen.creatine += 1;
        if (now.creatine && now.creatine.stores < 0.99) seen.notFull += 1;
        // the 28th day before is the only one in the 28 days (the day −27 read would miss it)
        const in28 = (
          await readNumbers(db, owner, "weigh_in", "weightKg", addDays(date, -28), date)
        )
          .map((w) => w.day)
          .sort();
        if (
          now.creatine &&
          in28.length > 0 &&
          in28.every((d) => d === addDays(date, -28))
        )
          seen.edge += 1;
        if (now.creatine && in28.length === 0) seen.none += 1;
        const wide = await readNumbers(
          db,
          owner,
          "weigh_in",
          "weightKg",
          addDays(date, -28),
          to,
        );
        if (wide.some((w) => w.day === addDays(date, -28))) seen.day28 += 1;
        if (wide.some((w) => w.day > date)) seen.after += 1;
        const lastDay = wide.filter((w) => w.day <= date).at(-1)?.day;
        if (wide.filter((w) => w.day === lastDay).length > 1) seen.tie += 1;
      }
    }
    for (const [part, n] of Object.entries(seen)) expect(n, part).toBeGreaterThan(5);
  });

  it("the gym's readCreatine: equal, statements as before", async () => {
    const r = seeded(62);
    for (let i = 0; i < 60; i++) {
      const day = addDays(FIRST, r.int(-5, SPAN + 5));
      for (const owner of people) {
        statements = 0;
        const now = await readCreatine(db, owner, day);
        const nowCount = statements;
        statements = 0;
        const was = await oldReadCreatine(db, owner, day);
        expect(nowCount).toBe(statements);
        expect(now).toEqual(was);
        if (now) answered += 1;
      }
    }
  });

  it("creatineOf keeps only the 28 days to the day of a wider list", async () => {
    const r = seeded(63);
    for (let i = 0; i < 60; i++) {
      const day = addDays(FIRST, r.int(-5, SPAN + 5));
      for (const owner of people) {
        const wide = await readNumbers(
          db,
          owner,
          "weigh_in",
          "weightKg",
          addDays(day, -r.int(28, 60)),
          addDays(day, r.int(0, 10)),
        );
        const now = creatineOf(await readCreatineDoses(db, owner, day), wide, day);
        expect(now).toEqual(await oldReadCreatine(db, owner, day));
        if (now) answered += 1;
      }
    }
  });
});
