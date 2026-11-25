import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Cube, firstCut, type CubeData } from "./Cube";

const words: CubeData["words"] = {
  sets: "Le serie",
  parts: "Per esercizio",
  groups: "Per muscolo",
  time: "Nel tempo",
  compare: "Confronta",
  timeCap: "e1RM",
  compareCap: "volume",
  weekCap: "serie in 7 giorni",
};
const part = (key: string, record = false) => ({
  key,
  name: key,
  groups: ["petto"],
  sets: [
    { work: 200, label: "10 × 20 kg", warmup: true },
    { work: 500, label: "8 × 62,5 kg", record },
  ],
  last: [{ work: 480, label: "8 × 60 kg" }],
  over: [70, 75, 79],
  best: { value: record ? "record" : "pari", record },
});

describe("Cube (PAT-106)", () => {
  it("opens on the cut that says most today: a record, else a muscle under its band, else the sets", () => {
    expect(firstCut({ parts: [part("a", true)], groups: [], words })).toBe("parts");
    expect(
      firstCut({
        parts: [part("a")],
        groups: [{ name: "petto", sets: 6, band: [10, 20] }],
        words,
      }),
    ).toBe("groups");
    expect(firstCut({ parts: [part("a")], groups: [], words })).toBe("sets");
  });

  it("draws its five cuts as chips, the sets with the last time as ghosts and the warm-up shaded", () => {
    const html = renderToStaticMarkup(
      <Cube d={{ parts: [part("a")], groups: [], words }} />,
    );
    for (const w of [
      "Le serie",
      "Per esercizio",
      "Per muscolo",
      "Nel tempo",
      "Confronta",
    ])
      expect(html).toContain(w);
    expect(html).toContain('class="ghost"');
    expect(html).toContain("bar warm");
    expect(html).toContain('aria-pressed="true"');
  });
});
