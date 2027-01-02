/**
 * core/account/set-table.ts — the sessions' part of the table (W-160, DT-40): a row a set as it is
 * stored, nothing joined or worked out. A set done a side at a time is two rows with one number
 * (TR-13). An exercise with no set, and a session with no exercise, keep a row of their own, so
 * no session asked for is missing. Read inside the caller's snapshot.
 */
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogItems, entries, entryValues, trainingSets } from "../db/schema";
import { localParts } from "../engines/time";
import { isPair } from "../engines/training/sides";
import { ownedBy, type Owner } from "../identity/owner";
import { placed } from "../training/history";

/** An instant as «18:05» in the person's zone, or «18:05:09» with its seconds; "" for none. */
export const clockIn =
  (timeZone: string, seconds = false) =>
  (d: Date | null) => {
    if (!d) return "";
    const { minute } = localParts(d, timeZone);
    return [Math.floor(minute / 60), minute % 60, ...(seconds ? [d.getUTCSeconds()] : [])]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  };

/** The columns between the session's name and its own fields, in Strong's order (`csv.ts`), by
 * their key: the screen's words are the shell's (`features/account/export-words.ts`). */
export const SET_HEADER = [
  "exercise",
  "set",
  "warmup",
  "side",
  "loadKg",
  // as it was written («2×14», «stack 7»), beside the total in kg
  "loadText",
  "loadEntry",
  "loadApprox",
  "reps",
  "rir",
  "durationS",
  "distanceM",
  "speedKmh",
  "inclinePct",
  "startedAt",
  "endedAt",
  "done",
  "exerciseStatus",
  "exerciseNote",
];

type SetRow = typeof trainingSets.$inferSelect;
const num = (n: string | number | null) => (n === null ? "" : String(Number(n)));
const yes = (b: boolean) => (b ? "sì" : "no");

/** By session, its rows under `SET_HEADER`, in the order done; `thing`: that exercise alone,
 * unless it is the session's own routine. */
export async function readSetRows(
  db: Db,
  owner: Owner,
  sessions: readonly { id: string; itemId: string | null }[],
  thing: string | null,
  timeZone: string,
): Promise<Map<string, string[][]>> {
  const ids = sessions.map((e) => e.id);
  const kids = ids.length
    ? await db
        .select({
          id: entries.id,
          parentId: entries.parentId,
          itemId: entries.itemId,
          createdAt: entries.createdAt,
          status: entries.status,
          note: entries.note,
          name: catalogItems.name,
          position: entryValues.num,
        })
        .from(entries)
        .leftJoin(
          catalogItems,
          and(eq(catalogItems.id, entries.itemId), ownedBy(catalogItems, owner)),
        )
        .leftJoin(
          entryValues,
          and(
            eq(entryValues.entryId, entries.id),
            ownedBy(entryValues, owner),
            eq(entryValues.field, "position"),
          ),
        )
        .where(
          and(
            ownedBy(entries, owner),
            eq(entries.kind, "session_exercise"),
            isNull(entries.deletedAt),
            inArray(entries.parentId, ids),
          ),
        )
    : [];
  const sets = kids.length
    ? await db
        .select()
        .from(trainingSets)
        .where(
          and(
            ownedBy(trainingSets, owner),
            inArray(
              trainingSets.entryId,
              kids.map((k) => k.id),
            ),
          ),
        )
        .orderBy(asc(trainingSets.position))
    : [];
  const setsOf = new Map(kids.map((k) => [k.id, [] as SetRow[]]));
  for (const x of sets) setsOf.get(x.entryId)!.push(x);
  const kidsOf = new Map(ids.map((id) => [id, [] as typeof kids]));
  for (const k of kids) kidsOf.get(k.parentId!)!.push(k);
  /** With its seconds: a rest is told from one set's end to the next one's start. */
  const time = clockIn(timeZone, true);
  const cells = (s: SetRow, n: number) => [
    String(n),
    yes(s.warmup),
    s.side ?? "",
    num(s.loadKg),
    s.loadText ?? "",
    s.loadKg === null ? "" : s.loadEntry,
    s.loadApprox ? "sì" : "",
    num(s.reps),
    num(s.rir),
    num(s.durationS),
    num(s.distanceM),
    num(s.speedKmh),
    num(s.inclinePct),
    time(s.startedAt),
    time(s.endedAt),
    yes(s.done),
  ];
  const none = SET_HEADER.slice(1, -2).map(() => "");
  return new Map(
    sessions.map((e) => {
      const all = !thing || e.itemId === thing;
      const mine = placed(kidsOf.get(e.id)!, (k) =>
        k.position === null ? undefined : Number(k.position),
      )
        .sort((a, b) => a.position - b.position)
        .filter((k) => all || k.itemId === thing);
      const rows = mine.flatMap((k) => {
        const own = setsOf.get(k.id)!;
        let n = 0;
        return (own.length ? own : [null]).map((s, i) => {
          if (s && !(i > 0 && isPair(own[i - 1]!, s))) n++;
          return [k.name ?? "", ...(s ? cells(s, n) : none), k.status, k.note];
        });
      });
      return [e.id, rows.length ? rows : [SET_HEADER.map(() => "")]];
    }),
  );
}
