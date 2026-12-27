import { describe, expect, it } from "vitest";
import "./testing/inside";
import { renderToStaticMarkup } from "react-dom/server";
import { ActionRow, PlanBox, slotDoor, type PlanSlot } from "./PlanBox";
import { cycles, FactRow } from "./FactRow";
import { Progress, type ProgressData } from "./Progress";
import { Nutrients } from "./Nutrients";
import { Cube, type CubeData } from "./Cube";
import { VariantRow } from "./VariantRow";
import { BarcodeBand } from "./BarcodeBand";
import { InfoTile } from "./InfoTile";

const entry = {
  fam: "food",
  title: "Fiocchi d'avena",
  value: "372 kcal/100",
  href: "/x",
};

describe("PlanBox (PAT-30, VIS-102, PAT-102: a slot is drawn by its instrument, never by type)", () => {
  it("a word is a door with nothing behind it", () => {
    expect(slotDoor({ key: "nova", label: "NOVA", word: "1" })).toEqual({
      key: "nova",
      label: "NOVA",
      value: "1",
    });
  });

  it("names are a sideways row above the doors, never a door", () => {
    const s: PlanSlot = { key: "facts", label: "Fatti", words: ["Spinta", "Bilanciere"] };
    expect(slotDoor(s)).toBeNull();
    const html = renderToStaticMarkup(
      <PlanBox
        entry={entry}
        startOpen
        slots={[s, { key: "nova", label: "NOVA", word: "1" }]}
      />,
    );
    expect(html.indexOf("Bilanciere")).toBeLessThan(html.indexOf("k-doors"));
    expect(html).toContain("NOVA");
  });

  it("variants: the picked one draws the head and the doors; each is a tile (§197)", () => {
    const html = renderToStaticMarkup(
      <PlanBox
        entry={entry}
        startOpen
        variantsLabel="Marche"
        picked="b"
        variants={[
          {
            key: "a",
            label: "Coop",
            head: { value: "360 kcal/100" },
            slots: [{ key: "nova", label: "NOVA", word: "1" }],
          },
          {
            key: "b",
            label: "Quaker",
            meta: "5,90 €/kg",
            head: { value: "380 kcal/100" },
            slots: [{ key: "nova", label: "NOVA", word: "3" }],
          },
        ]}
      />,
    );
    expect(html).toContain("380 kcal/100");
    expect(html).not.toContain("360 kcal/100");
    // The choice is a row of tiles in the box (his §197; was one ▾ chip, §152): all in view.
    expect(html).toContain('aria-pressed="true"><span class="k-kinname">Quaker');
    expect(html).toContain("Coop");
    expect(html).not.toContain("▾");
  });
});

describe("ActionRow (PAT-101: the box's actions, one sideways row, danger last as an icon)", () => {
  const noop = () => {};
  it("open, the actions come first; a stepped value once; the trash last with its word as aria", () => {
    const html = renderToStaticMarkup(
      <PlanBox
        entry={entry}
        startOpen
        slots={[{ key: "nova", label: "NOVA", word: "1" }]}
        actions={[
          { key: "delete", label: "Elimina", danger: "delete", onClick: noop },
          {
            key: "servings",
            label: "Porzioni",
            step: { value: "0,5", minus: "Meno", plus: "Più" },
            onMinus: noop,
            onPlus: noop,
          },
        ]}
      />,
    );
    const row = html.slice(html.indexOf('aria-label="Azioni"'));
    expect(html.indexOf('aria-label="Azioni"')).toBeLessThan(html.indexOf("k-doors"));
    expect(row.indexOf(">0,5<")).toBeLessThan(row.indexOf('aria-label="Elimina"'));
    // a bare number, as a parent's (his §163, §203); its − + only once opened
    expect(html.match(/>0,5</g)).toHaveLength(1);
    expect(html).not.toContain('aria-label="Meno"');
    expect(html).not.toContain(">Elimina<");
  });

  it("shut, no actions are drawn", () => {
    const html = renderToStaticMarkup(
      <PlanBox entry={entry} actions={[{ key: "x", label: "Registra", href: "/x" }]} />,
    );
    expect(html).not.toContain("Azioni");
  });
});

