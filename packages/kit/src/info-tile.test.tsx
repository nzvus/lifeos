import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InfoTile } from "./InfoTile";
import { Score, type CriteriaData } from "./Score";

describe("InfoTile — an explained fact, whole in place on a tap (PAT-51, VIS-111; Q-235 (a))", () => {
  it("shut: two lines, a button that opens, the corner where a tap shows more, no «?» (Q-471 (A))", () => {
    const html = renderToStaticMarkup(
      <InfoTile
        title="Regolarità"
        note="· 12 su 20"
        text="Quanto l'ora in cui ti addormenti somiglia a quella delle sere prima."
        explain={{ tone: "var(--crit-1)", source: "Phillips 2017" }}
        why={{ href: "/come?modello=sleep#c-regularity", label: "Come valutiamo" }}
      />,
    );
    // a source to show: a tap shows more, so the corner «a tap opens» (Q-462 (A))
    expect(html).toContain('class="k-infotile explain k-opens"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("href=");
    // the source only once it is whole
    expect(html).not.toContain("Phillips 2017");
  });

  it("open from the start: whole, its source, no fold to tap, no corner", () => {
    const html = renderToStaticMarkup(
      <InfoTile
        title="Sale"
        text="Tutto il testo."
        explain={{ open: true, source: "OMS 2015" }}
      />,
    );
    expect(html).toContain('class="k-infotile explain whole"');
    expect(html).toContain("OMS 2015");
    expect(html).not.toContain("<button");
  });

  it("nothing more to show (no source, the words fit): no corner (Q-471 (A))", () => {
    const html = renderToStaticMarkup(
      <InfoTile title="Lessato" text="Breve." explain={{}} />,
    );
    expect(html).toContain('class="k-infotile explain"');
    expect(html).not.toContain("k-opens");
  });

  it("the plain tile is unchanged: a line with its «?»", () => {
    const html = renderToStaticMarkup(
      <InfoTile text="Niente" why={{ href: "/x", label: "Perché" }} />,
    );
    expect(html).toMatch(/^<p class="k-infotile">/);
  });

  it("a voto's picked criterion is this tile, with no «?» (Q-471 (A))", () => {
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
      <Score data={data} initialOpen initialPick="regularity" />,
    );
    expect(html).toContain("k-infotile explain");
    // no «?» (Q-471 (A), W-150)
    expect(html).not.toContain("<a ");
  });
});

describe("one shape for every information tile (PAT-51, VIS-111; the user's 26 Dec)", () => {
  const T = { title: "Regolarità", text: "Quanto le notti si somigliano." };
  const all = {
    plain: <InfoTile {...T} />,
    doubt: <InfoTile {...T} doubt />,
    why: <InfoTile {...T} why={{ href: "/x", label: "Perché" }} />,
    explain: <InfoTile {...T} explain={{ source: "Phillips 2017" }} />,
    open: (
      <InfoTile {...T} explain={{ open: true, tone: "red", source: "Phillips 2017" }} />
    ),
    shut: <InfoTile {...T} explain={{}} shut={{ run: () => {} }} />,
  };
  const run =
    '<span class="ln"><b class="nm">Regolarità</b>: Quanto le notti si somigliano.</span>';
  it.each(Object.entries(all))(
    "%s: the name in bold, a colon, the text, one run",
    (_, tile) => {
      expect(renderToStaticMarkup(tile)).toContain(run);
    },
  );
  it("a note stays on the run, between the name and its colon", () => {
    for (const more of [{}, { explain: {} }])
      expect(
        renderToStaticMarkup(<InfoTile {...T} {...more} note="· 12 su 20" />),
      ).toContain(
        '<b class="nm">Regolarità</b><span class="nt"> · 12 su 20</span>: Quanto',
      );
  });
  it("no name only where it stands whole under the head that says it", () => {
    const html = renderToStaticMarkup(
      <InfoTile text={T.text} explain={{ open: true }} />,
    );
    expect(html).toContain('<span class="ln">Quanto le notti si somigliano.</span>');
    // @ts-expect-error a shut explained fact always says its name
    renderToStaticMarkup(<InfoTile text={T.text} explain={{}} />);
  });
  it("no words: the name alone, with no colon after it", () => {
    expect(
      renderToStaticMarkup(<InfoTile title="Sale" text="" explain={{}} />),
    ).toContain('<b class="nm">Sale</b></span>');
  });

  // a second shape can only come back by a hand-made tile: the class is one file's
  it("its class is written in InfoTile.tsx only", () => {
    const root = path.resolve(__dirname, "../../..");
    const files = ["packages", "shells"].flatMap((d) =>
      fs
        .readdirSync(path.join(root, d), { recursive: true, encoding: "utf8" })
        .filter((f) => /\.tsx?$/.test(f) && !/node_modules|\.next|\.test\./.test(f))
        .map((f) => path.join(d, f)),
    );
    expect(files.length).toBeGreaterThan(500);
    const by = files.filter((f) =>
      fs.readFileSync(path.join(root, f), "utf8").includes("k-infotile"),
    );
    expect(by).toEqual([path.join("packages", "kit", "src", "InfoTile.tsx")]);
  });
});
