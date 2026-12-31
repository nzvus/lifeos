"use client";
/** «Ripeti»'s open block in the gallery (PL-44): new, its hour open, a part, one that repeats, how it
 * waits while that is read. */
import { Repeat, RepeatWait, type RepeatAt } from "@lifeos/kit";

const WEEK = [1, 2, 3, 4, 5, 6, 7];
const SAMPLES: {
  key: string;
  days: number[];
  at: RepeatAt;
  clock?: boolean;
  repeats?: boolean;
}[] = [
  { key: "new", days: WEEK, at: { minute: 490 } },
  { key: "hour", days: WEEK, at: { minute: 490 }, clock: true },
  { key: "part", days: [1, 3, 5], at: { part: "evening" } },
  { key: "kept", days: WEEK, at: { minute: 780 }, repeats: true },
];

export function RepeatSample() {
  return (
    <section className="k-section g2" id="ripeti" aria-label="Ripeti">
      <h2>Ripeti</h2>
      {SAMPLES.map(({ key, repeats = false, ...s }) => (
        <div key={key} className="k-box food sub-breakfast bands">
          <div className="k-zones">
            <Repeat
              {...s}
              hour={490}
              repeats={repeats}
              differs={repeats}
              reveal={false}
              onSave={() => {}}
              onStop={() => {}}
            />
          </div>
        </div>
      ))}
      <div className="k-box food sub-breakfast bands">
        <div className="k-zones">
          <RepeatWait />
        </div>
      </div>
    </section>
  );
}
