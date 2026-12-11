import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Box } from "./Box";
import { FAN_FROM, Voto, VotoBars, zoom, type CriteriaData } from "./Voto";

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
  it("shut: the bars strip and the number tile with its wave, one button that opens it", () => {
    const h = renderToStaticMarkup(<Voto data={meal} />);
    expect(h).toContain('class="k-voto shut"');
    expect(h).toContain("k-voto-bars small");
    expect(h).toContain('aria-expanded="false"');
    expect(h).toMatch(/k-voto-num big[^]*class="fill"[^]*>71</);
    expect(h).not.toContain("k-kcell");
  });
  it(`open, from ${FAN_FROM} criteria: the fan, then the side column and the criteria by points lost`, () => {
    const h = renderToStaticMarkup(<Voto data={meal} initialOpen />);
    expect(h).toContain("k-voto-fan");
    expect(h.match(/class="k-voto-wedge"/g)).toHaveLength(6);
    expect(h).toContain('aria-label="a ventaglio"');
    expect(h).toContain('aria-label="a barre"');
    const order = [
      ...h.matchAll(/<span class="k-kname k-clip">(?:<svg[^]*?<\/svg>)?([^<]+)</g),
    ].map((m) => m[1]);
    // densità loses 26, valore 3, q. grassi 1; what does not count comes last
    expect(order.slice(0, 3)).toEqual(["densità", "valore", "qualità dei grassi"]);
    expect(order.at(-1)).toBe("porzione");
    expect(h).toContain("−26");
    expect(h).toContain("/35");
  });
  it("under five criteria: the bars, no view buttons, the number alone in the side", () => {
    const h = renderToStaticMarkup(<Voto data={sleep} initialOpen />);
    expect(h).not.toContain("k-voto-fan");
    expect(h).toContain("k-voto-bars");
    expect(h).not.toContain("a ventaglio");
  });
  it("a criterion picked: ringed, the rest dimmed, its «Come valutiamo» in place (PAT-51)", () => {
    const h = renderToStaticMarkup(
      <Voto data={meal} initialOpen initialPick="carbsQuality" />,
    );
    expect(h).toContain('class="k-kcell picked"');
    expect(h.match(/class="k-kcell dim"/g)).toHaveLength(5);
    expect(h).toContain("Fibra per grammo di carboidrati.");
    expect(h).toContain("rispetto a una regola fissa");
    // the «?» opens the page at this criterion's own part (Q-304 (a))
    expect(h).toContain(
      'href="/oggi/andamento/come-valutiamo?modello=food#c-carbsQuality"',
    );
  });
  it("its bar split by part (MOD-61, VIS-107): the lit part stays, the other dims", () => {
    const h = renderToStaticMarkup(
      <Voto
        data={meal}
        initialOpen
        filter={{ lit: null, wide: [], picked: null, part: "a", onPick: () => {} }}
      />,
    );
    const bar = h.split("q. carbo")[1]!.split("</button>")[0]!;
    expect(bar.match(/<i /g)).toHaveLength(2);
    expect(bar).toContain("opacity:0.18");
  });
  it("a comparison: hatched only where higher, its edge alone where lower", () => {
    const h = renderToStaticMarkup(
      <VotoBars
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
    const top = renderToStaticMarkup(<VotoBars parts={low} W={300} H={150} />);
    expect(top).toMatch(/y1="0\.00"[^>]*k-voto-l70/);
    // one criterion above 70, or a comparison above it: the whole 0-100 again
    const high = [...low, { key: "b", name: "b", score: 0.9, weight: 1 }];
    expect(renderToStaticMarkup(<VotoBars parts={high} W={300} H={150} />)).not.toMatch(
      /y1="0\.00"[^>]*k-voto-l70/,
    );
    expect(
      renderToStaticMarkup(
        <VotoBars
          parts={low}
          compare={{ label: "x", value: 80, scores: { a: 0.8 } }}
          W={300}
          H={150}
        />,
      ),
    ).not.toMatch(/y1="0\.00"[^>]*k-voto-l70/);
    // the shut strip keeps one scale
    expect(
      renderToStaticMarkup(<VotoBars parts={low} W={300} H={150} small />),
    ).not.toMatch(/y1="0\.00"[^>]*k-voto-l70/);
  });
  it("a comparison says what it is: its key names the other and its voto (VIS-113, VIS-112)", () => {
    const h = renderToStaticMarkup(
      <Voto
        data={{
          ...meal,
          compare: { label: "Lidl", value: 60, scores: { density: 0.5, limits: 0.8 } },
        }}
        initialOpen
      />,
    );
    expect(h).toContain(">meglio<");
    expect(h).toContain(">peggio<");
    expect(h).toContain("Lidl 60");
    expect(renderToStaticMarkup(<Voto data={meal} initialOpen />)).not.toContain(
      "k-voto-cmp",
    );
  });
  it("a Box opened shows its voto shut; a shut row keeps the strip (VIS-43)", () => {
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
    expect(row).toMatch(/k-sky mini[^]*k-voto-bars small/);
  });
});

describe("an esercizio's voto: its list alone, the time chart in place of fan and bars (VIS-115)", () => {
  it("always open, no chart, no view buttons, no strip: the number and the criteria", () => {
    const h = renderToStaticMarkup(<Voto data={meal} list />);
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
    const h = renderToStaticMarkup(<Voto data={sleep} initialOpen />);
    expect(h).toMatch(
      /class="k-kcols" role="group" aria-label="criteri"[^]*k-kcells[^]*k-knums/,
    );
  });
  it("PAT-13 «an open piece», Q-470 (V), W-169: a criterion asked, its «cos'è» a row of the criteria's grid, under its row", () => {
    const html = renderToStaticMarkup(
      <Voto data={meal} initialOpen initialPick="limits" />,
    );
    // in the grid, after the names and points, placed by its order: its criterion's + 5
    expect(html).toContain('class="k-kcols asked"');
    const ask = html.indexOf("k-voto-ask");
    expect(ask).toBeGreaterThan(html.indexOf("k-knums"));
    expect(html.slice(ask, ask + 80)).toMatch(/order:\d*5/);
    // the body ends with the grid: nothing of the voto is drawn after the panel
    expect(html.indexOf("k-infotile")).toBeGreaterThan(html.indexOf("k-voto-body"));
    expect(html.slice(html.lastIndexOf("k-infotile"))).not.toContain("k-voto-side");
    // none asked: two columns as before
    const shut = renderToStaticMarkup(<Voto data={meal} initialOpen />);
    expect(shut).not.toContain("k-voto-ask");
    expect(shut).toContain('class="k-kcols"');
  });
});
