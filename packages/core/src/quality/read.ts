/**
 * core/quality/read.ts — what E9 (data quality) reads for one kind: its live
 * done entries from `from` to `to`, with the value of one field (or 1 when
 * none is asked: the entry's presence), the local minute and whether it is
 * an estimate. Owned by the owner; one query, the door's rows
 * (`read/rows.ts`, PAT-114). `readQualityKinds`: several kinds of one frame in one request
 * (read-door 5d, «Con quali dati»'s four).
 */
import { SEAL } from "../band/said";
import { countsRead } from "../band/which";
import type { Db } from "../db/db";
import type { QualityEntry } from "../engines/quality";
import { localParts, type IsoDate } from "../engines/time";
import { totalByDay } from "../engines/signals";
import type { Owner } from "../identity/owner";
import { byDevice } from "../kinds/types";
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
    ...(byDevice(kind) ? { plain: [SEAL] } : {}),
    only: { status: ["done"], top: true },
    columns: [
      "id",
      "day",
      "startAt",
      "confidence",
      "values",
      ...(byDevice(kind) ? (["plain"] as const) : []),
    ],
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
  const devices = asks.map((a) => a.kind).filter(byDevice);
  const { entries: rows } = await entryRows(db, owner, {
    types: [...new Set(asks.map((a) => a.kind))],
    frame: { from, to },
    fields: [...new Set(asks.flatMap((a) => (a.field === null ? [] : [a.field])))],
    ...(devices.length > 0 ? { plain: [SEAL] } : {}),
    only: { status: ["done"], top: true },
    columns: [
      "id",
      "kind",
      "day",
      "startAt",
      "confidence",
      "values",
      ...(devices.length > 0 ? (["plain"] as const) : []),
    ],
    for: {
      ...(valued.length > 0 ? { values: valued } : {}),
      ...(devices.length > 0 ? { plain: devices } : {}),
    },
  });
  return asks.map((a) =>
    qualityEntriesOf(
      rows.filter((r) => r.kind === a.kind),
      a.field,
      timeZone,
    ),
  );
}

type QualityRow = {
  id: string;
  day: IsoDate;
  startAt: Date | null;
  confidence: string;
  values: Record<string, string>;
  plain?: Record<string, string | boolean>;
};
const bandOf = (r: QualityRow) =>
  typeof r.plain?.[SEAL] === "string" ? r.plain[SEAL] : undefined;

/**
 * A day the band wrote is one entry (`band/which.ts`): its count as the day reads it, on the
 * band's row; a night both typed and the band's, the typed one. Other days as they are.
 */
function onceADay(rows: readonly QualityRow[], field: string | null) {
  const band = new Map(rows.flatMap((r) => (bandOf(r) ? [[r.day, r]] : [])));
  if (band.size === 0) return rows;
  if (field === null) {
    const typed = new Set(rows.flatMap((r) => (bandOf(r) ? [] : [r.day])));
    return rows.filter((r) => !bandOf(r) || !typed.has(r.day));
  }
  const counts = countsRead(
    rows.flatMap((r) =>
      band.has(r.day) && r.values[field] !== undefined
        ? [
            {
              day: r.day,
              n: Number(r.values[field]),
              at: r.startAt?.getTime() ?? null,
              band: bandOf(r),
            },
          ]
        : [],
    ),
  );
  const total = new Map(totalByDay(counts).map((c) => [c.day, c.n]));
  return rows.flatMap((r) => {
    if (!band.has(r.day)) return [r];
    const n = total.get(r.day);
    return band.get(r.day) === r && n !== undefined
      ? [{ ...r, values: { ...r.values, [field]: String(n) } }]
      : [];
  });
}

/** One kind's rows as E9 reads them, in their order (the door's day · start · id). Pure. */
function qualityEntriesOf(
  all: readonly QualityRow[],
  field: string | null,
  timeZone: string,
): QualityEntry[] {
  const rows = onceADay(all, field);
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
