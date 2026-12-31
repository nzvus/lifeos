/**
 * core/account/csv.ts — one kind's entries as a table (ADR-0052 C: export only; W-160): all of
 * them, from one day to another, or one thing alone. A row per entry with its fields as columns,
 * a meal a row per food with its nutrients in the amount eaten, a session a row per set
 * (`set-table.ts`). Written as CSV for a spreadsheet (`toCsv`: semicolons and decimal commas, as
 * an Italian one opens them, a BOM so accents read right) or as text to paste (`toText`). Both are
 * pure; `readKindTable` reads the owner's live entries, in one snapshot.
 *
 * The columns follow what other tools write (looked at 31 Dec 2026, in the code of importers that
 * read their files; the makers' own pages name no column or refuse a reader):
 *  - workouts, a row a set. Strong: Date, Workout Name, Exercise Name, Set Order, Weight, Reps,
 *    Distance, Seconds, Notes, Workout Notes, RPE — the one Hevy and most others import, so its
 *    order is ours. Hevy adds start and end and `set_type` (warm-up); FitNotes has no set order.
 *    None has a side, RIR or a load in words: ours stand beside the column they belong to.
 *  - food, a row a food. Cronometer: Day, Time, Group (the meal), Food Name, Amount, Energy, then
 *    the nutrients: the order a meal already had. MyFitnessPal sums by meal: less than we hold.
 *  - weight, a row a weigh-in: the day, then the numbers (Garmin: Date, Weight, BMI, Fat;
 *    Cronometer: Day, Time, Metric, Unit, Amount): a column per field, as it was.
 * The words are Italian, so no other tool reads the file as it is: it is for a spreadsheet and a
 * chatbot; the file that loads back is the whole export (DT-40).
 */
