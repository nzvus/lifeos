/**
 * core/band/write.ts — the verb `putBand` (W-233, BD-44; PAT-24): the band's facts into the
 * user's rows. The phone's run calls it (`features/band`), behind its switch. It believes no fact:
 * each is checked as the reader makes it (`read.ts`) — its type, its bounds, its day by the user's
 * own clock, its id made again from the user's own — and one that does not hold refuses them all,
 * before a row is written. Then the stored rows of those days, `planBand`, one transaction, the door's; the list
 * of changes takes them to every device as any write (DT-66). Not in `index.ts`: the reader goes
 * where no database does.
 */
import { and, eq, gte, inArray, lte, or } from "drizzle-orm";
import * as z from "zod";
import { readClock } from "../day/read";
import { entries, entryValues } from "../db/schema";
import { addDays, logicalDay, type DayClock } from "../engines/time";
import { ownedBy } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { planBand, rowsOfFact, type StoredEntry } from "./plan";
import {
  BAND_DAYS_BACK,
  BAND_FACTS_MAX,
  BAND_FIELDS,
  dayEnds,
  idOf,
  inBounds,
  NIGHT_MAX_H,
  nightDay,
  type Fact,
} from "./read";
import {
  binnedByPlan,
  DEVICE,
  hoursSchema,
  nightSchema,
  SEAL,
  sealJoined,
  vitalsSchema,
} from "./said";

/** How far the band's clock may run ahead of this one. */
const AHEAD_MS = 5 * 60_000;

const time = z.coerce.date();
export const factSchema = z.strictObject({
  id: z.uuid(),
  band: z.string().min(1).max(100),
  kind: z.enum(["steps", "sleep", "vitals"]),
  day: isoDay,
  startAt: time.nullable(),
  endAt: time.nullable(),
  values: z.record(z.string(), z.number()),
  more: z.union([hoursSchema, nightSchema, vitalsSchema]),
  whole: z.boolean(),
});

/** The text each type's row holds. */
const SAYS = { steps: hoursSchema, sleep: nightSchema, vitals: vitalsSchema } as const;

export type Refused = "id" | "values" | "day" | "twice";
export type Put =
  | {
      ok: true;
      added: number;
      changed: number;
      same: number;
      left: number;
      binned: number;
      /** Facts a binned row would take once restored: not taken, to be sent again. */
      behind: string[];
    }
  | { ok: false; refused: Refused; id: string };

/**
 * Why a fact is not one the reader makes for this owner; null when it is. `back`: the days it may
 * lie behind; no end for the past the user has written once by hand (`scripts/band/past.ts`).
 */
export function refusedFact(
  owner: string,
  f: Fact,
  clock: DayClock,
  now: Date,
  back = BAND_DAYS_BACK,
): Refused | null {
  if (f.id !== idOf(owner, f)) return "id";
  const given = Object.entries(f.values);
  if (!given.every(([k, n]) => inBounds(f.kind, k, n))) return "values";
  if (f.day < addDays(logicalDay(now, clock), -back)) return "day";
  const soon = now.getTime() + AHEAD_MS;
  if (!SAYS[f.kind].safeParse(f.more).success) return "values";
  if ("minutes" in f.more) {
    if (!f.startAt || !f.endAt) return "day";
    const length = f.endAt.getTime() - f.startAt.getTime();
    const night = length > 0 && length <= NIGHT_MAX_H * 3_600_000;
    return night && f.endAt.getTime() <= soon && f.day === nightDay(f.endAt, clock)
      ? null
      : "day";
  }
  if (given.length === 0) return "values";
  if (f.startAt || f.endAt || f.more.to * 1000 > soon) return "day";
  if (!("hours" in f.more)) return null;
  const { from, to, hours, lost } = f.more;
  const [start, end] = dayEnds(f.day, clock);
  if (from !== start || to < from || to > end || f.whole !== (to === end)) return "day";
  if (hours.length !== Math.ceil((to - from) / 3600)) return "day";
  if (lost && lost.from > lost.to) return "day";
  // totals = parts
  const sum = hours.reduce<number>((a, n) => a + (n ?? 0), 0) + (lost?.steps ?? 0);
  return sum === f.values["steps"] ? null : "values";
}

