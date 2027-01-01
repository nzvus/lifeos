/**
 * «Annulla» of a thing logged = `revert` of its sealed token (PAT-21, PAT-60; Q-544 (a)): the
 * add's pick, the dock's water and «Al volo», a meal saved logged from the Elenco, a «stima»
 * named in the add. Each on seeded inputs: log, then its token reverted = every `V2_TABLES` table
 * as before (the entry gone, not trashed); another person's token, or a forged one, refused.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readFoodChoices, readRecipeChoices } from "../food/catalog";
import { createFood, setIntake } from "../food/edit";
import { createRecipe } from "../food/recipes";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { ownerTables, seeded, type Seeded } from "../verbs/property";
import { revertSealed, sealUndo } from "../verbs/undo";
import { logEstimate, logThing, type LogAsk, type Logged } from "./log";

const KEY = "test-undo-key";
const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-03T09:00:00Z"); // 10:00 in Rome
const TODAY = "2026-12-03";

describe("a log's «Annulla» reverts its token (PAT-21, PAT-60, Q-544 (a))", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let walnuts: string;
  let creatine: string;
  let porridge: string;

  // a database a test: each read checks again every answer its database gave before
  // (`db/conditional.ts`, `sweep`), so the last tests paid for all of them
  afterEach(() => close());
  beforeEach(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const food = async (o: Owner, name: string) => {
      const f = await createFood(db, o, name, "g", { kcal: "650", protein: "15" });
      if (f === "taken") throw new Error(name);
      return f.id;
    };
    walnuts = await food(a, "Noci");
    creatine = await food(a, "Creatina");
    await setIntake(db, a, creatine, { intake: true, dose: "3.4", doseName: null });
    porridge = await createRecipe(db, a, "Porridge", [
      {
        itemId: walnuts,
        productId: null,
        name: "Noci",
        quantity: "30",
        unit: "g",
        per100: { kcal: "650" },
      },
    ]);
    // the other person: a food and a day with water, which nothing of a's may touch
    const theirs = await food(b, "Noci");
    const ctxB = {
      clock,
      now,
      today: TODAY,
      choices: await readFoodChoices(db, b, TODAY),
    };
    await logThing(
      db,
      b,
      { key: "kind:water", day: TODAY, minute: null, amount: 500 },
      ctxB,
    );
    await logThing(db, b, { key: "item:" + theirs, day: TODAY, minute: 600 }, ctxB);
  });

  const ctx = async () => {
    const choices = await readFoodChoices(db, a, TODAY);
    return {
      clock,
      now,
      today: TODAY,
      choices,
      recipes: await readRecipeChoices(db, a, TODAY, choices),
    };
  };
  const day = (r: Seeded) => r.pick([TODAY, "2026-12-01", "2026-12-04"]);
  const minute = (r: Seeded) =>
    r.pick([null, null, 0, 8 * 60 + r.int(0, 59), 1439, 1500]);

  /** Each log flow as its server action asks the one verb (`oggi/[[...day]]/actions.ts`). */
  const FLOWS: Record<string, (r: Seeded) => Promise<Logged>> = {
    // the dock's and the water box's +250 · +500 (`addWater`): now, today or a day gone
    water: async (r) =>
      logThing(
        db,
        a,
        {
          key: "kind:water",
          day: r.pick([TODAY, "2026-12-01"]),
          minute: null,
          amount: r.pick([250, 500]),
        },
        await ctx(),
      ),
    // «Al volo» (`logIntake`): an intake at its dose
    intake: async (r) =>
      logThing(
        db,
        a,
        { key: "item:" + creatine, day: r.pick([TODAY, "2026-12-01"]), minute: null },
        await ctx(),
      ),
    // the add's pick (`logPick`): any thing, at the spot's minute, a day to come planned
    pick: async (r) => {
      const ask: LogAsk = {
        key: r.pick([
          "kind:water",
          "kind:steps",
          "kind:weigh_in",
          "kind:sleep",
          "kind:activity",
          "item:" + walnuts,
          "item:" + creatine,
          "item:" + porridge,
        ]),
        day: day(r),
        minute: minute(r),
        ...(r.int(0, 3) === 0 ? { amount: r.pick([1, 70.5, 8000, -1]) } : {}),
      };
      return logThing(db, a, ask, await ctx());
    },
    // a meal saved's «Registra» from the Elenco (`logNow`): now, today
    meal: async () =>
      logThing(db, a, { key: "item:" + porridge, day: TODAY, minute: null }, await ctx()),
    // «+» with a name in the add (`makeEstimate`): a «stima» at the spot's minute
    estimate: async (r) =>
      logEstimate(
        db,
        a,
        {
          name: r.pick(["Pizza", "Panino", "", "Cena fuori"]),
          day: day(r),
          minute: minute(r),
        },
        { clock, now, today: TODAY, choices: [] },
      ),
  };

  it.each(Object.keys(FLOWS))(
    "%s: log, then «Annulla» = every table as before; another person's token refused",
    async (flow) => {
      const r = seeded(flow.length * 7919);
      const theirs = await ownerTables(db, b);
      let wrote = 0;
      for (let run = 0; run < 60; run++) {
        const before = await ownerTables(db, a);
        const logged = await FLOWS[flow]!(r);
        if (!logged.ok) {
          // refused: nothing written, no token
          expect(await ownerTables(db, a)).toEqual(before);
          continue;
        }
        wrote++;
        const token = sealUndo(a, logged.undo, KEY);
        expect(token).not.toBeNull();
        const after = await ownerTables(db, a);
        // another person, another key, a forged body: refused, nothing moves
        expect(await revertSealed(db, b, token, KEY)).toEqual({
          ok: false,
          refused: "invalid",
        });
        expect(await revertSealed(db, a, token, "other")).toEqual({
          ok: false,
          refused: "invalid",
        });
        const [, mac] = token!.split(".");
        const forged = Buffer.from(JSON.stringify({ o: b.id, c: logged.undo })).toString(
          "base64url",
        );
        expect(await revertSealed(db, b, forged + "." + mac, KEY)).toEqual({
          ok: false,
          refused: "invalid",
        });
        expect(await ownerTables(db, a)).toEqual(after);
        // a random run kept: the next ones log over a fuller day
        if (run % 6 === 5) continue;
        expect(await revertSealed(db, a, token, KEY)).toEqual({ ok: true });
        expect(await ownerTables(db, a)).toEqual(before);
        // gone, not in the trash (Q-544 (a))
        expect(
          await db.select().from(s.entries).where(eq(s.entries.id, logged.id)),
        ).toEqual([]);
      }
      expect(wrote, flow).toBeGreaterThan(5);
      expect(await ownerTables(db, b)).toEqual(theirs);
    },
    // every table read four times a run, 60 runs: the meal and the stima took ~34 s on CI
    120_000,
  );
});
