/**
 * core/quality/read.ts — what E9 (data quality) reads for one kind: its live
 * done entries from `from` to `to`, with the value of one field (or 1 when
 * none is asked: the entry's presence), the local minute and whether it is
 * an estimate. Owned by the owner; one query, the door's rows
 * (`read/rows.ts`, PAT-114).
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
