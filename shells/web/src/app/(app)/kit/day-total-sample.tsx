"use client";
/** The day's whole food in the gallery (BD-46): nothing said, all logged, a range, one value, an
 * empty day, one past the bar's usual end, both ends pulled, a range the log has since passed, one
 * on its way to be saved. */
import { useState } from "react";
import { DayTotal, type DaySaid } from "@lifeos/kit";

const DAY = [
  { key: "a", kcal: 420, moment: "breakfast" },
  { key: "b", kcal: 640, moment: "lunch" },
  { key: "c", kcal: 580, moment: "dinner" },
];
const SAMPLES: { key: string; meals: typeof DAY; said: DaySaid }[] = [
  { key: "new", meals: DAY, said: null },
  { key: "whole", meals: DAY, said: "whole" },
  { key: "range", meals: DAY, said: { low: null, high: 4400 } },
  { key: "one", meals: DAY, said: { low: 3000, high: 3000 } },
  { key: "empty", meals: [], said: null },
  { key: "most", meals: DAY.map((m) => ({ ...m, kcal: 14 * m.kcal })), said: null },
  { key: "both", meals: DAY, said: { low: 3200, high: 4400 } },
  ...[3000, 9500, 11000, 12500, 15000, 20000, 30000, 45000].map((k) => ({ key: "tmp" + k, meals: [{ key: "a", kcal: k, moment: "lunch" }], said: null })), // TMP-LEAD
  { key: "passed", meals: DAY, said: { low: 1200, high: 2600 } },
];

function One({ meals, said: from }: (typeof SAMPLES)[number]) {
  const [said, setSaid] = useState(from);
  return <DayTotal meals={meals} said={said} onSay={setSaid} />;
}

export function DayTotalSample() {
  return (
    <section
      className="k-section g2"
      id="tutta-la-giornata"
      aria-label="Il cibo di tutta la giornata"
    >
      <h2>Il cibo di tutta la giornata</h2>
      {SAMPLES.map((s) => (
        <One {...s} key={s.key} />
      ))}
      <DayTotal
        meals={DAY}
        said={{ low: null, high: 4400 }}
        saving
        onSay={() => undefined}
      />
    </section>
  );
}
