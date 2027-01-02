"use server";
/**
 * The days of a thing of the catalog, from its box in the Library (W-219, PAT-13; change
 * 2026-12-26-front-map, `days.tsv`): one read by pages, one write. Each a public endpoint: the
 * session's owner, the arguments checked, then core. A write names the state its key was drawn
 * for; the day is read again and asked again which keys it has (`readDayKeys`, the screen's own
 * function), and where the state has become another nothing is written.
 */
import * as z from "zod";
import { logPick } from "@/app/(app)/oggi/day-acts";
import { startByKey } from "@/app/(app)/palestra/start-thing";
import { dayMinute } from "@lifeos/core/day/timeline";
import { ownerClock } from "@/app/_server/clock";
import { here } from "@/app/_server/place";
import { sealed } from "@/app/_server/undo";
import {
  KEY,
  type DayAsk,
  type DayDid,
  type DayRefusal,
  type DaysRead,
} from "@/features/library/thing-day";
import {
  addDays,
  daysBetween,
  isoWeekday,
  logicalDay,
  parseDate,
  type IsoDate,
} from "@lifeos/core/engines/time";
import { setEntryTimeVerb } from "@lifeos/core/entries/times";
import { setEntryStatusVerb } from "@lifeos/core/entries/status";
import { trashEntryVerb, trashPlannedVerb } from "@lifeos/core/entries/trash";
import { emptyDay, FILL, readDayKeys } from "@lifeos/core/plans/day-keys";
import { repeatEntry, repeatWhen } from "@lifeos/core/plans/repeat";
import { asked } from "@lifeos/core/sync/asked";
import {
  changeRepeatOf,
  onRepeatDay,
  putAndRepeat,
  skipDay,
  stopRepeatOf,
} from "@lifeos/core/plans/repeat-day";
import {
  DAYS_ON,
  readThingAndDays,
  USES_BACK,
  type ThingPage,
} from "@lifeos/core/plans/thing-days";
import { entryMade } from "@lifeos/core/plans/repeat-thing";
import { UUID } from "@lifeos/core/shapes";
import { whatMade, wroteBy } from "@lifeos/core/sync/list";
import { finishSessionVerb } from "@lifeos/core/training/session";
import { run, type Verb } from "@lifeos/core/verbs/door";
import type { Change } from "@lifeos/core/verbs/writer";

/** The longest span asked at once: a day opened far back, with all up to today. */
const SPAN_DAYS = 1100;

/** A day that exists: «2026-02-30» is none. */
const day = z.custom<IsoDate>((d) => {
  try {
    return !!parseDate(d as IsoDate);
  } catch {
    return false;
  }
});
const page = z.union([
  z.literal("open"),
  z.strictObject({ before: day }),
  z.strictObject({ after: day }),
  z
    .strictObject({ from: day, to: day })
    .refine((p) => p.from <= p.to && daysBetween(p.from, p.to) <= SPAN_DAYS),
]);

/** The thing's days; null: not the user's, or not a page. */
export async function thingDays(id: string, asks: ThingPage): Promise<DaysRead | null> {
  const p = page.safeParse(asks);
  const at = await here();
  if (!UUID.test(id) || !p.success) return null;
  const known = await ownerClock();
  const today = logicalDay(at.now, known.clock);
  const of = await readThingAndDays(at.db, at.owner, id, p.data, { today, known });
  if (!of) return null;
  const before = of.days.more ? USES_BACK : 0;
  const boundary = known.clock.boundaryMin;
  const now = dayMinute(at.now, today, known.clock);
  return {
    ...of.days,
    catalog: of.catalog,
    today,
    now,
    boundary,
    before,
    after: DAYS_ON,
  };
}

const minute = z.number().int().min(0);
const uuid = z.string().regex(UUID);
const ask = z.object({
  day,
  part: z
    .object({
      key: z.string().max(60),
      state: z.enum(["done", "planned", "running", "fill"]),
    })
    .nullable(),
  act: z.discriminatedUnion("do", [
    z.object({ do: z.literal("put"), minute: minute.max(2879).nullable() }),
    z.object({ do: z.literal("hour"), minute: minute.max(1439) }),
    z.object({ do: z.literal("start") }),
    z.object({ do: z.literal("done") }),
    z.object({ do: z.literal("out") }),
    z.object({ do: z.literal("repeat"), blockId: uuid.nullable(), when: repeatWhen }),
    z.object({ do: z.literal("stop"), blockId: uuid }),
  ]),
  as: uuid.optional(),
  by: asked,
});

