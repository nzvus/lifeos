/**
 * The phone's own order of what it writes on a set (ADR-0070): said with each write, so one of a
 * closed tab that lands late never goes over a newer number (core's `training/order.ts`).
 */
const KEY = "lifeos:gym-order";

/** The next place: the phone's own id, then a number that only grows, whatever its clock does.
 * None when the phone keeps nothing: the last to arrive wins. */
function next(): string | undefined {
  try {
    const [id, last] = (localStorage.getItem(KEY) ?? "").split(" ");
    const phone = id || crypto.randomUUID().slice(0, 24);
    const n = Math.max((Number(last) || 0) + 1, Date.now());
    localStorage.setItem(KEY, phone + " " + n);
    return phone + n.toString(16).padStart(11, "0");
  } catch {
    return undefined;
  }
}

/** Where each of these takes its order, after the set's id. */
const AT: Partial<Record<string, number>> = { change: 4, side: 5, untick: 3 };

/** The writes of a stored set, each with its place, taken as it is sent. */
export const ordered = <A extends object>(acts: A): A =>
  Object.fromEntries(
    Object.entries(acts).map(([k, act]) => {
      const at = AT[k];
      if (at === undefined) return [k, act];
      return [k, (...a: unknown[]) => ((a[at] = next()), act(...a))];
    }),
  ) as A;
