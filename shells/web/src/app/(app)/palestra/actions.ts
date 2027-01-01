"use server";
/**
 * Gym mode's actions (V-05). Each is a public endpoint: the session's owner,
 * the arguments checked (ids are UUIDs, a routine or an exercise must be the
 * person's own), then core/training, which checks the entry it touches.
 * A set is saved the moment it is ticked.
 */
import { revalidatePath } from "next/cache";
import { setEntryStatus, trashEntry } from "@lifeos/core/entries";
import { onceById } from "@lifeos/core/entries/once";
import { redirect } from "next/navigation";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { logicalDay } from "@lifeos/core/engines/time";
import { withUndo } from "@/app/_server/undo";
import {
  addExercise,
  addSet,
  checkSet,
  finishSession,
  reopenSession,
  substituteExercise,
  dropExercise,
  saveRoutineFromSession,
  readExercises,
  readRoutines,
  removeSet,
  saveExerciseSettings,
  setExerciseSets,
  setReadiness,
  startSession,
  type SetError,
  type SetInput,
} from "@lifeos/core/training";
import * as sets from "./set-acts";
import { startByKey } from "./start-thing";
import type { Db } from "@lifeos/core/db/db";
import type { Owner } from "@lifeos/core/identity/owner";
import { add } from "@/i18n/add";
import { ISO_DAY, UUID } from "@lifeos/core/shapes";

const NOT_YOURS = add.inPlace.startGone;

/** Whose gym, and when: the session is his day's, started at this instant. */
async function gymNow() {
  const owner = await requireOwner();
  const db = await getDb();
  const { clock } = await ownerClock();
  const now = new Date();
  return { owner, db, now, today: logicalDay(now, clock) };
}

/**
 * Starts a session today, from one of the person's routines or from none. Its key sends
 * the session's id last: sent again after a lost answer, the one begun is opened.
 */
export async function startGym(
  routineId: string,
  ...sent: (FormData | string)[]
): Promise<void> {
  const { owner, db, now, today } = await gymNow();
  const routine = routineId
    ? (await readRoutines(db, owner, today, await readExercises(db, owner))).find(
        (r) => r.id === routineId,
      )
    : undefined;
  const session = {
    day: today,
    startAt: now,
    tappedAt: now,
    routineId: routine?.id ?? null,
    exerciseIds: routine?.exercises.map((e) => e.exerciseId) ?? [],
  };
  const made = sent.at(-1);
  const id = await onceById(
    db,
    owner,
    typeof made === "string" && UUID.test(made) ? made : undefined,
    (its) => startSession(db, owner, session, undefined, its),
    (its) => its,
  );
  revalidatePath("/", "layout");
  redirect("/corpo/sessione/" + id);
}

/** The add's tap on a routine or an exercise (`start-thing.ts`): the gym opens, else the refusal. */
export async function startThing(key: string, made?: string): Promise<string | null> {
  const { owner, db, now, today } = await gymNow();
  const session = await startByKey(db, owner, today, now, key, made);
  if (!session) return NOT_YOURS;
  revalidatePath("/", "layout");
  redirect("/corpo/sessione/" + session);
}

const GONE = sets.SET_GONE;

/**
 * A set as it arrives from the phone (a public endpoint: every field a string), checked and
 * written by `write`: the refusal in words, or null.
 */
async function writeSet<S, T>(
  entryId: string,
  position: number,
  checked: { ok: true; set: S } | { ok: false; error: SetError },
  write: (db: Db, owner: Owner, set: S) => Promise<T | null>,
): Promise<{ saved: T } | { refused: string }> {
  if (!UUID.test(entryId) || !Number.isInteger(position)) return { refused: GONE };
  if (!checked.ok) return { refused: sets.SET_WORDS[checked.error] };
  const saved = await write(await getDb(), await requireOwner(), checked.set);
  revalidatePath("/corpo/sessione", "layout");
  return saved === null ? { refused: GONE } : { saved };
}

/** Saves a set. `timing.startedAt` is when it began (epoch ms: the end of his setup, TR-07,
 * TR-62); `timing.endedAt` when it ended (his tap less the setup's seconds, TR-62): never before
 * its start nor after now. Where it went: after the last set, when another screen saved one in its
 * place; tried again with its `id`, its own place; `off`: taken off since it was stored. */
