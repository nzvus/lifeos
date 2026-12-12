import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Dock, type DockChip, type DockEdit } from "./Dock";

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
  it("the dock open (Q-131 (a), PAT-109): its «+» at the strip's head, the add above the strip", () => {
    const add = {
      label: "Aggiungi",
      close: "Chiudi",
      onToggle: tap,
      panel: <p>the add</p>,
    };
    const shut = renderToStaticMarkup(
      <Dock label="Al volo" chips={chips} add={{ ...add, on: false }} />,
    );
    expect(shut).toContain('aria-label="Aggiungi"');
    expect(shut).toContain('aria-expanded="false"');
    expect(shut).not.toContain("the add");
    // at the head (VIS-110): before the first chip
    expect(shut.indexOf("k-dockadd")).toBeLessThan(shut.indexOf("Caffè"));
    const open = renderToStaticMarkup(
      <Dock label="Al volo" chips={chips} add={{ ...add, on: true }} />,
    );
    expect(open).toContain('aria-label="Chiudi"');
    expect(open.indexOf("the add")).toBeLessThan(open.indexOf("k-dockbar"));
  });

  it("sunk after a pick (Q-382 (a)): the add stays, low, and «+» raises it", () => {
    const low = renderToStaticMarkup(
      <Dock
        label="Al volo"
        chips={chips}
        add={{
          label: "Aggiungi",
          close: "Chiudi",
          onToggle: tap,
          panel: <p>the add</p>,
          on: true,
          low: true,
        }}
      />,
    );
    expect(low).toContain("k-dockwin low");
    expect(low).toContain("the add");
    expect(low).toContain('aria-label="Aggiungi"');
    expect(low).toContain('aria-expanded="false"');
  });

  it("one chip per thing in the order given: its amount on screen, its name only said (Q-385 (a))", () => {
    const html = renderToStaticMarkup(<Dock label="Al volo" chips={chips} />);
    expect(html).toContain('aria-label="Al volo"');
    expect(html.match(/k-dockchip/g)).toHaveLength(3);
    expect(html.indexOf("Caffè")).toBeLessThan(html.indexOf("Passi"));
    expect(html.indexOf("Passi")).toBeLessThan(html.indexOf("Aggiungi 250"));
    expect(html).toContain('<span class="k-dockv">1 capsula</span>');
    expect(html).toContain('<span class="k-dockv">+250 ml</span>');
    // no name on screen: only in what a screen reader says
    expect(html).not.toContain(">Caffè<");
    expect(html).not.toContain("k-dockn");
  });

  // the passi with no reading yet
  const noValue: DockChip = { ...chips[1]! };
  delete noValue.value;

  it("a count is two targets, no timed gesture (W-123): the count tapped to type, the step to add", () => {
    const html = renderToStaticMarkup(<Dock label="Al volo" chips={chips} />);
    expect(html).toContain('<span class="k-dockv">4.200</span>');
    expect(html).toContain('class="k-misnum k-tap"');
    expect(html).not.toContain("k-hold");
    expect(html).toMatch(
      /class="k-dockstep" aria-label="Passi 4.200: aggiungi 500"[^>]*>\+500</,
    );
    // no reading yet: a dash, never a zero (PRD-23)
    const none = renderToStaticMarkup(<Dock label="Al volo" chips={[noValue]} />);
    expect(none).toContain('<span class="k-dockv">–</span>');
  });

  it("tapped, the count is a field where it was, with its number", () => {
    const html = renderToStaticMarkup(
      <Dock label="Al volo" chips={[{ ...chips[1]!, open: true }]} />,
    );
    expect(html).toContain('role="group"');
    expect(html).toContain('class="k-misin"');
    expect(html).toContain('value="4200"');
  });

  const edit = (on: boolean): DockEdit => ({
    label: "Modifica",
    done: "Fatto",
    on,
    onToggle: tap,
    inside: [
      { key: "c", name: "Caffè" },
      { key: "p", name: "Passi" },
    ],
    outside: [{ key: "k", name: "Creatina", step: "3 g" }],
    steps: [
      {
        key: "p",
        label: "Passi a tocco",
        shown: "+100",
        more: { aria: "Passi a tocco: più 100", onClick: tap },
      },
    ],
    onBack: tap,
    onOut: tap,
    onPut: tap,
    words: {
      inside: "Nel dock",
      outside: "Fuori dal dock",
      steps: "A ogni tocco",
      back: (n) => "Sposta " + n + " un posto prima",
      out: (n) => "Togli " + n,
      put: (n) => "Metti " + n,
    },
  });

  it("the edit's chip is outside the sideways row (VIS-110); with nothing left and no edit, no strip", () => {
    const html = renderToStaticMarkup(
      <Dock label="Al volo" chips={chips} edit={edit(false)} />,
    );
    // the row shuts before the chip: never the row's last child, where it moves with its length
    const row = html.slice(html.indexOf('class="k-dockrow"'), html.indexOf("k-dockedit"));
    expect(row).toContain("Aggiungi 250 ml");
    expect(row).toContain("</div>");
    expect(html).toContain('aria-pressed="false"');
    expect(html).not.toContain("Fuori dal dock");
    expect(renderToStaticMarkup(<Dock label="Al volo" chips={[]} />)).toBe("");
    // every thing done for the day: the strip stays for its edit
    expect(
      renderToStaticMarkup(<Dock label="Al volo" chips={[]} edit={edit(false)} />),
    ).toContain('aria-label="Modifica"');
  });

  it("the edit's key is its standard sign, never a word (W-156): pencil, then check", () => {
    const off = renderToStaticMarkup(
      <Dock label="Al volo" chips={chips} edit={edit(false)} />,
    );
    const on = renderToStaticMarkup(
      <Dock label="Al volo" chips={chips} edit={edit(true)} />,
    );
    expect(off).not.toContain(">Modifica<");
    expect(on).not.toContain(">Fatto<");
    expect(off).toMatch(/k-dockedit" aria-pressed="false" aria-label="Modifica"/);
    expect(on).toMatch(/k-dockedit" aria-pressed="true" aria-label="Fatto"/);
  });

  it("the edit in place (Q-98 (a), rule 05): the strip is its own edit, no sheet", () => {
    const html = renderToStaticMarkup(
      <Dock label="Al volo" chips={chips} edit={edit(true)} />,
    );
    expect(html).not.toContain("k-sheet");
    // the chips no longer log: each is a group with «×», and «‹» on all but the first
    expect(html).not.toContain("Segna Caffè");
    expect(html.match(/Togli (Caffè|Passi)/g)).toHaveLength(2);
    expect(html).not.toContain("Sposta Caffè");
    expect(html).toContain("Sposta Passi un posto prima");
    // what is outside, led by «+», above the strip; the steps as tiles above them
    expect(html).toContain('aria-label="Metti Creatina"');
    expect(html.indexOf("A ogni tocco")).toBeLessThan(html.indexOf("Fuori dal dock"));
    expect(html.indexOf("Fuori dal dock")).toBeLessThan(html.indexOf("Nel dock"));
    // a step at its end cannot go further
    expect(html).toMatch(
      /<button type="button" class="k-stepend" aria-label="Passi a tocco" disabled="">/,
    );
    expect(html).toContain('aria-label="Passi a tocco: più 100"');
    // the way out is where the way in was
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-label="Fatto"');
  });
});