describe("ActionRow's icons (PAT-101, his §167)", () => {
  it("words first, then the icons in their order («Registra», «?»), the trash, the page last", () => {
    const html = renderToStaticMarkup(
      <ActionRow
        actions={[
          { key: "page", label: "Apri", href: "/p", icon: "link" },
          { key: "del", label: "Elimina", danger: "delete", onClick: () => {} },
          { key: "log", label: "Registra", href: "/l", icon: "log" },
          { key: "merge", label: "Unisci", onClick: () => {} },
          { key: "why", label: "Come valutiamo", href: "/w", icon: "why" },
        ]}
      />,
    );
    const at = (s: string) => html.indexOf(s);
    expect(at("Unisci")).toBeLessThan(at('aria-label="Registra"'));
    expect(at('aria-label="Registra"')).toBeLessThan(at('aria-label="Come valutiamo"'));
    expect(at('aria-label="Come valutiamo"')).toBeLessThan(at('aria-label="Elimina"'));
    expect(at('aria-label="Elimina"')).toBeLessThan(at('aria-label="Apri"'));
  });
});

describe("PlanBox's one anatomy (PAT-30, PAT-105; §200: every type gives only data)", () => {
  const sleep = { fam: "sleep", title: "Notte", value: "7 h 10" };
  const per100 = {
    foods: [],
    kcal: { v: 372, t: 2000 },
    macros: [
      { key: "protein" as const, v: 13, t: 40 },
      { key: "carbs" as const, v: 60, t: 60 },
    ],
  };
  const draw = (halves = true) =>
    renderToStaticMarkup(
      <PlanBox
        entry={sleep}
        startOpen
        misure={{ nutrients: per100 }}
        sources={{ durata: ["ore"] }}
        {...(halves
          ? {
              halves: {
                made: "La notte",
                parts: "La settimana",
                first: "ore",
                panel: (p: string | null) => <i>{p}</i>,
              },
            }
          : {})}
      />,
    );

  it("misure handed as data are the approved cells, unchanged, nothing picked (PAT-108)", () => {
    const piece = renderToStaticMarkup(
      <Nutrients
        data={per100}
        part="main"
        chips={false}
        inline
        picked={null}
        onPick={() => {}}
      />,
    );
    expect(piece).toContain("k-mcell");
    expect(piece).not.toContain("picked");
    expect(draw()).toContain(piece);
  });

  it("misure still read are a shimmer of what comes, drawn by the box", () => {
    const html = renderToStaticMarkup(
      <PlanBox entry={sleep} startOpen misure={{ waiting: true }} />,
    );
    expect(html).toContain('<div class="k-skel card" aria-busy="true"></div>');
    expect(html).not.toContain("k-mcell");
  });

  it("the two halves are the type's words, the parts' half on and its band shut", () => {
    const html = draw();
    expect(html).toContain("La notte");
    expect(html).toContain('class="k-xorhalf now"');
    expect(html).not.toContain("k-xorpanel");
  });

  it("no halves given: no halves drawn", () => {
    expect(draw(false)).not.toContain("k-xor");
  });
});

