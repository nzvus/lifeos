/**
 * The band's past (W-233, BD-44): the days Mi Fitness holds from before Gadgetbridge, read from
 * the user's own files (`steps.json`, `sleep.json`, `heart_rate_daily.json`, `stress_daily.json`,
 * `spo2_daily.json` in one folder). It counts, and writes only when told the count it has just
 * made; counts alone are printed: no value, no text.
 *
 *   DATABASE_URL=… npx tsx scripts/band/past.ts --email <email> --files <folder> [--from <day>]
 *       the count of today: what would be written, what stays the user's. Read only
 *   … --write <n>    writes those n entries in one transaction; another n than today's: nothing
 *   DATABASE_URL=… npx tsx scripts/band/past.ts --email <email> --taken
 *       counts the entries this wrote; `--out <n>` in its place puts those n in the bin, the ones the
 *       user has changed since stay (theirs, BD-44). 30 days to have them back
 *
 * With PGLITE_DIR in place of DATABASE_URL: a database in a folder of this computer.
 *
 * - A day the user typed stays theirs: a day with any steps of theirs takes no steps, a day with
 *   any sleep of theirs, or a night that meets one, takes no sleep. In the bin counts too.
 * - The band's own file comes first: no day from its first one on, none it already holds.
 * - The mark: each row's text names a band of its own, `PAST` (`by`, `said.ts`). `--taken` and `--out` read it.
 * - The day's steps have no hour here: `lost`, somewhere in the day. A night with no phases has
 *   none, not 0. Mi Fitness's trainings and weigh-ins are not taken.
 * - The verb is here, not in core: the app never offers it.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { and, eq, inArray } from "drizzle-orm";
import * as z from "zod";
import { rowsOfFact, touched } from "../../packages/core/src/band/plan";
import {
  BAND_FIELDS,
  dayEnds,
  idOf,
  inBounds,
  NIGHT_MAX_H,
  nightDay,
  type Fact,
} from "../../packages/core/src/band/read";
import {
  DEVICE,
  NIGHT_MINUTES,
  saidIn,
  SEAL,
  type NightMinutes,
} from "../../packages/core/src/band/said";
import { factSchema, refusedFact } from "../../packages/core/src/band/write";
import { printOf } from "../../packages/core/src/band/id";
import { readClock } from "../../packages/core/src/day/read";
import { createDb, createLocalDb } from "../../packages/core/src/db/client";
import type { Db } from "../../packages/core/src/db/db";
import { entries, entryValues } from "../../packages/core/src/db/schema";
import type { DayClock } from "../../packages/core/src/engines/time";
import { ownerByEmailForLocalScript } from "../../packages/core/src/identity/local-admin";
import { ownedBy, type Owner } from "../../packages/core/src/identity/owner";
import { isoDay } from "../../packages/core/src/kinds/recurrence";
import { call, defineVerb } from "../../packages/core/src/verbs/door";

/** The band these rows are said by: no real one has this name. */
export const PAST = "mi-fitness-past";
const MARK = printOf(PAST);

const n = z.number().nullish();
const s = z.number().int().positive();
const list = <T extends z.ZodRawShape>(shape: T) =>
  z.object({ records: z.array(z.object(shape)) });
/** The files, and the columns read of each. */
const FILES = {
  steps: list({ date: isoDay, steps: n }),
  sleep: list({
    sessions: z.array(
      z.object({
        start_epoch_s: s,
        end_epoch_s: s,
        asleep_min: n,
        awake_min: n,
        deep_min: n,
        light_min: n,
        rem_min: n,
        stages: z.array(z.unknown()).nullish(),
      }),
    ),
  }),
  heart_rate_daily: list({
    date: isoDay,
    resting_bpm: n,
    avg_bpm: n,
    max_bpm: n,
    min_bpm: n,
  }),
  stress_daily: list({ date: isoDay, avg_stress_level: n }),
  spo2_daily: list({ date: isoDay, avg_spo2_pct: n }),
} as const;
export type PastFiles = { [K in keyof typeof FILES]: z.infer<(typeof FILES)[K]> };

