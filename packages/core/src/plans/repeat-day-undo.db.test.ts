// The verbs of a repeat acted on from a day, each undone whole on random runs (PAT-21, W-225). A
// file and a database of their own each: a test's reads check again every answer their database
// gave before (`db/conditional.ts`, `sweep`), so each loop paid for all the tests before it.
import { it, onTestFinished } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession } from "../identity/owner";
import type { Verb } from "../verbs/door";
import { seeded, strayId, undoLoop } from "../verbs/property";
import {
  changeRepeatOfVerb,
  onRepeatDayVerb,
  putAndRepeatVerb,
  skipDayVerb,
  stopRepeatOfVerb,
} from "./repeat-day";
import { clock, EVERY_DAY, NOW, on, p, repeatBed, TODAY } from "./test-repeat";
import { writeDayPlan } from "./write-day";

it.each([
  ["skipDay", skipDayVerb],
  ["onRepeatDay", onRepeatDayVerb],
  ["changeRepeatOf", changeRepeatOfVerb],
  ["stopRepeatOf", stopRepeatOfVerb],
  ["putAndRepeat", putAndRepeatVerb],
] as unknown as [string, Verb<unknown, unknown>][])(
  "%s undone leaves every table as it was, on random runs (PAT-21, W-225)",
  async (_, verb) => {
    const { db: opened, close } = await createTestDb();
    onTestFinished(close);
    const db = opened as unknown as Db;
    const user = async (name: string) =>
      ownerFromVerifiedSession(await createTestUser(opened, name + "@example.test"));
    const [a, b] = [await user("a"), await user("b")];
    const own = { db, a, food: "" };
    const { item, put, repeated, routine, rows } = repeatBed(() => own);
    own.food = await item("food", "Avena");
    const milk = await item("food", "Latte");
    const free = [
      ...[await item("food", "Riso"), await routine()],
      ...[await item("exercise", "Corda"), await item("route", "Parco")],
    ];
    const blocks = [
      await repeated(on(-1)),
      await repeated(on(-1), { days: [3, 4, 6], at: { part: "evening" } }),
      await repeated(on(-1), { days: EVERY_DAY, at: { minute: 600 } }),
    ];
    await put(on(2), "planned", milk);
    await put(on(3));
    for (const k of [0, 1, 4]) await writeDayPlan(db, a, on(k), clock);
    // today's row, ticked once and planned again by its hour: the hour it was planned at is kept
    const kept = (await rows(TODAY)).find((x) => x.startAt);
    await db.insert(s.entryValues).values({
      ...{ userId: a.id, entryId: kept!.id, field: "plannedStart" },
      text: NOW.toISOString(),
    });
    const r = seeded(20261226);
    const input = (name: string) => ({
      ...p,
      at: NOW.toISOString(),
      ...(name === "putAndRepeat"
        ? { key: "item:" + (r.next() < 0.05 ? strayId(r) : r.pick(free)) }
        : { blockId: r.next() < 0.05 ? strayId(r) : r.pick(blocks) }),
      day: on(r.int(-1, 6)),
      act: r.pick([
        { do: "time", minute: r.int(0, 1439) },
        { do: "done" },
        { do: "start" },
      ]),
      when: {
        days: r.pick([EVERY_DAY, [1], [3, 6, 7]]),
        at: r.pick([
          { minute: r.int(0, 1439) },
          { minute: 600 },
          { part: "morning" },
          { part: "evening" },
        ]),
      },
    });
    await undoLoop({ db, a, b }, [verb], verb, r, input, { keep: async () => {} });
  },
  120_000,
);
