import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { Box, RowScore } from "./Box";
import { PlanBox } from "./PlanBox";
import { loadInside } from "./inside-late";
import { FAN_FROM, Score, ScoreBars, zoom, type CriteriaData } from "./Score";

// what a criterion grows into comes late (W-237)
beforeAll(async () => void (await loadInside()));

const meal: CriteriaData = {
  value: 71,
  parts: [
    {
      name: "densità di nutrienti",
      key: "density",
      short: "densità",
      icon: "nmicro",
      score: 0.26,
      weight: 0.35,
    },
    { name: "limiti", key: "limits", icon: "alert-triangle", score: 1, weight: 0.23 },
    { name: "valore", key: "value", icon: "wallet", score: 0.75, weight: 0.12 },
    { name: "sazietà", key: "satiety", score: 1, weight: 0.08 },
    {
      name: "qualità dei carboidrati",
      key: "carbsQuality",
      short: "q. carbo",
      score: 0.99,
      weight: 0.09,
      split: { a: 2, b: 1 },
      why: "Fibra per grammo di carboidrati.",
      against: "rispetto a una regola fissa",
    },
    { name: "qualità dei grassi", key: "fatQuality", score: 0.9, weight: 0.13 },
  ],
  missing: ["porzione (conta nel giorno)"],
  how: "/oggi/andamento/come-valutiamo?modello=food",
};
const sleep: CriteriaData = {
  value: 64,
  parts: [
    { name: "Durata", key: "duration", score: 0.8, weight: 0.65 },
    { name: "Regolarità", key: "regularity", score: 0.5, weight: 0.35 },
  ],
  missing: [],
};

