/**
 * Two commands at the same moment (W-287): every pair of those that touch a repeat's day, on a
 * Postgres of its own and two connections. The first stops before each of its statements in turn,
 * the second runs there, and what is left is judged: nothing logged in the Cestino, no planned row
 * under a stopped repeat, no refusal of the database's, and a list of changes that says what is stored.
 * Five beds: a pasto repeated, a scheda repeated (a phone's push beside the commands of both), a food
 * with two repeats, one moved onto the other, and one value saved twice, there already or not: the
 * «Annulla» of the later save puts the earlier one's back; a food with two marche, each made and
 * undone beside a line put on it, a value of it, its bin; a pasto undone beside a line added to it;
 * and a food eaten and planned: its values, name, marche, join and turn. Of two changes of the
 * repeats, of a food, or of one
 * day of a ciclo, what is left is what one after the other leaves, in either order. Last, one save
 * that loses its row to seven others, one a try.
 * The tests have one connection, so none of them can see this. By hand, about a minute:
 *
 *   npx tsx scripts/race/pairs.ts [--only stop,opening2] [--bed food] [--core <another core's src>]
 *
 * It needs Postgres on this computer (`initdb`, `pg_ctl`); its folder goes when it ends.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { and, asc, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import type { Db } from "../../packages/core/src/db/db";
import type { Owner } from "../../packages/core/src/identity/owner";

const { values: args } = parseArgs({
  options: {
    only: { type: "string" },
    bed: { type: "string" },
    core: { type: "string" },
  },
});
const src = path.resolve(
  args.core ?? path.join(import.meta.dirname, "../../packages/core/src"),
);
const from = <T>(file: string) => import(path.join(src, file)) as Promise<T>;
type Core = typeof import("../../packages/core/src/db/schema") &
  typeof import("../../packages/core/src/verbs/door") &
  typeof import("../../packages/core/src/verbs/writer") &
  typeof import("../../packages/core/src/plans/repeat") &
  typeof import("../../packages/core/src/plans/repeat-day") &
  typeof import("../../packages/core/src/plans/write-day") &
  typeof import("../../packages/core/src/entries/write") &
  typeof import("../../packages/core/src/entries/trash") &
  typeof import("../../packages/core/src/entries/status") &
  typeof import("../../packages/core/src/training/session") &
  typeof import("../../packages/core/src/training/sets") &
  typeof import("../../packages/core/src/engines/time") &
  typeof import("../../packages/core/src/db/whole") &
  typeof import("../../packages/core/src/sync/batch") &
  typeof import("../../packages/core/src/plans/day-changes") &
  typeof import("../../packages/core/src/day/closure") &
  typeof import("../../packages/core/src/account/settings") &
  typeof import("../../packages/core/src/food/edit") &
  typeof import("../../packages/core/src/food/remove") &
  typeof import("../../packages/core/src/food/turn") &
  typeof import("../../packages/core/src/catalog/merge") &
  typeof import("../../packages/core/src/verbs/index") &
  typeof import("../../packages/core/src/entries/lines") &
  typeof import("../../packages/core/src/identity/owner");
const files = [
  ...[
    "db/schema/index",
    "verbs/door",
    "verbs/writer",
    "plans/repeat",
    "plans/repeat-day",
  ],
  ...["plans/write-day", "entries/write", "entries/trash", "entries/status"],
  ...["training/session", "training/sets", "engines/time", "identity/owner"],
  ...["db/whole", "sync/batch", "day/closure", "account/settings", "plans/day-changes"],
  ...[
    "food/edit",
    "food/remove",
    "food/turn",
    "catalog/merge",
    "verbs/index",
    "entries/lines",
  ],
];

/** How long the first waits for the second: past it, the second is held by a row of the first. */
const HELD_MS = 60;
/** How soon this Postgres looks for two that wait for each other: over the time above. */
const DEADLOCK_MS = 90;
const AT_ONCE = 40;

const home = mkdtempSync(path.join(os.tmpdir(), "race-"));
const quiet = { stdio: "ignore" } as const;
const data = path.join(home, "data");
execFileSync("initdb", ["-D", data, "-U", "race", "-A", "trust", "--no-sync"], quiet);
const set = [
  `-k ${home} -c listen_addresses= -c fsync=off -c max_connections=200`,
  `-c deadlock_timeout=${DEADLOCK_MS}ms`,
].join(" ");
execFileSync(
  "pg_ctl",
  ["-D", data, "-w", "-l", path.join(home, "log"), "-o", set, "start"],
  quiet,
);

