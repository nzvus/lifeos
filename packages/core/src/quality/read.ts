/**
 * core/quality/read.ts — what E9 (data quality) reads for one kind: its live
 * done entries from `from` to `to`, with the value of one field (or 1 when
 * none is asked: the entry's presence), the local minute and whether it is
 * an estimate. Owned by the owner; one query, the door's rows
 * (`read/rows.ts`, PAT-114). `readQualityKinds`: several kinds of one frame in one request
 * (read-door 5d, «Con quali dati»'s four).
 */
import type { Db } from "../db/db";
import type { QualityEntry } from "../engines/quality";
import { localParts, type IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import { entryRows } from "../read/rows";

export async function readQualityEntries(
  db: Db,
  owner: Owner,
  kind: string,
  field: string | null,
  from: IsoDate,
  to: IsoDate,
  timeZone: string,
): Promise<QualityEntry[]> {
  const { entries: rows } = await entryRows(db, owner, {
    types: [kind],
    frame: { from, to },
    fields: field === null ? [] : [field],
    only: { status: ["done"], top: true },
    columns: ["id", "day", "startAt", "confidence", "values"],
  });
  return qualityEntriesOf(rows, field, timeZone);
}

/** One kind asked of `readQualityKinds`: its type and its field (none: the entry's presence). */
export type QualityAsk = { kind: string; field: string | null };

/**
 * `readQualityEntries` for each ask, in the asks' order, from one request to the door: the
 * types together, the fields' union (each read only for the types that ask a field, `for`),
 * the kind among the columns; each ask's rows filtered back to its kind.
 */
export async function readQualityKinds(
  db: Db,
  owner: Owner,
  asks: readonly QualityAsk[],
  from: IsoDate,
  to: IsoDate,
  timeZone: string,
): Promise<QualityEntry[][]> {
  if (asks.length === 0) return [];
  const valued = asks.flatMap((a) => (a.field === null ? [] : [a.kind]));
  const { entries: rows } = await entryRows(db, owner, {
    types: [...new Set(asks.map((a) => a.kind))],
    frame: { from, to },
    fields: [...new Set(asks.flatMap((a) => (a.field === null ? [] : [a.field])))],
    only: { status: ["done"], top: true },
    columns: ["id", "kind", "day", "startAt", "confidence", "values"],
    ...(valued.length > 0 ? { for: { values: valued } } : {}),
  });
  return asks.map((a) =>
    qualityEntriesOf(
      rows.filter((r) => r.kind === a.kind),
      a.field,
      timeZone,
    ),
  );
}

/** One kind's rows as E9 reads them, in their order (the door's day · start · id). Pure. */
function qualityEntriesOf(
  rows: readonly {
    id: string;
    day: IsoDate;
    startAt: Date | null;
    confidence: string;
    values: Record<string, string>;
  }[],
  field: string | null,
  timeZone: string,
): QualityEntry[] {
  return rows.flatMap((r) => {
    // with a field, only the entries that hold it; with none, its presence (1)
    const value = field === null ? "1" : r.values[field];
    return value === undefined
      ? []
      : [
          {
            id: r.id,
            day: r.day,
            minute: r.startAt ? localParts(r.startAt, timeZone).minute : undefined,
            value: Number(value),
            estimated: Number(r.confidence) < 1,
          },
        ];
  });
}
