import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KinRows, type KinWords } from "./KinRows";

const words: KinWords = {
  parents: { row: "Genitori", add: "Aggiungi un genitore" },
  children: { row: "Figli", add: "Aggiungi un figlio" },
  find: "Cerca un genitore",
  edit: (n: string) => "Quante volte " + n,
};
const noop = () => {};

describe("KinRows (PAT-103: parents and children, «+» first, the multiplier before the name)", () => {
  it("draws two rows, each named, the multiplier first; a stored parent is stepped", () => {
    const html = renderToStaticMarkup(
      <KinRows
        words={words}

        candidates={[]}
        parents={[
          {
            key: "g",
            name: "Gelato Proteico",
            k: "1",
            step: { minus: "Meno", plus: "Più", onMinus: noop, onPlus: noop },
          },
        ]}
        children={[
          { key: "c", name: "GELATO proteico al pistacchio", k: "1", href: "/x" },
        ]}
        onAddParent={noop}
        onAddChild={noop}
      />,
    );
    expect(html).toContain('aria-label="Genitori"');
    expect(html).toContain('aria-label="Figli"');
    expect(html.indexOf(">1<")).toBeLessThan(html.indexOf(">Gelato Proteico<"));
    // closed, «× k» is a button that opens the stepper; the «+» comes first in its row
    expect(html).toContain('aria-label="Quante volte Gelato Proteico"');
    expect(html).not.toContain('aria-label="Meno"');
    expect(html.indexOf("Aggiungi un genitore")).toBeLessThan(html.indexOf(">1<"));
    expect(html).toContain('href="/x"');
    expect(html).toContain('aria-label="Aggiungi un genitore"');
    expect(html).toContain('aria-label="Aggiungi un figlio"');
  });

  it("an empty row is its «+» alone, wide, its words written (§163)", () => {
    const html = renderToStaticMarkup(
      <KinRows
        words={words}

        candidates={[]}
        parents={[]}
        children={[{ key: "c", name: "Figlio", k: "1" }]}
        onAddParent={noop}
        onAddChild={noop}
      />,
    );
    expect(html).toMatch(/k-kinadd wide"[^>]*>.*<span>Aggiungi un genitore<\/span>/);
    expect(html).not.toContain("<span>Aggiungi un figlio</span>");
  });

  it("without a way to add, an empty row has no «+»", () => {
    const html = renderToStaticMarkup(
      <KinRows words={words} candidates={[]} parents={[]} children={[]} />,
    );
    expect(html).not.toContain("Aggiungi");
  });
});

describe("KinRows parents' tones (PAT-103, his §180): each parent's tile in its share's tone", () => {
  it("the first parent t0, the second t1: the legend of the ingredients' grounds", () => {
    const html = renderToStaticMarkup(
      <KinRows
        words={words}

        candidates={[]}
        parents={[
          { key: "a", name: "A", k: "1" },
          { key: "b", name: "B", k: "1" },
        ]}
        children={[]}
      />,
    );
    expect(html).toContain("k-kin t0");
    expect(html).toContain("k-kin t1");
  });
});

describe("KinRows down (PAT-103, VIS-06, W-214): things with values of their own, one a line", () => {
  const kid = (name: string) => ({
    key: name,
    name,
    k: "1",
    onGo: noop,
    line: { value: "512 kcal", score: { parts: [], value: 67 } as never },
  });
  const draw = (kids: Parameters<typeof KinRows>[0]["children"]) =>
    renderToStaticMarkup(
      <KinRows
        words={words}
        candidates={[]}
        parents={[]}
        children={kids}
        onAddChild={noop}
      />,
    );

  it("two or more: the «+» at the head, then a list, each its value and its score", () => {
    const html = draw([kid("Melon"), kid("Pistachio")]);
    expect(html).toContain('role="list"');
    expect(html.match(/k-kinline/g)).toHaveLength(2);
    expect(html.match(/512 kcal/g)).toHaveLength(2);
    // VIS-110: the action before the list
    expect(html.indexOf("Aggiungi un figlio")).toBeLessThan(html.indexOf('role="list"'));
  });

  it("one alone, or short names with no value, stay the sideways row", () => {
    expect(draw([kid("Melon")])).not.toContain("k-kinline");
    expect(
      draw([
        { key: "a", name: "Melon", k: "1" },
        { key: "b", name: "Cream", k: "1" },
      ]),
    ).not.toContain("k-kinline");
  });

  it("long names with no value: lines of names, no empty cells shown", () => {
    expect(
      draw([
        { key: "a", name: "Chocolate and hazelnut ice cream", k: "1" },
        { key: "b", name: "Pistachio ice cream", k: "1" },
      ]),
    ).toContain("bare");
  });
});