describe("Voto — one element for every voto (VIS-113)", () => {
  it("one zoom of the scale: 40 at the inner quarter, 70 at 55 %, 100 at the rim", () => {
    expect(zoom(0)).toBe(0);
    expect(zoom(0.4)).toBeCloseTo(0.25);
    expect(zoom(0.7)).toBeCloseTo(0.55);
    expect(zoom(1)).toBeCloseTo(1);
  });
  it("shut: the bars strip and the number tile with its level, one button that opens it", () => {
    const h = renderToStaticMarkup(<Score data={meal} />);
    expect(h).toContain('class="k-voto shut"');
    expect(h).toContain("k-voto-bars small");
    expect(h).toContain('aria-expanded="false"');
    expect(h).toMatch(/k-voto-num big[^]*>71<[^]*class="k-level"[^]*width:71%/);
    expect(h).not.toContain("k-kcell");
  });
  it(`open, from ${FAN_FROM} criteria: the fan, then the side column and the criteria by points lost`, () => {
    const h = renderToStaticMarkup(<Score data={meal} initialOpen />);
    expect(h).toContain("k-voto-fan");
    expect(h.match(/class="k-voto-wedge"/g)).toHaveLength(6);
    expect(h).toContain('aria-label="a ventaglio"');
    expect(h).toContain('aria-label="a barre"');
    const order = [
      ...h.matchAll(/<span class="k-kname k-clip">(?:<svg[^]*?<\/svg>)?([^<]+)</g),
    ].map((m) => m[1]);
    // densità loses 26, value 3, q. fat 1; what does not count comes last
    expect(order.slice(0, 3)).toEqual(["densità", "valore", "qualità dei grassi"]);
    expect(order.at(-1)).toBe("porzione");
    expect(h).toContain("−26");
    expect(h).toContain("/35");
  });
  it("its caller's line: once, under the criteria, only open", () => {
    const says = { ...meal, says: "ti tiene di più: più acqua" };
    const open = renderToStaticMarkup(<Score data={says} initialOpen />);
    expect(open).toMatch(
      /<span class="k-meta">ti tiene di più: più acqua<\/span><\/div>$/,
    );
    expect(renderToStaticMarkup(<Score data={says} />)).not.toContain("ti tiene");
    expect(renderToStaticMarkup(<Score data={meal} initialOpen />)).not.toContain(
      "k-meta",
    );
  });
  it("under five criteria: the bars, no view buttons, the number alone in the side", () => {
    const h = renderToStaticMarkup(<Score data={sleep} initialOpen />);
    expect(h).not.toContain("k-voto-fan");
    expect(h).toContain("k-voto-bars");
    expect(h).not.toContain("a ventaglio");
  });
  it("a criterion picked: the rest dimmed, its row grown into its «Come valutiamo» (PAT-51)", () => {
    const h = renderToStaticMarkup(
      <Score data={meal} initialOpen initialPick="carbsQuality" />,
    );
    expect(h).toContain('class="k-kcell picked"');
    expect(h.match(/class="k-kcell dim"/g)).toHaveLength(5);
    expect(h).toContain("Fibra per grammo di carboidrati.");
    expect(h).toContain("rispetto a una regola fissa");
    // no «?» on a «cos'è» (Q-471 (A), W-150): its words are the explanation
    expect(h).not.toContain("come-valutiamo?modello=food#c-carbsQuality");
  });
  it("its bar split by part (MOD-61, VIS-107): the lit part stays, the other dims", () => {
    const h = renderToStaticMarkup(
      <Score
        data={meal}
        initialOpen
        filter={{ lit: null, wide: [], picked: [null, () => {}], part: "a" }}
      />,
    );
    const bar = h.split("q. carbo")[1]!.split("</button>")[0]!;
    expect(bar.match(/<i /g)).toHaveLength(2);
    expect(bar).toContain("opacity:0.18");
  });
  it("its parts add up to its grade, largest first, none too faint (Q-637 (a))", () => {
    const h = renderToStaticMarkup(
      <Score
        data={{
          value: 60,
          missing: [],
          parts: [
            { name: "sforzo", score: 0.6, weight: 1, split: { a: 1, b: 3, c: 1, d: 0 } },
          ],
        }}
        initialOpen
      />,
    );
    const bar = h.split('class="k-bar"')[1]!.split("</span>")[0]!;
    const widths = [...bar.matchAll(/width:([\d.]+)%/g)].map((m) => Number(m[1]));
    expect(widths).toEqual([36, 12, 12]);
    expect(bar).toMatch(/opacity:1[^]*opacity:0\.8[^]*opacity:0\.64/);
  });
  it("a comparison: a paler stretch only where higher, its edge alone where lower", () => {
    const h = renderToStaticMarkup(
      <ScoreBars
        parts={meal.parts}
        compare={{ label: "Lidl", value: 60, scores: { density: 0.5, limits: 0.8 } }}
        W={300}
        H={150}
      />,
    );
    expect(h.match(/k-voto-morefill/g)).toHaveLength(1);
    expect(h.match(/k-voto-lessfill/g)).toHaveLength(1);
  });
  it("open, the chart reaches only to the 70 when nothing passes it (Q-177 (a))", () => {
    const low = [{ key: "a", name: "a", score: 0.3, weight: 1 }];
    const top = renderToStaticMarkup(<ScoreBars parts={low} W={300} H={150} />);
    expect(top).toMatch(/y1="0\.00"[^>]*k-voto-l70/);
    // one criterion above 70, or a comparison above it: the whole 0-100 again
    const high = [...low, { key: "b", name: "b", score: 0.9, weight: 1 }];
    expect(renderToStaticMarkup(<ScoreBars parts={high} W={300} H={150} />)).not.toMatch(
      /y1="0\.00"[^>]*k-voto-l70/,
    );
    expect(
      renderToStaticMarkup(
        <ScoreBars
          parts={low}
          compare={{ label: "x", value: 80, scores: { a: 0.8 } }}
          W={300}
          H={150}
        />,
      ),
    ).not.toMatch(/y1="0\.00"[^>]*k-voto-l70/);
    // the shut strip keeps one scale
    expect(
      renderToStaticMarkup(<ScoreBars parts={low} W={300} H={150} small />),
    ).not.toMatch(/y1="0\.00"[^>]*k-voto-l70/);
  });
  it("a comparison stands with no words: a criterion tapped says it (PAT-115)", () => {
    const compare = { label: "Lidl", value: 60, scores: { density: 0.5, limits: 0.8 } };
    const draw = (pick: string | null) =>
      renderToStaticMarkup(
        <Score data={{ ...meal, compare }} initialOpen initialPick={pick} />,
      );
    expect(draw(null)).not.toMatch(/Lidl/);
    expect(draw("density")).toContain("24 sotto «Lidl» (60 in tutto), qui 50.");
    expect(draw("limits")).toContain("20 sopra «Lidl» (60 in tutto), qui 80.");
    // the same there, or not judged there: nothing of it is drawn, nothing said
    expect(draw("value")).not.toContain("Lidl");
  });
  it("a Box opened shows its voto shut; a shut row its number alone (VIS-43)", () => {
    const open = renderToStaticMarkup(
      <Box
        entry={{ fam: "sleep", title: "Sonno", score: sleep }}
        expanded
        onToggle={() => {}}
      />,
    );
    expect(open).toContain("k-voto shut");
    const row = renderToStaticMarkup(
      <Box entry={{ fam: "sleep", title: "Sonno", score: sleep }} density="row" />,
    );
    expect(row).toMatch(new RegExp(`k-rvoto"[^>]*>${sleep.value}<`));
    expect(row).not.toContain("k-sky");
  });
});

