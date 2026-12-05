import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MergeInPlace } from "./MergeInPlace";

const noop = () => {};
const others = [
  { id: "a", name: "Porridge Proteico", type: "recipe", node: <b>Porridge Proteico</b> },
  { id: "b", name: "Dolce Avena", type: "recipe", node: <b>Dolce Avena</b> },
];

describe("MergeInPlace (PAT-18: «Unisci» in place, no sheet; Q-381 (a))", () => {
  it("first, the add tile of the others, each the caller's own box", () => {
    const html = renderToStaticMarkup(
      <MergeInPlace
        candidates={others}
        search="Cerca pasto"
        preview={() => Promise.resolve([])}
        onConfirm={() => Promise.resolve(null)}
        onClose={noop}
      />,
    );
    expect(html).toContain('placeholder="Cerca pasto"');
    expect(html).toContain("<b>Porridge Proteico</b>");
    expect(html).toContain("<b>Dolce Avena</b>");
    expect(html).not.toContain("k-sheet");
  });

  it("picked: its box, what moves as tiles, «Non si può annullare.», then the two buttons", () => {
    const html = renderToStaticMarkup(
      <MergeInPlace
        candidates={others}
        search="Cerca pasto"
        preview={() => Promise.resolve([])}
        onConfirm={() => Promise.resolve(null)}
        onClose={noop}
        initial={{ other: others[0]!, lines: ["I suoi 3 usi passano qui."] }}
      />,
    );
    expect(html).toContain("<b>Porridge Proteico</b>");
    expect(html).toContain('class="k-infotile">I suoi 3 usi passano qui.');
    expect(html).toContain("Non si può annullare.");
    expect(html.indexOf("Scegli un altro")).toBeLessThan(html.indexOf(">Unisci<"));
    expect(html).not.toContain("<b>Dolce Avena</b>");
  });
});
