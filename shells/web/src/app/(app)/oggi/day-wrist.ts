/**
 * Oggi's day as the band's app takes it (W-233 (7), R-62; the contract: `features/band/wrist.ts`).
 * It only picks and shortens what `loadDay` read and the kit's own functions say of it
 * (`energyGeo`, `macroRings`), so the band and the phone never show two numbers. What is not known
 * is left out, never 0 (PRD-22). Run by the device's worker: the day itself never leaves it.
 */
import { energyGeo, macroRings, ten } from "@lifeos/kit";
import { kindRegistry } from "@lifeos/core/kinds";
import { hasLines, hasParts } from "@lifeos/core/kinds/traits";
import { called } from "@/features/day/called";
import type { WristDay, WristMacro, WristThing } from "@/features/band/wrist";
import type { Place } from "./day-acts";
import { loadDay, type DayRead } from "./day-load";
import { readClock } from "@lifeos/core/day/read";
import { logicalDay } from "@lifeos/core/engines/time";

type Of = Pick<
  DayRead,
  | "date"
  | "boundaryMin"
  | "rows"
  | "untimed"
  | "planned"
  | "water"
  | "energy"
  | "nutrients"
>;

/** What the band keeps of each list, of a name and of a detail (`day.js` `MOST`, `rows`). */
const MOST = 14;
const NAME = 40;
const DETAIL = 24;
/** The longest message seen to reach an app on a Band 10 had about 2.400 bytes (R-62). */
export const MOST_BYTES = 2000;

/** No half of a character at the cut. */
const cut = (s: string, n: number) =>
  s.length <= n ? s : s.slice(0, n).replace(/[\uD800-\uDBFF]$/, "");

/** The band's families; money, sleep, habits and the rest never reach the wrist. */
const FAMILY: Record<string, string> = {
  food: "food",
  drink: "water",
  train: "train",
  body: "body",
  mind: "mind",
};
const MEALS = new Set(["breakfast", "snack", "dinner"]);

type Row = {
  fam: string;
  sub?: string;
  title: string;
  meta?: string;
  value?: string;
  time?: string;
  minute?: number;
  inPart?: true;
  type?: string;
  session?: boolean;
};

/** kcal stand with no unit on a row of food (`present.ts` `value`); a dose has its own. */
const KCAL = /^[\d.]+$/;

function thing(r: Row): WristThing | null {
  const kind = r.type ? kindRegistry().get(r.type) : null;
  // of what moves, the sessions alone: the steps and a way are the band's own to count
  if (r.fam === "train" && !(kind ? hasParts(kind) : r.session)) return null;
  const lines = !!kind && hasLines(kind);
  const dose = lines && !!r.value && !KCAL.test(r.value);
  const fam = dose ? "pill" : r.sub && MEALS.has(r.sub) ? r.sub : FAMILY[r.fam];
  const name = cut(called(r).trim(), NAME);
  if (!fam || !name) return null;
  // a place in a part of the day is no hour (`repeat-row.ts`), nor the end of the day (PL-12)
  const timed = !r.inPart && /\d/.test(r.time ?? "") && r.minute !== undefined;
  const value = (r.value ?? "") + (lines && !dose && r.value ? " kcal" : "");
  return [
    timed ? Math.round(r.minute!) % 1440 : -1,
    fam,
    name,
    cut(value.replaceAll("\u00a0", " "), DETAIL),
  ];
}

/** The gap's zones as `balanceTone` judges it (FD-21); a gap is a whole number of tens. */
function zonesOf(range: [number, number]): [number, number, number] {
  // red is over the use only where every balance on the goal's way is under it: else never
  return [Math.ceil(range[0]), Math.floor(range[1]), range[1] < 0 ? 0 : 9999];
}

function energyOf(e: Of["energy"]): Pick<WristDay, "g" | "k" | "z" | "r"> {
  // no use known: the kit's gap would be 0, and it is not known
  if (!e?.spend) return {};
  const { eaten, gap } = energyGeo(e);
  const planned = e.said ? 0 : e.pasti.reduce((a, p) => a + (p.planned ? p.kcal : 0), 0);
  return {
    g: gap,
    k: [e.said ? ten(eaten) : Math.round(eaten), ten(e.spend.end), Math.round(planned)],
    ...(e.range ? { z: zonesOf(e.range) } : {}),
    ...(e.said ? { r: 1 } : {}),
  };
}

type Ring = ReturnType<typeof macroRings>[number];
const ORDER = ["protein", "carbs", "fat", "fiber"];
function macrosOf(n: NonNullable<Of["nutrients"]>): WristMacro[] {
  const rings = new Map<string, Ring>(macroRings(n).map((r) => [r.key, r]));
  return ORDER.map((key): WristMacro => {
    const r = rings.get(key);
    if (!r || r.unknown) return [null, null, null];
    const aim = r.lo !== null && r.hi !== null;
    const [from, to] = aim ? [Math.round(r.lo!), Math.round(r.hi!)] : [null, null];
    const g = Math.round(r.v);
    return r.atLeast ? [g, from, to, 1] : [g, from, to];
  });
}

export function wristOf(d: Of, now: Date): WristDay {
  // after midnight is after 23:00, till the day turns; no hour: last
  const order = ([m]: WristThing) => (m < 0 ? 9999 : m < d.boundaryMin ? m + 1440 : m);
  const rows = [...d.rows, ...d.untimed];
  const of = (status: string) =>
    rows
      .filter((r) => r.status === status)
      .map((r) => thing(r as Row))
      .filter((t) => t !== null)
      .sort((a, b) => order(a) - order(b));
  const p = [
    ...of("planned"),
    ...d.planned.map((r) => thing(r as Row)).filter((t) => t !== null),
  ].sort((a, b) => order(a) - order(b));
  const x = [
    ...of("done").reverse(),
    ...of("skipped").map((r): WristThing => [r[0], r[1], r[2], r[3], 1]),
  ];
  const { water } = d;
  const day: WristDay = {
    t: "day",
    v: 1,
    d: d.date,
    q: d.boundaryMin,
    at: now.getHours() * 60 + now.getMinutes(),
    p: p.slice(0, MOST),
    x: x.slice(0, MOST),
    ...(water?.need
      ? { w: [Math.round(water.had * 1000), Math.round(water.need * 1000)] }
      : {}),
    ...energyOf(d.energy),
    ...(d.nutrients ? { m: macrosOf(d.nutrients) } : {}),
  };
  const long = () => new TextEncoder().encode(JSON.stringify(day)).length > MOST_BYTES;
  // the oldest done goes first, then the last planned
  while (long() && (day.x.pop() ?? day.p.pop()));
  return day;
}

/** Today's, read on the device's database as Oggi reads it, by the page's clock. */
export async function wristDay({ db, owner, now }: Pick<Place, "db" | "owner" | "now">) {
  const known = await readClock(db, owner);
  const date = logicalDay(now, known.clock);
  return wristOf(
    await loadDay(db, owner, { date, now, area: "oggi", known, write: false }),
    now,
  );
}
