/**
 * scripts/band/page.ts — the dry run's page (W-233): one picture a day, the band's facts beside
 * what he typed, which of the two the app would read, and what is left out with its reason.
 * A page to judge the data, not a proposal of a look: no screen of the app is drawn here.
 */
import { stepsRead, type Fact, type NightRead } from "../../packages/core/src/band";
import { instantAt, localParts } from "../../packages/core/src/engines/time";
import type { DayClock } from "../../packages/core/src/engines/time";

export type Typed = {
  id: string;
  kind: string;
  source: string;
  day: string;
  start: Date | null;
  end: Date | null;
  values: Record<string, number>;
};
type Span = {
  id: string;
  source: string;
  day: string;
  start: Date;
  end: Date;
  values: Record<string, number>;
};
export type Dry = {
  days: string[];
  facts: Fact[];
  typed: Typed[];
  nights: NightRead<Span>[];
  clock: DayClock;
  /** When his export was made: what he typed later is not on the page. */
  exported: Date;
  /** The band's minutes, oldest first (seconds). */
  minutes: { at: number; steps: number }[];
};

const VITALS: [string, string, string][] = [
  ["hrRest", "Battito a riposo", ""],
  ["hrMean", "Battito medio", ""],
  ["hrMin", "Battito minimo", ""],
  ["hrMax", "Battito massimo", ""],
  ["stressMean", "Stress (1–100)", ""],
  ["spo2Mean", "Ossigeno nel sangue", " %"],
];
const STAGES: [string, string, string][] = [
  ["deepMin", "profondo", "#5b6ee0"],
  ["lightMin", "leggero", "#8ea0ff"],
  ["remMin", "REM", "#c79bff"],
  ["awakeMin", "sveglio", "#ffb86b"],
];
/** What the file has and lifeos would not take. */
const LEFT: [string, string][] = [
  [
    "Breathing",
    "the rates look right, but their times are spread at a guess (some fall after you were up). One night is too little to trust. Look again after a week.",
  ],
  [
    "The time of each heart beat",
    "a good base for heart rate variability one day, one number a night. Less than half of the night is clean enough, and it is thousands of rows. They stay in the band’s file, nothing is lost.",
  ],
  [
    "Heart rate, stress and oxygen, minute by minute",
    "1.440 rows a day to say what six numbers say. The heart rate during a sessione can be read from the file later.",
  ],
  [
    "The order of the sleep stages",
    "the minutes of each stage are taken; when each one came needs a picture of its own first.",
  ],
  [
    "Calories and distance",
    "the app learns what you spend from food and weight, and that is more exact than a wrist.",
  ],
  ["Standing", "its unit is not known, and «In piedi oggi» is another thing."],
  ["Vitality", "Xiaomi’s own score, with no public rule behind it."],
  [
    "Training load, recovery, workouts",
    "empty: they fill only when you start a workout on the band.",
  ],
  ["Battery", "about the band, not about you."],
];