/** The first command's connection: stopped before its `at`-th statement, where `meet` runs. */
type Stop = {
  at: number;
  seen: number;
  meet: () => Promise<unknown>;
  /** Its statements outside a transaction too. */
  bare?: true;
};
function open(stop?: Stop, max = 3) {
  class Client extends pg.Client {}
  const ask = pg.Client.prototype.query as (...a: unknown[]) => unknown;
  const query = function (this: pg.Client, ...q: unknown[]) {
    const go = () => ask.apply(this, q);
    const text = typeof q[0] === "string" ? q[0] : (q[0] as { text?: string })?.text;
    const bare = typeof q.at(-1) === "function" && !stop?.bare;
    if (!stop || !text || /^\s*begin/i.test(text) || bare) return go();
    stop.seen += 1;
    return stop.seen === stop.at ? stop.meet().then(go) : go();
  };
  Object.assign(Client.prototype, { query });
  const pool = new pg.Pool({
    host: home,
    user: "race",
    database: "postgres",
    max,
    Client,
  });
  return { pool, db: drizzle(pool) as unknown as Db };
}

async function main() {
  const c = Object.assign({}, ...(await Promise.all(files.map(from)))) as Core;
  const main = open(undefined, 12);
  const { db } = main;
  await migrate(db as never, { migrationsFolder: "drizzle" });

  const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
  const TODAY = "2026-11-11" as Parameters<typeof c.addDays>[0];
  const YESTERDAY = c.addDays(TODAY, -1);
  const [d1, d2, d3] = [c.addDays(TODAY, 1), c.addDays(TODAY, 2), c.addDays(TODAY, 3)];
  const NOW = c.instantAt(TODAY, 1200, clock);
  const p = { today: TODAY, clock, at: NOW };
  const LATER = c.instantAt(TODAY, 1300, clock);
  const days = [1, 2, 3, 4, 5, 6, 7];
  const noFriday = days.filter((d) => d !== 5);
  const at = (minute: number, on = days) => ({ days: on, at: { minute } });

  type Of = "meal" | "session" | "two" | "marca" | "new value" | "value" | "food";
  const set = (reps: number) => ({
    ...{ reps, loadKg: "60", loadEntry: "total" as const, rir: null },
    ...{ durationS: null, warmup: false },
  });
  const profile = (birthYear: number) => ({
    ...{
      sex: null,
      birthYear,
      heightCm: null,
      timeZone: "Europe/Rome",
      boundaryMin: 240,
    },
  });

  /**
   * What a phone that holds all this pushes, as its own verbs wrote it (run here, taken back):
   * tomorrow's row ticked, or a set in it, and a new pasto.
   */
  async function pushOf(
    a: Owner,
    of: "meal" | "session",
    { e1, x1, meal }: { e1: string; x1: string; meal: object },
  ) {
    const mine: Awaited<ReturnType<typeof ran>>[] = [];
    const ran = async (t: Db, act: "tick" | "set" | "put") => {
      const tick = { id: e1, status: "done", tick: { at: NOW, today: d1 } };
      const one = { exerciseEntryId: x1, position: 0, set: set(8), at: NOW, opts: {} };
      const r = await (act === "tick"
        ? c.run(t, a, c.setEntryStatusVerb, tick)
        : act === "set"
          ? c.run(t, a, c.saveSetVerb, one)
          : c.run(t, a, c.createEntryVerb, { ...meal, day: d1, startAt: null }));
      if (!r.ok) throw new Error(r.detail);
      return { changeId: crypto.randomUUID(), rows: r.changes };
    };
    const back = new Error("taken back");
    await db
      .transaction(async (tx) => {
        const t = tx as unknown as Db;
        mine.push(await ran(t, of === "meal" ? "tick" : "set"), await ran(t, "put"));
        throw back;
      })
      .catch((e: unknown) => {
        if (e !== back) throw e;
      });
    const [last] = await db
      .select({ seq: c.changes.seq })
      .from(c.changes)
      .where(eq(c.changes.userId, a.id))
      .orderBy(desc(c.changes.seq))
      .limit(1);
    return JSON.parse(
      JSON.stringify({
        ...{ device: crypto.randomUUID(), mark: last!.seq, joins: true, owner: a.id },
        changes: mine,
      }),
    ) as unknown;
  }

  /** Two marche of the food, made now: the line of `id` was on the second, and was taken off it. */
  async function marche(a: Owner, foodId: string, id: string, meal: { lines: object[] }) {
    const [line] = meal.lines;
    const wrote = async <I, R>(
      verb: Parameters<typeof c.run<I, R>>[2],
      input: unknown,
    ) => {
      const r = await c.run(db, a, verb, input);
      if (!r.ok) throw new Error(r.detail);
      return r.changes;
    };
    const made = (brand: string) =>
      wrote(c.createProductVerb, { foodId, brand, values: { kcal: "90", vitC: "9" } });
    const [one, two] = [await made("Lidl"), await made("Coop")];
    const brandOf = (of: typeof one) =>
      of.find((x) => x.table === "catalog_items")!.after[0]!["id"] as string;
    const its = eq(c.entryLines.entryId, id);
    const [{ id: lineId } = { id: "" }] = await db.select().from(c.entryLines).where(its);
    const to = (productId: string | null) => ({
      ...{ id, lineId },
      to: {
        ...line,
        productId,
        formatId: null,
        quantity: undefined,
        per100: { kcal: "90" },
      },
    });
    await wrote(c.setEntryLineBrandVerb, to(brandOf(two)));
    const off = await wrote(c.setEntryLineBrandVerb, to(null));
    const pasto = await wrote(c.createEntryVerb, meal);
    const more = { id: pasto[0]!.after[0]!["id"] as string, line };
    return {
      foodId,
      one,
      two,
      off,
      pasto,
      more,
      brand: brandOf(one),
      on: to(brandOf(one)),
    };
  }

  /** A user whose oats, or whose scheda, repeats every day, tomorrow's row written. */
  async function bed(bedOf: Of, pushes = false) {
    const of = ["meal", "two", "marca", "food"].includes(bedOf) ? "meal" : "session";
    const userId = crypto.randomUUID();
    await db
      .insert(c.user)
      .values({ id: userId, name: "r", email: `${userId}@race.test` });
    const a: Owner = c.ownerFromVerifiedSession(userId as never);
    const item = async (catalog: string, name: string) => {
      const [r] = await db
        .insert(c.catalogItems)
        .values({ userId, catalog, name })
        .returning();
      return r!.id;
    };
    const thing = await item(of === "meal" ? "food" : "routine", "Oats");
    const says = (itemId: string, field: string, num: string) =>
      db.insert(c.catalogValues).values({ userId, itemId, field, num, source: "label" });
    let [other, brand] = ["", ""];
    let typed: Awaited<ReturnType<typeof c.run>> | undefined;
    if (bedOf === "food") {
      [other, brand] = [await item("food", "Rye"), crypto.randomUUID()];
      const lidl = {
        id: brand,
        userId,
        catalog: "product",
        name: "Lidl",
        parentId: thing,
      };
      await db.insert(c.catalogItems).values(lidl);
      for (const [id, field, num] of [
        [thing, "vitC", "50"],
        [thing, "ca", "30"],
        [thing, "grams", "200"],
        [other, "vitC", "5"],
        [brand, "vitC", "9"],
      ] as const)
        await says(id, field, num);
    }
    const line = {
      itemId: thing,
      productId: null,
      name: "Oats",
      quantity: "60",
      unit: "g",
    };
    const meal = {
      ...{ kind: "meal", day: TODAY, status: "done" as const, startAt: NOW, endAt: null },
      ...{ note: "", values: [], lines: [{ ...line, per100: { kcal: "370" } }] },
    };
    let e0: string;
    if (of === "meal") e0 = await c.call(db, a, c.createEntryVerb, meal);
    else {
      const lift = await item("exercise", "Bench");
      const part = { userId, itemId: thing, partItemId: lift, position: 0 };
      await db.insert(c.catalogParts).values(part);
      const session = { day: TODAY, startAt: NOW, routineId: thing, exerciseIds: [lift] };
      e0 = await c.startSession(db, a, session);
    }
    const when = { days, at: { minute: 480 } };
    const r = await c.repeatEntry(db, a, { ...p, id: e0, when, amounts: false });
    if (!r.ok) throw new Error(r.refused);
    // the oats again in the afternoon, a repeat of its own
    let [into, e9] = ["", ""];
    if (bedOf === "two") {
      const e = await c.call(db, a, c.createEntryVerb, { ...meal, startAt: LATER });
      const two = await c.repeatEntry(db, a, {
        ...p,
        id: e,
        when: at(900),
        amounts: false,
      });
      if (!two.ok) throw new Error(two.refused);
      into = two.blockId;
      e9 = await c.call(db, a, c.createEntryVerb, { ...meal, day: YESTERDAY });
    }
    await c.writeDayPlan(db, a, d1, clock);
    // a command whose «Annulla» goes a row at a time: it wrote its row, then changed it
    const time = { do: "time" as const, minute: 700 };
    const put3 = { ...p, blockId: r.blockId, day: d3, act: time };
    const third = of === "meal" ? await c.run(db, a, c.onRepeatDayVerb, put3) : undefined;
    const wrote = third?.ok ? third.changes : [];
    const rows = await db.select().from(c.entries).where(eq(c.entries.userId, userId));
    const e1 = rows.find((x) => x.day === d1 && x.blockId === r.blockId)!.id;
    const e3 = rows.find((x) => x.day === d3)?.id ?? "";
    const x1 = rows.find((x) => x.parentId === e1)?.id ?? "";
    const cycle = await item("cycle", "Split");
    if (bedOf === "food") {
      const mg = { itemId: thing, field: "mg", num: "40" };
      typed = await c.run(db, a, c.setEstimateVerb, mg);
    }
    if (bedOf === "value") {
      await c.setCycleTime(db, a, TODAY, cycle, "C", 800);
      await c.setClosure(db, a, TODAY, "complete");
      await c.saveSettings(db, a, profile(1980));
      await c.saveSet(db, a, x1, 0, set(5), NOW);
    }
    // a day reopened: its «Annulla» closes it again
    let reopened: typeof wrote = [];
    if (bedOf === "new value") {
      await c.setClosure(db, a, TODAY, "complete");
      const r = await c.run(db, a, c.setClosureVerb, { day: TODAY, state: null });
      reopened = r.ok ? r.changes : [];
    }
    const marca = bedOf === "marca" ? await marche(a, thing, e0, meal) : null;
    const push = pushes ? await pushOf(a, of, { e1, x1, meal }) : undefined;
    return {
      ...{ a, userId, e0, e1, e3, e9, x1, meal, wrote, into, reopened, push, cycle },
      ...{ thing, other, brand, marca, typed: typed?.ok ? typed.changes : [] },
      block: r.blockId,
      ask: crypto.randomUUID(),
    };
  }
  type Bed = Awaited<ReturnType<typeof bed>>;
  type Command = (db: Db, b: Bed) => Promise<unknown>;
  const morning = { days, at: { part: "morning" as const } };

  const shared: Record<string, Command> = {
    stop: (db, b) => c.stopRepeat(db, b.a, { ...p, id: b.e0 }),
    stopE1: (db, b) => c.stopRepeat(db, b.a, { ...p, id: b.e1 }),
    stopOf: (db, b) => c.stopRepeatOf(db, b.a, { ...p, blockId: b.block }),
    skip1: (db, b) => c.skipDay(db, b.a, { ...p, blockId: b.block, day: d1 }),
    out1: (db, b) => c.trashPlanned(db, b.a, [b.e1]),
    hourOf: (db, b) =>
      c.changeRepeatOf(db, b.a, { ...p, blockId: b.block, when: at(600) }),
    /** No more on the weekday of `d2`. */
    noFriday: (db, b) =>
      c.changeRepeatOf(db, b.a, { ...p, blockId: b.block, when: at(480, noFriday) }),
    opening2: (db, b) => c.writeDayPlan(db, b.a, d2, clock),
    push: (db, b) => c.sync(db, b.a, b.push),
  };
  const vitC = (itemId: string) => ({ itemId, field: "vitC", num: "12" });
  /** A verb of one statement stops nowhere inside it: in a transaction, its row is held a while. */
  const held =
    (run: Command): Command =>
    (db, b) =>
      c.whole(db, (t) => run(t, b));
  const values: Record<string, Command> = {
    close: held((db, b) => c.setClosure(db, b.a, TODAY, "complete")),
    part: held((db, b) => c.setClosure(db, b.a, TODAY, "partial")),
    reopen: held((db, b) => c.setClosure(db, b.a, TODAY, null)),
    undo: (db, b) => c.revert(db, b.a, b.reopened),
    lineA: (db, b) => c.setCycleTime(db, b.a, TODAY, b.cycle, "A", 600),
    lineB: (db, b) => c.setCycleTime(db, b.a, TODAY, b.cycle, "B", 700),
    noLine: (db, b) => c.setCycleTime(db, b.a, TODAY, b.cycle, "C", null),
    step: (db, b) => c.setCycleOverride(db, b.a, TODAY, b.cycle, 1),
    born81: (db, b) => c.saveSettings(db, b.a, profile(1981)),
    born90: (db, b) => c.saveSettings(db, b.a, profile(1990)),
    reps6: (db, b) => c.saveSet(db, b.a, b.x1, 0, set(6), NOW),
    reps9: (db, b) => c.saveSet(db, b.a, b.x1, 0, set(9), NOW),
  };
  const estimate =
    (field: string, num: string | null): Command =>
    (db, b) =>
      c.setEstimate(db, b.a, b.thing, field, num);
  const edit =
    (of: "thing" | "other", payload: object): Command =>
    (db, b) =>
      c.act(db, b.a, "edit", "food", b[of], payload);
  /** What is done to a food eaten today and planned tomorrow. */
  const food: Record<string, Command> = {
    vitC60: estimate("vitC", "60"),
    noCa: estimate("ca", null),
    fe: estimate("fe", "2"),
    values: edit("thing", { values: { vitC: 70, group: "legumes" } }),
    name: edit("thing", { name: "Spelt" }),
    sameName: edit("other", { name: "Spelt" }),
    archive: (db, b) => c.act(db, b.a, "archive", "food", b.thing, {}),
    join: (db, b) => c.mergeItems(db, b.a, b.other, b.thing),
    brand: (db, b) => c.createProduct(db, b.a, b.thing, "Coop", { kcal: "80" }),
    binBrand: (db, b) => c.removeBrand(db, b.a, b.brand),
    log: (db, b) => c.call(db, b.a, c.createEntryVerb, b.meal),
    tick1: (db, b) => c.setEntryStatus(db, b.a, b.e1, "done", { at: NOW, today: d1 }),
    turn: (db, b) => c.turnFood(db, b.a, b.thing, "recipe"),
    undoMg: (db, b) => c.revert(db, b.a, b.typed),
  };
  /** Two that say what the days are: judged by what they leave, one after the other. */
  const inTurn = [
    ["onto", "ontoE0", "newOnto", "back", "tue", "tue10"],
    ["lineA", "lineB", "noLine", "step"],
  ];
  const foods = [Object.keys(food)];
  const pairOf = (sets: string[][], x: string, y: string) =>
    sets.some((names) => names.includes(x) && names.includes(y));
  const oneValue = [
    inTurn[1]!,
    ["close", "part", "reopen", "undo"],
    ["born81", "born90"],
    ["reps6", "reps9"],
  ];
  const commands: Record<Of, Record<string, Command>> = {
    food,
    "new value": values,
    value: values,
    two: {
      onto: (db, b) =>
        c.changeRepeatOf(db, b.a, { ...p, blockId: b.block, when: at(900, [1]) }),
      /** One with no repeat yet, repeated where the thing is already. */
      newOnto: (db, b) =>
        c.repeatEntry(db, b.a, { ...p, id: b.e9, when: at(900, [1]), amounts: false }),
      ontoE0: (db, b) =>
        c.repeatEntry(db, b.a, { ...p, id: b.e0, when: at(900, [1]), amounts: false }),
      back: (db, b) =>
        c.changeRepeatOf(db, b.a, { ...p, blockId: b.into, when: at(480) }),
      tue: (db, b) =>
        c.changeRepeatOf(db, b.a, { ...p, blockId: b.into, when: at(900, [2]) }),
      tue10: (db, b) =>
        c.changeRepeatOf(db, b.a, { ...p, blockId: b.into, when: at(600, [2]) }),
      stopInto: (db, b) => c.stopRepeatOf(db, b.a, { ...p, blockId: b.into }),
      stopOf: shared["stopOf"]!,
      opening2: shared["opening2"]!,
      tick1: (db, b) => c.setEntryStatus(db, b.a, b.e1, "done", { at: NOW, today: d1 }),
    },
    meal: {
      ...shared,
      skip2: (db, b) =>
        c.skipDay(db, b.a, {
          ...p,
          blockId: b.block,
          day: d2,
          asked: { id: b.ask, lost: [] },
        }),
      time2: (db, b) =>
        c.onRepeatDay(db, b.a, {
          ...p,
          blockId: b.block,
          day: d2,
          act: { do: "time", minute: 700 },
        }),
      hour: (db, b) =>
        c.repeatEntry(db, b.a, { ...p, id: b.e0, when: at(540), amounts: false }),
      hourE1: (db, b) =>
        c.repeatEntry(db, b.a, { ...p, id: b.e1, when: morning, amounts: true }),
      tick1: (db, b) => c.setEntryStatus(db, b.a, b.e1, "done", { at: NOW, today: d1 }),
      tick3: (db, b) => c.setEntryStatus(db, b.a, b.e3, "done", { at: NOW, today: d1 }),
      undo3: (db, b) => c.revert(db, b.a, b.wrote),
      trash1: (db, b) => c.trashEntry(db, b.a, b.e1),
      put: (db, b) => c.call(db, b.a, c.createEntryVerb, b.meal),
    },
    marca: {
      undoOne: (db, b) => c.revert(db, b.a, b.marca!.one),
      undoTwo: (db, b) => c.revert(db, b.a, b.marca!.two),
      /** The line back on the second marca. */
      undoOff: (db, b) => c.revert(db, b.a, b.marca!.off),
      /** With that marca's making undone it is refused so, one after the other too. */
      onOne: (db, b) =>
        c.call(db, b.a, c.setEntryLineBrandVerb, b.marca!.on).catch((e: unknown) => {
          if ((e as { cause?: { code?: string } }).cause?.code !== "23503") throw e;
        }),
      undoPasto: (db, b) => c.revert(db, b.a, b.marca!.pasto),
      lineMore: (db, b) => c.call(db, b.a, c.addEntryLineVerb, b.marca!.more),
      sayOne: (db, b) => c.call(db, b.a, c.setEstimateVerb, vitC(b.marca!.brand)),
      sayFood: (db, b) => c.call(db, b.a, c.setEstimateVerb, vitC(b.marca!.foodId)),
      binOne: (db, b) =>
        c.call(db, b.a, c.removeBrandVerb, { productId: b.marca!.brand, at: NOW }),
    },
    session: {
      ...shared,
      set1: (db, b) => c.saveSet(db, b.a, b.x1, 0, set(5), NOW),
      end1: (db, b) => c.finishSession(db, b.a, b.e1, NOW),
    },
  };

  /**
   * What is wrong in what the two left; `asked`: the user took that very entry out; `alone`: or gave
   * that day an hour of its own.
   */
  async function judge(b: Bed, asked: boolean, alone: boolean) {
    const bad: string[] = [];
    const items = await db
      .select()
      .from(c.catalogItems)
      .where(eq(c.catalogItems.userId, b.userId));
    const stopped = new Set(items.flatMap((i) => (i.archivedAt ? [i.id] : [])));
    const rows = await db.select().from(c.entries).where(eq(c.entries.userId, b.userId));
    const sets = await db
      .select()
      .from(c.trainingSets)
      .where(eq(c.trainingSets.userId, b.userId));
    const gone = (id: string | null) => rows.some((e) => e.id === id && e.deletedAt);
    const left = (e: (typeof rows)[number]) =>
      stopped.has(e.blockId ?? "") &&
      !e.deletedAt &&
      e.status === "planned" &&
      e.day >= TODAY;
    const withSet = new Set(
      sets.map((s) => rows.find((e) => e.id === s.entryId)?.parentId ?? null),
    );
    if (rows.some((e) => left(e) && e.id !== b.e0 && !withSet.has(e.id)))
      bad.push("a planned row under a stopped repeat");
    if (!asked && rows.some((e) => e.status === "done" && e.deletedAt))
      bad.push("a done entry in the Cestino");
    if (
      sets.some(
        (s) => gone(s.entryId) || gone(rows.find((e) => e.id === s.entryId)!.parentId),
      )
    )
      bad.push("a set in the Cestino");
    // the day the opening writes: each row planned there is where its repeat now stands
    for (const e of rows) {
      const its = e.day === d2 && e.status === "planned" && !e.deletedAt && e.blockId;
      const now = its && !alone ? await c.readRepeatOf(db, b.a, its) : null;
      if (!now) continue;
      const minute = now.at && "minute" in now.at ? now.at.minute : null;
      const stands = minute === null ? null : c.instantAt(d2, minute, clock).getTime();
      if (!now.days.includes(5) || (e.startAt?.getTime() ?? null) !== stands)
        bad.push("a planned row where its repeat was");
    }
    const state = new Map<string, string>();
    const lines = await db
      .select()
      .from(c.changes)
      .where(eq(c.changes.userId, b.userId))
      .orderBy(asc(c.changes.seq));
    for (const change of lines.flatMap((l) => l.rows).map(c.revive)) {
      const keys = c.keyOf(c.TABLES.get(change.table)!);
      const key = (x: Record<string, unknown>) => change.table + c.keyText(keys, x);
      for (const x of change.before) {
        const held = state.get(key(x));
        if (held !== undefined && held !== JSON.stringify(x))
          bad.push(`the list: an old «before» of ${change.table}`);
        state.delete(key(x));
      }
      for (const x of change.after) {
        if (state.has(key(x))) bad.push(`the list: a row of ${change.table} added twice`);
        state.set(key(x), JSON.stringify(x));
      }
    }
    for (const [name, table] of c.TABLES) {
      if (name === "changes") continue;
      for (const x of await db.select().from(table).where(eq(table.userId, b.userId))) {
        const key = name + c.keyText(c.keyOf(table), x);
        const held = state.get(key);
        state.delete(key);
        if (held !== undefined && held !== JSON.stringify(x))
          bad.push(`the list: the last «after» is not the row of ${name}`);
      }
    }
    if (state.size) bad.push("the list: it holds a row that is gone");
    return bad;
  }

  const found = new Map<string, number[]>();
  /** The foods with what they say, and what each line of them says itself; by name: an id is new. */
  async function standsFood(b: Bed) {
    const items = await db
      .select()
      .from(c.catalogItems)
      .where(eq(c.catalogItems.userId, b.userId));
    const nameOf = (id: string | null) => items.find((i) => i.id === id)?.name ?? null;
    const values = await db
      .select()
      .from(c.catalogValues)
      .where(eq(c.catalogValues.userId, b.userId));
    const lines = await db
      .select({ l: c.entryLines, e: c.entries })
      .from(c.entryLines)
      .innerJoin(c.entries, eq(c.entries.id, c.entryLines.entryId))
      .where(eq(c.entryLines.userId, b.userId));
    const kept = await db
      .select()
      .from(c.entryLineValues)
      .where(eq(c.entryLineValues.userId, b.userId));
    return JSON.stringify([
      items
        .filter((i) => i.catalog !== "block")
        .map((i) => [i.name, nameOf(i.parentId), !!i.archivedAt, !!i.deletedAt].join())
        .sort(),
      values
        .filter(
          (v) => [b.thing, b.other].includes(v.itemId) || nameOf(v.itemId) === "Coop",
        )
        .map((v) =>
          [nameOf(v.itemId), v.field, v.num, v.text, nameOf(v.refItemId)].join(),
        )
        .sort(),
      lines
        .map(({ l, e }) =>
          [
            ...[e.day, e.status, nameOf(l.itemId)],
            ...kept
              .filter((v) => v.lineId === l.id)
              .map((v) => `${v.field}=${v.num}`)
              .sort(),
          ].join(),
        )
        .sort(),
    ]);
  }
  /** What the two repeats say, and the day's change of the ciclo. */
  async function stands(b: Bed) {
    if (b.other) return standsFood(b);
    const its = and(eq(c.decisions.userId, b.userId), eq(c.decisions.key, b.cycle));
    const repeats = b.into ? [b.block, b.into] : [];
    return JSON.stringify([
      ...(await Promise.all(repeats.map((id) => c.readRepeatOf(db, b.a, id)))),
      ...(await db.select({ of: c.decisions.payload }).from(c.decisions).where(its)).map(
        ({ of }) => {
          const { at: lines, ...rest } = of as { at?: Record<string, number> };
          return [rest, Object.entries(lines ?? {}).sort()];
        },
      ),
    ]);
  }

  /** A save whose row another changes while it waits, at each of its first seven tries. */
  async function outrun() {
    const b = await bed("value");
    let left = 7;
    const meet = async () => {
      if (left-- <= 0) return;
      stop.at += 1;
      const t = await main.pool.connect();
      await t.query("begin");
      await t.query("update decisions set created_at = now() where user_id = $1", [
        b.userId,
      ]);
      setTimeout(() => void t.query("commit").then(() => t.release()), HELD_MS);
    };
    const stop: Stop = { at: 1, seen: 0, meet, bare: true };
    const own = open(stop);
    const wrong = await c.setClosure(own.db, b.a, TODAY, "partial").then(
      () => null,
      (e: unknown) => `a save outrun seven times: ${String(e)}`,
    );
    await own.pool.end();
    if (wrong || left > 0) found.set(wrong ?? "a save outrun: not met seven times", [1]);
  }

  /** The «Annulla» of the later of two saves: what the earlier one left is there again. */
  async function undone(b: Bed) {
    const lines = await db
      .select()
      .from(c.changes)
      .where(eq(c.changes.userId, b.userId))
      .orderBy(asc(c.changes.seq));
    const [one, two] = lines.slice(-2).map((l) => l.rows.map(c.revive));
    const [was, now] = [one!.at(-1)!, two!.at(-1)!];
    if (was.table !== now.table) return [];
    const table = c.TABLES.get(now.table)!;
    const its = () => db.select().from(table).where(eq(table.userId, b.userId));
    const r = await c.revert(db, b.a, two!);
    if (!r.ok) return ["the «Annulla» of the later is refused"];
    const key = (x: Record<string, unknown>) => c.keyText(c.keyOf(table), x);
    const there = (await its()).map((x) => JSON.stringify(x));
    const lost =
      was.after.some((x) => !there.includes(JSON.stringify(x))) ||
      was.before.some(
        (x) =>
          !was.after.some((y) => key(y) === key(x)) &&
          there.some((y) => key(JSON.parse(y)) === key(x)),
      );
    return lost ? ["the «Annulla» of the later undoes the earlier too"] : [];
  }

  /** Whether a row the repeat wrote is done. */
  const anyDone = async (b: Bed) =>
    (await db.select().from(c.entries).where(eq(c.entries.userId, b.userId))).some(
      (e) => e.status === "done" && e.id !== b.e0,
    );

  const only = args.only?.split(",");
  const jobs: (() => Promise<void>)[] = [];
  let [pairs, runs] = [0, 0];
  const beds = ["food", "meal", "session", "two", "marca", "new value", "value"] as const;
  for (const of of beds)
    for (const [x, first] of Object.entries(commands[of]))
      for (const [y, second] of Object.entries(commands[of])) {
        if (only && !only.includes(x) && !only.includes(y)) continue;
        // two values that are not one never meet
        if (commands[of] === values && !pairOf(oneValue, x, y)) continue;
        if (args.bed && args.bed !== of) continue;
        pairs += 1;
        jobs.push(async () => {
          const turns: string[] = [];
          if (x !== y && pairOf(of === "food" ? foods : inTurn, x, y))
            for (const [one, two] of [
              [first, second],
              [second, first],
            ] as const) {
              const b = await bed(of);
              await one(db, b);
              await two(db, b);
              turns.push(await stands(b));
            }
          for (let k = 1; ; k += 1) {
            const b = await bed(of, [x, y].includes("push"));
            const said = (r: Promise<unknown>) =>
              r.then(
                (value) => ({ value, wrong: null }),
                (e: { cause?: { code?: string } }) => ({
                  value: null,
                  wrong: `refused: ${e.cause?.code ?? String(e)}`,
                }),
              );
            const other = open();
            let beside: ReturnType<typeof said> | undefined;
            const meet = () => {
              beside = said(second(other.db, b));
              return Promise.race([beside, new Promise((r) => setTimeout(r, HELD_MS))]);
            };
            const own = open({ at: k, seen: 0, meet });
            const said1 = await said(first(own.db, b));
            const said2 = beside ? await beside : null;
            const met = beside !== undefined;
            await Promise.all([own.pool.end(), other.pool.end()]);
            if (!met) return;
            runs += 1;
            const asked = [x, y].includes("trash1");
            const both = [said1, said2].filter((s) => s !== null);
            const bad = both.flatMap((s) => s.wrong ?? []);
            const answers = both.map(
              (s) => s.value as { ok?: boolean; refused?: string },
            );
            const ticked = (both.map((s) => s.value) as unknown[]).includes("planned");
            if ([x, y].includes("tick3") && ticked && answers.some((v) => v?.ok))
              if ([x, y].includes("undo3"))
                bad.push("a tick and the undo of its row both done");
            if (answers.some((v) => v?.refused === "done") && !(await anyDone(b)))
              bad.push("«done» said of an entry that is not");
            if (answers.some((v) => v?.refused === "conflict"))
              bad.push("a push refused");
            bad.push(...(await judge(b, asked, [x, y].includes("time2"))));
            if (turns.length && !turns.includes(await stands(b)))
              bad.push("neither order leaves this");
            if (commands[of] === values && x !== y) bad.push(...(await undone(b)));
            for (const w of new Set(bad)) {
              const key = `${of}: ${x} stopped, ${y} runs: ${w}`;
              found.set(key, [...(found.get(key) ?? []), k]);
            }
          }
        });
      }
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let job; (job = jobs.shift());) await job();
    }),
  );
  if (!only) await outrun();
  await main.pool.end();
  for (const [what, ks] of [...found].sort()) console.log(`${what} (at ${ks.join(",")})`);
  console.log(`${pairs} pairs, ${runs} meetings, ${found.size} wrong`);
  return found.size ? 1 : 0;
}

let code = 1;
try {
  code = await main();
} finally {
  execFileSync("pg_ctl", ["-D", data, "-m", "immediate", "stop"], quiet);
  rmSync(home, { recursive: true, force: true });
}
process.exit(code);
