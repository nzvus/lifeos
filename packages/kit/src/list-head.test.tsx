import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ListHead } from "./ListHead";

const words = {
  search: "Cerca in cibi",
  add: "Nuovo cibo",
  name: "Nome, o codice a barre",
};
const noop = () => {};

describe("ListHead (VIS-110, PAT-100: a list's actions at its head, with its search)", () => {
  it("one row: the search first, then the dashed «+», then the caller's tiles; the band under", () => {
    const html = renderToStaticMarkup(
      <ListHead
        query=""
        onQuery={noop}
        onMake={async () => null}
        words={words}
        tiles={<b>cam</b>}
        band={<p>banda</p>}
      />,
    );
    const search = html.indexOf('placeholder="Cerca in cibi"');
    const plus = html.indexOf('class="k-chip k-hchip k-kinadd"');
    expect(search).toBeGreaterThan(-1);
    expect(plus).toBeGreaterThan(search);
    expect(html.indexOf("<b>cam</b>")).toBeGreaterThan(plus);
    expect(html.indexOf("<p>banda</p>")).toBeGreaterThan(html.indexOf("<b>cam</b>"));
    expect(html).toContain('aria-label="Nuovo cibo"');
  });

  it("a type not made in place: the same «+» tile, a link to where it is made (W-21)", () => {
    const html = renderToStaticMarkup(
      <ListHead
        query=""
        onQuery={noop}
        addHref="/corpo/scheda/nuovo"
        words={{ ...words, add: "Nuova scheda" }}
      />,
    );
    expect(html).toContain(
      '<a class="k-chip k-hchip k-kinadd" href="/corpo/scheda/nuovo" aria-label="Nuova scheda"',
    );
    expect(html.indexOf("k-kinadd")).toBeGreaterThan(html.indexOf('type="search"'));
  });
});
