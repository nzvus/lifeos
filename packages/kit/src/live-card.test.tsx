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
  it("opens on the sessione's blocks when asked (the gallery's second photo)", () => {
    const html = renderToStaticMarkup(<LiveCard {...card} start={1} />);
    expect(html).toContain("Settimana");
    expect(html).not.toContain('aria-label="serie 1"');
  });
  it("PAT-40: four muscles and eight esercizi fit; a «+N» in each block's head says and opens the rest", () => {
    const of = (muscles: number, exercises: number) =>
      renderToStaticMarkup(
        <LiveCard
          {...card}
          start={1}
          session={{
            ...card.session,
            rows: Array.from({ length: muscles }, (_, i) => ({
              key: "m" + i,
              name: "muscolo " + i,
              value: i,
              plan: 0,
              band: [10, 20] as [number, number],
            })),
            tiles: Array.from({ length: exercises }, (_, i) => ({
              key: "e" + i,
              icon: { fam: "train" },
              was: 1,
              plan: 1,
              done: 0,
              shown: "1",
              aria: "esercizio " + i,
            })),
          }}
        />,
      );
    const cut = of(5, 11);
    expect(cut).toContain("muscolo 3<");
    expect(cut).not.toContain("muscolo 4<");
    expect(cut).toContain('aria-label="esercizio 7"');
    expect(cut).not.toContain('aria-label="esercizio 8"');
    expect(cut).toContain('aria-label="Mostra altri 1 (ne restano 1)"');
    expect(cut).toContain(">+1</button>");
    expect(cut).toContain(">+3</button>");
    expect(of(4, 8)).not.toContain("k-listnext");
  });
});
