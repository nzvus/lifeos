/**
 * core/verbs/past-of.ts — what the lines eaten before some changes said, to be said still once the
 * changes are undone (`keepUndone`; ADR-0068, W-286). Loaded when it is asked: what reads a food is
 * made of verbs, and those by the door over `writer.ts`.
 */
import type { Undoing } from "../catalog/keep-past";
import type { Change, Writer } from "./writer";

/** What an undo of one read and one write asks and writes for them (`undoing`); null: nothing. */
export async function pastUndoing(w: Writer, changes: Change[]): Promise<Undoing | null> {
  if (!changes.some((c) => c.table === "entry_line_values")) return null;
  return (await import("../catalog/keep-past")).undoing(w, changes);
}

/** What is left to do once the changes are undone; null: nothing. */
export async function pastOf(
  w: Writer,
  changes: Change[],
): Promise<(() => Promise<void>) | null> {
  const of = changes.filter((c) => c.table === "entry_line_values");
  if (!of.length) return null;
  const [{ keepUndone }, { isKept }] = await Promise.all([
    import("../catalog/keep-past"),
    import("../food/kept-line"),
  ]);
  const after = await keepUndone(w, changes);
  const rows = (c: Change) => [...c.before, ...c.after] as Value[];
  const own = new Set(of.flatMap(rows).flatMap((r) => (isKept(r.field) ? [] : r.lineId)));
  // a line that keeps nothing of them, or whose own numbers they wrote, is no past one (`keepUndone`)
  const past = (of.flatMap((c) => c.after) as Value[]).some((r) => !own.has(r.lineId));
  return past ? after : null;
}
type Value = { lineId: string; field: string };
