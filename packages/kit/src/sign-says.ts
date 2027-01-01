/**
 * What a sign says when it is tapped (PAT-115; the user's 1 Jan: «usiamo una tile informativa al
 * tocco, magari con variabili dinamiche che prendono le cifre del contesto e spiegano tutto»). The one
 * place such a sentence is made: the state and the numbers of that very place in, one sentence out,
 * for an `InfoTile`. It names each sign that is there and none that is not; a number is the one the
 * drawing was given, never worked out here; one that is not known is said so. Pure: no page, no date.
 */
import { F } from "./format";
import { SIGNS as S } from "./sign-words";
import { WORDS } from "./words";

/** An `InfoTile`'s words: the name in bold, then the sentence. */
export type SignSaid = { title: string; text: string };

/** «a», «a e b», «a, b e c». */
const and = (xs: readonly string[]) =>
  xs.length < 2 ? (xs[0] ?? "") : xs.slice(0, -1).join(", ") + S.and + xs.at(-1);
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A name inside a sentence; a letter alone (a vitamin's) keeps its own. */
const small = (s: string) =>
  /^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;

/** How a part of a value stands: what its fill says (`four-signs.md`, the fill). */
export type SignState = "done" | "planned" | "late" | "expected" | "half" | "skipped";

/** What a value is held against: what its line, its flag or its band says. */
export type SignRef = {
  /** `line`: nobody's number, its name says it all («scorte piene»); `other`: the voto beside it. */
  by: "goal" | "worked" | "norm" | "usual" | "mean" | "line" | "other";
  /** Its own name, where it has one: «il consumo». */
  name?: string;
  /** What it was worked out from, said after its number in place of `by`'s word. */
  from?: string;
  /** A number, a band's two ends, or not known. */
  v: number | readonly [number, number] | null;
  /** How sure the number is, as much above as below. */
  sd?: number;
  /** The value less it, as the drawing says it; of a band, less its nearer end, 0 inside it. */
  gap?: number;
};

export type SignValue = {
  unit: string;
  /** How its drawing writes a number with its unit, where not as `F.num` does. */
  num?: (v: number) => string;
  /** Some of what it sums is not known: it is this much at least. */
  atLeast?: boolean;
  /** Its parts as they are drawn; `v` null: not known. `about`: a stima. */
  parts: readonly { state: SignState; v: number | null; about?: boolean }[];
  /** All of them together, as the drawing says it. */
  total?: number | null;
  /** The word for what is done here: «mangiato». */
  done?: string;
  /** How sure all of it is, as much above as below. */
  sd?: number;
  /** What comes after a value of now: not in `parts`, nor in their sum. */
  then?: SignValue["parts"];
  /** Said only roughly: the two ends. */
  rough?: readonly [number, number];
  against?: readonly SignRef[];
  /** The day it counts is not over. */
  going?: boolean;
  /** A proposal lowered or raised on the way: what it was. */
  was?: number;
  /** A price paid then: what it is today. */
  today?: number | null;
};

/** A number as written and its unit: «91 kcal». */
const cut = (shown: string): [n: string, unit: string] => {
  const at = shown.search(/\s\S*$/);
  return at < 0 ? [shown, ""] : [shown.slice(0, at), shown.slice(at + 1)];
};
type Num = (v: number) => string;
/** The number alone where its unit is said after it. */
const bare = (v: number, num: Num) => cut(num(v))[0];

export function refSaid(r: SignRef, number: Num): string {
  const name = r.name ?? S.against[r.by];
  if (r.v === null) return S.noRef(name);
  const band = typeof r.v !== "number";
  const v =
    typeof r.v === "number" ? number(r.v) : bare(r.v[0], number) + "–" + number(r.v[1]);
  // a band or a ± already says it was worked out: not said again
  const clear = r.from || (r.by === "worked" && (band || r.sd !== undefined));
  const own = r.name && S.by[r.by] && !clear ? S.by[r.by] + " " : "";
  const sure =
    (r.sd === undefined ? "" : " ±" + bare(r.sd, number)) + (r.from ? ", " + r.from : "");
  if (r.gap === undefined) return name + " " + own + v + sure;
  if (r.gap === 0 && !band) return name + " " + own + v + sure + ", " + S.same;
  const gap = r.gap === 0 ? S.inside : S.gap(bare(Math.abs(r.gap), number), r.gap > 0);
  return gap + " " + name + ", " + own + v + sure;
}

/** One value with its signs: what is done, planned, expected, how sure, against what. */
export function valueSaid(x: SignValue): SignSaid {
  const { unit } = x;
  const number: Num = x.num ?? ((v) => F.num(v, unit));
  const word = (p: SignValue["parts"][number]) =>
    (p.state === "done" && x.done ? x.done : S.state[p.state]) +
    (p.about ? " " + S.about : "");
  // the unit is said once, by the name: after it a number stands alone
  const first = x.parts[0]?.v;
  const named = x.rough || (x.parts.length === 1 ? first != null : x.total != null);
  const plain: Num = named ? (v) => bare(v, number) : number;
  const saying = (p: SignValue["parts"][number]) => ({
    word: word(p),
    v: p.v === null ? WORDS.unknown : plain(p.v),
  });
  const said = x.parts.map(saying);
  const each = (xs: typeof said) => and(xs.map((p) => small(p.word) + " " + p.v));
  // one part alone is the name; more: their sum is, and each is said after it
  const alone = said.length === 1 && !x.rough;
  const title = x.rough
    ? S.rough + " " + F.range(x.rough[0], x.rough[1], unit)
    : alone
      ? capital(said[0]!.word) + " " + (first == null ? WORDS.unknown : number(first))
      : S.all + " " + (x.total == null ? WORDS.unknown : number(x.total));
  const rest = [
    alone ? "" : each(said),
    x.sd === undefined ? "" : S.sure(plain(x.sd)),
    ...(x.against ?? []).map((r) => refSaid(r, plain)),
    x.then?.length ? S.then(each(x.then.map(saying))) : "",
    x.was === undefined ? "" : S.was(plain(x.was)),
    x.today === undefined
      ? ""
      : S.today + " " + (x.today === null ? WORDS.unknown : plain(x.today)),
    x.atLeast ? S.atLeast : "",
    x.going ? S.going : "",
  ].filter(Boolean);
  // after the name's colon the sentence goes on
  return {
    title,
    text: rest.map((s, i) => (i ? capital(s) : s)).join(". ") + (rest.length ? "." : ""),
  };
}

/** What a row of variants shows with none picked: a food's marche, a marca's confezioni, a dish's ricette. */
export type NoneOf = "brands" | "packs" | "meals";

/**
 * The key that takes a pick off (W-273 (10)): what is now seen, and how to see one alone. `shown`:
 * each tile's own first value, as it is drawn («91 kcal»); none: not known.
 */
export function pickOffSaid(
  of: NoneOf,
  members: readonly { name: string; shown?: string | undefined }[],
): SignSaid {
  const w = S.pickOff[of];
  const n = members.length;
  const units = new Set(members.map((m) => cut(m.shown ?? "")[1]));
  // the unit once, after the last; where a value is missing or the units differ each keeps its own
  const once = units.size === 1 && members.every((m) => m.shown);
  const each = members.map((m, i) =>
    of === "packs"
      ? m.name
      : m.name +
        " " +
        (!m.shown ? WORDS.unknown : once && i < n - 1 ? cut(m.shown)[0] : m.shown),
  );
  const mean = n > 1 && of !== "packs";
  return {
    title: mean ? S.mean(n, w.many) : w.own,
    // how to see one alone before the rest: two lines show it (PAT-51)
    text:
      (mean ? and(each) : S.none(w.none, and(each))) +
      ". " +
      S.alone(w.one) +
      (mean ? " " + S.weighed : ""),
  };
}
