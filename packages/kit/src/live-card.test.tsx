import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { LiveCard, type LiveCardData } from "./LiveCard";

const noop = () => {};
const card: LiveCardData = {
  hue: "back",
  label: "Vista successiva",
  serie: {
    label: "Le serie",
    lit: 0,
    onPick: noop,
    bars: [
      { size: 0.8, done: true, judged: "good", top: "40", foot: "11", aria: "serie 1" },
    ],
  },
  keys: { done: "fatto", plan: "previsto", last: "l'ultima volta" },
  session: {
    heads: [
      { icon: { icon: "chart-donut" }, name: "Pull nel tempo", unit: "t" },
      { icon: { icon: "target" }, name: "Settimana", unit: "serie" },
      { icon: { icon: "barbell" }, name: "Oggi", unit: "t" },
    ],
    cells: { label: "Pull nel tempo", cols: [{ size: 0.5, parts: [{ share: 1 }] }] },
    rows: [],
    tiles: [],
  },
};

describe("LiveCard (PAT-63, W-129 (23))", () => {
  it("opens on the serie: the bars, the legend, the dots to the sessione", () => {
    const html = renderToStaticMarkup(<LiveCard {...card} />);
    expect(html).toContain("k-liveviews mu-back");
    expect(html).toContain("k-livedots");
    expect(html).toContain('aria-label="serie 1"');
    expect(html).toContain("l&#x27;ultima volta");
    expect(html).not.toContain("Settimana");
  });
  it("PAT-13 «an open piece», Q-468 (U): a serie's steppers right under its bars, before the legend", () => {
    const steps = {
      label: "La serie",
      steps: [{ key: "reps", label: "Ripetizioni", icon: "repeat", shown: "11" }],
    };
    const html = renderToStaticMarkup(<LiveCard {...card} steps={steps} />);
    const at = (s: string) => html.indexOf(s);
    expect(at("k-liveserie")).toBeGreaterThan(-1);
    expect(at("k-livesteps")).toBeGreaterThan(at("k-liveserie"));
    expect(at("k-livekeys3")).toBeGreaterThan(at("k-livesteps"));
    expect(renderToStaticMarkup(<LiveCard {...card} />)).not.toContain("k-livesteps");
  });
  it("W-211: at rest a bar's words are not there; the lit done bar says its own, one to do none", () => {
    const says = { title: "serie 1 di 3", text: "Perché così" };
    const one = (done: boolean, lit: number) =>
      renderToStaticMarkup(
        <LiveCard
          {...card}
          serie={{ ...card.serie!, lit, bars: [{ ...card.serie!.bars[0]!, done, says }] }}
        />,
      );
    expect(one(false, 0)).not.toContain("Perché così");
    expect(one(true, -1)).not.toContain("Perché così");
    expect(one(true, 0)).toContain("Perché così");
    // under the legend, where the legend's own words open (PAT-112)
    expect(one(true, 0).indexOf("Perché così")).toBeGreaterThan(
      one(true, 0).indexOf("k-livekeys3"),
    );
    expect(one(false, 0)).toContain('aria-expanded="false"');
  });
  it("opens on the sessione's blocks when asked (the gallery's second photo)", () => {
    const html = renderToStaticMarkup(<LiveCard {...card} start={1} />);
    expect(html).toContain("Settimana");
    expect(html).not.toContain('aria-label="serie 1"');
  });
});
