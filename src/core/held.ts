/**
 * core/held.ts — the server sends the phone only what it does not hold (ADR-0066, Q-497 (b);
 * his W-185: «dimostrarmi che la velocità… è veramente quella minima… su tutte le aggiunte, su
 * tutte le modifiche»). It is `db/conditional.ts` one level up: there the database sends the
 * server only the rows it lacks, here a page sends the phone only the pieces it lacks.
 *
 * A list a page hands to the phone (the add's 225 things: 507 KB of the 733 a tap answered) goes
 * as its mark (the md5 of its pieces' marks) and, when the phone lacks it, each piece's mark in
 * order with the pieces themselves. The phone says which lists it holds (a cookie of marks);
 * the server remembers the pieces of the lists it sent, so a list that changed in one piece
 * costs that piece. Anything not known — a first load, another server, a mark it forgot — is
 * answered whole: never less than the phone needs.
 */
import { createHash } from "node:crypto";

/** A list as it travels: `m` alone when the phone holds it; else its pieces' marks and the new ones. */
export type Held<T> = { m: string; ms?: string[]; add?: Record<string, T> };

/** What the request says of the phone: asked by the app's own script (not a page load), and the marks it holds. */
export type Phone = { flight: boolean; has: ReadonlySet<string> };

/** The pieces of the lists this server sent, by list mark; the oldest leave first. */
export type HeldMemory = {
  get: (mark: string) => readonly string[] | undefined;
  set: (mark: string, pieces: readonly string[]) => void;
};

export const HELD_MARK = /^[0-9a-f]{12}$/;

export function heldMemory(max = 400): HeldMemory {
  const map = new Map<string, readonly string[]>();
  return {
    get: (mark) => map.get(mark),
    set: (mark, pieces) => {
      map.delete(mark);
      map.set(mark, pieces);
      for (const k of map.keys()) {
        if (map.size <= max) break;
        map.delete(k);
      }
    },
  };
}

/** A value's mark: 12 characters of the md5 of its JSON, a number that is not one kept apart from null. */
export function markOf(value: unknown): string {
  const text = JSON.stringify(value, (_, v: unknown) =>
    typeof v === "number" && !Number.isFinite(v) ? `\u0000${v}` : v,
  );
  return createHash("md5")
    .update(text ?? "\u0000undefined", "utf8")
    .digest("hex")
    .slice(0, 12);
}

/** The marks a cookie's text holds; anything that is not a mark is dropped. */
export const heldMarks = (text: string | undefined): Set<string> =>
  new Set((text ?? "").split(".").filter((m) => HELD_MARK.test(m)));

export function holdList<T>(
  list: readonly T[],
  phone: Phone,
  memory: HeldMemory,
): Held<T> {
  const ms = list.map(markOf);
  const m = markOf(ms);
  memory.set(m, ms);
  const whole = () => {
    const add: Record<string, T> = {};
    list.forEach((v, i) => (add[ms[i]!] = v));
    return { m, ms, add };
  };
  if (!phone.flight) return whole();
  if (phone.has.has(m)) return { m };
  const known = new Set<string>();
  for (const mark of phone.has) for (const p of memory.get(mark) ?? []) known.add(p);
  if (known.size === 0) return whole();
  const add: Record<string, T> = {};
  list.forEach((v, i) => {
    if (!known.has(ms[i]!)) add[ms[i]!] = v;
  });
  return { m, ms, add };
}
