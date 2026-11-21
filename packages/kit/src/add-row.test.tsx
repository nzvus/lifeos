import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AddRow } from "./AddRow";

const words = { add: "Nuovo cibo", name: "Nome, o codice a barre" };

describe("AddRow (PAT-100: adding at the end of a list, as the box's tiles)", () => {
  it("shut, one dashed «+» tile that names what it adds, no field and no band", () => {
    const html = renderToStaticMarkup(
      <AddRow onMake={async () => null} words={words} band={<p>banda</p>} />,
    );
    expect(html).toContain('class="k-chip k-hchip k-kinadd"');
    expect(html).toContain('aria-label="Nuovo cibo"');
    expect(html).not.toContain("<input");
    expect(html).not.toContain("banda");
  });

  it("an empty list: the «+» says its word", () => {
    const html = renderToStaticMarkup(
      <AddRow onMake={async () => null} words={words} wide />,
    );
    expect(html).toContain("k-kinadd wide");
    expect(html).toContain("<span>Nuovo cibo</span>");
  });
});