/** What an act wrote; `before`: the rows of the commands whose answer was lost. */
type Wrote = Extract<DayDid, { ok: true }> & { before?: Change[] };
type No = { ok: false; refused: DayRefusal };
const no = (refused: DayRefusal): No => ({ ok: false, refused });

/** Core's reasons as the screen says them: any other is a day that is not as it was shown. */
const SAID = ["gone", "running", "repeats", "cannot"] as const;
const why = (refused: string): No => no(SAID.find((r) => r === refused) ?? "changed");

/** One key of a day pressed. */
export async function thingDayAct(id: string, asks: DayAsk): Promise<DayDid> {
  const p = ask.safeParse(asks);
  const at = await here();
  if (!UUID.test(id) || !p.success) return no("cannot");
  const { value, undo } = await at.keep<Wrote | No>(
    () => act(at, id, p.data),
    (r) => (r.ok ? (r.before ?? []) : []),
  );
  if (!value.ok) return value;
  const { before: _, ...did } = value;
  const token = did.undo ?? undo;
  if (token) at.landed();
  return { ...did, undo: token };
}

type At = Awaited<ReturnType<typeof here>>;

async function act(at: At, id: string, p: z.infer<typeof ask>): Promise<Wrote | No> {
  const { db, owner, now } = at;
  const known = await ownerClock();
  const { timeZone, boundaryMin } = known.clock;
  const clock = { timeZone, boundaryMin };
  const today = logicalDay(now, clock);
  const [lost, of] = await Promise.all([
    wroteBy(db, owner, [...p.by.lost, p.by.id]),
    readThingAndDays(db, owner, id, { from: p.day, to: p.day }, { today, known }),
  ]);
  if (!of) return no("gone");
  // put as one of its ricette: its own alone
  if (p.as && !of.ids.has(p.as)) return no("cannot");
  const key = "item:" + (p.as ?? id);
  const { catalog, days } = of;
  const read = readDayKeys(days.days[0] ?? emptyDay(p.day), {
    ...{ day: p.day, today, catalog, repeats: days.repeats },
  });
  const part = p.part && read.parts.find((x) => x.key === p.part!.key);
  // stored already, its answer lost: the day is as that very key left it
  const again = lost.some((l) => l.id === p.by.id);
  const has = (part ?? read).keys.includes(KEY[p.act.do]);
  // the same minute planned twice is one put by mistake, whatever the screen offered
  const taken =
    p.act.do === "put" &&
    p.act.minute !== null &&
    !!days.days[0]?.uses.some(
      (u) => u.status === "planned" && u.minute === (p.act as { minute: number }).minute,
    );
  // what the key said it would be: done on a day gone, else planned, its hour still to come
  const other =
    p.act.do === "put" &&
    (p.day < today
      ? p.act.minute !== null
      : p.day === today &&
        (p.act.minute === null ||
          p.act.minute <= dayMinute(now, today, clock) + known.timing.slackMin));
  if (!again && (taken || other || !has || (p.part && part?.state !== p.part.state))) {
    // an entry's id is its own command's: the first Put, asked again
    const made = p.act.do === "put" ? await whatMade(db, owner, p.by.id) : [];
    return made.length ? { ok: true, undo: sealed(owner, made) } : no("changed");
  }
  const before = lost.flatMap((l) => l.rows);
  const by = { today, clock, at: now, asked: p.by };
  /** One of core's verbs on an entry, under the screen's id for it: asked again, stored once. */
  const once = async <I, R>(verb: Verb<I, R>, input: I): Promise<R | undefined> => {
    const r = await run(db, owner, verb, input, { changeId: p.by.id });
    return r.ok ? r.value : undefined;
  };
  const done = (more: Partial<Wrote> = {}): Wrote => ({
    ...{ ok: true, undo: null, before },
    ...more,
  });
  const { act } = p;
  // by what the screen named: asked again, the day may hold it no more
  const fill = p.part?.state === "fill";
  const block = (fill && p.part!.key.slice(FILL.length)) || null;
  const entry = fill ? null : (p.part?.key ?? null);
  const repeated = async (r: Repeats): Promise<Wrote | No> =>
    r.ok
      ? {
          ...{ ok: true, undo: null, before: r.before },
          repeat: { did: r.did, days: r.days, first: r.first },
        }
      : why(r.refused);

  switch (act.do) {
    case "put": {
      const made = await logPick(at, key, p.day, act.minute, undefined, {
        id: p.by.id,
      });
      if ("refused" in made) return no("cannot");
      // an add asked again gives no undo of its own
      const rows = made.undo ? [] : await whatMade(db, owner, made.id);
      return { ok: true, undo: made.undo ?? sealed(owner, rows) };
    }
    case "hour": {
      if (block) {
        const to = { do: "time", minute: act.minute } as const;
        const r = await onRepeatDay(db, owner, {
          ...by,
          blockId: block,
          day: p.day,
          act: to,
        });
        return r.ok ? done({ before: r.before }) : why(r.refused);
      }
      if (again) return done();
      const input = { id: entry!, minute: act.minute, clock, now };
      return (await once(setEntryTimeVerb, input)) === undefined ? no("cannot") : done();
    }
    case "start": {
      if (entry) return done({ started: entry });
      if (!block) {
        // a ciclo's step: the gym's own start
        const made = await startByKey(db, owner, today, now, "item:" + id, p.by.id);
        return made ? done({ started: made }) : no("cannot");
      }
      const start = { do: "start" } as const;
      const r = await onRepeatDay(db, owner, {
        ...by,
        blockId: block,
        day: p.day,
        act: start,
      });
      return r.ok ? done({ started: r.id, before: r.before }) : why(r.refused);
    }
    case "done": {
      if (block) {
        const r = await onRepeatDay(db, owner, {
          ...{ ...by, blockId: block, day: p.day },
          act: { do: "done" },
        });
        return r.ok ? done({ before: r.before }) : why(r.refused);
      }
      if (again) return done();
      // a scheda never begun, said done on a day gone: its end is not known
      if (entryMade(catalog)?.made === "children")
        return (await once(finishSessionVerb, { sessionId: entry!, endAt: null }))
          ? done()
          : no("changed");
      const tick = p.day === today ? { tick: { at: now, today } } : {};
      const was = await once(setEntryStatusVerb, { id: entry!, status: "done", ...tick });
      return was ? done() : no("changed");
    }
    case "out": {
      if (block) {
        const r = await skipDay(db, owner, { ...by, blockId: block, day: p.day });
        return r.ok ? done({ before: r.before }) : why(r.refused);
      }
      if (again) return done();
      const gone =
        p.part?.state === "planned"
          ? (await once(trashPlannedVerb, { ids: [entry!], at: now }))?.length
          : await once(trashEntryVerb, { id: entry!, at: now });
      return gone ? done() : no("changed");
    }
    case "repeat": {
      if (act.blockId) {
        // one of this thing's own, never another's by its id
        if (!again && !days.repeats.some((r) => r.blockId === act.blockId && !r.inside))
          return no("gone");
        const r = await changeRepeatOf(db, owner, {
          ...by,
          blockId: act.blockId,
          when: act.when,
        });
        return repeated(r.ok ? { ...r, did: "changed" } : r);
      }
      if (entry) {
        const r = await repeatEntry(db, owner, {
          ...{ ...by, id: entry, when: act.when, amounts: false },
        });
        if (!r.ok) return repeated(r);
        // a new one starts the day after the entry; one there already keeps its own first day
        const next = [1, 2, 3, 4, 5, 6, 7]
          .map((n) => addDays(p.day > today ? p.day : today, n))
          .find((d) => r.days.includes(isoWeekday(d)));
        return repeated({ ...r, first: r.did === "made" ? (next ?? null) : null });
      }
      const r = await putAndRepeat(db, owner, {
        ...{ ...by, key, day: p.day, when: act.when },
      });
      return repeated(r.ok ? { ...r, did: "made" } : r);
    }
    case "stop": {
      if (!again && !days.repeats.some((r) => r.blockId === act.blockId && !r.inside))
        return no("gone");
      const r = await stopRepeatOf(db, owner, { ...by, blockId: act.blockId });
      if (!r.ok) return why(r.refused);
      // put by hand it is no row of the repeat's: it stays, and the toast says so
      const left = await readThingAndDays(db, owner, id, "open", { today, known });
      const { days: near = [], later = null, repeats = [] } = left?.days ?? {};
      const others = new Set(repeats.map((x) => x.blockId));
      const stays = [...near, ...(later ? [later] : [])].find(
        (d) =>
          d.day >= today &&
          d.uses.some(
            (u) =>
              u.status === "planned" &&
              !u.running &&
              !u.inside &&
              !(u.blockId && others.has(u.blockId)),
          ),
      );
      return done({ before: r.before, ...(stays ? { stays: stays.day } : {}) });
    }
  }
}

type Repeats =
  | {
      ok: true;
      did: "made" | "changed";
      days: number[];
      first: string | null;
      before: Change[];
    }
  | { ok: false; refused: string };