const n = (x: number) => Math.round(x).toLocaleString("it-IT", { useGrouping: "always" });
const hm = (min: number) =>
  `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
const FROM_H = -4;
const HOURS = 32;

export function page(d: Dry): string {
  const at = (day: string, h: number) =>
    instantAt(day, h * 60, { ...d.clock, boundaryMin: 0 }).getTime();
  const clockOf = (x: Date) => {
    const m = localParts(x, d.clock.timeZone).minute;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  };
  const title = (day: string) =>
    new Date(day + "T12:00Z").toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });

  const first = d.minutes[0]!.at * 1000;
  /** The day's count at a minute: the next reading, less the steps made after that minute. */
  const countAt = (placed: Fact[], t: Date) => {
    const next = placed.find((f) => f.startAt! >= t);
    if (!next) return placed.at(-1)?.values["steps"] ?? null;
    const [a, b] = [t.getTime() / 1000, next.startAt!.getTime() / 1000];
    const after = d.minutes.filter((m) => m.at > a && m.at <= b);
    return next.values["steps"]! - after.reduce((x, m) => x + m.steps, 0);
  };

  const section = (day: string) => {
    const x = (t: Date) =>
      Math.min(
        100,
        Math.max(0, ((t.getTime() - at(day, FROM_H)) / (HOURS * 36e5)) * 100),
      );
    const own = d.facts.filter((f) => f.day === day);
    const steps = own.filter((f) => "steps" in f.values);
    const placed = steps.filter((f) => f.startAt);
    const his = d.typed.filter((t) => t.day === day && t.values["steps"] !== undefined);
    const total = Math.max(0, ...steps.map((f) => f.values["steps"]!));
    const top = Math.max(1, total, ...his.map((t) => t.values["steps"]!)) * 1.12;
    const y = (v: number) => 100 - (v / top) * 100;
    const pts = placed.map((f) => [x(f.startAt!), y(f.values["steps"]!)] as const);
    const stairs = pts.map(([a, b], i) => (i ? `H${a}V${b}` : `M${a} ${b}`)).join("");
    const bars = pts
      .map(([a, b]) => `<i class="dot band" style="left:${a}%;top:${b}%"></i>`)
      .join("");
    const rings = his
      .filter((t) => t.start)
      .map((t) => {
        const v = t.values["steps"]!;
        return `<i class="dot typed" style="left:${x(t.start!)}%;top:${y(v)}%"></i>`;
      })
      .join("");
    const ticks = Array.from({ length: HOURS / 4 + 1 }, (_, i) => {
      const h = (FROM_H + i * 4 + 24) % 24;
      return `<span style="left:${(i * 400) / HOURS}%">${String(h).padStart(2, "0")}</span>`;
    }).join("");

    const nights = d.nights.filter((k) => k.read.some((s) => s.day === day));
    const bar = (s: Span, read: boolean) => {
      const band = s.source === "device";
      const [a, b] = [x(s.start), x(s.end)];
      return `<i class="night ${band ? "band" : "typed"}${read ? "" : " kept"}" style="left:${a}%;width:${b - a}%"></i>`;
    };
    const nightBars = nights
      .map(
        (k) =>
          k.read.map((s) => bar(s, true)).join("") +
          k.kept.map((s) => bar(s, false)).join(""),
      )
      .join("");

    const both = [
      ...his.map((t) => ({ source: t.source })),
      ...steps.map(() => ({ source: "device" })),
    ];
    const reads = stepsRead(both)[0]?.source === "device" ? "the band’s" : "yours";
    const lastTyped = [...his].sort((a, b) => +(a.start ?? 0) - +(b.start ?? 0)).at(-1);
    const then = lastTyped?.start ? countAt(placed, lastTyped.start) : null;
    const gap = then === null ? null : lastTyped!.values["steps"]! - then;
    const late = placed.length > 0 && first >= at(day, 4) && first < at(day, 24);
    const stepsText = steps.length
      ? `<p><b>Passi</b> ${steps.length} ${steps.length === 1 ? "reading" : "readings"} from the band, <b class="b">${n(total)}</b> for the day. ${
          lastTyped
            ? `You typed ${his.length === 1 ? "once" : his.length + " times"}, last <b class="t">${n(lastTyped.values["steps"]!)}</b>${lastTyped.start ? " at " + clockOf(lastTyped.start) : ""}${
                gap === null
                  ? ""
                  : `; the band had ${n(then!)} by then (${gap === 0 ? "the same" : n(Math.abs(gap)) + (gap > 0 ? " fewer" : " more")})`
              }.`
            : "Nothing typed that this page knows of."
        } The app would read <b>${reads}</b>${his.length ? "; yours stay, not read" : ""}.${
          late
            ? ` The phone first read the band at ${clockOf(new Date(first))}: the steps before are in the day’s total, their hour is not known, so the picture starts there.`
            : ""
        }</p>`
      : `<p><b>Passi</b> nothing to write yet: the app’s day starts at 04:00 and the file ends before. ${his.length ? "The app reads yours." : ""}</p>`;

    const sleepText = nights.length
      ? nights
          .map((k) => {
            const s = k.read[0]!;
            const last = k.read.at(-1)!;
            const o = k.kept[0];
            const parts = STAGES.filter(([f]) => s.values[f] !== undefined);
            const sum = parts.reduce((a, [f]) => a + s.values[f]!, 0);
            const who = k.from === "band" ? "the band’s" : "yours";
            return `<p><b>Sonno</b> ${clockOf(s.start)} to ${clockOf(last.end)}, ${hm(Math.round((+last.end - +s.start) / 60000))} in bed. ${
              o
                ? `${k.from === "band" ? "You typed" : "The band says"} ${clockOf(o.start)} to ${clockOf(k.kept.at(-1)!.end)}.`
                : k.from === "band"
                  ? "No typed night that this page knows of."
                  : "The band has no night here."
            } The app would read <b>${who}</b>${k.differ ? " and say that the two differ" : ""}.</p>${
              sum
                ? `<div class="stages">${parts
                    .filter(([f]) => s.values[f]! > 0)
                    .map(
                      ([f, , c]) => `<i style="flex:${s.values[f]};background:${c}"></i>`,
                    )
                    .join("")}</div><ul class="key">${parts
                    .map(
                      ([f, w, c]) =>
                        `<li><i style="background:${c}"></i>${w} ${s.values[f]! >= 60 ? hm(s.values[f]!) : s.values[f] + " min"}</li>`,
                    )
                    .join("")}</ul>`
                : ""
            }`;
          })
          .join("")
      : `<p><b>Sonno</b> no night of the band’s ends on this day in the file.</p>`;

    const v = own.find((f) => "hrMean" in f.values || "hrRest" in f.values);
    const body = v
      ? `<p><b>One row for the body’s day</b>, new: you never typed these, so there is nothing to compare.${v.whole ? "" : " <b>The day had just begun</b> when the file was made: later readings would replace these numbers."}</p><ul class="tiles">${VITALS.filter(
          ([f]) => v.values[f] !== undefined,
        )
          .map(([f, w, u]) => `<li><b>${n(v.values[f]!)}${u}</b>${w}</li>`)
          .join("")}</ul>`
      : "";

    const drawn = steps.length + his.length + nights.length > 0;
    const picture = `<div class="pic"><div class="plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${
      pts.length
        ? `<path class="fill" d="${stairs}H${pts.at(-1)![0]}V100H${pts[0]![0]}Z"/><path class="line" d="${stairs}"/>`
        : ""
    }</svg>${bars}${rings}${total ? `<em style="left:${pts.at(-1)?.[0] ?? 100}%;top:${y(total)}%">${n(total)}</em>` : ""}</div>
