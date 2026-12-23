/**
 * The trial's list of openings and its verdict (W-233): does Chrome open again, without asking, a
 * file chosen once? 3 openings over 2 days. Pure; a trial, deleted after.
 *
 * What counts as an opening: the page loaded anew, an hour or more after the last one listed. A
 * reload, or the page brought back from the background, proves nothing: Chrome keeps the
 * permission as long as the page lives, whatever it does after. An hour is also the export's
 * interval, so the content can be new. What goes wrong is listed whenever it comes.
 */
export type Outcome =
  /** The file chosen by hand: the first opening. */
  | "chosen"
  /** Opened by the page alone. */
  | "silent"
  /** Chrome wanted a new yes. */
  | "asked"
  /** Chrome had the permission, the file could not be opened (moved, blocked). */
  | "failed"
  /** Opened, but not whole (Gadgetbridge was writing it). */
  | "cut";

export type Opening = {
  /** When, ms. */
  at: number;
  /** The page load it belongs to (`performance.timeOrigin`): one load, one opening. */
  load: number;
  outcome: Outcome;
  /** Open, read and check, ms; null when it was not read. */
  ms: number | null;
  /** The content's mark (`checkSqlite`), only to say «new» at the next opening. */
  mark: string | null;
  /** New since the opening before; null when there is nothing to compare. */
  fresh: boolean | null;
  /** In the installed app, not a Chrome tab: Chrome keeps the permission differently. */
  app: boolean;
};

export const APART_MS = 60 * 60 * 1000;
export const NEEDED = 3;
export const SLOW_MS = 1000;

/** Whether `mark` differs from the last opening's that read the file (`load`'s own aside). */
export function isFresh(list: readonly Opening[], load: number | null, mark: string) {
  const last = list.findLast((o) => o.load !== load && o.mark !== null);
  return last ? last.mark !== mark : null;
}

/** The list with this opening in it, or as it was when it does not count. `kept`: the page never
 * left, only came back in view. */
export function withOpening(
  list: readonly Opening[],
  o: Opening,
  kept = false,
): readonly Opening[] {
  const last = list.at(-1);
  if (!last) return [o];
  // the same opening going on: a yes given after the question does not take the question away, a
  // file chosen again does not take away the one that did not open
  const goesOn = o.outcome === "chosen" ? last.outcome === "cut" : !kept;
  if (last.load === o.load && goesOn) {
    const outcome = last.outcome === "asked" ? "asked" : o.outcome;
    return [...list.slice(0, -1), { ...o, at: last.at, outcome }];
  }
  if (o.outcome === "chosen") return [...list, o];
  const soon = kept || o.at - last.at < APART_MS;
  if (soon && (o.outcome === "silent" || o.outcome === last.outcome)) return list;
  return [...list, o];
}

export type Verdict =
  | { is: "wait"; left: number; otherDay: boolean }
  | { is: "yes"; slow: boolean; stale: boolean }
  | { is: "no"; asked: number; failed: number; of: number };

/** The phone's own day of a time, as «2026-12-23». */
export function dayOf(at: number): string {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
}

export function verdictOf(list: readonly Opening[]): Verdict {
  const count = (k: Outcome) => list.filter((o) => o.outcome === k).length;
  const [asked, failed] = [count("asked"), count("failed")];
  // one question is enough (the study's «Drop it if»); the list goes on, so what came after shows
  if (asked + failed > 0) return { is: "no", asked, failed, of: list.length };
  // from the last choice on: a file chosen again starts the count again
  const from = list.findLastIndex((o) => o.outcome === "chosen");
  const good = list
    .slice(Math.max(0, from))
    .filter((o) => o.outcome === "chosen" || o.outcome === "silent");
  const otherDay = new Set(good.map((o) => dayOf(o.at))).size < 2;
  const left = Math.max(NEEDED - good.length, otherDay ? 1 : 0);
  if (left > 0) return { is: "wait", left, otherDay };
  return {
    is: "yes",
    slow: good.some((o) => (o.ms ?? 0) >= SLOW_MS),
    stale: !good.some((o) => o.fresh),
  };
}
