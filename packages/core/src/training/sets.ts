/**
 * core/training/sets.ts — a serie's writes as verbs through the door (PAT-24; the path's step 4):
 * a ticked set saved, its numbers changed, one side's count, a set taken out. Each keeps the
 * rules it had in `write.ts` and `side.ts` (TR-06, TR-13, ACT-13), and writes through the Writer.
 */
import { and, eq, gt, isNull } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { readClock } from "../day/read";
import { entries, entryValues, trainingSets } from "../db/schema";
import { logicalDay } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { time } from "../entries/inputs";
import { PLANNED_START } from "../entries/status";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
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
  startedAt?: Date | null;
  sides?: {
    leftEnd: Date;
    rightStart: Date;
    left?: number | null;
    right?: number | null;
  };
};

/**
 * Saves a ticked set at its position (replacing what was there); false if not this owner's.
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
  }),
  write: async (w, { exerciseEntryId, position, set, at, opts }) => {
    const owner = w.owner;
    const x = await liveEntry(w.db, owner, exerciseEntryId, "session_exercise");
    if (!x || position < 0 || position > 99) return false;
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
    for (const [i, r] of rows.entries())
      await w.put(
        trainingSets,
        { entryId: exerciseEntryId, position: position + i, ...r },
        r,
        ["entryId", "position"],
      );
    return true;
  },
});

export function saveSet(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
  set: CheckedSet,
  at: Date,
  opts: SaveOpts = {},
): Promise<boolean> {
  return call(db, owner, saveSetVerb, { exerciseEntryId, position, set, at, opts });
}

/**
 * Changes a saved set's numbers where it is (ACT-13, PAT-13): its reps, load, RIR, seconds —
 * never its times, so the rests around it stay as measured (TR-06; `saveSet` stamps «now»).
 * A pair's two rows take the same numbers (TR-13) — but a count left as the pair reads (its RIR
 * or load changed) keeps each side's own. False if this owner has no such set in a live exercise.
 */
export const changeSetVerb = defineVerb({
  name: "changeSet",
  input: z.object({
    exerciseEntryId: z.string(),
    position: z.number().int(),
    set: checkedSet,
  }),
  write: async (w, { exerciseEntryId, position, set }) => {
    const x = await liveEntry(w.db, w.owner, exerciseEntryId, "session_exercise");
    if (!x) return false;
    const twin = await hasTwin(w.db, w.owner, exerciseEntryId, position);
    const changed = await w.change(
      trainingSets,
      at2(exerciseEntryId, position, !!twin)!,
      {
        ...(twin && twin.reps === set.reps ? {} : { reps: set.reps }),
        loadKg: set.loadKg,
        loadEntry: set.loadEntry,
        rir: set.rir,
        ...(twin && twin.durationS === set.durationS ? {} : { durationS: set.durationS }),
        warmup: set.warmup,
      },
    );
    return changed.length > 0;
  },
});

export function changeSet(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
  set: CheckedSet,
): Promise<boolean> {
  return call(db, owner, changeSetVerb, { exerciseEntryId, position, set });
}

/** Takes a set out, a pair's two rows together (TR-13); false if there was none of this owner's. */
export const removeSetVerb = defineVerb({
  name: "removeSet",
  input: z.object({ exerciseEntryId: z.string(), position: z.number().int() }),
  write: async (w, { exerciseEntryId, position }) => {
    const twin = await hasTwin(w.db, w.owner, exerciseEntryId, position);
    return (await w.drop(trainingSets, at2(exerciseEntryId, position, !!twin)!)) > 0;
  },
});

export function removeSet(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
): Promise<boolean> {
  return call(db, owner, removeSetVerb, { exerciseEntryId, position });
}
