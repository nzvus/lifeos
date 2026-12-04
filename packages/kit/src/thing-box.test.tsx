import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanBox } from "./PlanBox";
import { SHUT_ROW, ShutBox, ThingBox } from "./ThingBox";

const entry = {
  fam: "food",
  title: "Fiocchi d'avena",
  value: "372 kcal/100",
  href: "/cibo/cibo/1",
};
const doors = [
  { key: "nutrients", label: "Nutrienti", value: "100 g", panel: <p>bars</p> },
  { key: "nova", label: "NOVA", value: "1" },
];

describe("ThingBox (PAT-30: the row, open in place, the page are one Box)", () => {
  it("shut, it is one row: no doors, no «Apri»", () => {
    const html = renderToStaticMarkup(<ThingBox entry={entry} doors={doors} />);
    expect(html).toContain("Fiocchi d&#x27;avena");
    expect(html).not.toContain("k-doors");
    expect(html).not.toContain("Apri");
  });

  it("open, its plan's doors in order, its page an icon at the row's end (level 2; his 20 Nov)", () => {
    const html = renderToStaticMarkup(<ThingBox entry={entry} doors={doors} startOpen />);
    expect(html.indexOf("Nutrienti")).toBeLessThan(html.indexOf("NOVA"));
    // No «Apri» button: the icon sits after the last door, inside the doors' row.
    expect(html).not.toContain(">Apri<");
    const row = html.slice(html.indexOf("k-doors"));
    expect(row.indexOf("NOVA")).toBeLessThan(
      row.indexOf('class="k-go" href="/cibo/cibo/1"'),
    );
    // One door at a time, none at first.
    expect(html).not.toContain("bars");
  });

  it("open, its verbs share the doors' sideways row, after a line; the › stays outside it (his 20 Nov)", () => {
    const html = renderToStaticMarkup(
      <ThingBox
        entry={entry}
        doors={doors}
        startOpen
        verbs={<a href="/log">Registra</a>}
      />,
    );
    const row = html.slice(html.indexOf('class="k-doors"'), html.indexOf('class="k-go"'));
    expect(row.indexOf("NOVA")).toBeLessThan(row.indexOf("k-doorsep"));
    expect(row.indexOf("k-doorsep")).toBeLessThan(row.indexOf("Registra"));
    expect(html).toContain('class="k-doorbar"');
  });
});

describe("ShutBox and SHUT_ROW (PAT-109, PAT-110 the rows: one shut row for the Elenco and the add)", () => {
  const judged = {
    fam: "food",
    of: { kind: "meal" },
    title: "Porridge proteico",
    value: "448 kcal",
    score: {
      value: 70,
      label: "buono",
      parts: [{ key: "density", name: "Densità", score: 70, weight: 1 }],
      missing: [],
    },
  };
  // the classes a box draws, in order: what the eye sees (the title's button is the place's tap)
  const classes = (html: string) =>
    [...html.matchAll(/class="([^"]*)"/g)].map((m) => m[1]).join(" | ");
  it("draws what the Elenco's PlanBox draws shut, class for class", () => {
    const shut = renderToStaticMarkup(<ShutBox entry={judged} />);
    const elenco = renderToStaticMarkup(<PlanBox {...SHUT_ROW} entry={judged} />);
    expect(classes(shut)).toBe(classes(elenco));
  });
});
