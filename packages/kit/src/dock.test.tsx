import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Dock, type DockChip } from "./Dock";

const tap = () => {};
const chips: DockChip[] = [
  {
    key: "c",
    name: "Caffè",
    step: "1 capsula",
    aria: "Segna Caffè, 1 capsula",
    onTap: tap,
  },
  {
    key: "p",
    name: "Passi",
    value: "4.200",
    step: "+500",
    aria: "Passi 4.200: aggiungi 500",
    onTap: tap,
    whole: { value: 4200, save: async () => null },
  },
  { key: "w", name: "Acqua", step: "+250 ml", aria: "Aggiungi 250 ml", onTap: tap },
];

describe("Dock (PAT-99: what is still worth a tap today, no fixed place; his 29 Nov)", () => {
  it("one chip per thing in the order given, each its name and what a tap adds", () => {
    const html = renderToStaticMarkup(<Dock label="Al volo" chips={chips} />);
    expect(html).toContain('aria-label="Al volo"');
    expect(html.match(/k-dockchip/g)).toHaveLength(3);
    expect(html.indexOf("Caffè")).toBeLessThan(html.indexOf("Passi"));
    expect(html.indexOf("Passi")).toBeLessThan(html.indexOf("Acqua"));
    expect(html).toContain("1 capsula");
    expect(html).toContain("+250 ml");
  });

  it("a count is on its chip, and only that chip is held to type it whole (PAT-13)", () => {
    const html = renderToStaticMarkup(<Dock label="Al volo" chips={chips} />);
    expect(html.match(/k-dockv/g)).toHaveLength(1);
    expect(html).toContain('<span class="k-dockv">4.200</span>');
    expect(html.match(/k-hold/g)).toHaveLength(1);
  });

  it("held, the count is a field where it was, with its number", () => {
    const html = renderToStaticMarkup(
      <Dock label="Al volo" chips={[{ ...chips[1]!, open: true }]} />,
    );
    expect(html).toContain('role="group"');
    expect(html).toContain('class="k-misin"');
    expect(html).toContain('value="4200"');
  });

  it("the edit is the last chip; with nothing left and no edit, no strip", () => {
    const html = renderToStaticMarkup(
      <Dock label="Al volo" chips={chips} edit={{ label: "Modifica", onClick: tap }} />,
    );
    expect(html.lastIndexOf("Modifica")).toBeGreaterThan(html.indexOf("Acqua"));
    expect(renderToStaticMarkup(<Dock label="Al volo" chips={[]} />)).toBe("");
    // every thing done for the day: the strip stays for its edit
    expect(
      renderToStaticMarkup(
        <Dock label="Al volo" chips={[]} edit={{ label: "Modifica", onClick: tap }} />,
      ),
    ).toContain("Modifica");
  });
});
