/**
 * core/training/sets.ts — a serie's writes as verbs through the door (PAT-24; the path's step 4):
 * a ticked set saved, its numbers changed, one side's count, a set taken out. Each keeps the
 * rules it had in `write.ts` and `side.ts` (TR-06, TR-13, ACT-13), and writes through the Writer.
 */
import { and, eq, gt, gte, inArray, isNull } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { readClock } from "../day/read";
import { entries, entryValues, trainingSets } from "../db/schema";
import { changes } from "../db/schema/changes";
import { logicalDay } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { time } from "../entries/inputs";
import { PLANNED_START } from "../entries/status";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { foundSet, lineId, linesSince, ORDER, SAID, saidBy, saidSince } from "./order";
import { at2, hasTwin } from "./pair";
import type { CheckedSet } from "./set-input";
import { liveEntry } from "./write";

const checkedSet = z.object({
  reps: z.number().nullable(),
  loadKg: z.string().nullable(),
  loadEntry: z.enum(["total", "per_dumbbell"]),
  rir: z.number().nullable(),
  durationS: z.number().nullable(),
  warmup: z.boolean(),
});

/** Whether the session ever had a set; with `after`, one still there that ended later. */
export async function anySet(w: Writer, sessionId: string, after?: Date) {
  const [set] = await w.db
    .select({ id: trainingSets.id })
    .from(trainingSets)
    .innerJoin(entries, eq(entries.id, trainingSets.entryId))
    .where(
      and(
        ownedBy(trainingSets, w.owner),
        eq(entries.parentId, sessionId),
        after
          ? and(gt(trainingSets.endedAt, after), isNull(entries.deletedAt))
          : undefined,
      ),
    )
    .limit(1);
  return !!set;
}

/**
 * A session planned ahead starts with its first set, not at the hour it was planned for: that hour
 * goes to `plannedStart`, as a tick keeps it (`entries/status.ts`). One begun in the gym has its
 * start stamped when it is made, so never after its row; one trained on another day than its own
 * keeps its hour, or it would leave its day.
 */
async function trulyStarts(w: Writer, sessionId: string | null, at: Date) {
  if (!sessionId) return;
  const [s] = await w.db
    .select({
      day: entries.day,
      startAt: entries.startAt,
      createdAt: entries.createdAt,
      status: entries.status,
    })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), eq(entries.id, sessionId)));
  const begun = s?.startAt && s.startAt.getTime() <= s.createdAt.getTime() + 60_000;
  if (!s || s.status !== "planned" || begun) return;
  if (await anySet(w, sessionId)) return;
  const { clock } = await readClock(w.db, w.owner);
  if (logicalDay(at, clock) !== s.day) return;
  if (s.startAt)
    await w.add(
      entryValues,
      [{ entryId: sessionId, field: PLANNED_START, text: s.startAt.toISOString() }],
      { orNothing: true },
    );
  await w.change(entries, eq(entries.id, sessionId), { startAt: at });
}

type SaveOpts = {
  /** The exercise it was done on: refused when another took its place («Cambia»). */
  exerciseId?: string;
  startedAt?: Date | null;
  sides?: {
    leftEnd: Date;
    rightStart: Date;
    left?: number | null;
    right?: number | null;
  };
};

/**
 * Where a new set goes, or where it is when it was stored already (tried again, `id`): the place
 * asked, or, when that is not past the ones there, after the last: a page not read back since may
 * ask for a place taken, or let free by a «Togli» on another screen.
 */
async function placeFor(w: Writer, entryId: string, id: string, asked: number) {
  const there = await w.db
    .select({ id: trainingSets.id, position: trainingSets.position })
    .from(trainingSets)
    .where(and(ownedBy(trainingSets, w.owner), eq(trainingSets.entryId, entryId)));
  const own = there.find((r) => r.id === id);
  if (own) return { stored: own.position };
  return { free: Math.max(asked, ...there.map((r) => r.position + 1)) };
}

type NewRow = Omit<typeof trainingSets.$inferInsert, "userId" | "entryId" | "position">;

/**
 * A new set's rows at `position`, or after what another device stored there since the places were
 * read: never over it. Where it went; null: past the last place.
 */
