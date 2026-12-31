/**
 * core/plans/day-keys.ts — what a day of a thing says, and what can be done on it (W-219, PAT-13;
 * change 2026-12-26-front-map, `days.tsv`): one function for every thing, the day's state and the
 * thing's kind in, the parts and their keys out. The screen draws them, and the server asks it
 * again before it writes: a key whose state has become another is refused. Pure; no database, so a
 * screen may have it.
 * A thing has its row in `PLANS`; one with none is only looked at.
 */
import type { IsoDate } from "../engines/time";
import type { ThingDay, ThingFill, ThingRepeat, ThingUse } from "./thing-days";

type Side = "past" | "today" | "coming";

/** What a kind of thing lets be done on a day. */
type Plan = {
  /**
   * The days it is put on: on one gone it is done, with no hour; else planned, later than now. One
   * begun in the gym and never ticked is said done where it may be put done.
   */
  put: readonly Side[];
  /** Begun in the gym: it has «start» where another thing is ticked done. */
  gym?: true;
  /** It comes back by weekdays (`repeat.ts`, `whatOf`). */
  repeats: boolean;
};
/** Eaten, taken or walked: any day. */
const ANY: Plan = { put: ["past", "today", "coming"], repeats: true };
const SESSION: Plan = { put: ["coming"], repeats: true, gym: true };
const GONE_TOO: Plan = { ...SESSION, put: ["past", "coming"] };
/** By the catalog of the thing; an assunzione is a food. */
const PLANS: Readonly<Record<string, Plan>> = {
  routine: GONE_TOO,
  // done, it is its serie: with none said no log, record nor count of it has the day
  exercise: SESSION,
  food: ANY,
  recipe: ANY,
  route: ANY,
};
const LOOKED_AT: Plan = { put: [], repeats: false };

/**
 * `put`: one more on the day; `hour`: its hour, still planned; `done`: ticked; `start`, `goOn`: in the gym;
 * `out`: taken out of the day; `repeat`: how it comes back; `toDay`: Oggi opens on it.
 */
export type DayKey =
  "put" | "hour" | "done" | "start" | "goOn" | "repeat" | "out" | "toDay";

/** `fill`: only a repeat fills it, no entry is there yet. */
export type PartState = "done" | "planned" | "running" | "fill";

/** One use of the day, or what a repeat makes of it, with its own keys. */
export type DayPart = Pick<
  ThingUse,
  "minute" | "part" | "blockId" | "inside" | "shows"
> & {
  /** The entry's id; «fill:» and its blocco where only a repeat fills the day. */
  key: string;
  state: PartState;
  keys: DayKey[];
};

/** What the key of a part begins with where only a repeat fills the day: its blocco follows. */
export const FILL = "fill:";

export type DayRead = {
  parts: DayPart[];
  /** The day's own, once, under the parts'. */
  keys: DayKey[];
  /** The minute its `put` is at (`putAt`); null: with no hour, none is known. */
  put: number | null;
  /** What is put there is done already: the day is gone. */
  puts: "done" | "planned";
};

const sideOf = (day: string, today: string): Side =>
  day < today ? "past" : day === today ? "today" : "coming";

const stateOf = (u: ThingUse): PartState => (u.running ? "running" : u.status);

const given = (on: boolean, key: DayKey): DayKey[] => (on ? [key] : []);

/** What one use can have done to it: days.tsv, the row of its state. */
function keysOf(
  side: Side,
  plan: Plan,
  x: { state: PartState; blockId: string | null; inside: unknown },
  ownRepeat: boolean,
): DayKey[] {
  // it goes with what holds it: only from there
  if (x.inside) return [];
  if (x.state === "running") return given(side === "today", "goOn");
  // a step of a ciclo with no blocco: core moves, skips and repeats a blocco alone
  if (x.state === "fill" && !x.blockId)
    return given(side === "today" && !!plan.gym, "start");
  const planned = x.state !== "done";
  return [
    ...given(planned && side !== "past", "hour"),
    ...given(
      plan.repeats && side !== "past" && (x.state !== "fill" || ownRepeat),
      "repeat",
    ),
    ...given(planned && side === "today" && !!plan.gym, "start"),
    // one never ticked too, on its day; a thing only looked at is not
    ...given(
      planned &&
        side !== "coming" &&
        plan.put.includes(side) &&
        !(plan.gym && side === "today"),
      "done",
    ),
    "out",
  ];
}

/** The one order of the keys on a line, whatever the day is: the use's own, then the day's; where it leads is always the last. */
const ORDER: readonly DayKey[] = [
  ...(["hour", "repeat", "start", "done"] as const),
  ...(["goOn", "out", "put", "toDay"] as const),
];
/** `first`: no use on the line, and what is put has the hour's own place. */
export const inPlace = (keys: readonly DayKey[], first = false): DayKey[] => [
  ...(first && keys.includes("put") ? (["put"] as const) : []),
  ...ORDER.filter((k) => keys.includes(k) && !(first && k === "put")),
];

/** One line of the opened day: a use's, or the day's own (`x` null). */
export type DayLine = { x: DayPart | null; own: DayKey[] };
/**
 * The lines of a day: a use each. The day's own keys share the line of its one use; with two or more
 * they would read as the first one's, so they have the last line, as on a day with nothing.
 */