describe("a voto not known in a list (VIS-43, PAT-55, Q-636 (a))", () => {
  const unscored = [
    { name: "densità", score: 0, weight: 0.5, unknown: true as const },
    { name: "limiti", score: 0, weight: 0.3 },
    { name: "varietà", score: 0.85, weight: 0.2 },
  ];
  const entry = { fam: "meal", title: "Gnocchi", unscored };
  const row = renderToStaticMarkup(
    <RowScore score={{ value: null, parts: unscored, missing: [] }} />,
  );
  it("a shut row says «?», never a number; opened, each criterion and where it stands", () => {
    const shut = renderToStaticMarkup(<PlanBox entry={entry} density="row" />);
    expect(shut).toContain('k-rvoto none">?<');
    expect(shut).toContain("voto non noto");
    const open = renderToStaticMarkup(<PlanBox entry={entry} density="row" startOpen />);
    expect(open).toMatch(/densità[^]*\?[^]*limiti[^]*>0<[^]*varietà[^]*>85</);
  });
  it("its small bars in the usual tile: the unknown turned off, no number, no word", () => {
    expect(row).toMatch(/k-sky mini[^]*k-voto-bars small unscored/);
    expect(row.match(/k-voto-unknown/g)).toHaveLength(1);
    expect(row).not.toContain("k-vn");
    expect(row).not.toMatch(/non so/i);
  });
  it("a known 0 keeps its foot inside the drawing", () => {
    expect(row).toContain('y="28.00"');
  });
});

describe("an esercizio's voto: its list alone, the time chart in place of fan and bars (VIS-115)", () => {
  it("always open, no chart, no view buttons, no strip: the number and the criteria", () => {
    const h = renderToStaticMarkup(<Score data={meal} list />);
    expect(h).toContain("k-voto open");
    expect(h).not.toContain("k-voto-fan");
    expect(h).not.toContain("k-voto-bars");
    expect(h).not.toContain("a ventaglio");
    expect(h).not.toContain("k-voto-numbtn");
    expect(h).toContain("k-voto-num");
    expect(h).toContain("−26");
  });
});

describe("one grid for every list of measures (VIS-114)", () => {
  it("the criteria are the k-kcols grid: cells and a numbers column", () => {
    const h = renderToStaticMarkup(<Score data={sleep} initialOpen />);
    expect(h).toMatch(
      /class="k-kcols" role="group" aria-label="criteri"[^]*k-kcells[^]*k-knums/,
    );
  });
  it("PAT-13, W-273 (5): a criterion's part is a row of the grid, right under its own, in its colour", () => {
    const html = renderToStaticMarkup(
      <Score data={meal} initialOpen initialPick="limits" />,
    );
    const rows = html.split(/(?=<div class="k-(?:krow|grownpart))/).slice(1);
    const at = rows.findIndex((r) => r.startsWith('<div class="k-krow k-grown"'));
    expect(rows[at]).toContain("limiti");
    expect(rows[at]).toContain("--kin:var(--crit-2)");
    expect(rows[at + 1]).toMatch(
      /^<div class="k-grownpart tinted" style="--kin:var\(--crit-2\)/,
    );
    expect(rows[at + 1]).toContain("23 su 23");
    expect(html.match(/k-grownpart/g)).toHaveLength(1);
    expect(renderToStaticMarkup(<Score data={meal} initialOpen />)).not.toContain(
      "k-grown",
    );
  });
  it("W-169: the panel is as tall as five rows and what one grows into, by layout alone", () => {
    const h = renderToStaticMarkup(
      <Score data={meal} initialOpen initialPick="limits" />,
    );
    // seven rows: two of 28 px and their gaps kept out of its height
    expect(h).toContain('aria-label="criteri" style="margin-bottom:-62px"');
    expect(h).toContain('<div class="k-voto-body">');
    const few = renderToStaticMarkup(<Score data={sleep} initialOpen />);
    expect(few).toContain('aria-label="criteri">');
  });
});