async function addNew(
  w: Writer,
  entryId: string,
  id: string,
  position: number,
  rows: readonly NewRow[],
): Promise<number | null> {
  for (let at = position, last = -1; at !== last;) {
    if (at + rows.length > 100) return null;
    const added = await w.add(
      trainingSets,
      rows.map((r, i) => ({
        ...(i === 0 ? { id } : {}),
        entryId,
        position: at + i,
        ...r,
      })),
      { orNothing: true },
    );
    if (added.length === rows.length) return at;
    // a pair is stored whole or not at all
    if (added.length > 0)
      await w.drop(
        trainingSets,
        inArray(
          trainingSets.id,
          added.map((r) => r.id),
        ),
      );
    const where = await placeFor(w, entryId, id, at);
    // its own other request landed first
    if ("stored" in where) return where.stored;
    last = at;
    at = where.free;
  }
  // its id is on another exercise: not stored, so it is not said to be
  throw new Error("saveSet: the place asked is neither free nor taken");
}

/** A live session by its id, or the one of an exercise (`of`), held to the end of the write: a set saved
 * and a «Finisci» at the same moment come one wholly before the other, and the second reads the first. */
export const holdSession = (w: Writer, id: string, of?: "exercise") =>
  w.db
    .select({
      id: entries.id,
      status: entries.status,
      startAt: entries.startAt,
      endAt: entries.endAt,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, w.owner),
        of
          ? inArray(
              entries.id,
              w.db
                .select({ id: entries.parentId })
                .from(entries)
                .where(and(ownedBy(entries, w.owner), eq(entries.id, id))),
            )
          : and(
              eq(entries.id, id),
              eq(entries.kind, "session"),
              isNull(entries.deletedAt),
            ),
      ),
    )
    .for("update");

/** A set done at `at` landed after its session's «Finisci»: its exercise, skipped by that, is done,
 * and the session ends no earlier than the set (after «Riprendi» it had kept its old end). An exercise
 * he skips himself in a session that goes on stays so until its «Finisci», as any with a set. */
async function countsNow(
  w: Writer,
  x: { id: string; status: string },
  s: Awaited<ReturnType<typeof holdSession>>[number] | undefined,
  at: Date,
) {
  if (s?.status !== "done") return;
  if (x.status === "skipped")
    await w.change(entries, eq(entries.id, x.id), { status: "done" });
  if (!s.startAt || !s.endAt || s.endAt >= at) return;
  await w.change(entries, eq(entries.id, s.id), { endAt: at });
  const num = minutes(s.startAt, at);
  const field = "durationMin";
  await w.put(entryValues, { entryId: s.id, field, num }, { num });
}

/** A session's length as it is stored: whole minutes. */
export const minutes = (start: Date, end: Date) =>
  String(Math.round((end.getTime() - start.getTime()) / 60_000));

/** How far a phone's clock may run ahead of the server's. */
const CLOCK_MS = 86_400_000;

/** Was this set stored once? The list of changes holds every row a write took off (DT-66). `ended`:
 * when it was done by the phone's clock, so nothing a day before it is looked at. */
async function wasStored(w: Writer, id: string, ended: Date) {
  const [line] = await w.db
    .select({ seq: changes.seq })
    .from(changes)
    .where(
      and(
        ownedBy(changes, w.owner),
        gte(changes.createdAt, new Date(ended.getTime() - CLOCK_MS)),
        foundSet(id),
      ),
    )
    .limit(1);
  return !!line;
}

/**
 * Saves a ticked set at its position; its position, null if not this owner's, "off" when it was
 * stored and taken off since (another device's «Togli»; the phone, its answer lost, sends it again). With the id the
 * screen made for it (`addSet`) it is a new set, and never replaces another (`placeFor`); with
 * none it replaces what was there. With `order` (one put back, «Annulla») a set stored already says
 * in the list of changes that it stays: the same phone's «Togli» sent before, landed after, is refused.
 * With `sides` (TR-13, one side at a time): two rows, sx then dx at the next position, each
 * its own clock — sx from the start to `leftEnd`, dx from `rightStart` to `at` —, the same
 * numbers on both, save each side's own count (its reps, or its seconds) when `left` or `right`
 * says it. Times out of order: one row, as a set of both sides.
 */
