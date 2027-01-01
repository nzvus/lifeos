/**
 * What the signs of the day's rows, of a thing's row and of the clock say when they are tapped
 * (PAT-115, W-267): the state and the numbers of that very place in (`RowSign`, plain data, so a
 * page of the server can hand it on), one sentence out. What a place was not given is not said.
 * Late, with what only a tap draws (`inside.ts`). Pure: no page, no clock.
 */
import type { BoxEntry } from "./Box";
import type { advisedRuns, ClockSpan } from "./ClockPicker";
import { F } from "./format";
import { valueSaid, type NoneOf, type SignSaid } from "./sign-says";
import { ROW_SIGNS as S, SIGNS } from "./sign-words";
import { WORDS } from "./words";

type Part = keyof typeof S.at;
/** An hour as it is drawn («13:00»); null: it has none; left out: not said, its place shows it. */
type Hour = string | null | undefined;

export type RowSign =
  /** Hatched: to come; `late`: its hour is gone and nobody marked it, as its place knows. */
  | {
      sign: "planned";
      time?: Hour;
      part?: Part | null | undefined;
      late?: boolean | undefined;
      /** Its hour was moved and waits to be saved. */
      moved?: boolean;
    }
  /** Half and half: begun, not over. */
  | { sign: "running"; time?: Hour }
  /** A thing's mark in a list: the star, the bin. */
  | { sign: "fav" | "bin" }
  /** A folded part of the day: how many of its things are planned. */
  | { sign: "part"; planned: number; of: number }
  /** The day's line of now. */
  | { sign: "now"; time: string }
  /** Hours with nothing: what they are, and the key that fills them. */
  | { sign: "empty"; label: string; add: string }
  /** The day's whole food: all logged, or roughly from `low` to `high`. `kept`: it is said, not only pulled. */
  | {
      sign: "day";
      eaten: number;
      low: number;
      high: number;
      rough: boolean;
      kept: boolean;
    }
  /** «Ripeti»: today's amounts or those before; a part of the day or an hour. `saved`: as it repeats. */
  | { sign: "amounts"; here: boolean; saved: boolean }
  | { sign: "when"; part: Part | null; hour: string; saved: boolean }
  /** The advised hours as the ruler draws them, its first minute, and the minute chosen. */
  | { sign: "advised"; at: number; from: number; runs: ReturnType<typeof advisedRuns> }
  /** A variant that is not written yet. */
  | { sign: "new"; of: NoneOf; name: string };

/** A box and what it carries: which of its signs is there is found here (`BoxEntry`). */
export type BoxSign = {
  sign: "box";
  planned: boolean | undefined;
  late: boolean | undefined;
  time: string | undefined;
  mark: BoxEntry["mark"] | undefined;
};

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (m: number) => pad(Math.floor(m / 60) % 24) + ":" + pad(m % 60);
/** The facts that are there, one after the other: «a, b.» */
const line = (...xs: (string | false | undefined)[]) =>
  xs.filter(Boolean).join(", ") + ".";

const hourSaid = (time: Hour, part?: Part | null) =>
  part ? S.at[part] : time === undefined ? "" : time === null ? S.noHour : S.hour(time);

/** A day's food: closed whole, said roughly, or what its bar would say if it were ticked. */
function daySaid(x: Extract<RowSign, { sign: "day" }>): SignSaid {
  const { rough } = x;
  const one = rough && x.low === x.high;
  const said = valueSaid({
    unit: "kcal",
    done: S.logged,
    parts: [{ state: "done", v: x.eaten }],
    ...(rough ? { rough: [x.low, x.high] as const } : {}),
  });
  const more = x.kept
    ? rough
      ? one
        ? ""
        : S.middle
      : S.closed
    : rough
      ? S.toTick
      : S.orPull;
  const title = one ? SIGNS.rough + " " + F.num(x.low, "kcal") : said.title;
  return { title, text: [said.text, more].filter(Boolean).join(" ") };
}

const DAY = 1440;
/** The ruler's runs as hours, in its order; one cut by the ruler's two ends is one again. */
function hoursOf({ from, runs }: { from: number; runs: ReturnType<typeof advisedRuns> }) {
  const min = (pc: number) => Math.round((pc / 100) * DAY);
  const out: ClockSpan[] = runs.map((r) => ({
    from: (min(r.left) + from) % DAY,
    to: (min(r.left + r.width) + from) % DAY,
    sure: r.sure,
  }));
  const [first, last] = [out[0], out.at(-1)];
  if (first && last && out.length > 1 && first.sure === last.sure)
    if (first.from === from % DAY && last.to === from % DAY)
      return [...out.slice(1, -1), { ...last, to: first.to }];
  return out;
}

function advisedSaid(x: Extract<RowSign, { sign: "advised" }>): SignSaid {
  const spans = hoursOf(x);
  const each = (sure: boolean) => {
    const its = spans.filter((s) => s.sure === sure);
    return (
      its.length > 0 &&
      its.map((s) => clock(s.from) + "–" + clock(s.to)).join(SIGNS.and) +
        " " +
        (sure ? S.proven : SIGNS.about)
    );
  };
  // `to` before `from`: past midnight
  const on = spans.find((s) =>
    s.from < s.to ? x.at >= s.from && x.at < s.to : x.at >= s.from || x.at < s.to,
  );
  return {
    title: S.advised,
    text:
      line(each(true), each(false)) +
      " " +
      S.chosen(clock(x.at), on ? (on.sure ? S.proven : SIGNS.about) : null),
  };
}

/**
 * What a box's own sign says: the star, the bin, a planned whose hour is gone or that has none. One
 * still to come has its hour beside it, whose clock says it.
 */
function boxSaid({ planned, late, time, mark }: BoxSign): SignSaid | null {
  if (planned)
    return late || !time ? rowSaid({ sign: "planned", time: time ?? null, late }) : null;
  return mark === "fav" || mark === "bin" ? rowSaid({ sign: mark }) : null;
}

export function rowSaid(x: RowSign): SignSaid;
export function rowSaid(x: RowSign | BoxSign): SignSaid | null;
export function rowSaid(x: RowSign | BoxSign): SignSaid | null {
  switch (x.sign) {
    case "box":
      return boxSaid(x);
    case "planned":
      return {
        title: S.planned,
        text: line(
          hourSaid(x.time, x.part),
          x.moved ? S.toSave : x.late && x.time !== null ? S.late : S.notMarked,
        ),
      };
    case "running":
      return {
        title: S.running,
        text: line(x.time ? S.since(x.time) : undefined, S.notOver),
      };
    case "fav":
      return { title: S.fav, text: S.favWhy };
    case "bin":
      return { title: S.bin, text: S.binWhy };
    case "part":
      return {
        title: S.some(x.planned, x.of),
        text: x.planned === 1 ? S.oneNotMarked : S.someNotMarked,
      };
    case "now":
      return { title: S.now(x.time), text: S.nowWhy };
    case "empty":
      return { title: x.label, text: S.fill(x.add) };
    case "day":
      return daySaid(x);
    case "amounts":
      return {
        title: x.here ? S.amountsHere : S.amountsBefore,
        text: line(S.repeats, !x.saved && S.toSave),
      };
    case "when":
      return {
        title: x.part ? WORDS.repeat.parts[x.part] : S.hourAt(x.hour),
        text: line(
          S.repeats + " " + (x.part ? S.at[x.part] + S.noExact : S.atThis),
          !x.saved && S.toSave,
        ),
      };
    case "advised":
      return advisedSaid(x);
    case "new":
      return { title: x.name, text: S.fresh(SIGNS.pickOff[x.of].one) };
  }
}