describe("PlanBox's marche row (PAT-103, ADR-0055; his §197: tiles, no ▾ chip)", () => {
  const brand = (key: string, label: string, meta?: string) => ({
    key,
    label,
    ...(meta ? { meta } : {}),
    slots: [],
  });
  const draw = (add: boolean) =>
    renderToStaticMarkup(
      <PlanBox
        entry={entry}
        startOpen
        variants={[brand("q", "Quaker", "5,90 €/kg"), brand("e", "Esselunga")]}
        picked="e"
        variantsLabel="Marche"
        variantWords={{ add: "+ Marca", name: "Nome della marca" }}
        {...(add ? { onAddVariant: async () => null } : {})}
      />,
    );

  it("a tile per marca, the one on pressed, its €/kg beside its name; no chip with ▾", () => {
    const html = draw(false);
    expect(html.match(/k-variant/g)).toHaveLength(2);
    expect(html).toContain('aria-pressed="true"><span class="k-kinname">Esselunga');
    expect(html).toContain("5,90 €/kg");
    expect(html).not.toContain("▾");
  });

  it("a marca with onRename holds to be renamed, a tap still picks (PAT-13, his §311)", () => {
    const html = renderToStaticMarkup(
      <PlanBox
        entry={entry}
        startOpen
        variants={[
          { ...brand("q", "Quaker"), onRename: async () => null },
          brand("e", "Esselunga"),
        ]}
        picked="e"
        variantsLabel="Marche"
      />,
    );
    expect(html).toMatch(/k-variant k-hold"[^>]*><span class="k-kinname">Quaker/);
    expect(html).toMatch(
      /k-variant on" aria-pressed="true"><span class="k-kinname">Esselunga/,
    );
  });

  it("«+» first only when he can make one", () => {
    expect(draw(false)).not.toContain('aria-label="+ Marca"');
    const html = draw(true);
    expect(html.indexOf('aria-label="+ Marca"')).toBeLessThan(html.indexOf("k-variant"));
  });
});

describe("A day's box: open, its name goes to it in the Elenco (PAT-30; his §160, §210)", () => {
  const band = { label: "Cena", done: false, tick: "Fatto", onTick: () => {} };
  const day = { fam: "food", title: "Gnocchi al ragù", nameHref: "/cibo/elenco?cerca=x" };
  it("open with a band: the name is a link, the moment's tiles shut it", () => {
    const html = renderToStaticMarkup(<PlanBox entry={day} band={band} startOpen />);
    expect(html).toContain('<a class="k-head k-namego" href="/cibo/elenco?cerca=x"');
    expect(html).toMatch(/<button type="button" class="k-mtile k-label"[^>]*>Cena</);
  });
  it("shut, or with no band (the Elenco), the name shuts and opens it as before", () => {
    expect(renderToStaticMarkup(<PlanBox entry={day} band={band} />)).not.toContain(
      "k-namego",
    );
    expect(renderToStaticMarkup(<PlanBox entry={day} startOpen />)).not.toContain(
      "k-namego",
    );
  });
});

describe("A stepped value's tile (PAT-101; his §215: «× n», the tile drawn better)", () => {
  it("the sign quieter before the number, in its own spans", () => {
    const html = renderToStaticMarkup(
      <ActionRow
        actions={[
          {
            key: "servings",
            label: "Porzioni",
            step: { value: "1,5", minus: "Meno", plus: "Più", prefix: "×" },
            onMinus: () => {},
            onPlus: () => {},
          },
        ]}
      />,
    );
    expect(html).toContain('<span class="k-steppre" aria-hidden="true">×</span>');
    expect(html).toContain('<span class="k-stepv">1,5</span>');
  });
});

describe("ActionRow: a voce's nota as a key (PAT-13 R9, Q-392 (a); his W-134)", () => {
  const row = async (text: string) => {
    const { ActionRow } = await import("./PlanBox");
    return renderToStaticMarkup(
      <ActionRow
        actions={[
          { key: "del", label: "Elimina", danger: "delete", onClick: () => {} },
          { key: "note", label: "Nota", note: { text, save: async () => null } },
          { key: "why", label: "Come valutiamo", icon: "why", href: "/come" },
        ]}
      />,
    );
  };
  it("empty: an icon key between «?» and the bin, no word, no field", async () => {
    const html = await row("");
    expect(html).toMatch(/class="k-btn act icon note"[^>]*aria-label="Nota"/);
    expect(html).not.toContain("k-notewords");
    expect(html).not.toContain("<input");
    expect(html.indexOf("icon why")).toBeLessThan(html.indexOf("icon note"));
    expect(html.indexOf("icon note")).toBeLessThan(html.indexOf("icon danger"));
  });
  it("written: the key shows its words", async () => {
    const html = await row("bilancia nuova");
    expect(html).toContain('class="k-btn act icon note written"');
    expect(html).toContain('<span class="k-notewords">bilancia nuova</span>');
  });
});

describe("FactRow (PAT-30, PAT-13; his §218: a marca's values shown, and changed where they are)", () => {
  const save = async () => null;
  it("each value a tile, its name small above; the ones he changes carry the corner and open on a tap (R4, R6)", async () => {
    const { FactRow } = await import("./FactRow");
    const html = renderToStaticMarkup(
      <FactRow
        label="Valori"
        facts={[
          { key: "salt", label: "Sale", shown: "0,1 g", edit: { value: 0.1, save } },
          { key: "price", label: "€/kg", shown: "2,90 €" },
        ]}
      />,
    );
    expect(html.match(/class="k-fact( k-editable)?"/g)).toHaveLength(2);
    expect(html.match(/class="k-fact k-editable"/g)).toHaveLength(1);
    expect(html).toMatch(/class="k-misnum k-tap"[^>]*aria-label="Sale: Modifica"/);
    expect(html).not.toContain('aria-label="€/kg: Modifica"');
  });
  it("a marca on shows its own values, not the cibo's", () => {
    const html = renderToStaticMarkup(
      <PlanBox
        entry={entry}
        startOpen
        facts={[{ key: "salt", label: "Sale", shown: "1 g" }]}
        variants={[
          {
            key: "q",
            label: "Quaker",
            slots: [],
            facts: [{ key: "salt", label: "Sale", shown: "0,1 g" }],
          },
        ]}
      />,
    );
    expect(html).toContain("0,1 g");
    expect(html).not.toContain(">1 g<");
  });
});

describe("BarcodeBand (PAT-30, PAT-13; his §226–§228)", () => {
  const words = { field: "Codice a barre", camera: "Fotocamera", photo: "Da una foto" };
  it("digits field, camera and photo tiles; the camera open shows the caller's picture", async () => {
    const { BarcodeBand } = await import("./BarcodeBand");
    const html = renderToStaticMarkup(
      <BarcodeBand
        state="idle"
        onSubmit={() => {}}
        camera={{ open: true, onToggle: () => {}, view: <video /> }}
        onPhoto={() => {}}
        words={words}
      />,
    );
    expect(html).toContain('inputMode="numeric"');
    expect(html).toContain('aria-label="Fotocamera" aria-pressed="true"');
    expect(html).toContain('<div class="k-barcam"><video></video></div>');
  });
  it("asking says so; nothing found is red, with its line as an alert", async () => {
    const { BarcodeBand } = await import("./BarcodeBand");
    const asking = renderToStaticMarkup(
      <BarcodeBand state="asking" onSubmit={() => {}} words={words} />,
    );
    expect(asking).toContain('aria-busy="true"');
    const none = renderToStaticMarkup(
      <BarcodeBand
        state="missing"
        message="Non trovato"
        onSubmit={() => {}}
        words={words}
      />,
    );
    expect(none).toContain('class="k-barband missing"');
    expect(none).toContain('role="alert"><span>Non trovato</span>');
  });
});

describe("A box's title held (PAT-13, his §241 (e)): a tap opens, a long press renames", () => {
  it("with onRename the head holds and says so; without, a plain head", () => {
    const held = renderToStaticMarkup(
      <PlanBox entry={entry} onRename={async () => null} />,
    );
    expect(held).toMatch(/<button[^>]*class="k-head k-hold"/);
    expect(held).toContain("tieni premuto per rinominare");
    expect(held).not.toContain("k-rename");
    const plain = renderToStaticMarkup(<PlanBox entry={entry} />);
    expect(plain).not.toContain("k-hold");
  });
});

describe("FactRow «da controllare» (FD-08, his §227 (2)): saved, outlined, never refused", () => {
  it("a fact in doubt is outlined; the others are not", () => {
    const html = renderToStaticMarkup(
      <FactRow
        label="Valori"
        facts={[
          { key: "sugars", label: "Zuccheri", shown: "70 g", doubt: true },
          { key: "salt", label: "Sale", shown: "0 g" },
        ]}
      />,
    );
    expect(html.match(/k-fact doubt/g)).toHaveLength(1);
    expect(html).toContain(">70 g<");
  });
});

describe("FactRow: a long choice tapped is the same tile grown, its choices inside it (PAT-13; the user's 26 Dec, in place of R5)", () => {
  // more than four: the tile grows (W-124)
  const groups = [
    { value: "veg", label: "Verdura" },
    { value: "nuts", label: "Frutta secca" },
    { value: "fruit", label: "Frutta" },
    { value: "grain", label: "Cereali" },
    { value: "dairy", label: "Latticini" },
  ];
  const fact = (open: boolean) => ({
    key: "group",
    label: "Gruppo",
    shown: "Verdura",
    choose: { value: "veg", options: groups, save: async () => null, open },
  });
  it("shut: its word in a tile with the corner, changed on a tap, no drop-down (R4, R6)", () => {
    const html = renderToStaticMarkup(<FactRow label="Valori" facts={[fact(false)]} />);
    expect(html).toMatch(/class="k-fact k-editable"/);
    expect(html).toContain('class="k-misnum k-tap"');
    expect(html).not.toContain("k-hold");
    expect(html).toContain("Verdura");
    expect(html).not.toContain("<select");
  });
  it("grown: the same tile in its place, its choices in it, his one on; the others stay", () => {
    const html = renderToStaticMarkup(
      <FactRow
        label="Valori"
        facts={[{ key: "nova", label: "NOVA", shown: "1" }, fact(true)]}
      />,
    );
    expect(html).toContain('class="k-hrow k-kinrow k-facts grown"');
    expect(html).not.toContain("<select");
    // the row's other tiles are still on the page, before it as they were
    expect(html.indexOf("NOVA")).toBeLessThan(html.indexOf('data-f="group"'));
    expect(html).toMatch(
      /<span data-f="group" class="k-fact k-editable k-grown" data-grow="group"><span class="k-factlabel">Gruppo<\/span><button type="button" class="k-misnum k-tap" aria-label="Gruppo: Verdura"[^>]* aria-expanded="true"/,
    );
    expect(html.match(/k-choiceopt/g)).toHaveLength(groups.length);
    expect(html).toMatch(/k-choiceopt on" aria-pressed="true">Verdura</);
    expect(html).toMatch(/k-choiceopt" aria-pressed="false">Latticini</);
  });
  it("a choice that may be not set starts with its word, on when unset (his §315)", () => {
    const unset = {
      ...fact(true),
      shown: "—",
      choose: { ...fact(true).choose, value: "", none: "—" },
    };
    const html = renderToStaticMarkup(<FactRow label="Valori" facts={[unset]} />);
    expect(html).toMatch(
      /role="listitem"><button[^>]*k-choiceopt on" aria-pressed="true">—</,
    );
    expect(html.match(/k-choiceopt/g)).toHaveLength(groups.length + 1);
  });
  it("a long list shows ten, then «+n», and always the one on (PAT-40)", () => {
    const many = Array.from({ length: 18 }, (_, i) => ({
      value: "g" + i,
      label: "G" + i,
    }));
    const at = (value: string) =>
      renderToStaticMarkup(
        <FactRow
          label="Valori"
          facts={[
            { ...fact(true), choose: { ...fact(true).choose, value, options: many } },
          ]}
        />,
      );
    expect(at("g2").match(/k-choiceopt/g)).toHaveLength(10);
    expect(at("g2")).toContain("+8");
    expect(at("g13").match(/k-choiceopt/g)).toHaveLength(14);
    expect(at("g13")).toMatch(/k-choiceopt on" aria-pressed="true">G13</);
  });
});

describe("FactRow: up to four states, a tap goes to the next (his W-124)", () => {
  const yesNo = [
    { value: "true", label: "sì" },
    { value: "false", label: "no" },
  ];
  it("a yes/no, and up to four with «—», change on a tap; five grow the tile", () => {
    const opt = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ value: "v" + i, label: "v" + i }));
    expect(cycles({ value: "true", options: yesNo, save: async () => null })).toBe(true);
    expect(
      cycles({ value: "", options: opt(3), none: "—", save: async () => null }),
    ).toBe(true);
    expect(
      cycles({ value: "v0", options: opt(4), none: "—", save: async () => null }),
    ).toBe(false);
    expect(cycles({ value: "v0", options: opt(5), save: async () => null })).toBe(false);
  });
  it("never grown, even drawn open: its word in a tile", () => {
    const html = renderToStaticMarkup(
      <FactRow
        label="Valori"
        facts={[
          {
            key: "fasted",
            label: "A digiuno",
            shown: "sì",
            choose: { value: "true", options: yesNo, save: async () => null, open: true },
          },
        ]}
      />,
    );
    expect(html).toContain("k-misnum k-hold");
    expect(html).not.toContain("k-grown");
  });
});

describe("FactRow: a field's drawing behind its tile (his W-125 A)", () => {
  it("drawn: its family's colour class, the drawing behind, fainter when quiet", () => {
    const html = renderToStaticMarkup(
      <FactRow
        label="Pesata"
        facts={[
          {
            key: "fasted",
            label: "A digiuno",
            shown: "no",
            drawn: { glyph: { field: "fasted" }, fam: "food", quiet: true },
          },
          { key: "nova", label: "NOVA", shown: "1" },
        ]}
      />,
    );
    expect(html).toContain('class="k-fact drawn fam-food quiet"');
    expect(html).toMatch(/<span class="k-factart" aria-hidden="true"><span[^>]*k-glyph/);
    // a plain fact stays plain
    // (its field said for a preview's marks, Q-464)
    expect(html).toContain(
      '<span data-f="nova" class="k-fact"><span class="k-factlabel">NOVA',
    );
  });
});

describe("PlanBox instruments (PAT-108): a slot is its instrument's approved piece", () => {
  const tank: ProgressData = {
    fam: "fam-habit",
    name: "Scorte",
    value: "61",
    unit: "%",
    say: "in aumento",
    levels: [
      {
        name: "14 giorni",
        panels: [
          { p: "tank", level: 0.61, history: [0.5, 0.55, 0.61], fullLabel: "piene" },
        ],
      },
    ],
  };
  const entry = { fam: "habit" as const, title: "Creatina", value: "3,4 g" };
  it("handed as data, the box holds the approved piece's own markup, unchanged", () => {
    const piece = renderToStaticMarkup(<Progress d={tank} wide className="k-dose" />);
    const asData = renderToStaticMarkup(
      <PlanBox
        entry={entry}
        startOpen
        instruments={[{ key: "scorte", andamento: tank }]}
      />,
    );
    expect(piece).toContain("k-dose");
    expect(asData).toContain(piece);
  });

  it("misure that are words, a row he picks from, then a cube: each its piece, in that order", () => {
    const facts = [{ key: "max", label: "Carico massimo", shown: "62,5 kg × 8" }];
    const items = [
      { key: "s1", label: "26 nov", meta: "Push" },
      { key: "s2", label: "22 nov" },
    ];
    const set = { work: 500, label: "8 × 62,5 kg", pct: 1.04 };
    const cube: CubeData = {
      parts: [
        {
          key: "a",
          name: "Panca",
          groups: ["petto"],
          hue: "chest",
          sets: [set],
          plan: [set],
          last: [set],
          over: [70, 75, 79],
          best: { value: "79 kg", record: false, delta: 0 },
        },
      ],
      groups: [],
      sessions: [{ work: 500, today: true }],
      words: {
        sets: "Le serie",
        parts: "Per esercizio",
        time: "Nel tempo",
        done: "fatto",
        plan: "previsto",
        last: "l'ultima volta",
        record: "record",
        ton: "t",
        e1rm: "e1RM",
        count: "serie",
        timeCap: "volume",
        weekCap: "serie in 7 giorni",
      },
    };
    const pick = () => {};
    const pieces = [
      <FactRow key="m" facts={facts} label="Misure" />,
      <VariantRow
        key="s"
        items={items}
        on="s1"
        onPick={pick}
        words={{ row: "Sessioni", add: "", name: "" }}
      />,
      <Cube key="c" d={cube} start="a" />,
    ].map((x) => renderToStaticMarkup(x));
    const html = renderToStaticMarkup(
      <PlanBox
        entry={{ fam: "training", title: "Panca piana" }}
        startOpen
        misure={{ facts, label: "Misure" }}
        instruments={[
          { key: "sessions", pick: { items, on: "s1", onPick: pick, label: "Sessioni" } },
          { key: "cube:s1", cube, start: "a" },
        ]}
      />,
    );
    // the three pieces back to back, nothing between them, inside the bars' band
    expect(html).toContain('<div class="k-stack g2 k-bars">' + pieces.join(""));
  });
});

describe("PlanBox bands (PAT-108, PAT-81): a thing's own band is a kit piece handed as data", () => {
  const no = () => {};
  const note = {
    title: "Da controllare",
    text: "più zuccheri che carboidrati",
    doubt: true,
  };
  const barcode = {
    state: "missing" as const,
    message: "Non trovato",
    onSubmit: no,
    words: { field: "Codice a barre", camera: "Fotocamera", photo: "Foto" },
  };
  const steps = [
    {
      key: "d1",
      label: "Acqua delle 08:10",
      step: { value: "250 ml", prefix: "08:10", minus: "Meno", plus: "Più" },
      onMinus: no,
      onPlus: no,
    },
  ];
  const facts = [{ key: "a", label: "NOVA", shown: "1" }];

  it("each band is its piece's own markup, in the order given, after the facts and before the actions", () => {
    const pieces = [
      <FactRow key="f" facts={facts} label="Valori" />,
      <InfoTile key="n" {...note} />,
      <BarcodeBand key="b" {...barcode} />,
      <ActionRow key="s" actions={steps} />,
      <ActionRow key="a" actions={[{ key: "x", label: "Registra", onClick: no }]} />,
    ].map((x) => renderToStaticMarkup(x));
    const html = renderToStaticMarkup(
      <PlanBox
        entry={{ fam: "food", title: "Avena" }}
        startOpen
        facts={facts}
        factsLabel="Valori"
        actions={[{ key: "x", label: "Registra", onClick: no }]}
        bands={[
          { key: "n", note },
          { key: "b", barcode },
          { key: "s", steps },
        ]}
      />,
    );
    expect(html).toContain(pieces.join(""));
  });

  it("the note is a tile, never bare text (VIS-111): its title stronger, a doubt outlined and a note", () => {
    expect(renderToStaticMarkup(<InfoTile {...note} />)).toBe(
      '<p class="k-infotile doubt" role="note"><span class="ln"><b class="nm">Da controllare</b>: più zuccheri che carboidrati</span></p>',
    );
    expect(renderToStaticMarkup(<InfoTile text="Ancora niente qui." />)).toBe(
      '<p class="k-infotile"><span class="ln">Ancora niente qui.</span></p>',
    );
  });

  it("where a line comes from is a small «?» at the tile's end, a link (PAT-51, Q-121 (a))", () => {
    const html = renderToStaticMarkup(
      <InfoTile
        title="recuperi −10"
        text="tieni le pause vicine a quelle previste"
        why={{ href: "/come-valutiamo", label: "Come valutiamo" }}
      />,
    );
    expect(html).toContain(
      '<b class="nm">recuperi −10</b>: tieni le pause vicine a quelle previste</span>',
    );
    expect(html).toContain(
      '<a class="k-infowhy" href="/come-valutiamo" aria-label="Come valutiamo">',
    );
    expect(html.indexOf("tieni")).toBeLessThan(html.indexOf("k-infowhy"));
  });

  it("shut, no band is drawn", () => {
    const html = renderToStaticMarkup(
      <PlanBox entry={{ fam: "food", title: "Avena" }} bands={[{ key: "n", note }]} />,
    );
    expect(html).not.toContain("k-infotile");
  });
  it("a confezione's price is its own tile: tapped, with the corner; the size still picks (Q-437 (a), PAT-13)", () => {
    const html = renderToStaticMarkup(
      <VariantRow
        items={[
          {
            key: "a",
            label: "800 g",
            meta: "1,36 €",
            edit: {
              value: 1.36,
              digits: 2,
              label: "Prezzo 800 g",
              save: async () => null,
              own: { none: "— €" },
            },
          },
          {
            key: "b",
            label: "1.250 g",
            edit: {
              value: 0,
              digits: 2,
              label: "Prezzo 1.250 g",
              save: async () => null,
              own: { none: "— €" },
            },
          },
        ]}
        on="a"
        onPick={() => {}}
        words={{ row: "Confezioni", add: "+ Confezione", name: "Grammi" }}
        kind="packs"
      />,
    );
    // the size: a tile that picks, with no price in it and no hold
    expect(html).toMatch(
      /k-variant paired on" aria-pressed="true"><span class="k-kinname">800 g<\/span><\/button>/,
    );
    // the price: the fact's corner, a tap opens it (`k-tap`); with none yet, the word given
    expect(html.match(/k-variantprice k-editable/g)).toHaveLength(2);
    expect(html).toMatch(/k-misnum k-tap" aria-label="Prezzo 800 g: [^"]+">1,36 €/);
    expect(html).toMatch(/k-misnum k-tap" aria-label="Prezzo 1.250 g: [^"]+">— €/);
  });
});

describe("a brand says the price of the pack picked (W-273 (3), PAT-103)", () => {
  const box = (children: object) =>
    renderToStaticMarkup(
      <PlanBox
        density="row"
        startOpen
        entry={{ fam: "food", title: "Avena", value: "372" }}
        variants={[
          {
            key: "q",
            label: "Quaker",
            more: ["13,40 €/kg"],
            price: { v: "≈ 0,54 €", w: "40 g" },
            slots: [],
            children: {
              items: [
                { key: "small", label: "100 g" },
                { key: "big", label: "400 g" },
              ],
              words: { row: "Confezioni", add: "+", name: "" },
              ...children,
            },
          },
        ]}
      />,
    );
  it("the picked pack's €/kg and € tile, never the median of them all", () => {
    const html = box({
      priced: {
        small: { more: ["14,90 €/kg"], price: { v: "≈ 0,60 €", w: "40 g" } },
        big: { more: ["11,90 €/kg"] },
      },
    });
    expect(html).toContain("14,90 €/kg");
    expect(html).toContain("≈ 0,60 €");
    expect(html).not.toMatch(/13,40|0,54|11,90/);
  });
  it("no pack with a price: the brand's own stays", () => {
    expect(box({})).toContain("13,40 €/kg");
  });
});