import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/db";
import { catalogItems, entries, entryLines, entryValues } from "../db/schema";
import { localParts, parseDate, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds/registry";
import { lineValues } from "../entries/line-values";
import { ISO_DAY, UUID } from "../shapes";
import { oneMoment } from "./export";
import { readSetRows, SET_HEADER } from "./set-table";

/** What is asked: a kind, from a day to a day (both included, null: no limit), one thing alone. */
export type TableAsk = {
  kind: string;
  from: IsoDate | null;
  to: IsoDate | null;
  /** A catalog item: an exercise or its routine, a food or a saved meal, a route, a book… */
  thing: string | null;
};

const KIND = /^[a-z][a-z0-9_]{0,40}$/;

/** Pure: a day of the calendar («2026-02-30» is written as one and is none). */
const exists = (d: string) => {
  try {
    return parseDate(d as IsoDate) !== null;
  } catch {
    return false;
  }
};

/** Pure: what an address asked, or null when a part of it is not what it says it is. */
export function tableAsk(asked: {
  kind: string | null;
  from?: string | null;
  to?: string | null;
  thing?: string | null;
}): TableAsk | null {
  const { kind } = asked;
  const [from, to, thing] = [asked.from || null, asked.to || null, asked.thing || null];
  const day = (d: string | null) => d === null || (ISO_DAY.test(d) && exists(d));
  if (!kind || !KIND.test(kind) || !day(from) || !day(to)) return null;
  if (from && to && from > to) return null;
  if (thing && !UUID.test(thing)) return null;
  return { kind, from: from as IsoDate | null, to: to as IsoDate | null, thing };
}

export type KindTable = {
  header: string[];
  rows: string[][];
  /** The name of the one thing asked; null for none, or one that is not the owner's. */
  thing: string | null;
};

const cell = (v: string) => (/[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
const decimal = (v: string) => (/^-?\d+(\.\d+)?$/.test(v) ? v.replace(".", ",") : v);

/** Pure: the header and the rows as CSV text (semicolons, decimal commas, a BOM). */
export function toCsv(
  header: readonly string[],
  rows: readonly (readonly string[])[],
): string {
  const line = (r: readonly string[]) => r.map((v) => cell(decimal(v))).join(";");
  return "﻿" + [line(header), ...rows.map(line)].join("\r\n") + "\r\n";
}

/**
 * Pure: the same rows as text to paste for a chatbot: what they are, how many, then a Markdown
 * table with the columns that are empty in every row left out. The numbers as in the sheet.
 */
export function toText(
  title: string,
  header: readonly string[],
  rows: readonly (readonly string[])[],
): string {
  const kept = header.flatMap((_, i) => (rows.some((r) => r[i]) ? [i] : []));
  const one = (v: string) =>
    decimal(v)
      .replace(/\s*[\r\n]+\s*/g, " ")
      .replace(/\|/g, "\\|");
  const line = (r: readonly string[]) =>
    "| " + kept.map((i) => one(r[i]!)).join(" | ") + " |";
  if (rows.length === 0) return title + "\n";
  const rule = "|" + kept.map(() => " --- |").join("");
  return [title, "", line(header), rule, ...rows.map(line)].join("\n") + "\n";
}

const MEAL_NUTRIENTS = [
  "kcal",
  "protein",
  "carbs",
  "sugars",
  "fat",
  "saturatedFat",
  "fibre",
  "salt",
];
const trim = (n: number) => String(Math.round(n * 100) / 100);

/** An instant as «18:05» in the person's zone; "" for none. */
const clockIn = (timeZone: string) => (d: Date | null) => {
  if (!d) return "";
  const m = localParts(d, timeZone).minute;
  const two = (n: number) => String(n).padStart(2, "0");
  return two(Math.floor(m / 60)) + ":" + two(m % 60);
};

/** The owner's live entries of a kind that stand on their own (a session, never its exercise). */
const live = (owner: Owner, kind: string) =>
  and(
    ownedBy(entries, owner),
    eq(entries.kind, kind),
    isNull(entries.deletedAt),
    isNull(entries.parentId),
  );

/** The entries that are of a thing, name it in a field, hold it in a line or in an exercise. */
function ofThing(db: Db, owner: Owner, thing: string): SQL | undefined {
  const child = alias(entries, "child_e");
  return or(
    eq(entries.itemId, thing),
    inArray(
      entries.id,
      db
        .select({ id: entryValues.entryId })
        .from(entryValues)
        .where(and(ownedBy(entryValues, owner), eq(entryValues.refItemId, thing))),
    ),
    inArray(
      entries.id,
      db
        .select({ id: entryLines.entryId })
        .from(entryLines)
        .where(and(ownedBy(entryLines, owner), eq(entryLines.itemId, thing))),
    ),
    inArray(
      entries.id,
      db
        .select({ id: child.parentId })
        .from(child)
        .where(
          and(ownedBy(child, owner), eq(child.itemId, thing), isNull(child.deletedAt)),
        ),
    ),
  );
}

export type KindThing = { id: string; catalog: string; name: string };

/** The things the owner's live entries of a kind are about, by name: what «one alone» offers. */
export function readKindThings(db: Db, owner: Owner, kind: string): Promise<KindThing[]> {
  return oneMoment(db, (tx) => {
    const child = alias(entries, "child_e");
    const mine = () =>
      tx.select({ id: entries.id }).from(entries).where(live(owner, kind));
    return tx
      .select({
        id: catalogItems.id,
        catalog: catalogItems.catalog,
        name: catalogItems.name,
      })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          or(
            inArray(
              catalogItems.id,
              tx
                .select({ id: entries.itemId })
                .from(entries)
                .where(and(live(owner, kind), isNotNull(entries.itemId))),
            ),
            inArray(
              catalogItems.id,
              tx
                .select({ id: entryValues.refItemId })
                .from(entryValues)
                .where(
                  and(
                    ownedBy(entryValues, owner),
                    isNotNull(entryValues.refItemId),
                    inArray(entryValues.entryId, mine()),
                  ),
                ),
            ),
            inArray(
              catalogItems.id,
              tx
                .select({ id: entryLines.itemId })
                .from(entryLines)
                .where(
                  and(
                    ownedBy(entryLines, owner),
                    isNotNull(entryLines.itemId),
                    inArray(entryLines.entryId, mine()),
                  ),
                ),
            ),
            inArray(
              catalogItems.id,
              tx
                .select({ id: child.itemId })
                .from(child)
                .where(
                  and(
                    ownedBy(child, owner),
                    isNull(child.deletedAt),
                    isNotNull(child.itemId),
                    inArray(child.parentId, mine()),
                  ),
                ),
            ),
          ),
        ),
      )
      .orderBy(asc(catalogItems.name), asc(catalogItems.id));
  });
}

/** The owner's live entries asked for as a table, of one moment; times in the person's zone. */
export function readKindTable(
  db: Db,
  owner: Owner,
  { kind, from, to, thing }: TableAsk,
  timeZone: string,
): Promise<KindTable> {
  return oneMoment(db, async (tx) => {
    const es = await tx
      .select({
        id: entries.id,
        itemId: entries.itemId,
        day: entries.day,
        startAt: entries.startAt,
        endAt: entries.endAt,
        status: entries.status,
        note: entries.note,
      })
      .from(entries)
      .where(
        and(
          live(owner, kind),
          from ? gte(entries.day, from) : undefined,
          to ? lte(entries.day, to) : undefined,
          thing ? ofThing(tx, owner, thing) : undefined,
        ),
      )
      .orderBy(asc(entries.day), asc(entries.startAt), asc(entries.createdAt));
    const ids = es.map((e) => e.id);
    const time = clockIn(timeZone);
    const vals = ids.length
      ? await tx
          .select({
            entryId: entryValues.entryId,
            field: entryValues.field,
            num: entryValues.num,
            text: entryValues.text,
            bool: entryValues.bool,
            ref: entryValues.refItemId,
          })
          .from(entryValues)
          .where(and(ownedBy(entryValues, owner), inArray(entryValues.entryId, ids)))
      : [];
    // the names of what the entries are of, and of the thing asked
    const refs = [
      ...new Set(
        [thing, ...es.map((e) => e.itemId), ...vals.map((v) => v.ref)].flatMap((id) =>
          id ? [id] : [],
        ),
      ),
    ];
    const named = refs.length
      ? await tx
          .select({ id: catalogItems.id, name: catalogItems.name })
          .from(catalogItems)
          .where(and(ownedBy(catalogItems, owner), inArray(catalogItems.id, refs)))
      : [];
    const names = new Map(named.map((n) => [n.id, n.name]));
    const nameOf = (id: string | null) => (id ? (names.get(id) ?? "") : "");
    const only = thing ? (names.get(thing) ?? null) : null;
    const byEntry = new Map<string, Record<string, string>>();
    for (const v of vals) {
      const s =
        v.num !== null
          ? String(Number(v.num))
          : (v.text ??
            (v.bool !== null ? (v.bool ? "sì" : "no") : v.ref ? nameOf(v.ref) : null));
      if (s !== null)
        byEntry.set(v.entryId, { ...byEntry.get(v.entryId), [v.field]: String(s) });
    }
    const fields = [...new Set(vals.map((v) => v.field))].sort();
    const base = (e: (typeof es)[number]) => [
      e.day,
      time(e.startAt),
      time(e.endAt),
      e.status,
    ];
    const parts = kindRegistry().all.find((k) => k.key === kind)?.composite;
    // a type made of another's entries: a session's exercises, each with its sets
    if (parts && "children" in parts) {
      // its name when no routine has one; said once, in the session's column
      const own = fields.filter((f) => f !== "label");
      const sets = await readSetRows(tx, owner, es, thing, timeZone);
      return {
        header: ["giorno", "inizio", "fine", "stato", "session"].concat(
          SET_HEADER,
          own,
          "nota",
        ),
        rows: es.flatMap((e) =>
          sets
            .get(e.id)!
            .map((set) => [
              ...base(e),
              nameOf(e.itemId) || (byEntry.get(e.id)?.["label"] ?? ""),
              ...set,
              ...own.map((f) => byEntry.get(e.id)?.[f] ?? ""),
              e.note,
            ]),
        ),
        thing: only,
      };
    }
    if (kind !== "meal") {
      const of = es.some((e) => e.itemId) ? ["nome"] : [];
      return {
        thing: only,
        header: ["giorno", "inizio", "fine", "stato", ...of, ...fields, "nota"],
        rows: es.map((e) => [
          ...base(e),
          ...of.map(() => nameOf(e.itemId)),
          ...fields.map((f) => byEntry.get(e.id)?.[f] ?? ""),
          e.note,
        ]),
      };
    }
    // A meal: a row per food, its nutrients in the amount eaten (servings applied).
    const lines = ids.length
      ? await tx
          .select({
            id: entryLines.id,
            entryId: entryLines.entryId,
            itemId: entryLines.itemId,
            name: entryLines.name,
            quantity: entryLines.quantity,
            unit: entryLines.unit,
          })
          .from(entryLines)
          .where(and(ownedBy(entryLines, owner), inArray(entryLines.entryId, ids)))
          .orderBy(asc(entryLines.position))
      : [];
    const lv = await lineValues(
      tx,
      owner,
      lines.map((l) => l.id),
      MEAL_NUTRIENTS,
    );
    const per = new Map<string, Record<string, number>>();
    for (const v of lv)
      per.set(v.lineId, { ...per.get(v.lineId), [v.field]: Number(v.num) });
    const rows: string[][] = [];
    for (const e of es) {
      const own = byEntry.get(e.id) ?? {};
      const times = Number(own["servings"] ?? "1") || 1;
      // one food alone: its own lines; a saved meal alone: all of them
      const all = !thing || e.itemId === thing;
      for (const l of lines.filter(
        (x) => x.entryId === e.id && (all || x.itemId === thing),
      )) {
        const q = Number(l.quantity) * times;
        rows.push([
          ...base(e),
          own["role"] ?? "",
          l.name,
          trim(q),
          l.unit,
          ...MEAL_NUTRIENTS.map((f) => {
            const v = per.get(l.id)?.[f];
            return v === undefined ? "" : trim((v * q) / 100);
          }),
          e.note,
        ]);
      }
    }
    return {
      header: [
        "giorno",
        "inizio",
        "fine",
        "stato",
        "pasto",
        "cibo",
        "quantità",
        "unità",
        ...MEAL_NUTRIENTS,
        "nota",
      ],
      rows,
      thing: only,
    };
  });
}
