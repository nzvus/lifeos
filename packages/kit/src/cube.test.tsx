import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Cube, firstCut, levelOf, type CubeData } from "./Cube";
import type { TrendData } from "./Trend";

const words: CubeData["words"] = {
  sets: "Le serie",
  parts: "Per esercizio",
  time: "Nel tempo",
  done: "fatto",
  plan: "previsto",
  last: "l'ultima volta",
  record: "record",
  ton: "t",
  e1rm: "e1RM",
  count: "serie",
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
  best: { value: "79 kg", record, delta: record ? 2 : 0 },
});

describe("Cube (PAT-106)", () => {
  it("opens zoomed onto the part it starts on: its sets wide with their loads (an esercizio's box)", () => {
    const d = {
      parts: [part("a")],
      groups: [],
      sessions: [{ work: 500, today: true }],
      words,
    };
    const html = renderToStaticMarkup(<Cube d={d} start="a" />);
    expect(html).toContain("k-cube zoom");
    // one part: no «Per esercizio» chip, no legend (the box's title names it)
    expect(html).not.toContain("Per esercizio");
    expect(html).not.toContain("k-cubelegend");
    expect(renderToStaticMarkup(<Cube d={d} />)).not.toContain("k-cube zoom");
  });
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
    ).toBe("time");
    expect(firstCut({ parts: [part("a")], groups: [], sessions: [], words })).toBe(
      "sets",
    );
  });

  it("with a time chart (VIS-115) never opens on «Nel tempo»: it has no chip then", () => {
    const trend = {
      days: ["2026-11-01", "2026-11-08"],
      lines: [],
      windows: [90],
      words: { window: "", chart: "" },
      glyph: { fam: "train" },
    };
    expect(
      firstCut({
        parts: [part("a")],
        groups: [{ name: "petto", sets: 6, band: [10, 20] }],
        sessions: [],
        words,
        trend,
      }),
    ).toBe("sets");
  });

  it("an exercise's change is the voto's chevrons, never words (his §289)", () => {
    expect(levelOf({ value: "81 kg", record: true, delta: 2 })).toBe("good");
    expect(levelOf({ value: "81 kg", record: false, delta: 0.4 })).toBe("fair");
    expect(levelOf({ value: "81 kg", record: false, delta: 0 })).toBeNull();
    expect(levelOf({ value: "81 kg", record: false, delta: -0.8 })).toBe("bad");
    expect(levelOf({ value: "81 kg", record: false, delta: null })).toBeNull();
  });

  it("draws its three cuts as chips; each set with its plan dashed and the last time faint, in its muscle's colour (§287)", () => {
    const html = renderToStaticMarkup(
      <Cube d={{ parts: [part("a"), part("b")], groups: [], sessions: [], words }} />,
    );
    for (const w of [
      "Le serie",
      "Per esercizio",
      "Nel tempo",
      "previsto",
      "ultima volta",
    ])
      expect(html).toContain(w);
    // the run's key: three tiles, each its line's sample and its word (PAT-106, Q-175)
    expect(html).toContain("k-cubekeytile done");
    expect(html).toContain("k-cubekeytile plan");
    expect(html).toContain("k-cubekeytile last");
    expect(html).toContain('class="plan"');
    expect(html).toContain('class="last"');
    expect(html).toContain("mu-chest");
    expect(html).toContain("bar warm");
    expect(html).toContain('aria-pressed="true"');
  });
  it("a live activity (PAT-63): the sets still to do are dashed columns; zoomed, each column is a button", () => {
    const live = {
      ...part("a"),
      plan: [
        { work: 0, label: "", warmup: true },
        { work: 500, label: "8 × 62,5 kg", pct: 1.04 },
        { work: 500, label: "8 × 62,5 kg", load: "62,5", reps: 8, pct: 1.04 },
      ],
    };
    const d = { parts: [live, part("b")], groups: [], sessions: [], words };
    // «Le serie», every part: two done columns and one planned alone
    const all = renderToStaticMarkup(<Cube d={d} />);
    expect(all.match(/plan only/g)).toHaveLength(1);
    // zoomed with `onSet`: three buttons (two done, one to do), the planned one says its reps
    const zoom = renderToStaticMarkup(<Cube d={d} start="a" onSet={() => {}} />);
    expect(zoom.match(/<button[^>]*class="col/g)).toHaveLength(3);
    expect(zoom).toContain('<span class="rp">8</span></span></button>');
    // without it the columns stay plain (an esercizio's box in the Elenco)
    expect(renderToStaticMarkup(<Cube d={d} start="a" />)).not.toContain(
      'class="col" type',
    );
    expect(renderToStaticMarkup(<Cube d={d} start="a" />)).not.toMatch(
      /<button[^>]*class="col/,
    );
  });
  it("PAT-63: the set a live activity's keys act on is ringed on its column, done or to do; a set of its own still to do is dashed", () => {
    const live = {
      ...part("a"),
      plan: [
        { work: 0, label: "", warmup: true },
        { work: 500, label: "8 × 62,5 kg", pct: 1.04 },
        { work: 500, label: "8 × 62,5 kg", load: "62,5", reps: 8, pct: 1.04 },
      ],
    };
    const d = { parts: [live], groups: [], sessions: [], words };
    const second = renderToStaticMarkup(
      <Cube d={d} start="a" onSet={() => {}} mark={{ part: "a", index: 1 }} />,
    );
    expect(second.match(/class="col lit"/g)).toHaveLength(1);
    // the third column is the planned one, past the two done
    const toDo = renderToStaticMarkup(
      <Cube d={d} start="a" onSet={() => {}} mark={{ part: "a", index: 2 }} />,
    );
    expect(toDo).toMatch(/class="col lit"[^>]*><span class="plan only"/);
    // another part's mark rings nothing here
    expect(
      renderToStaticMarkup(<Cube d={d} start="a" mark={{ part: "b", index: 0 }} />),
    ).not.toContain("lit");
    // a done set put back «to do»: the dashed frame in its place, not a solid bar
    const back = {
      ...live,
      sets: live.sets.map((s, i) => (i === 1 ? { ...s, planned: true } : s)),
    };
    const html = renderToStaticMarkup(
      <Cube d={{ ...d, parts: [back] }} start="a" onSet={() => {}} />,
    );
    expect(html.match(/plan only/g)).toHaveLength(2);
  });
  it("the run's key is three switches (W-54 (3)): each a button that lights its line, none lit at first", () => {
    const html = renderToStaticMarkup(
      <Cube d={{ parts: [part("a"), part("b")], groups: [], sessions: [], words }} />,
    );
    for (const k of ["done", "plan", "last"])
      expect(html).toMatch(
        new RegExp(
          '<button type="button" class="k-cubekeytile ' + k + '" aria-pressed="false"',
        ),
      );
    expect(html).not.toMatch(/class="k-cube[^"]*run-/);
  });
  it("nothing done yet: no change is said against the plan or the last time", () => {
    const none = { ...part("a"), sets: [] };
    const html = renderToStaticMarkup(
      <Cube d={{ parts: [none], groups: [], sessions: [], words }} />,
    );
    expect(html).not.toContain("−100");
    expect(html).not.toContain("-100");
  });
  it("the run's total at its line's end, today against the last time", () => {
    const html = renderToStaticMarkup(
      <Cube d={{ parts: [part("a")], groups: [], sessions: [], words }} start="a" />,
    );
    expect(html).toMatch(/class="tot">0,5 <small>t<\/small>/);
  });
  it("with its time chart (VIS-115): no «Nel tempo», no e1RM panel; one cut left, no chips", () => {
    const trend: TrendData = {
      days: ["2026-11-20", "2026-11-25", "2026-11-30"],
      lines: [
        { key: "forza", name: "Forza", values: [66, 68, 70] },
        { key: "volume", name: "Volume", values: [3, 7, 7], dashed: true },
        { key: "voto", name: "Voto", values: [80, null, 100] },
      ],
      windows: [7, 30, 90],
      words: { window: "ultimi {n} giorni", chart: "nel tempo" },
      glyph: { fam: "train" },
    };
    const html = renderToStaticMarkup(
      <Cube
        d={{ parts: [part("a")], groups: [], sessions: [], words, trend }}
        start="a"
      />,
    );
    expect(html).not.toContain("Nel tempo");
    expect(html).not.toContain("k-cubecuts");
    expect(html).not.toContain("k-cubeover");
    expect(html).toContain("k-cubefocus mu-chest solo");
    expect(html).toContain("k-trend");
  });
});