export async function tickSet(
  entryId: string,
  position: number,
  input: SetInput,
  timing: {
    /** The set's id, made on the screen (ADR-0070). */
    id: string;
    /** The exercise it was done on (another may have taken its place). */
    exerciseId?: string | null;
    startedAt?: number | null;
    endedAt?: number | null;
    /** One side at a time (TR-13): when sx ended and dx began — the set is two rows. */
    sides?: {
      leftEnd?: number | null;
      rightStart?: number | null;
      /** Each side's own count when they differ: dx's replaces the input's, sx's is its row's. */
      left?: number | null;
      right?: number | null;
    } | null;
  },
  /** Its place in the phone's own order, of one put back (`gym-order.ts`). */
  order?: string,
): Promise<{ position: number } | { refused: string; off?: true }> {
  if (!UUID.test(timing?.id)) return { refused: GONE };
  const ms = (v: number | null | undefined) =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  const from = ms(timing.startedAt);
  const now = Date.now();
  const to = ms(timing.endedAt);
  const left = ms(timing.sides?.leftEnd);
  const right = ms(timing.sides?.rightStart);
  // a second after its start at least, so the start is kept (`saveSet` keeps a start before the end)
  const end =
    to === null ? now : Math.min(now, Math.max(from === null ? to : from + 1000, to));
  const checked = checkSet({
    reps: String(input.reps ?? ""),
    loadKg: String(input.loadKg ?? ""),
    rir: String(input.rir ?? ""),
    durationS: String(input.durationS ?? ""),
    warmup: input.warmup === true,
    perDumbbell: input.perDumbbell === true,
  });
  const r = await writeSet(entryId, position, checked, (db, owner, set) =>
    addSet(
      db,
      owner,
      timing.id,
      entryId,
      position,
      set,
      new Date(end),
      {
        ...(timing.exerciseId ? { exerciseId: String(timing.exerciseId) } : {}),
        startedAt: from === null ? null : new Date(from),
        ...(left !== null && right !== null
          ? {
              sides: {
                leftEnd: new Date(left),
                rightStart: new Date(right),
                left: ms(timing.sides?.left),
                right: ms(timing.sides?.right),
              },
            }
          : {}),
      },
      sets.orderOf(order),
    ),
  );
  if ("refused" in r) return r;
  return r.saved === "off" ? { refused: GONE, off: true } : { position: r.saved };
}

/** Where a saved set is changed (`set-acts.ts`); the gym's page is drawn again by each action. */
const setsHere = async () => ({
  db: await getDb(),
  owner: await requireOwner(),
  landed: () => {},
});

/**
 * Changes a saved set's numbers, its times kept (ACT-13): the ones given, the others stay as
 * stored; the refusal in words, or null.
 */
export async function changeGymSet(
  entryId: string,
  position: number,
  input: Partial<SetInput>,
  id?: string,
  order?: string,
): Promise<string | null> {
  const no = await sets.changeGymSet(
    await setsHere(),
    entryId,
    position,
    input,
    id,
    order,
  );
  revalidatePath("/corpo/sessione", "layout");
  return no;
}

/** One side of a pair's count, changed where it is (TR-13); false when it could not be. */
export async function changeGymSide(
  entryId: string,
  position: number,
  side: "left" | "right",
  count: number,
  id?: string,
  order?: string,
): Promise<boolean> {
  const at = await setsHere();
  const done = await sets.changeGymSide(at, entryId, position, side, count, id, order);
  revalidatePath("/corpo/sessione", "layout");
  return done;
}

/** «Togli» a set: its undo, the row as it was stored (W-260); false when there was none. */
export async function untickSet(
  entryId: string,
  position: number,
  id?: string,
  order?: string,
): Promise<{ undo: string | null } | false> {
  if (!sets.isPlace(entryId, position, id)) return false;
  const db = await getDb();
  const owner = await requireOwner();
  const { value, undo } = await withUndo(owner, () =>
    removeSet(db, owner, entryId, position, id, sets.orderOf(order)),
  );
  revalidatePath("/corpo/sessione", "layout");
  return value && { undo };
}

/** «+» in the gym; `made`: its id, so sent again after a lost answer it is the one there (ADR-0070). */
export async function addGymExercise(
  sessionId: string,
  exerciseId: string,
  made?: string,
): Promise<boolean> {
  if (!UUID.test(sessionId) || !UUID.test(exerciseId)) return false;
  const owner = await requireOwner();
  const db = await getDb();
  if (!(await readExercises(db, owner)).some((e) => e.id === exerciseId)) return false;
  const id = await onceById(
    db,
    owner,
    made !== undefined && UUID.test(made) ? made : undefined,
    (its) => addExercise(db, owner, sessionId, exerciseId, its),
    (its) => its,
  );
  revalidatePath("/corpo/sessione", "layout");
  return id !== null;
}

