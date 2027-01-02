/**
 * What a chart over time says when it is tapped (PAT-115; W-154, W-284 (5)): `Trend`'s lines and the
 * grounds of `Progress`, each sign that is drawn with the number the chart was given. What a line is
 * of, its unit and whose its band is come from the caller (`says`, `sign`: PAT-81); with none of
 * them the numbers stand alone. Late, with what only a tap draws (`inside.ts`). Pure.
 */
import { F } from "./format";
import type { ProgressData, ProgressPanel } from "./Progress";
import { capital, valueSaid, type SignRef, type SignSaid } from "./sign-says";
import { SIGNS } from "./sign-words";
import type { TrendData } from "./Trend";
import { WORDS } from "./words";

const S = SIGNS.charts;

/** Whose a chart's line across or band is, and its own name where it has one. */
export type ChartRef = Pick<SignRef, "by" | "name">;

/** Its two ends, or the one number where they are the same. */
const held = (
  of: ChartRef,
  band: readonly [number, number] | number | undefined,
): SignRef[] =>
  band === undefined
    ? []
    : [
        {
          ...of,
          v: typeof band === "number" ? band : band[0] === band[1] ? band[0] : band,
        },
      ];

type Line = TrendData["lines"][number];
type LineSaid = SignSaid & { bits: string[] };

/** One line at one of its days: its value, then what its drawing says of it. */
function lineSaid(l: Line, i: number, last: string | null): LineSaid {
  const v = l.values[i] ?? null;
  const day = l.says?.[i];
  const { unit = "", name = l.name, step, band } = l.sign ?? {};
  const said = valueSaid({
    unit,
    done: name,
    // rounded as its head writes it
    parts: [{ state: "done", v: v === null || !step ? v : Math.round(v / step) * step }],
    against: held(band ?? { by: "line", name: S.band }, l.band),
  });
  return {
    // a line that says its days keeps those words: they stand on its tile too
    title: l.says ? `${name} ${day?.text ?? WORDS.unknown}` : said.title,
    text: said.text,
    bits: [
      ...(l.thin ? [S.thin] : []),
      ...(day?.was ? [S.before(day.was)] : []),
      ...(day && v === null ? [S.hollow] : []),
      ...(last ? [S.last(F.date(last))] : []),
    ],
  };
}

/**
 * A `Trend`: every line at the day picked, or each at its last point (`day` null); only the lines
 * that have a point since `from`, the first day its window draws.
 */
export function trendSaid(
  d: TrendData,
  from: string,
  day: string | null,
): SignSaid | null {
  const at = day === null ? -1 : d.days.indexOf(day);
  const first = d.days.findIndex((x) => x >= from);
  const all = d.lines.flatMap((l): LineSaid[] => {
    const i = at < 0 ? l.values.findLastIndex((v) => v !== null) : at;
    if (first < 0 || i < first) return [];
    return [lineSaid(l, i, at < 0 ? d.days[i]! : null)];
  });
  const [head, ...rest] = all;
  if (!head) return null;
  return {
    title: head.title,
    text: [
      ...head.bits.map((b, i) => (i ? capital(b) : b) + "."),
      // after the name's colon it goes on; after a full stop it starts again
      head.bits.length ? capital(head.text) : head.text,
      ...rest.map(
        (l) => [l.title, ...l.bits].join(", ") + "." + (l.text && " " + capital(l.text)),
      ),
    ]
      .filter(Boolean)
      .join(" "),
  };
}

type Panel<P extends ProgressPanel["p"]> = Extract<ProgressPanel, { p: P }>;

/** A line to now, the line it is held against, and where it goes on. */
function groundSaid(g: Panel<"ground">): SignSaid | null {
  const now = g.smooth.at(-1);
  if (!g.says || now === undefined) return null;
  const { unit, name, goal, ahead } = g.says;
  const said = valueSaid({
    unit,
    done: name,
    parts: [{ state: "done", v: now }],
    against: held(goal ?? { by: "line", name: S.line }, g.goal),
  });
  // the fan's width is a drawing's, not a doubt that was worked out: no number of it is said
  const then = g.fan && ahead ? S.ahead(ahead, F.num(g.fan.to, unit)) : "";
  return { title: said.title, text: [said.text, then].filter(Boolean).join(" ") };
}

const share = (v: number) => Math.round(v * 100);

/** The week's glasses: the day marked, what is due by now, the usual. */
function glassesSaid(g: Panel<"glasses">): SignSaid | null {
  const day = g.days.find((x) => x.today) ?? g.days.at(-1);
  if (!g.says || !day) return null;
  const { name, plan, usual } = g.says;
  const line = (as: string, v: number | undefined): SignRef[] =>
    v === undefined ? [] : [{ by: "line", name: as, v: share(v) }];
  return valueSaid({
    unit: "%",
    done: name,
    parts: [{ state: "done", v: share(day.share) }],
    then: day.ahead ? [{ state: "planned", v: share(day.ahead) }] : [],
    against: [...line(plan, day.plan), ...line(usual, g.usual)],
  });
}

/** The nights' threads: the last one, and the two bands of the usual bed and wake. */
function threadsSaid(g: Panel<"threads">): SignSaid | null {
  const night = g.nights.at(-1);
  // the window starts at its first label
  const start = Number(g.axis[0]) * 60;
  if (!g.says || !night || !Number.isFinite(start)) return null;
  const clock = (h: number) => F.time(start + Math.round(h * 60));
  const span = (x: { bed: number; wake: number }) => clock(x.bed) + "–" + clock(x.wake);
  const { name, usual } = g.says;
  return {
    title: name + " " + span(night),
    text: usual === null ? S.noUsual : S.usual(span(g.usual), usual),
  };
}

/** A level of a `Progress`: what its ground's signs say; null where it has none to say. */
export function progressSaid(d: ProgressData, level: number): SignSaid | null {
  for (const x of d.levels[level]?.panels ?? [])
    if (x.p === "ground") return groundSaid(x);
    else if (x.p === "glasses") return glassesSaid(x);
    else if (x.p === "threads") return threadsSaid(x);
  return null;
}
