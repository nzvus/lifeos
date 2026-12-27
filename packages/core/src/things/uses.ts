/**
 * core/things/uses.ts — when he logged each thing (PAT-42 «Adesso», Q-264 (a)): one read of the
 * done entries of a window and the items of their lines, each entry given to the thing it was
 * logged from. Which thing is read from the registry, never from a type's name (MOD-02): an entry
 * of a saved item (a meal saved, a routine, a route) is that item's; an entry made of lines
 * (a meal, an intake) with no item of its own is its one line's food, and an entry of several
 * lines is no single thing's; an entry of any other top kind is its kind's (water, weight, steps).
 * An entry of a kind logged by itself carries its main number (what one tap logs again, `logThing`:
 * water's ml, the weight's kg), joined in the same read; a running count (steps) and a span do not.
 * Narrow columns only (Neon bills the bytes).
 */
import {
  and,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  sql,
  type SQL,
} from "drizzle-orm";
import { DEVICE } from "../band/said";
import type { Db } from "../db/db";
import { entries, entryLines, entryValues } from "../db/schema";
import { clockMin } from "../engines/planning";
import type { DayClock, IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { dayMinute } from "../day/timeline";
import { kindRegistry, type Kind, type KindRegistry } from "../kinds";
import { mainField, repeated } from "../kinds/traits";
import { newestFirst } from "./log";
import { itemKey, kindKey, type Use } from "./things";

/** An entry made of lines (a meal, an intake), as the registry declares it. */
const hasLines = (k: {
  composite?: { lines: string } | { children: string } | undefined;
}) => !!k.composite && "lines" in k.composite;

/** The number one tap logs again for a kind logged by itself (`logKind`'s rule), or none. */
export function tapField(k: Kind): string | null {
  if (k.composite || k.child || k.shape === "interval") return null;
  const main = mainField(k);
  const taps = main !== null && repeated(k).includes(main);
  return taps && !k.fields.some((f) => f.key === main && f.running) ? main : null;
}

/** `CASE kind WHEN 'water' THEN 'ml' … END`: each entry's main field, one join row at most. */
function mainOf(kinds: KindRegistry): SQL | null {
  const whens = kinds.all.flatMap((k) => {
    const f = tapField(k);
    return f ? [sql` when ${k.key} then ${f}`] : [];
  });
  return whens.length === 0
    ? null
    : sql`case ${entries.kind}${sql.join(whens, sql``)} end`;
}

/** His uses in the window, newest first. */
export async function readUses(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  clock: DayClock,
  kinds: KindRegistry = kindRegistry(),
): Promise<Use[]> {
  const main = mainOf(kinds);
  const entryRows = await db
    .select({
      id: entries.id,
      kind: entries.kind,
      itemId: entries.itemId,
      day: entries.day,
      startAt: entries.startAt,
      num: entryValues.num,
    })
    .from(entries)
    .leftJoin(
      entryValues,
      and(
        eq(entryValues.entryId, entries.id),
        ownedBy(entryValues, owner),
        main ? eq(entryValues.field, main) : sql`false`,
      ),
    )
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        isNotNull(entries.startAt),
        // what a device counted by itself is no use of the user's (W-233)
        ne(entries.source, DEVICE),
        isNull(entries.parentId),
        gte(entries.day, from),
        lte(entries.day, to),
      ),
    )
    // the order the tap takes its last by, so `lastNumbers` says what it logs (W-257)
    .orderBy(...newestFirst());
  const ofLines = entryRows.filter(
    (v) => !v.itemId && kinds.has(v.kind) && hasLines(kinds.get(v.kind)),
  );
  const lines =
    ofLines.length === 0
      ? []
      : await db
          .select({ entryId: entryLines.entryId, itemId: entryLines.itemId })
          .from(entryLines)
          .where(
            and(
              ownedBy(entryLines, owner),
              inArray(
                entryLines.entryId,
                ofLines.map((v) => v.id),
              ),
            ),
          );
  const linesByItem = new Map<string, (string | null)[]>();
  for (const l of lines)
    linesByItem.set(l.entryId, [...(linesByItem.get(l.entryId) ?? []), l.itemId]);
  const out: Use[] = [];
  for (const v of entryRows) {
    const at = { day: v.day, minute: clockMin(dayMinute(v.startAt!, v.day, clock)) };
    if (v.itemId) {
      out.push({ key: itemKey(v.itemId), ...at });
      continue;
    }
    if (!kinds.has(v.kind)) continue;
    const k = kinds.get(v.kind);
    if (k.child) continue;
    if (hasLines(k)) {
      const r = linesByItem.get(v.id) ?? [];
      if (r.length === 1 && r[0]) out.push({ key: itemKey(r[0]), ...at });
      continue;
    }
    if (k.composite) continue;
    out.push({
      key: kindKey(v.kind),
      ...at,
      ...(v.num !== null ? { value: Number(v.num) } : {}),
    });
  }
  return out;
}
