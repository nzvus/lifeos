/**
 * core/sync/repeats.ts — two repeats of one name, made on two sides before they met («Ripeti»,
 * PL-44; DT-66, ADR-0070, Q-647 (a)): whether they are one (`sameRepeat`: the same thing at the
 * same hour or part, as on one database, `repeatsOf`), the days it then has (`daysOfBoth`), and
 * the name of one that stays beside the other (`numbered`, `titled`, as `freeName` makes it).
 * Pure; `rebase.ts` reads the rows and writes them.
 */
import { NAME_MAX } from "../catalog/family";
import { typeOfItem } from "../kinds";
import { parseRecurrence } from "../kinds/recurrence";
import { FROM, OF, PART, TITLE } from "../plans/blocks";
import { namesIn, recurrenceOn, WEEKDAYS } from "../plans/repeat";
import { keptLines, type RepeatPart } from "../plans/repeat-lines";

type Row = Record<string, unknown>;
/** A blocco as a repeat: its row, its values by field, what it holds. */
export type Repeat = { item: Row; values: Map<string, Row>; parts: Row[] };

/** Whether a thing of the catalog comes back: its type says how often. */
export const comesBack = (r: Row | null) =>
  !!typeOfItem(String(r?.["catalog"]))?.fields.some((f) => f.type === "recurrence");

const said = ({ values }: Repeat, field: string) => {
  const r = values.get(field);
  return (r?.["text"] ?? r?.["refItemId"] ?? null) as string | null;
};
/** Its weekdays; null: it comes back another way (a ciclo's, so many times a week). */
const daysOf = (r: Repeat) => {
  const how = parseRecurrence(said(r, "recurrence"));
  return how?.type === "daily" ? WEEKDAYS : how?.type === "weekdays" ? how.days : null;
};
/** The foods it repeats, or its routine, whatever their order and amounts; empty: none. */
const holds = (r: Repeat) => {
  const loose = JSON.parse(said(r, "defaults") ?? "{}") as Row;
  const lines = keptLines(r.parts as RepeatPart[], loose) ?? [];
  return lines.map((l) => l.itemId ?? l.name).sort();
};
/** Where it stands in the day: its hour, its part, what it hangs on. */
const PLACE = ["when", "at", PART, "anchor", "offsetMin"];

/**
 * Whether this device's repeat and the one there are one. `one`: one entry was repeated on both,
 * so whatever its foods were on each; else the same saved pasto, foods or kind (`covers`). One
 * stopped there and going on here is not: it stays stopped, this device's goes on beside it.
 */
export function sameRepeat(mine: Repeat, its: Repeat, one: boolean): boolean {
  if (its.item["archivedAt"] && !mine.item["archivedAt"]) return false;
  if (!daysOf(mine) || !daysOf(its)) return false;
  if (PLACE.some((f) => said(mine, f) !== said(its, f))) return false;
  if (one) return true;
  if (said(mine, "kind") !== said(its, "kind")) return false;
  const [of, foods] = [said(mine, OF), holds(mine)];
  // a kind alone (W-283): it holds nothing, and «Ripeti» wrote both
  const alone = (r: Repeat) => !r.parts.length && !holds(r).length && !!said(r, FROM);
  if (said(mine, "kind") !== null && alone(mine) && alone(its)) return true;
  return (
    (of !== null && of === said(its, OF)) ||
    (foods.length > 0 && foods.join("\n") === holds(its).join("\n"))
  );
}

/** The values of the one there that change, as they were and as they are left: the days of both,
 * from the first day of either. One stopped here adds none. */
export function daysOfBoth(mine: Repeat, its: Repeat): [was: Row, left: Row][] {
  if (mine.item["archivedAt"]) return [];
  const [own, days] = [daysOf(mine)!, daysOf(its)!];
  const both = WEEKDAYS.filter((d) => own.includes(d) || days.includes(d));
  const [from, first] = [said(mine, FROM), said(its, FROM)];
  const set = (field: string, text: string): [Row, Row] => {
    const was = its.values.get(field)!;
    return [was, { ...was, text }];
  };
  return [
    ...(both.length > days.length ? [set("recurrence", recurrenceOn(both))] : []),
    ...(from && first && from < first ? [set(FROM, from)] : []),
  ];
}

/** Its thing's name with this number after it; the first has none. */
export function numbered(r: Repeat, n: number): string {
  const name = String(r.item["name"]);
  const stem = said(r, TITLE) === null ? name : name.replace(/ \d+$/, "");
  const end = n === 1 ? "" : ` ${n}`;
  return namesIn(stem.split(", "), NAME_MAX - end.length) + end;
}

/** The row that says the thing's own name, for one numbered now; none: it has it. */
export const titled = (r: Repeat): Row[] =>
  said(r, TITLE) === null
    ? [
        {
          ...r.values.get("recurrence")!,
          field: TITLE,
          text: String(r.item["name"]),
        },
      ]
    : [];

/**
 * The repeat whose place on its day an entry of this device takes: its twin there, or one named
 * here on a row both had, as it was repeated or taken out (`plans/stands-for.ts`). None: undefined.
 */
export function dayHeldBy(
  { table, was, left }: { table: string; was: Row | null; left: Row | null },
  twin: ReadonlyMap<string, string>,
): string | undefined {
  const id = table === "entries" ? left?.["blockId"] : null;
  if (typeof id !== "string") return undefined;
  return twin.get(id) ?? (was && was["blockId"] !== id ? id : undefined);
}