export const readFiles = (folder: string): PastFiles =>
  Object.fromEntries(
    Object.entries(FILES).map(([name, schema]) => [
      name,
      schema.parse(JSON.parse(readFileSync(path.join(folder, `${name}.json`), "utf8"))),
    ]),
  ) as PastFiles;

const VITALS = [
  ["heart_rate_daily", "resting_bpm", "hrRest"],
  ["heart_rate_daily", "avg_bpm", "hrMean"],
  ["heart_rate_daily", "max_bpm", "hrMax"],
  ["heart_rate_daily", "min_bpm", "hrMin"],
  ["stress_daily", "avg_stress_level", "stressMean"],
  ["spo2_daily", "avg_spo2_pct", "spo2Mean"],
] as const satisfies readonly (readonly [
  keyof PastFiles,
  string,
  (typeof BAND_FIELDS)["vitals"][number],
])[];

/** The files as the band's facts, said by `PAST`, oldest first. */
export function pastFacts(files: PastFiles, ctx: { owner: string; clock: DayClock }) {
  const make = (f: Omit<Fact, "id" | "band" | "whole">): Fact => {
    const own = { ...f, band: PAST, whole: true };
    return { id: idOf(ctx.owner, own), ...own };
  };
  const steps = files.steps.records.flatMap(({ date: day, steps }) => {
    if (!steps || !inBounds("steps", "steps", steps)) return [];
    const [from, to] = dayEnds(day, ctx.clock);
    const hours = Array<null>(Math.ceil((to - from) / 3600)).fill(null);
    const more = { from, to, hours, lost: { steps, from, to } };
    return [
      make({ kind: "steps", day, startAt: null, endAt: null, values: { steps }, more }),
    ];
  });
  const kept: { start: number; end: number }[] = [];
  const nights = files.sleep.records
    .flatMap((r) => r.sessions)
    .map((x) => ({ ...x, start: x.start_epoch_s, end: x.end_epoch_s }))
    // of two that meet, the longest
    .sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start)
    .flatMap((x) => {
      const phases = !!x.stages?.length;
      if (x.end <= x.start || x.end - x.start > NIGHT_MAX_H * 3600) return [];
      // looked for a sleep and found none (`unslept`, read.ts)
      if (!x.asleep_min && !x.awake_min) return [];
      if (kept.some((k) => x.start < k.end && k.start < x.end)) return [];
      kept.push(x);
      const given = [x.awake_min, x.deep_min, x.light_min, x.rem_min];
      const minutes: NightMinutes = Object.fromEntries(
        phases
          ? NIGHT_MINUTES.flatMap((k, i) => (given[i] == null ? [] : [[k, given[i]]]))
          : [],
      );
      const [startAt, endAt] = [new Date(x.start * 1000), new Date(x.end * 1000)];
      const day = nightDay(endAt, ctx.clock);
      return [
        make({ kind: "sleep", day, startAt, endAt, values: {}, more: { minutes } }),
      ];
    });
  const body = new Map<string, Record<string, number>>();
  for (const [file, column, field] of VITALS)
    for (const r of files[file].records) {
      const v = (r as Record<string, unknown>)[column];
      if (typeof v !== "number" || !inBounds("vitals", field, v)) continue;
      body.set(r.date, { ...body.get(r.date), [field]: v });
    }
  const vitals = [...body].map(([day, values]) => {
    const more = { to: dayEnds(day, { ...ctx.clock, boundaryMin: 0 })[1] };
    return make({ kind: "vitals", day, startAt: null, endAt: null, values, more });
  });
  return [...steps, ...nights, ...vitals].sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      a.kind.localeCompare(b.kind) ||
      a.id.localeCompare(b.id),
  );
}

type Row = Pick<
  typeof entries.$inferSelect,
  "id" | "kind" | "day" | "source" | "startAt" | "endAt"
> & { seal: string | null };
/** Whether a row's text says it is one of these. */
const isPast = (seal: string | null | undefined) => saidIn(seal)?.by === MARK;
type Why = "theirs" | "band" | "written" | "before";

