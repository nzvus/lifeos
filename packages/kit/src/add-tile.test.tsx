import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AddTile, addResults, type AddResult } from "./AddTile";

const words = {
  add: "Aggiungi",
  search: "Cerca tra 5 cose",
  name: "Nome",
  close: "Chiudi",
  none: "Niente",
};
const r = (id: string, name: string, type: string): AddResult => ({
  id,
  name,
  type,
  node: <b>{name}</b>,
});
// the caller's order, «Adesso»
const things = [
  r("1", "Creatina", "intake"),
  r("2", "Porridge", "recipe"),
  r("3", "Acqua", "kind"),
  r("4", "Pane di segale", "food"),
  r("5", "Pasta al pomodoro", "recipe"),
];
const noop = () => {};

describe("AddTile (PAT-109, PAT-10: one add tile for every add)", () => {
  it("nothing typed: every result in the caller's «Adesso» order (PAT-42)", () => {
    expect(addResults(things, "", null).map((x) => x.id)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
  });

  it("typed: only what matches, the name's start first, then the caller's order (PAT-41)", () => {
    expect(addResults(things, "pa", null).map((x) => x.name)).toEqual([
      "Pane di segale",
      "Pasta al pomodoro",
    ]);
    expect(addResults(things, "pomodoro", null).map((x) => x.id)).toEqual(["5"]);
  });

  it("a type chip keeps that type only (PAT-43)", () => {
    expect(addResults(things, "", "recipe").map((x) => x.id)).toEqual(["2", "5"]);
    expect(addResults(things, "pane", "recipe")).toEqual([]);
  });

  it("shut: one «+» tile, nothing else", () => {
    const html = renderToStaticMarkup(
      <AddTile results={things} onPick={noop} words={words} />,
    );
    expect(html).toContain('aria-label="Aggiungi"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("<b>");
  });

  it("open: the head first (search, «+», «×»), the chips, then each result its own box", () => {
    const html = renderToStaticMarkup(
      <AddTile
        results={things}
        types={[
          { key: "food", label: "Cibi" },
          { key: "recipe", label: "Pasti" },
        ]}
        onPick={noop}
        onMake={async () => null}
        words={words}
        defaultOpen
      />,
    );
    const search = html.indexOf('placeholder="Cerca tra 5 cose"');
    const make = html.indexOf("k-kinadd");
    const close = html.indexOf('aria-label="Chiudi"');
    const chips = html.indexOf(">Cibi<");
    const first = html.indexOf("<b>Creatina</b>");
    expect(search).toBeGreaterThan(-1);
    expect(make).toBeGreaterThan(search);
    expect(close).toBeGreaterThan(make);
    expect(chips).toBeGreaterThan(close);
    expect(first).toBeGreaterThan(chips);
    // nothing after the last result: no action at a list's end (VIS-110)
    expect(html.indexOf("k-kinadd", first)).toBe(-1);
  });

  it("opened by the caller's tile: open at once, no «×» of its own; «+» a link when not in place", () => {
    const html = renderToStaticMarkup(
      <AddTile
        results={things}
        onPick={noop}
        words={words}
        onClose={noop}
        makeHref="/aggiungi"
      />,
    );
    expect(html).toContain("<b>Creatina</b>");
    expect(html).not.toContain('aria-label="Chiudi"');
    expect(html).toContain('href="/aggiungi"');
  });

  it("one type only: no chips", () => {
    const html = renderToStaticMarkup(
      <AddTile
        results={things}
        types={[{ key: "food", label: "Cibi" }]}
        onPick={noop}
        words={words}
        defaultOpen
      />,
    );
    expect(html).not.toContain(">Cibi<");
  });

  it("nothing found: a tile, as the Elenco's list, 12 px between parts (Q-274 (a), rule 04)", () => {
    const html = renderToStaticMarkup(
      <AddTile results={[]} onPick={noop} words={words} defaultOpen />,
    );
    expect(html).toContain('<p class="k-infotile"><span class="ln">Niente</span></p>');
    // the add is the one collection (PAT-110): its 12 px between head, band and rows
    expect(html).toContain('class="k-addtile"><section class="k-stack g3 k-collection"');
  });
});