export function linesOf({ parts, keys }: Pick<DayRead, "parts" | "keys">): DayLine[] {
  const [first = null, ...more] = parts;
  if (!more.length)
    return [{ x: first, own: inPlace([...(first?.keys ?? []), ...keys], !first) }];
  return [
    ...parts.map((x) => ({ x, own: x.keys })),
    ...(keys.length ? [{ x: null, own: inPlace(keys, true) }] : []),
  ];
}

/**
 * The day of a thing, read: its parts by their hour, each with its keys, and the day's own.
 * `empty`: there is nothing in it to do (a scheda with no exercise), so it is not planned.
 */
export function readDayKeys(
  d: Pick<ThingDay, "uses" | "fills" | "off"> | undefined,
  o: {
    day: string;
    today: string;
    catalog: string;
    repeats: readonly ThingRepeat[];
    empty?: boolean;
    /** The hour it is usually done at (`usualMinute`), for the minute of its `put`. */
    usual?: number | null;
    /** The minute of today it is now: what is put today is still to come. */
    now?: number;
  },
): DayRead {
  const side = sideOf(o.day, o.today);
  const known = PLANS[o.catalog] ?? LOOKED_AT;
  const plan = o.empty ? { ...known, put: [], repeats: false } : known;
  const its = new Set(o.repeats.map((r) => r.blockId));
  const part = (key: string, state: PartState, x: ThingUse | ThingFill): DayPart => ({
    ...{
      key,
      state,
      minute: x.minute,
      part: x.part,
      blockId: x.blockId,
      inside: x.inside,
      ...("shows" in x && x.shows ? { shows: x.shows } : {}),
    },
    keys: keysOf(side, plan, { ...x, state }, !!x.blockId && its.has(x.blockId)),
  });
  const at = (x: DayPart) => x.minute ?? Infinity;
  const parts = [
    ...(d?.uses ?? []).map((u) => part(u.id, stateOf(u), u)),
    ...(d?.fills ?? []).map((f) => part(FILL + (f.blockId ?? ""), "fill", f)),
  ].sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)));
  // the day has it already: from a repeat of its own, in the gym now, or one never ticked
  const has = parts.some(
    (x) =>
      x.state === "running" ||
      (!x.inside &&
        (x.state === "fill" ||
          (x.state === "planned" && (!!x.blockId || side === "past")))),
  );
  // what stands under another thing's repeat is not its own to stop
  const held = new Set(o.repeats.flatMap((r) => (r.inside ? [r.blockId] : [])));
  const put =
    side === "past"
      ? null
      : putAt(parts, o.usual ?? null, side === "today" ? o.now : undefined);
  return {
    ...{ parts, put: put ?? null, puts: side === "past" ? "done" : "planned" },
    keys: [
      ...given(plan.put.includes(side) && !has && put !== undefined, "put"),
      // on a day taken off it would stop them all
      ...given(
        plan.repeats &&
          side !== "past" &&
          parts.every((x) => x.inside && x.state !== "running") &&
          !d?.off.some((id) => !held.has(id)),
        "repeat",
      ),
      ...given(side !== "today", "toDay"),
    ],
  };
}

/** The repeats a «Ripeti» is about: the one the use comes from, else every one of the thing's own. */
export function repeatsFor(
  x: Pick<DayPart, "blockId"> | null,
  repeats: readonly ThingRepeat[],
): ThingRepeat[] {
  const own = repeats.filter((r) => !r.inside);
  const its = own.filter((r) => r.blockId === x?.blockId);
  return its.length ? its : own;
}

/** How many uses the usual hour is read from, and the step it is said in. */
const USUAL_OF = 10;
const STEP = 15;

/**
 * The hour the thing is usually done at, a minute of its day: the middle one of its last uses, to
 * the quarter, never over the boundary its days begin at (01:30 is 1530); null with none, and then
 * none is said (PRD-22).
 */
export function usualMinute(days: readonly ThingDay[], boundary = 0): number | null {
  const at = [...days]
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .flatMap((d) => d.uses)
    .flatMap((u) => (u.status === "done" && u.minute !== null ? [u.minute] : []))
    .slice(0, USUAL_OF)
    .sort((a, b) => a - b);
  const middle = at[Math.floor((at.length - 1) / 2)];
  if (middle === undefined) return null;
  const first = Math.ceil(boundary / STEP) * STEP;
  const last = Math.ceil((boundary + 1440) / STEP - 1) * STEP;
  return Math.min(last, Math.max(first, Math.round(middle / STEP) * STEP));
}

/** Two uses this near are one put twice by mistake; the last minute a second one is offered at. */
const APART = 60;
const LATEST = 23 * 60 + 45;

/**
 * The minute one more is offered at: the usual one, else an hour after the day's last use, to the
 * quarter, where the usual one is taken or near a use; undefined: it is too late for one more.
 * `now`: today, never before an hour from now, also where no usual one is known.
 */
export function putAt(
  parts: readonly Pick<DayPart, "minute">[],
  usual: number | null,
  now?: number,
): number | null | undefined {
  const taken = parts.flatMap((x) => (x.minute === null ? [] : [x.minute]));
  // gone by, or near it: as if one stood there now
  if (now !== undefined && (usual === null || usual - now < APART)) {
    taken.push(now);
    usual = now;
  }
  if (usual === null || taken.every((m) => Math.abs(m - usual) >= APART)) return usual;
  const next = Math.ceil((Math.max(...taken) + APART) / STEP) * STEP;
  return next > LATEST ? undefined : next;
}

/** A day with nothing on it, for a day that was read and is not in the answer. */
export const emptyDay = (day: IsoDate): ThingDay => ({
  day,
  uses: [],
  fills: [],
  off: [],
});