export const saveSetVerb = defineVerb({
  name: "saveSet",
  input: z.object({
    exerciseEntryId: z.string(),
    position: z.number().int(),
    set: checkedSet,
    at: time,
    opts: z
      .object({
        exerciseId: z.string().optional(),
        startedAt: time.nullable().optional(),
        sides: z
          .object({
            leftEnd: time,
            rightStart: time,
            left: z.number().nullable().optional(),
            right: z.number().nullable().optional(),
          })
          .optional(),
      })
      .default({}),
    order: z.string().regex(ORDER).optional(),
  }),
  write: async (
    w,
    { exerciseEntryId, position: asked, set, at, opts, order },
    given,
  ): Promise<number | null | "off"> => {
    const owner = w.owner;
    const [session] = await holdSession(w, exerciseEntryId, "exercise");
    const x = await liveEntry(w.db, owner, exerciseEntryId, "session_exercise");
    if (!x) return null;
    const where = given
      ? await placeFor(w, exerciseEntryId, given, asked)
      : { free: asked };
    // stored already, its answer lost: what is there may have been changed since (ACT-13)
    if ("stored" in where) {
      if (!given || !order) return where.stored;
      const own = eq(trainingSets.id, given);
      const kept = await w.change(trainingSets, own, { entryId: exerciseEntryId });
      return kept.length > 0 ? where.stored : "off";
    }
    if (given && (await wasStored(w, given, at))) return "off";
    if (opts.exerciseId && x.itemId !== opts.exerciseId) return null;
    const position = where.free;
    if (position < 0 || position > 99) return null;
    const two = opts.sides;
    const paired =
      !!two &&
      position < 99 &&
      (!opts.startedAt || opts.startedAt < two.leftEnd) &&
      two.leftEnd <= two.rightStart &&
      two.rightStart < at;
    // A start is kept only when it is before the end and within two hours of it.
    const startedAt =
      opts.startedAt &&
      opts.startedAt < at &&
      at.getTime() - opts.startedAt.getTime() < 2 * 3600_000
        ? opts.startedAt
        : null;
    const row = {
      reps: set.reps,
      loadKg: set.loadKg,
      loadEntry: set.loadEntry,
      rir: set.rir,
      durationS: set.durationS,
      warmup: set.warmup,
      startedAt,
      endedAt: at,
      done: true,
      side: null as "left" | "right" | null,
    };
    // a side's own count: reps, or seconds on a set a tempo; whole, 1–999, else the set's
    const own = (n: number | null | undefined) =>
      typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 999
        ? {}
        : set.reps !== null
          ? { reps: n }
          : set.durationS !== null
            ? { durationS: n }
            : {};
    const rows = paired
      ? [
          { ...row, ...own(two.left), endedAt: two.leftEnd, side: "left" as const },
          {
            ...row,
            ...own(two.right),
            startedAt: two.rightStart,
            side: "right" as const,
          },
        ]
      : [row];
    await trulyStarts(w, x.parentId, rows[0]!.startedAt ?? rows[0]!.endedAt);
    // a set saved again as one row leaves no dx behind
    if (!paired && (await hasTwin(w.db, owner, exerciseEntryId, position)))
      await w.drop(
        trainingSets,
        and(
          eq(trainingSets.entryId, exerciseEntryId),
          eq(trainingSets.position, position + 1),
        )!,
      );
    if (given) {
      const went = await addNew(w, exerciseEntryId, given, position, rows);
      if (went !== null) await countsNow(w, x, session, at);
      return went;
    }
    for (const [i, r] of rows.entries())
      await w.put(
        trainingSets,
        { entryId: exerciseEntryId, position: position + i, ...r },
        r,
        ["entryId", "position"],
      );
    return position;
  },
});

/** A set saved at its position, replacing what was there; false if not this owner's. */
export async function saveSet(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
  set: CheckedSet,
  at: Date,
  opts: SaveOpts = {},
): Promise<boolean> {
  const input = { exerciseEntryId, position, set, at, opts };
  return (await call(db, owner, saveSetVerb, input)) !== null;
}

/** A new set, its id made by the screen: where it went; null if not this owner's; "off": it was
 * stored, and taken off since. */