export const putBandVerb = defineVerb({
  name: "putBand",
  input: z.object({ facts: z.array(factSchema).max(BAND_FACTS_MAX), now: time }),
  write: async (w, { facts, now }): Promise<Put> => {
    const { clock } = await readClock(w.db, w.owner);
    const ids = new Set<string>();
    for (const f of facts) {
      const why = ids.has(f.id) ? "twice" : refusedFact(w.owner.id, f, clock, now);
      if (why) return { ok: false, refused: why, id: f.id };
      ids.add(f.id);
    }
    if (facts.length === 0)
      return { ok: true, added: 0, changed: 0, same: 0, left: 0, binned: 0, behind: [] };
    const stored = await storedOf(w, facts);
    const plan = planBand(facts, stored);

    const added = plan.add.map((f) => rowsOfFact(f));
    await w.add(
      entries,
      added.map((r) => r.entry),
    );
    // a changed row keeps what the user said on it: only what the band says is written again
    const changed = plan.change.map(({ id, fact, bed }) => rowsOfFact(fact, id, bed));
    const was = new Map(stored.map((s) => [s.id, s]));
    for (const { entry: e } of changed) {
      const s = was.get(e.id)!;
      const moved =
        s.day !== e.day ||
        s.startAt?.getTime() !== e.startAt?.getTime() ||
        s.endAt?.getTime() !== e.endAt?.getTime();
      if (moved)
        await w.change(entries, eq(entries.id, e.id), {
          day: e.day,
          startAt: e.startAt,
          endAt: e.endAt,
        });
    }
    if (changed.length)
      await w.drop(
        entryValues,
        and(
          inArray(
            entryValues.entryId,
            changed.map((r) => r.entry.id),
          ),
          inArray(entryValues.field, SAID_FIELDS),
        )!,
      );
    await w.add(
      entryValues,
      [...added, ...changed].flatMap((r) => r.values),
    );
    if (plan.carry.length) {
      const said = await w.db
        .select()
        .from(entryValues)
        .where(
          and(
            ownedBy(entryValues, w.owner),
            inArray(
              entryValues.entryId,
              plan.carry.map((c) => c.from),
            ),
          ),
        );
      await w.add(
        entryValues,
        plan.carry.flatMap(({ from, to, fields }) =>
          said
            .filter((v) => v.entryId === from && fields.includes(v.field))
            .map(({ field, num, text, bool }) => ({
              entryId: to,
              field,
              num,
              text,
              bool,
            })),
        ),
      );
    }
    if (plan.bin.length)
      await w.change(entries, inArray(entries.id, plan.bin), { deletedAt: now });
    for (const id of plan.bin)
      await w.change(
        entryValues,
        and(eq(entryValues.entryId, id), eq(entryValues.field, SEAL))!,
        { text: sealJoined(was.get(id)!.seal!, now) },
      );
    return {
      ok: true,
      added: added.length,
      changed: changed.length,
      same: plan.same.length,
      left: plan.left.length,
      binned: plan.bin.length,
      behind: plan.left.flatMap((l) => (l.behind ? [l.behind] : [])),
    };
  },
});

/** The values the band says, of every type of its. */
const SAID_FIELDS: readonly string[] = [SEAL, ...Object.values(BAND_FIELDS).flat()];

/** The owner's rows the facts may be about: their ids, and the band's of those days, the bin's too. */
async function storedOf(w: Writer, facts: readonly Fact[]): Promise<StoredEntry[]> {
  const days = facts.map((f) => f.day).sort();
  const rows = await w.db
    .select({
      id: entries.id,
      kind: entries.kind,
      source: entries.source,
      day: entries.day,
      startAt: entries.startAt,
      endAt: entries.endAt,
      deletedAt: entries.deletedAt,
      note: entries.note,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, w.owner),
        or(
          inArray(
            entries.id,
            facts.map((f) => f.id),
          ),
          and(
            eq(entries.source, DEVICE),
            inArray(entries.kind, [...new Set(facts.map((f) => f.kind))]),
            gte(entries.day, addDays(days[0]!, -1)),
            lte(entries.day, addDays(days.at(-1)!, 1)),
          ),
        ),
      ),
    )
    .for("update");
  const values = rows.length
    ? await w.db
        .select()
        .from(entryValues)
        .where(
          and(
            ownedBy(entryValues, w.owner),
            inArray(
              entryValues.entryId,
              rows.map((r) => r.id),
            ),
          ),
        )
    : [];
  return rows.map(({ deletedAt, note, ...r }) => {
    const all = values.filter((v) => v.entryId === r.id);
    const own = all.filter((v) => SAID_FIELDS.includes(v.field));
    const seal = own.find((v) => v.field === SEAL)?.text ?? null;
    return {
      ...r,
      deleted: deletedAt !== null,
      joined: binnedByPlan(seal, deletedAt),
      noted: note !== "",
      theirs: all.flatMap((v) => (SAID_FIELDS.includes(v.field) ? [] : [v.field])),
      values: Object.fromEntries(
        own.flatMap((v) => (v.num === null ? [] : [[v.field, Number(v.num)]])),
      ),
      seal,
    };
  });
}
