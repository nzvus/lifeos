import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BarcodeBand } from "./BarcodeBand";
import { Preview } from "./Preview";
import { VariantRow } from "./VariantRow";
import { MacroRings } from "./MacroRings";

describe("Preview — a change shown before it is written (PAT-13, Q-464 (P1))", () => {
  it("wraps the box without a box of its own: its marks go on the tiles inside", () => {
    const html = renderToStaticMarkup(
      <Preview marks={{ kcal: "new" }} onToggle={() => {}}>
        <span data-f="kcal">533 kcal</span>
      </Preview>,
    );
    expect(html).toBe('<div class="k-preview"><span data-f="kcal">533 kcal</span></div>');
  });

  it("a marca not written yet has the «previsto» shape (VIS-22)", () => {
    const html = renderToStaticMarkup(
      <VariantRow
        items={[
          { key: "l", label: "Lidl" },
          { key: "f", label: "Ferrero", planned: true },
        ]}
        on="f"
        onPick={() => {}}
        words={{ row: "Marche", add: "+", name: "Nome" }}
      />,
    );
    expect(html).toMatch(
      /class="k-chip k-hchip k-kin k-variant on planned"[^>]*aria-pressed="true"/,
    );
    expect(html.match(/planned/g)).toHaveLength(1);
  });

  it("each ring says the field it shows, for the marks", () => {
    const html = renderToStaticMarkup(
      <MacroRings data={{ macros: [{ key: "protein", v: 6, t: 50 }] }} />,
    );
    expect(html).toContain('data-f="protein"');
  });

  it("the band: «Conferma» and a × that leaves all as it was", () => {
    const html = renderToStaticMarkup(
      <BarcodeBand
        state="found"
        message="Su Open Food Facts: «Nutella · Ferrero»"
        action={{ label: "Conferma", onClick: () => {} }}
        close={{ label: "Lascia com'era", onClick: () => {} }}
        onSubmit={() => {}}
        words={{ field: "Codice a barre", camera: "Fotocamera", photo: "Da una foto" }}
      />,
    );
    expect(html).toMatch(
      />Conferma<\/button><button type="button" class="k-btn act icon" aria-label="Lascia com&#x27;era">/,
    );
  });
});