export function addSet(
  db: Db,
  owner: Owner,
  id: string,
  exerciseEntryId: string,
  position: number,
  set: CheckedSet,
  at: Date,
  opts: SaveOpts = {},
  /** Its place in the phone's own order (`order.ts`), of one put back. */
  order?: string,
): Promise<number | null | "off"> {
  const input = { exerciseEntryId, position, set, at, opts, order };
  return call(db, owner, saveSetVerb, input, undefined, id, lineId(order, 0));
}

/**
 * Changes a saved set's numbers where it is (ACT-13, PAT-13): its reps, load, RIR, seconds —
 * never its times, so the rests around it stay as measured (TR-06; `saveSet` stamps «now»).
 * Only the numbers given are written: another one changed meanwhile stays.
 * A pair's two rows take the same numbers (TR-13) — but a count left as the pair reads (its RIR
 * or load changed) keeps each side's own. A number the same phone said again since (`order`) stays,
 * and the answer is the same. False if this owner has no such set in a live exercise.
 */
export const changeSetVerb = defineVerb({
  name: "changeSet",
  input: z.object({
    exerciseEntryId: z.string(),
    position: z.number().int(),
    set: checkedSet.partial(),
    /** The set's own, when known (`hasTwin`). */
    id: z.string().optional(),
    order: z.string().regex(ORDER).optional(),
  }),
  write: async (w, { exerciseEntryId, position, set, id, order }) => {
    const x = await liveEntry(w.db, w.owner, exerciseEntryId, "session_exercise");
    if (!x) return false;
    const twin = await hasTwin(w.db, w.owner, exerciseEntryId, position, id);
    if (twin === false) return false;
    const late = id ? await saidSince(w, order, [id, ...(twin ? [twin.dx] : [])]) : 0;
    const { reps, durationS, loadKg, loadEntry, rir, warmup } = set;
    const to: Partial<CheckedSet> = Object.fromEntries(
      Object.entries({
        warmup,
        ...(late & SAID.load ? {} : { loadKg, loadEntry }),
        ...(late & SAID.rir ? {} : { rir }),
        ...(late & SAID.count || (twin && twin.reps === reps) ? {} : { reps }),
        ...(late & SAID.count || (twin && twin.durationS === durationS)
          ? {}
          : { durationS }),
      }).filter(([, v]) => v !== undefined),
    );
    const at = at2(exerciseEntryId, position, !!twin)!;
    if (Object.keys(to).length === 0) {
      if (late || !twin) return late > 0;
      // the pair's own count, said again: nothing to write, but that it was said
      if (order) await w.change(trainingSets, at, { entryId: exerciseEntryId });
      return true;
    }
    return (await w.change(trainingSets, at, to)).length > 0;
  },
});

export function changeSet(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
  set: Partial<CheckedSet>,
  id?: string,
  /** Its place in the phone's own order (`order.ts`). */
  order?: string,
): Promise<boolean> {
  const input = { exerciseEntryId, position, set, id, order };
  const line = lineId(order, saidBy(set));
  return call(db, owner, changeSetVerb, input, undefined, undefined, line);
}

/** Takes a set out, a pair's two rows together (TR-13); false if there was none of this owner's, or
 * the same phone changed it or put it back since (`order`). */
export const removeSetVerb = defineVerb({
  name: "removeSet",
  input: z.object({
    exerciseEntryId: z.string(),
    position: z.number().int(),
    /** The set's own, when known (`hasTwin`). */
    id: z.string().optional(),
    order: z.string().regex(ORDER).optional(),
  }),
  write: async (w, { exerciseEntryId, position, id, order }) => {
    const twin = await hasTwin(w.db, w.owner, exerciseEntryId, position, id);
    if (twin === false) return false;
    const its = id ? [id, ...(twin ? [twin.dx] : [])] : [];
    if ((await linesSince(w, order, its)).length > 0) return false;
    return (await w.drop(trainingSets, at2(exerciseEntryId, position, !!twin)!)) > 0;
  },
});

export function removeSet(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
  id?: string,
  order?: string,
): Promise<boolean> {
  const input = { exerciseEntryId, position, id, order };
  const line = lineId(order, SAID.all);
  return call(db, owner, removeSetVerb, input, undefined, undefined, line);
}
