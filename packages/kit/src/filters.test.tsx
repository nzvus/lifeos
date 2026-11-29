import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AreaFilter } from "./NavBar";
import { SortChips } from "./SortChips";

const noop = () => {};

describe("SortChips (PAT-42): each key both ways (his W-21)", () => {
  const keys = [
    { key: "use", label: "Uso" },
    { key: "name", label: "Nome" },
  ];

  it("the key that is on shows its way and says it; the others show none", () => {
    const down = html(<SortChips keys={keys} value="use" way="down" onChange={noop} />);
    expect(down).toMatch(/aria-label="Uso, dal più alto"[^>]*>Uso ↓</);
    expect(down).toContain(">Nome<");
    const up = html(<SortChips keys={keys} value="use" way="up" onChange={noop} />);
    expect(up).toMatch(/aria-label="Uso, dal più basso"[^>]*>Uso ↑</);
  });

  it("a list with one way only shows no arrow", () => {
    expect(html(<SortChips keys={keys} value="use" onChange={noop} />)).toContain(
      ">Uso<",
    );
  });
});

describe("AreaFilter (PAT-95)", () => {
  it("a chip for each area that has a link, the current one on; no link, no chip (PAT-03)", () => {
    const s = html(
      <AreaFilter
        area="corpo"
        hrefs={{ cibo: "/cibo/elenco", corpo: "/corpo/elenco" }}
      />,
    );
    expect(s.match(/<a class="k-chip/g)).toHaveLength(2);
    expect(s).toMatch(
      /class="k-chip on" href="\/corpo\/elenco" aria-current="true">Corpo</,
    );
    expect(s).not.toContain("Tutto");
    expect(s).not.toContain("Soldi");
  });
});