<div class="nights">${nightBars}</div><div class="axis">${ticks}</div></div>`;
    return `<section><h2>${title(day)}</h2>
${drawn ? picture : ""}
${stepsText}${sleepText}${body}</section>`;
  };

  const stamp = (x: Date) =>
    x.toLocaleString("en-GB", {
      timeZone: d.clock.timeZone,
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    });
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The band, a dry run</title><style>${CSS}</style>
<main><h1>What the band would write in lifeos</h1>
<p>A try on a copy. <b>Nothing was written in the app.</b> The band’s file goes to ${stamp(new Date(d.minutes.at(-1)!.at * 1000))}; what you typed is known to ${stamp(d.exported)}, so anything you typed later is missing here.</p>
<ul class="key"><li><i class="k band"></i>the band: Passi so far, Sonno below</li><li><i class="k typed"></i>typed by you</li></ul>
<p class="soft">Each picture runs from 20:00 the evening before to 04:00 the night after. The app’s day turns at 04:00, so steps made at 01:00 belong to the evening before.</p>
${d.days.map(section).join("\n")}
<section><h2>Which one the app would read</h2>
<p><b>Passi</b> A day with the band’s readings reads the band’s. What you typed stays, not read.</p>
<p><b>Sonno</b> Bed and wake both within 30 minutes of yours: the band’s times, your «Qualità». Further apart: yours, and the app says that the two differ until you delete one. A night you typed is never changed or removed. A night of the band’s that you delete does not come back.</p></section>
<section><h2>Left out, and why</h2><p>Say so if you want one of these.</p><dl>${LEFT.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl></section></main></html>
`;
}

const CSS = `:root{color-scheme:dark;--g:#12141a;--p:#1b1e27;--i:#e9ebf2;--s:#a3a9b8;--b:#4fd1b5;--t:#ffb86b}
*{box-sizing:border-box}body{margin:0;background:var(--g);color:var(--i);font:16px/1.5 system-ui,sans-serif}
main{max-width:760px;margin:auto;padding:20px 14px 48px}h1{font-size:24px;line-height:1.2;margin:0 0 12px}h2{font-size:19px;margin:0 0 12px}
p{margin:0 0 10px}.soft,dd{color:var(--s)}section{background:var(--p);border-radius:14px;padding:16px 14px;margin:16px 0}
.pic{margin:0 0 14px}.plot{position:relative;height:150px;border-bottom:1px solid #343947}.plot svg{position:absolute;inset:0;width:100%;height:100%}
.fill{fill:var(--b);opacity:.16}.line{fill:none;stroke:var(--b);stroke-width:2;vector-effect:non-scaling-stroke}
.dot{position:absolute;width:7px;height:7px;margin:-3.5px;border-radius:50%;background:var(--b)}
.dot.typed{width:13px;height:13px;margin:-6.5px;background:none;border:2.5px solid var(--t)}
.plot em{position:absolute;transform:translate(-100%,-125%);font-style:normal;font-weight:600;color:var(--b)}
.nights{position:relative;height:26px;margin-top:6px}.night{position:absolute;top:2px;height:12px;border-radius:6px;background:#8ea0ff}
.night.typed{top:16px;height:8px;background:none;border:2px solid var(--t)}.night.typed:not(.kept){background:var(--t)}.night.band.kept{opacity:.45}
.axis{position:relative;height:18px;font-size:12px;color:var(--s)}.axis span{position:absolute;transform:translateX(-50%)}.axis span:first-child{transform:none}.axis span:last-child{transform:translateX(-100%)}
.b{color:var(--b)}.t{color:var(--t)}.stages{display:flex;gap:2px;height:14px;border-radius:7px;overflow:hidden;margin:0 0 8px}
ul{list-style:none;padding:0;margin:0 0 12px}.key{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:14px;color:var(--s)}.key i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
.k.band{background:var(--b)}.k.typed{border:2.5px solid var(--t);border-radius:50%!important}
.tiles{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:0}.tiles li{background:#252936;border-radius:10px;padding:10px 12px;font-size:14px;color:var(--s)}.tiles b{display:block;font-size:20px;color:var(--i)}
@media(min-width:600px){.tiles{grid-template-columns:repeat(3,1fr)}}dt{font-weight:600}dd{margin:0 0 10px}`;