/** Which facts are written, and why the others are not: the user's day, the band's own, there already. */
export function choose(facts: readonly Fact[], rows: readonly Row[], from?: string) {
  const isSleep = (kind: string) => kind === "sleep" || kind === "nap";
  const byKind = (kind: string, r: Row) =>
    r.kind === kind || (isSleep(kind) && isSleep(r.kind));
  const ids = new Set(rows.map((r) => r.id));
  // the first day of the band's own rows, of any kind: from there on its own file speaks
  const own = rows.filter((r) => r.source === DEVICE && !isPast(r.seal));
  const first = own.map((r) => r.day).sort()[0] ?? "9999";
  const why = (f: Fact): Why | null => {
    if (ids.has(f.id)) return "written";
    if (from && f.day < from) return "before";
    if (f.day >= first) return "band";
    const theirs = rows.some(
      (r) =>
        r.source !== DEVICE &&
        byKind(f.kind, r) &&
        (r.day === f.day ||
          (f.startAt && f.endAt && r.startAt && r.endAt
            ? r.startAt < f.endAt && f.startAt < r.endAt
            : false)),
    );
    return theirs ? "theirs" : null;
  };
  const judged = facts.map((f) => ({ f, why: why(f) }));
  return {
    write: judged.flatMap(({ f, why }) => (why ? [] : [f])),
    left: judged.flatMap(({ f, why }) => (why ? [{ f, why }] : [])),
  };
}

const rowsNow = (db: Db, owner: Owner) =>
  db
    .select({
      id: entries.id,
      kind: entries.kind,
      day: entries.day,
      source: entries.source,
      startAt: entries.startAt,
      endAt: entries.endAt,
      seal: entryValues.text,
    })
    .from(entries)
    .leftJoin(
      entryValues,
      and(eq(entryValues.entryId, entries.id), eq(entryValues.field, SEAL)),
    )
    .where(ownedBy(entries, owner));

/** The facts as they are today against what is stored. Read only. */
export async function plan(db: Db, owner: Owner, files: PastFiles, from?: string) {
  const { clock } = await readClock(db, owner);
  return choose(
    pastFacts(files, { owner: owner.id, clock }),
    await rowsNow(db, owner),
    from,
  );
}

const putPast = defineVerb({
  name: "putPast",
  input: z.object({
    facts: z.array(factSchema).max(5000),
    count: z.number().int(),
    from: z.string().optional(),
    now: z.date(),
  }),
  write: async (w, { facts, count, from, now }) => {
    const { clock } = await readClock(w.db, w.owner);
    for (const f of facts)
      if (f.band !== PAST || !f.whole || refusedFact(w.owner.id, f, clock, now, 36_500))
        throw new Error(`a ${f.kind} is not one of these files': nothing written`);
    // judged again on the rows of this transaction
    const { write } = choose(facts, await rowsNow(w.db as Db, w.owner), from);
    if (write.length !== count)
      throw new Error(`${write.length} to write now, not ${count}: nothing written`);
    const rows = write.map((f) => rowsOfFact(f));
    for (let i = 0; i < rows.length; i += 500) {
      const part = rows.slice(i, i + 500);
      await w.add(
        entries,
        part.map((r) => r.entry),
      );
      await w.add(
        entryValues,
        part.flatMap((r) => r.values),
      );
    }
    return rows.length;
  },
});
/** Writes them, all or none; `count` is the number the user was told. */
export async function writePast(
  db: Db,
  owner: Owner,
  files: PastFiles,
  count: number,
  from?: string,
) {
  const { clock } = await readClock(db, owner);
  const facts = pastFacts(files, { owner: owner.id, clock });
  const now = new Date();
  return call(db, owner, putPast, { facts, count, now, ...(from ? { from } : {}) });
}

const grouped = <T>(all: readonly T[], by: (x: T) => string) => {
  const out = new Map<string, T[]>();
  for (const x of all) out.set(by(x), [...(out.get(by(x)) ?? []), x]);
  return out;
};