describe("Cube, a done set changed under its bars (PAT-106, PAT-13, W-129 (23))", () => {
  const d = { parts: [part("a"), part("b")], groups: [], sessions: [], words };
  it("draws what it is given right under «Le serie», after the bars, before the legend", () => {
    const html = renderToStaticMarkup(
      <Cube d={d} start="a" under={<i className="tiles-here" />} />,
    );
    expect(html).toContain("tiles-here");
    expect(html.indexOf("k-cubefocus")).toBeLessThan(html.indexOf("tiles-here"));
    expect(html.indexOf("tiles-here")).toBeLessThan(html.indexOf("k-cubelegend"));
  });
  it("draws nothing of it unzoomed, where no set is a column he taps", () => {
    const html = renderToStaticMarkup(
      <Cube d={d} under={<i className="tiles-here" />} />,
    );
    expect(html).not.toContain("k-cubefocus");
    expect(html).not.toContain("tiles-here");
  });
});

describe("Cube, live (PAT-63, Q-363 (a), Q-364 (a))", () => {
  const d = {
    parts: [part("a"), part("b")],
    groups: [],
    sessions: [{ work: 500, today: true }],
    words,
  };
  it("puts the parts' row first, the add at its head, each chip with its done share", () => {
    const html = renderToStaticMarkup(
      <Cube
        d={d}
        live={{ shares: { a: 0.5, b: 0 }, add: { label: "Aggiungi", onClick: () => {} } }}
      />,
    );
    expect(html).toContain("k-cube live");
    expect(html.indexOf("k-cubelegend")).toBeLessThan(html.indexOf("k-cubecuts"));
    expect(html).toMatch(
      /k-cubelegend[^>]*><button[^>]*class="k-cubekey add"[^>]*aria-label="Aggiungi"/,
    );
    expect(html).toContain("--v:50%");
  });
  it("shows a held chip's verbs in the row's place", () => {
    const html = renderToStaticMarkup(
      <Cube d={d} live={{ shares: {}, held: <button type="button">Cambia</button> }} />,
    );
    expect(html).toContain("k-cubelegend held");
    expect(html).toContain("Cambia");
    expect(html).not.toMatch(/class="k-cubekey[ "]/);
  });
});
