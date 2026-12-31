/**
 * An activity done (dossiers/activity.md §4–§5): a run, a ride, a row, logged
 * after the fact — when it ended, how long, how far, how hard. It is a
 * finished `session` of one cardio exercise with one set holding the
 * duration, the distance and the speed, so E3 counts it as cardio and the
 * trend reads it like any session. The check is pure; the write is a verb
 * through the door (PAT-24).
 */
import * as z from "zod";
import type { Db } from "../db/db";
import { entries, entryValues, trainingSets } from "../db/schema";
import type { IsoDate } from "../engines/time";
import { time } from "../entries/inputs";
import type { Owner } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { call, defineVerb } from "../verbs/door";
import type { Change } from "../verbs/writer";
import { RUN_OF } from "../plans/repeat-thing";
import { runSet } from "./run";

export type ActivityInput = { minutes: string; km: string; rpe: string };
export type ActivityError = "minutes" | "km" | "rpe";
export type CheckedActivity = { minutes: number; km: number | null; rpe: number | null };

const decimal = (s: string) => {
  const t = s.trim().replace(",", ".");
  return t === "" ? null : /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
};

/** Minutes 1–600 (whole), km 0–300 (optional, comma or point), effort 0–10 (optional). */
export function checkActivity(
  i: ActivityInput,
): { ok: true; activity: CheckedActivity } | { ok: false; errors: ActivityError[] } {
  const errors: ActivityError[] = [];
  const minutes = Number(i.minutes.trim());
  if (!/^\d+$/.test(i.minutes.trim()) || minutes < 1 || minutes > 600)
    errors.push("minutes");
  const km = decimal(i.km);
  if (km !== null && !(km >= 0 && km <= 300)) errors.push("km");
  const rpe = decimal(i.rpe);
  if (rpe !== null && !(Number.isInteger(rpe) && rpe >= 0 && rpe <= 10))
    errors.push("rpe");
  return errors.length
    ? { ok: false, errors }
    : { ok: true, activity: { minutes, km: km || null, rpe } };
}

/** Pace in seconds per km, or null without a distance. */
export function paceSPerKm(a: CheckedActivity): number | null {
  return a.km ? Math.round((a.minutes * 60) / a.km) : null;
}

/** Writes the activity as a finished session ending at `end` (null: with no hour); returns its id. A
 * verb through the door (PAT-24): its start is worked out from `end`, so a command replays the same
 * rows. One planned along a percorso has no set yet: its tick writes it (`run.ts`). */
export const logActivityVerb = defineVerb({
  name: "logActivity",
  input: z.object({
    day: isoDay,
    exerciseId: z.string(),
    label: z.string(),
    end: time.nullable(),
    activity: z.object({
      minutes: z.number(),
      km: z.number().nullable(),
      rpe: z.number().nullable(),
    }),
    routeId: z.string().optional(),
    status: z.enum(["done", "planned"]).optional(),
  }),
  write: async (w, p, given) => {
    const { minutes, km, rpe } = p.activity;
    const start = p.end && new Date(p.end.getTime() - minutes * 60_000);
    const base = {
      day: p.day,
      status: p.status ?? ("done" as const),
      source: "typed" as const,
    };
    const [s] = await w.add(entries, [
      {
        ...(given ? { id: given } : {}),
        ...base,
        kind: "session",
        startAt: start,
        endAt: p.end,
      },
    ]);
    const [x] = await w.add(entries, [
      { ...base, kind: "session_exercise", parentId: s!.id, itemId: p.exerciseId },
    ]);
    await w.add(entryValues, [
      { entryId: s!.id, field: "durationMin", num: String(minutes) },
      { entryId: x!.id, field: "position", num: "0" },
      ...(rpe !== null ? [{ entryId: s!.id, field: "rpe", num: String(rpe) }] : []),
      { entryId: s!.id, field: "label", text: p.label },
      ...(p.routeId ? [{ entryId: s!.id, field: RUN_OF, text: p.routeId }] : []),
    ]);
    if (p.routeId && p.status === "planned") return s!.id;
    await w.add(trainingSets, [
      {
        entryId: x!.id,
        position: 0,
        ...runSet(minutes, km),
        startedAt: start,
        endedAt: p.end,
        done: true,
      },
    ]);
    return s!.id;
  },
});

export function logActivity(
  db: Db,
  owner: Owner,
  p: {
    day: IsoDate;
    exerciseId: string;
    /** Its name, the session's title on Today («Corsa»). */
    label: string;
    end: Date | null;
    activity: CheckedActivity;
    /** Where (a route, ADR-0060 TRAIN-37): the activity is what was done, the route where. */
    routeId?: string;
    /** Planned on a day to come (Q-440 (a)); none: done. */
    status?: "done" | "planned";
  },
  /** The rows it wrote are added here (`call`'s `into`). */
  into?: Change[],
  /** Its id, when the caller has one (ADR-0070). */
  id?: string,
): Promise<string> {
  return call(db, owner, logActivityVerb, p, into, id);
}
