import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PartsBand } from "./PartsBand";
import { EnergyBars } from "./EnergyBars";
import type { EnergyData } from "./energy";

const energy: EnergyData = {
  pasti: [
    { key: "colazione", name: "Colazione", kcal: 500, sub: "breakfast" },
    { key: "pranzo", name: "Pranzo", kcal: 700, sub: "lunch" },
  ],
  target: 2000,
  tone: "var(--heat-good)",
  spend: { end: 2400, sd: 100, sofar: 1200 },
  parts: [
    { key: "base", title: "Base", kcal: 1700, fam: "body", glyph: { fam: "body" } },
    {
      key: "giornata",
      title: "La giornata",
      kcal: 700,
      fam: "day",
      glyph: { fam: "day" },
    },
  ],
  range: null,
  goal: "keep",
};

describe("PartsBand (PAT-102; his §146, §150; his 2 Dec Q-257: the card's two bars at the top)", () => {
  it("hidden until its card is above the screen: no room taken, not reachable", () => {
    const html = renderToStaticMarkup(
      <PartsBand energy={energy} anchor="x" label="Il giorno" />,
    );
    expect(html).toContain('class="k-bandline"');
    expect(html).toContain('class="k-band"');
    expect(html).toContain('aria-hidden="true"');
  });

  it("shown: only the two bars, eaten and consumo (Q-257) — no voto, no kcal tile, no macros; a tap back to the card", () => {
    const html = renderToStaticMarkup(
      <PartsBand energy={energy} anchor="x" label="Il giorno" startShown sky={{}} />,
    );
    expect(html).toContain('class="k-band on sky"');
    expect(html.match(/k-mbar-piece k-ebar/g)).toHaveLength(2);
    expect(html).not.toContain("k-voto");
    expect(html).not.toContain("k-kcaltile");
    expect(html).not.toContain("k-mbar-morph");
    // one button, the whole band
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Il giorno: torna alla scheda"');
  });

  it("the pasto in view lit (§150): the other pasti dimmed in the eaten bar, the consumo untouched", () => {
    const html = renderToStaticMarkup(<EnergyBars d={energy} lit="pranzo" />);
    const eaten = html.slice(
      0,
      html.indexOf("k-mbar-piece k-ebar", html.indexOf("k-mbar-piece k-ebar") + 1),
    );
    expect(eaten.match(/k-mbar-part dim/g)).toHaveLength(1);
    expect(html.match(/k-mbar-part dim/g)).toHaveLength(1);
    // a voce in view that is no pasto of the bar: nothing dimmed
    expect(renderToStaticMarkup(<EnergyBars d={energy} lit="altro" />)).not.toContain(
      " dim",
    );
    // nothing lit: nothing dimmed
    expect(renderToStaticMarkup(<EnergyBars d={energy} />)).not.toContain(" dim");
  });
});
