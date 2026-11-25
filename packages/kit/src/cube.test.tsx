import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Cube, firstCut, type CubeData } from "./Cube";

const words: CubeData["words"] = {
  sets: "Le serie",
  parts: "Per esercizio",
  groups: "Per muscolo",
  time: "Nel tempo",
  done: "fatto",
  plan: "previsto",
  last: "l'ultima volta",
  record: "record",
  timeCap: "volume",
  weekCap: "serie in 7 giorni",
};
const part = (key: string, record = false) => ({
  key,
  name: key,
  groups: ["petto"],
  hue: "chest",
  sets: [
    { work: 200, label: "10 × 20 kg", warmup: true, pct: 0.3 },
    { work: 500, label: "8 × 62,5 kg", record, pct: 1.04, rir: 1 },
  ],
  plan: [
    { work: 0, label: "", warmup: true },
    { work: 500, label: "8 × 62,5 kg", pct: 1.04 },
  ],
  last: [
    { work: 200, label: "10 × 20 kg", warmup: true, pct: 0.3 },
    { work: 480, label: "8 × 60 kg", pct: 0.98 },
  ],
  over: [70, 75, 79],
  best: { value: record ? "record" : "pari", record },
});

describe("Cube (PAT-106)", () => {
  it("opens on the cut that says most today: a record, else a muscle under its band, else the sets", () => {
    expect(firstCut({ parts: [part("a", true)], groups: [], sessions: [], words })).toBe(
      "parts",
    );
    expect(
      firstCut({
        parts: [part("a")],
        groups: [{ name: "petto", sets: 6, band: [10, 20] }],
        sessions: [],
        words,
      }),
    ).toBe("groups");
    expect(firstCut({ parts: [part("a")], groups: [], sessions: [], words })).toBe(
      "sets",
    );
  });

  it("draws its four cuts as chips; each set with its plan dashed and the last time faint, in its muscle's colour (§287)", () => {
    const html = renderToStaticMarkup(
      <Cube d={{ parts: [part("a")], groups: [], sessions: [], words }} />,
    );
    for (const w of [
      "Le serie",
      "Per esercizio",
      "Per muscolo",
      "Nel tempo",
      "previsto",
      "ultima volta",
    ])
      expect(html).toContain(w);
    expect(html).toContain('class="plan"');
    expect(html).toContain('class="last"');
    expect(html).toContain("mu-chest");
    expect(html).toContain("bar warm");
    expect(html).toContain('aria-pressed="true"');
  });
});
