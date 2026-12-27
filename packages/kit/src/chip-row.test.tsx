import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ChipRow } from "./ChipRow";

describe("ChipRow (VIS-40: an open box names its members on a sideways row; his 20 Nov)", () => {
  it("one chip per member after its label, in the order given", () => {
    const html = renderToStaticMarkup(
      <ChipRow
        label="Marche"
        items={[
          { key: "a", label: "Esselunga", value: "4,20 €/kg" },
          { key: "b", label: "Coop" },
        ]}
      />,
    );
    expect(html).toContain('aria-label="Marche"');
    expect(html.indexOf("Esselunga")).toBeLessThan(html.indexOf("Coop"));
    expect(html).toContain("4,20 €/kg");
    expect(html.match(/role="listitem"/g)).toHaveLength(2);
  });

  it("draws nothing without members", () => {
    expect(renderToStaticMarkup(<ChipRow label="Marche" items={[]} />)).toBe("");
  });

  it("with onPick it is a choice: one chip on, no written label (his 20 Nov, §130)", () => {
    const html = renderToStaticMarkup(
      <ChipRow
        label="Marche"
        selected="b"
        onPick={() => {}}
        items={[
          { key: "a", label: "Mutti" },
          { key: "b", label: "Cirio" },
        ]}
      />,
    );
    expect(html).toContain('role="group"');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).not.toContain(">Marche<");
  });

  it("with a «+N» the row wraps, the tile its last chip, and still wraps once all are shown (PAT-40)", () => {
    const row = (more: ReactNode) =>
      renderToStaticMarkup(
        <ChipRow label="I giorni" items={[{ key: "a", label: "15 dic" }]} more={more} />,
      );
    expect(row(<button>+9</button>)).toMatch(
      /^<div class="k-chips".*<\/span><button>\+9<\/button><\/div>$/,
    );
    expect(row(null)).toMatch(/^<div class="k-chips"/);
  });
});
