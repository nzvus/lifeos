/**
 * core/sync/one-a-day.ts — one entry a day is a repeat's (PL-40, `entries_user_day_block_uq`; DT-66,
 * ADR-0070, Q-647 (a)): two sides may each have written one before they met, a day taken out on
 * both («Ripeti», PL-44), or taken out here where the server had just filled it. Which keeps the
 * place (`oneEach`), and whether one there is only what the repeat wrote, that nobody touched
 * (`onlyFilled`). Pure; `rebase.ts` reads the rows and writes them.
 */
import type { Change } from "../verbs/writer";

type Row = Record<string, unknown>;
/** An entry as it is there (null: not there) and as this merge leaves it. */
type Net = { was: Row | null; left: Row | null };

const placeOn = (r: Row | null, block = r?.["blockId"]) =>
  r && block ? [r["day"], block].join() : null;

/** A repeat's own row, made here: the day taken out, or its hour. One put by hand that took the
 * repeat's name as it went is not: there the repeat's row stays (PL-44). */
const madeHere = (n: Net) => !n.was && n.left?.["source"] === "template";

/**
 * `there`: the entries there that a repeat of `nets` names; `nets`: the entries this merge writes,
 * by id. The one there keeps its day; one `filled` gives it to what this device did to that day, and
 * goes (answered). Any other that comes to a day held is no repeat's, or its own of before.
 */
export function oneEach(
  there: Row[],
  nets: ReadonlyMap<string, Net>,
  filled: (r: Row) => boolean,
): Row[] {
  const holds = new Map<string, Row>();
  for (const r of there) {
    const n = nets.get(String(r["id"]));
    const at = placeOn(r)!;
    if (!n || placeOn(n.left) === at) holds.set(at, r);
  }
  const goes: Row[] = [];
  for (const [id, n] of nets) {
    const at = placeOn(n.left);
    if (!at) continue;
    const other = holds.get(at);
    if (other?.["id"] === id) continue;
    if (other && !(madeHere(n) && !nets.has(String(other["id"])) && filled(other))) {
      const own = placeOn(n.left, n.was?.["blockId"]);
      const free = own && !holds.has(own);
      n.left = { ...n.left!, blockId: free ? n.was!["blockId"] : null };
      if (free) holds.set(own, n.left);
      continue;
    }
    if (other) goes.push(other);
    holds.set(at, n.left!);
  }
  return goes;
}

/**
 * Whether an entry is as its repeat wrote it there: planned, all its rows made in one of the others'
 * changes and none changed since. It holds nothing the user wrote, and is written again when due.
 * `of`: what a row is part of.
 */
export function onlyFilled(
  e: Row,
  list: Change[][],
  of: (table: string, r: Row) => ReadonlySet<string>,
): boolean {
  if (e["source"] !== "template" || e["status"] !== "planned" || e["deletedAt"])
    return false;
  const its = (table: string) => (r: Row) => of(table, r).has(String(e["id"]));
  const on = list.filter((rows) =>
    rows.some((c) => [...c.before, ...c.after].some(its(c.table))),
  );
  return on.length === 1 && !on[0]!.some((c) => c.before.some(its(c.table)));
}
