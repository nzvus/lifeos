"use client";
/**
 * The days of one thing in the gallery (W-219, PAT-13): often, rare, both ends with more, a count
 * against its goal, the month with what comes back, a day opened in the row and in the month. A
 * tap opens a day, «+N» brings the next ones. The thing, its days and its numbers are made up.
 */
import { useState, type ComponentProps } from "react";
import { addDays, F, InfoTile, Key, Time, type TimeDays } from "@lifeos/kit";

const TODAY = "2026-12-16";
const every = (from: string, by: number, n: number): TimeDays =>
  Object.fromEntries(
    Array.from({ length: n }, (_, i) => [addDays(from, i * by), { times: 1 }]),
  );
const OFTEN: TimeDays = {
  ...every("2026-10-19", 3, 20),
  "2026-12-09": { times: 2 },
  "2026-12-18": { planned: true },
};
const RARE: TimeDays = {
  "2026-09-02": { times: 1 },
  "2026-10-28": { times: 1 },
  "2026-11-19": { times: 1 },
  "2026-12-08": { times: 1 },
};
const STEPS: TimeDays = Object.fromEntries(
  [7400, 9100, 8300, 5200, 10400, 8800, 6100, 9700, 8200, 4300, 8900, 5600].map(
    (n, i) => [
      addDays("2026-12-05", i),
      { count: { v: n, goal: 8000, unit: "passi" }, said: F.n(n, 0) + " passi" },
    ],
  ),
);
const COMES_BACK: TimeDays = {
  ...OFTEN,
  ...Object.fromEntries(
    ["22", "24", "29", "31"].map((d) => ["2026-12-" + d, { planned: true }]),
  ),
};

type Shown = Partial<ComponentProps<typeof Time>> & { key: string; fam?: string };
const SAMPLES: Shown[] = [
  { key: "often", days: OFTEN, before: 10, after: 7 },
  {
    key: "rare",
    fam: "food",
    days: RARE,
    from: "2026-09-02",
    after: 7,
  },
  {
    key: "ends",
    days: OFTEN,
    from: "2026-12-15",
    to: "2026-12-17",
    before: 10,
    after: 7,
  },
  { key: "count", days: STEPS, from: "2026-12-05", to: TODAY, before: 10 },
  { key: "opened", days: OFTEN, before: 10, after: 7, startDay: "2026-12-18" },
  { key: "month", days: COMES_BACK, repeats: [2, 4], startLevel: 1 },
  { key: "month-count", days: STEPS, startLevel: 1 },
  {
    key: "month-opened",
    days: COMES_BACK,
    repeats: [2, 4],
    startLevel: 1,
    startDay: "2026-12-22",
  },
];

function Sample({ fam = "train", ...s }: Omit<Shown, "key">) {
  const [from, setFrom] = useState(s.from ?? "2026-11-18");
  const [to, setTo] = useState(s.to ?? "2026-12-23");
  return (
    <div className={`k-box fam-${fam} bands is-open`}>
      <div className="k-zones">
        <Time
          days={{}}
          {...s}
          from={from}
          to={to}
          today={TODAY}
          onMore={(side) =>
            side === "before" ? setFrom(addDays(from, -30)) : setTo(addDays(to, 7))
          }
        >
          {(day) => (
            <div className="k-stack g1">
              <InfoTile text={F.day(day)} />
              <Key rank="side">Vai al giorno</Key>
            </div>
          )}
        </Time>
      </div>
    </div>
  );
}

export function DaysSample() {
  return (
    <section className="k-section g2" id="giorni" aria-label="I giorni di una cosa">
      <h2>I giorni di una cosa</h2>
      {SAMPLES.map(({ key, ...s }) => (
        <div key={key} data-state={"days-" + key}>
          <Sample {...s} />
        </div>
      ))}
    </section>
  );
}
