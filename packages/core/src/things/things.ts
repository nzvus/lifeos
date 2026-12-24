/**
 * core/things/things.ts — one list of what he can add (PAT-109, PAT-42; Q-264 (a), his W-57:
 * «un'interfaccia universale per tutti i tipi… generalizzare e astrarre meglio»). Before it the
 * Library, the add and the dock each read and ranked the same things their own way (change
 * `2026-11-29-add` proposal §12). A thing is a catalog item (a food, an intake, a meal
 * saved, a routine, an exercise, a route) or a kind logged by itself (water, weight, sleep, steps); each
 * carries the days and the minutes he logged it. «Adesso» ranks them for a minute of the day.
 * Pure.
 */
import type { IsoDate } from "../engines/time";

/** What it is, for the words and the glyph: the catalog's type, or a kind logged by itself. */
export type ThingType =
  "food" | "intake" | "recipe" | "routine" | "exercise" | "route" | "kind";

/** What can be a line of a meal: a food, or one taken at a dose (his §261; S5). Declared
 *  once, as `EATEN_KINDS` (MOD-02), never compared where it is used. */
export const LINE_TYPES = ["food", "intake"] as const satisfies readonly ThingType[];
export const isLine = (t: Pick<Thing, "type">) =>
  (LINE_TYPES as readonly ThingType[]).includes(t.type);

/** What a saved meal can hold as a line that is a whole of its own (MOD-23, Q-630 (a)): another
 *  saved meal, × k. Never on an entry's line. Declared once, as `LINE_TYPES`. */
export const HELD_TYPES = ["recipe"] as const satisfies readonly ThingType[];
export const canBeHeld = (t: Pick<Thing, "type">) =>
  (HELD_TYPES as readonly ThingType[]).includes(t.type);

/** What a tap starts as a session rather than logs (Q-296 (a)): a routine, an exercise; one
 *  filter chip, «Allenamenti». Declared once, never compared where it is used (MOD-02). */
export const TRAIN_TYPES = [
  "routine",
  "exercise",
] as const satisfies readonly ThingType[];
export const isTraining = (t: Pick<Thing, "type">) =>
  (TRAIN_TYPES as readonly ThingType[]).includes(t.type);

/**
 * One logging of a thing: its day and the local clock minute (0–1439); a kind logged by
 * itself, its main number (`readUses`).
 */
export type Use = { key: string; day: IsoDate; minute: number; value?: number };

export type Thing = {
  /** «item:<id>» or «kind:<key>»: the same key in the add, the dock and the Library. */
  key: string;
  type: ThingType;
  /** The catalog item's id, or the kind's key. */
  id: string;
  name: string;
  /** Each time he logged it in the window read, newest first. */
  uses: { day: IsoDate; minute: number }[];
  /** He hardly uses it (MOD-20): set apart in a collection, never written. */
  disused?: true;
  /** One of his preferiti by use (MOD-20, Q-313 (a)): a star on its row. */
  fav?: true;
};

export const itemKey = (id: string) => "item:" + id;
export const kindKey = (key: string) => "kind:" + key;

/** The things, each with its uses; a thing never logged is kept, with none. */
export function buildThings(input: {
  items: readonly {
    id: string;
    name: string;
    type: Exclude<ThingType, "kind">;
    disused?: true;
    fav?: true;
  }[];
  kinds: readonly { key: string; name: string }[];
  uses: readonly Use[];
}): Thing[] {
  const by = new Map<string, Thing["uses"]>();
  for (const u of input.uses)
    by.set(u.key, [...(by.get(u.key) ?? []), { day: u.day, minute: u.minute }]);
  const newest = (key: string) =>
    [...(by.get(key) ?? [])].sort(
      (a, b) => b.day.localeCompare(a.day) || b.minute - a.minute,
    );
  return [
    ...input.items.map((i) => ({
      key: itemKey(i.id),
      type: i.type,
      id: i.id,
      name: i.name,
      uses: newest(itemKey(i.id)),
      ...(i.disused ? { disused: true as const } : {}),
      ...(i.fav ? { fav: true as const } : {}),
    })),
    ...input.kinds.map((k) => ({
      key: kindKey(k.key),
      type: "kind" as const,
      id: k.key,
      name: k.name,
      uses: newest(kindKey(k.key)),
    })),
  ];
}

/** «At this hour»: ± 90 minutes, across midnight (MOD-51, the replay of 29 Nov). */
export const NEAR_MIN = 90;

const near = (a: number, b: number) => {
  const d = Math.abs(a - b);
  return Math.min(d, 1440 - d) <= NEAR_MIN;
};

/** The days he logged it, and the days he logged it near `minute`. */
export function daysOf(t: Pick<Thing, "uses">, minute: number) {
  const all = new Set<string>();
  const close = new Set<string>();
  for (const u of t.uses) {
    all.add(u.day);
    if (near(u.minute, minute)) close.add(u.day);
  }
  return { all: all.size, near: close.size };
}

/**
 * «Adesso» (PAT-42 as the delta amends it, Q-130 (a), Q-135 (a)): his preferiti first in his
 * order, then the days he logged it near `minute`, then the days he logged it at all, then the
 * name. It has no way to turn.
 */
export function rankNow<T extends Pick<Thing, "key" | "name" | "uses">>(
  things: readonly T[],
  minute: number,
  pins: readonly string[] = [],
): T[] {
  const pin = new Map(pins.map((k, i) => [k, i]));
  const keyed = things.map((t) => ({ t, d: daysOf(t, minute), p: pin.get(t.key) }));
  return keyed
    .sort(
      (a, b) =>
        (a.p ?? Infinity) - (b.p ?? Infinity) ||
        b.d.near - a.d.near ||
        b.d.all - a.d.all ||
        a.t.name.localeCompare(b.t.name, "it"),
    )
    .map((x) => x.t);
}

/**
 * A thing's facts for the one collection (MOD-66): its uses, its days near `minute` and at all,
 * its place among his preferiti — what `rankNow` orders by, given to the kit's engine.
 */
export function thingFacts(
  t: Pick<Thing, "key" | "uses">,
  minute: number,
  pins: readonly string[] = [],
) {
  const d = daysOf(t, minute);
  const fav = pins.indexOf(t.key);
  return { uses: t.uses.length, near: d.near, days: d.all, ...(fav >= 0 ? { fav } : {}) };
}

/**
 * A kind's newest number in the window read: what one tap logs again (`logThing`). `uses` newest
 * first, as `readUses` gives them: the order is the tap's own, never sorted again here (W-257).
 */
export function lastNumbers(uses: readonly Use[]): Map<string, number> {
  const newest = new Map<string, Use>();
  for (const u of uses) if (!newest.has(u.key)) newest.set(u.key, u);
  const out = new Map<string, number>();
  for (const [k, u] of newest) if (u.value !== undefined) out.set(k, u.value);
  return out;
}
