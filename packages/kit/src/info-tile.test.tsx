import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InfoTile } from "./InfoTile";
import { Voto, type CriteriaData } from "./Voto";

describe("InfoTile — an explained fact, whole in place on a tap (PAT-51, VIS-111; Q-235 (a))", () => {
  it("shut: one line, a button that says it opens, the «?» to its own part", () => {
    const html = renderToStaticMarkup(
      <InfoTile
        title="Regolarità"
        note="· 12 su 20"
        text="Quanto l'ora in cui ti addormenti somiglia a quella delle sere prima."
        explain={{ tone: "var(--crit-1)", source: "Phillips 2017" }}
        why={{ href: "/come?modello=sleep#c-regularity", label: "Come valutiamo" }}
      />,
    );
    expect(html).toContain('class="k-infotile explain"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('href="/come?modello=sleep#c-regularity"');
    // the source only once it is whole
    expect(html).not.toContain("Phillips 2017");
  });

  it("open from the start: whole, its source, no fold to tap", () => {
    const html = renderToStaticMarkup(
      <InfoTile text="Tutto il testo." explain={{ open: true, source: "OMS 2015" }} />,
    );
    expect(html).toContain('class="k-infotile explain whole"');
    expect(html).toContain("OMS 2015");
    expect(html).not.toContain("<button");
  });

  it("the plain tile is unchanged: a line with its «?»", () => {
    const html = renderToStaticMarkup(
      <InfoTile text="Niente" why={{ href: "/x", label: "Perché" }} />,
    );
    expect(html).toMatch(/^<p class="k-infotile">/);
  });

  it("a voto's picked criterion is this tile, its «?» at the criterion", () => {
    const data: CriteriaData = {
      value: 70,
      parts: [
        {
          name: "regolarità",
          key: "regularity",
          score: 0.6,
          weight: 0.2,
          why: "Ogni sera.",
        },
        { name: "durata", key: "duration", score: 0.8, weight: 0.8 },
      ],
      missing: [],
      how: "/oggi/andamento/come-valutiamo?modello=sleep",
    };
    const html = renderToStaticMarkup(
      <Voto data={data} initialOpen initialPick="regularity" />,
    );
    expect(html).toContain("k-infotile explain");
    expect(html).toContain(
      'href="/oggi/andamento/come-valutiamo?modello=sleep#c-regularity"',
    );
  });
});