/** The entries this wrote: `out`, those the band alone has said; `theirs`, changed since by the user. */
export async function written(db: Db, owner: Owner) {
  const rows = await db.select().from(entries).where(ownedBy(entries, owner));
  const values = await db.select().from(entryValues).where(ownedBy(entryValues, owner));
  const of = grouped(values, (v) => v.entryId);
  const seal = (id: string) => of.get(id)?.find((v) => v.field === SEAL)?.text;
  const mine = rows.filter((r) => r.source === DEVICE && isPast(seal(r.id)));
  const live = mine.filter((r) => !r.deletedAt);
  // a time, a number, a note or a «Qualità» of the user's makes a row theirs (BD-44)
  const theirs = live.filter((r) => {
    const own = of.get(r.id)!;
    const said = [SEAL, ...BAND_FIELDS[r.kind as Fact["kind"]]] as string[];
    const nums = own.flatMap((v) => (v.num === null ? [] : [[v.field, Number(v.num)]]));
    const row = {
      ...r,
      deleted: false,
      values: Object.fromEntries(nums),
      seal: seal(r.id)!,
    };
    return r.note !== "" || own.some((v) => !said.includes(v.field)) || touched(row);
  });
  return {
    live: live.length,
    binned: mine.length - live.length,
    theirs: theirs.map((r) => r.id),
    out: live.filter((r) => !theirs.includes(r)).map((r) => r.id),
  };
}

const binPast = defineVerb({
  name: "binPast",
  input: z.object({ ids: z.array(z.uuid()), now: z.date() }),
  write: (w, { ids, now }) =>
    w.change(entries, inArray(entries.id, ids), { deletedAt: now }),
});
/** Puts in the bin what this wrote and the user has not changed; another count than told: nothing. */
export async function takeOut(db: Db, owner: Owner, count: number) {
  const { out } = await written(db, owner);
  if (out.length !== count)
    throw new Error(`${out.length} to take out now, not ${count}: nothing taken`);
  await call(db, owner, binPast, { ids: out, now: new Date() });
}

const count = (of: readonly string[]) =>
  Object.fromEntries(
    [...grouped([...of].sort(), (k) => k)].map(([k, all]) => [k, all.length]),
  );

async function main() {
  const { values: arg } = parseArgs({
    options: {
      email: { type: "string" },
      files: { type: "string" },
      from: { type: "string" },
      write: { type: "string" },
      out: { type: "string" },
      taken: { type: "boolean" },
    },
  });
  const { DATABASE_URL: url, PGLITE_DIR: dir } = process.env;
  const back = arg.taken || arg.out !== undefined;
  if (!arg.email || (!url && !dir) || !!arg.files === back) {
    console.error(
      "usage: DATABASE_URL=… past.ts --email <email> --files <folder> [--from <day>] [--write <n>]\n" +
        "       DATABASE_URL=… past.ts --email <email> --taken | --out <n>",
    );
    process.exit(2);
  }
  const db = url ? createDb(url) : await createLocalDb(dir!);
  const owner = await ownerByEmailForLocalScript(db, arg.email);
  if (!owner) {
    console.error("no account with that email");
    process.exit(1);
  }
  if (back) {
    if (arg.out !== undefined) await takeOut(db, owner, Number(arg.out));
    const { live, binned, theirs, out } = await written(db, owner);
    console.log({
      written: live,
      binned,
      changedByTheUser: theirs.length,
      toTakeOut: out.length,
    });
    process.exit(0);
  }
  const from = arg.from && isoDay.parse(arg.from);
  const files = readFiles(arg.files!);
  const { write, left } = await plan(db, owner, files, from);
  console.log("to write:", write.length, count(write.map((f) => f.kind)));
  console.log("by month:", count(write.map((f) => `${f.day.slice(0, 7)} ${f.kind}`)));
  console.log("left as it is:", count(left.map(({ f, why }) => `${why} ${f.kind}`)));
  if (arg.write !== undefined)
    console.log("written:", await writePast(db, owner, files, Number(arg.write), from));
  process.exit(0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename)
  void main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