/** How ready the person feels (1–5), or null to clear it. */
export async function readinessGym(
  sessionId: string,
  value: number | null,
): Promise<boolean> {
  if (!UUID.test(sessionId)) return false;
  const done = await setReadiness(await getDb(), await requireOwner(), sessionId, value);
  revalidatePath("/corpo/sessione", "layout");
  return done;
}

/** How many set of a session's exercise today (Q-379 (a)): saved, the score counts them. */
export async function setsGym(entryId: string, value: number | null): Promise<boolean> {
  if (!UUID.test(entryId)) return false;
  const done = await setExerciseSets(await getDb(), await requireOwner(), entryId, value);
  revalidatePath("/corpo/sessione", "layout");
  return done;
}

/** One of an exercise's own settings, kept for that exercise; false if not found. */
async function keepOwn(
  exerciseId: string,
  own: Parameters<typeof saveExerciseSettings>[3],
): Promise<boolean> {
  if (!UUID.test(exerciseId)) return false;
  const done = await saveExerciseSettings(
    await getDb(),
    await requireOwner(),
    exerciseId,
    own,
  );
  revalidatePath("/corpo/sessione", "layout");
  return done;
}

/** An exercise's own rest, changed from the gym (TR-07, Q-123 (a)): kept for that exercise. */
export async function restGym(exerciseId: string, restS: number): Promise<boolean> {
  return keepOwn(exerciseId, { restS });
}

/** An exercise's own setup seconds, stepped from the gym (TR-62): kept for that exercise. */
export async function setupGym(exerciseId: string, setupS: number): Promise<boolean> {
  return keepOwn(exerciseId, { setupS });
}

/** Ends the session. */
export async function finishGym(sessionId: string): Promise<void> {
  if (!UUID.test(sessionId)) return;
  const owner = await requireOwner();
  const db = await getDb();
  await finishSession(db, owner, sessionId, new Date());
  revalidatePath("/", "layout");
  redirect("/oggi");
}

/** «Salta» an exercise for today, or put it back («Rimetti»); false if not found. */
export async function skipGymExercise(entryId: string, skip: boolean): Promise<boolean> {
  if (!UUID.test(entryId)) return false;
  const before = await setEntryStatus(
    await getDb(),
    await requireOwner(),
    entryId,
    skip ? "skipped" : "planned",
  );
  revalidatePath("/corpo/sessione", "layout");
  return before !== null;
}

/** «Togli» an exercise from the session with its set, or put it back (Q-417 (a)). */
export async function dropGymExercise(entryId: string, drop: boolean): Promise<boolean> {
  if (!UUID.test(entryId)) return false;
  const done = await dropExercise(await getDb(), await requireOwner(), entryId, drop);
  revalidatePath("/", "layout");
  revalidatePath("/corpo/sessione", "layout");
  return done;
}

/** «Salva nella routine»: today's exercises and order become the routine's. */
export async function saveRoutineGym(sessionId: string): Promise<boolean> {
  if (!UUID.test(sessionId)) return false;
  const done = await saveRoutineFromSession(
    await getDb(),
    await requireOwner(),
    sessionId,
  );
  revalidatePath("/corpo/sessione", "layout");
  return done;
}

/** «Riprendi»: a finished session in progress again, back in gym mode. */
export async function reopenGym(sessionId: string): Promise<void> {
  if (!UUID.test(sessionId)) return;
  await reopenSession(await getDb(), await requireOwner(), sessionId);
  revalidatePath("/", "layout");
  revalidatePath("/corpo/sessione", "layout");
  redirect("/corpo/sessione/" + sessionId);
}

/** «Elimina la sessione»: to the trash (30 days, Settings → Trash); its day in the place of its page. */
export async function removeGym(day: string, sessionId: string): Promise<void> {
  if (!UUID.test(sessionId) || !ISO_DAY.test(day)) return;
  await trashEntry(await getDb(), await requireOwner(), sessionId);
  revalidatePath("/", "layout");
  redirect("/oggi/" + day, "replace");
}

/** «Cambia»: an exercise not begun becomes another; the one it was, for «Annulla». */
export async function swapGym(
  entryId: string,
  exerciseId: string,
): Promise<string | null> {
  if (!UUID.test(entryId) || !UUID.test(exerciseId)) return null;
  const before = await substituteExercise(
    await getDb(),
    await requireOwner(),
    entryId,
    exerciseId,
  );
  revalidatePath("/corpo/sessione", "layout");
  return before;
}
