import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { loadInside } from "./inside-late";
import { BandRows, PairTiles } from "./LiveCard";
import { AboutWords } from "./About";
import type { Grown } from "./grown";
import * as inside from "./inside";
import { LiveHead } from "./LiveHead";
import { LiveChips, LiveSet, LiveSteps, LiveViews, WordsPart } from "./LiveRun";

const noop = () => {};
const score = {
  value: 87,
  parts: [{ name: "progressi", score: 40, weight: 40 }],
  missing: [],
};

it("the live screen lies under the toast and the sheet drawn on <body> (PAT-21, PAT-23, W-217): «Annulla» and the question are seen", () => {
  const css = readFileSync(new URL("../styles/kit.css", import.meta.url), "utf8");
  const z = (sel: string) =>
    Number(css.split("\n" + sel + " {")[1]!.match(/z-index: (\d+)/)![1]);
  expect(z(".k-page.k-liverun")).toBeLessThan(z(".k-toastbar"));
  expect(z(".k-toastbar")).toBeLessThan(z(".k-sheet-wrap.k-screen"));
});

const strip = { label: "La sessione", parts: [] };

describe("LiveRun (PAT-63): the live screen of round K", () => {
  it("the head (W-116): the name first, then the row voto tile, then the strip; none without a voto", () => {
    const html = renderToStaticMarkup(
      <LiveHead name="Pull" score={score} scoreLabel="Il voto: aprilo" strip={strip} />,
    );
    expect(html.indexOf("k-livename")).toBeLessThan(html.indexOf("k-livevoto"));
    expect(html.indexOf("k-livevoto")).toBeLessThan(html.indexOf("k-livestrip"));
    expect(html).toContain('aria-label="Il voto: aprilo"');
    expect(html).toContain(">87<");
    // the number with its level at the foot, no columns behind it; «?» while it is not known
    expect(html).toMatch(/k-livevoto[^]*k-voto-num[^]*class="k-level"[^]*width:87%/);
    expect(html).not.toContain("k-sky");
    const unknown = renderToStaticMarkup(
      <LiveHead score={{ ...score, value: null }} scoreLabel="x" strip={strip} />,
    );
    expect(unknown).toMatch(/k-rvoto none">\?</);
    const bare = renderToStaticMarkup(<LiveHead scoreLabel="x" strip={strip} />);
    expect(bare).not.toContain("k-livevoto");
  });

  it("the head's name (Q-581 (a), PAT-24): a key only when the thing has verbs now, which wait for the hold", () => {
    const draw = (verbs: boolean) =>
      renderToStaticMarkup(
        <LiveHead
          name="Pull"
          scoreLabel="x"
          held={
            verbs
              ? {
                  label: "Cosa fare",
                  shut: "Chiudi",
                  verbs: [{ key: "r", label: "Elimina", icon: "trash", onClick: noop }],
                }
              : undefined
          }
          strip={strip}
        />,
      );
    expect(draw(false)).toContain('<span class="k-livename">Pull</span>');
    expect(draw(true)).toMatch(
      /<button[^>]*class="k-livename"[^>]*aria-expanded="false"[^>]*>Pull</,
    );
    expect(draw(true)).toContain("strip");
    expect(draw(true)).not.toContain("Elimina");
  });

  it("the chips: a mark per step — warm-up small, done in its judged colour, to do a ring; off faint", () => {
    const html = renderToStaticMarkup(
      <LiveChips
        label="Gli esercizi"
        lit="b"
        pick={noop}
        add={{ label: "Aggiungi", onClick: noop }}
        chips={[
          {
            key: "a",
            name: "Lat pulldown",
            hue: "back",
            marks: [{ warmup: true, done: true }, { done: "good" }, { done: "bad" }, {}],
          },
          { key: "b", name: "Pulley row", marks: [{}], off: true },
        ]}
      />,
    );
    expect(html).toContain('aria-label="Aggiungi"');
    expect(html).toContain('class="w d"');
    expect(html).toContain('class=" d j-good"');
    expect(html).toContain('class=" d j-bad"');
    expect(html).toMatch(/k-livechip off" aria-pressed="true"/);
  });

  it("small, a chip is its movement's symbol with its tool; on, its name; two alike keep theirs (W-214, PAT-102)", () => {
    const row = (lit: string) =>
      renderToStaticMarkup(
        <LiveChips
          label="x"
          lit={lit}
          pick={noop}
          chips={[
            {
              key: "a",
              name: "Panca",
              pattern: "horizontal_press",
              equipment: "manubri",
            },
            {
              key: "b",
              name: "Panca 2",
              pattern: "horizontal_press",
              equipment: "manubri",
            },
            { key: "c", name: "Panca 3", pattern: "horizontal_press", equipment: "cavi" },
            { key: "d", name: "Altro" },
          ].map(({ key, name, pattern, equipment }) => ({
            key,
            name,
            marks: [{}],
            ...(pattern ? { symbol: { fam: "train", pattern, equipment } } : {}),
          }))}
        />,
      );
    const small = row("d");
    // the same drawing and mark twice: both say their names; the third is alone
    expect(small).toContain('<span class="n">Panca</span>');
    expect(small).toContain('<span class="n">Panca 2</span>');
    expect(small).not.toContain('<span class="n">Panca 3</span>');
    expect(small).toMatch(/aria-label="Panca 3"[^>]*><span class="k-glyph/);
    expect(small.match(/k-tool/g)).toHaveLength(1);
    // on, it is its name and no symbol
    const on = row("c");
    expect(on).toContain('<span class="n">Panca 3</span>');
    expect(on).not.toContain("k-glyph");
  });

  it("a chip held: it grows into a tile a verb under the row, the others in view — the one that deletes in the danger colour (Q-417 (a), PAT-13)", async () => {
    await loadInside();
    const html = renderToStaticMarkup(
      <LiveChips
        label="x"
        lit="a"
        pick={noop}
        onHold={noop}
        chips={[
          { key: "a", name: "Lat pulldown", hue: "back", marks: [{ done: "good" }] },
          { key: "b", name: "Pulley row", hue: "back", marks: [{}] },
        ]}
        held={{
          key: "a",
          label: "Cosa fare dell'esercizio",
          shut: "chiudi",
          onShut: noop,
          verbs: [
            { key: "skip", label: "Salta", icon: "eye-off", onClick: noop },
            { key: "drop", label: "Togli", icon: "minus", onClick: noop, danger: true },
          ],
        }}
      />,
    );
    // the chip itself shuts it: no «Chiudi» tile (his 6 Dec)
    expect(html).toMatch(
      /k-livechip mu-back k-grown"[^>]*aria-label="Lat pulldown: chiudi" aria-expanded="true"/,
    );
    expect(html.indexOf(">Pulley row<")).toBeGreaterThan(0);
    expect(html.indexOf(">Pulley row<")).toBeLessThan(html.indexOf("k-grownpart"));
    expect(html).toMatch(/k-grownpart tinted".*k-livechip verb"[^>]*>.*Salta/);
    expect(html).toMatch(/k-livechip verb danger"[^>]*>.*Togli/);
  });

  it("the serie: done solid and judged, to do hatched, the pausa before each a block (W-107 (8))", () => {
    const html = renderToStaticMarkup(
      <LiveSet
        label="Le serie"
        lit={1}
        bars={[
          {
            size: 0.8,
            last: 0.7,
            was: "10",
            done: true,
            judged: "fair",
            top: "40",
            foot: "11",
            aria: "serie 1",
          },
          {
            size: 0.8,
            done: false,
            gap: { size: 0.5, shown: "1,5′", done: false, last: 0.4, was: "1,2′" },
            aria: "serie 2",
          },
        ]}
      />,
    );
    // the last time stood lower (70 % against 80 %): the bar says so, for its mark (W-129 (29))
    expect(html).toContain('class="done j-fair moved"');
    // no bar of its own for the last time (Q-426 (a)): a section inside, a line when it moved
    expect(html).not.toContain('class="last"');
    expect(html).toContain('<u class="was">10</u><u>11</u>');
    expect(html).toContain('<u class="was">1,2′</u><b>1,5′</b>');
    expect(html).toContain("--hn:0.5;--ln:0.4");
    expect(html).toContain('class="gap plan"');
    expect(html).toContain("1,5′");
    expect(html).toMatch(/class="bar lit"[^>]*aria-pressed="true"/);
  });

  it("his best and the keys under the plan are marks, no number added (Q-432 (a), W-161)", () => {
    const html = renderToStaticMarkup(
      <LiveSet
        label="Le serie"
        lit={1}
        bars={[
          {
            size: 0.8,
            done: true,
            judged: "good",
            reached: true,
            foot: "10",
            aria: "serie 1",
          },
          {
            size: 0.8,
            done: false,
            reach: true,
            keyed: "fair",
            foot: "10",
            aria: "serie 2",
          },
          { size: 0.8, done: false, foot: "9", aria: "serie 3" },
        ]}
      />,
    );
    // a star filled on the set that reached it, its outline on the one the keys are on
    expect(html.match(/class="star on"/g)).toHaveLength(1);
    expect(html.match(/class="star"/g)).toHaveLength(1);
    // the keys' bar judged as it would be; a set on its plan carries nothing
    expect(html).toContain('class="plan keyed j-fair"');
    expect(html.match(/keyed/g)).toHaveLength(1);
    // the numbers are the same three
    expect(html.match(/<u>/g)).toHaveLength(3);
  });

  it("the views: two dots, a tap goes to the next (VIS-70)", () => {
    const html = renderToStaticMarkup(
      <LiveViews
        label="Vista successiva"
        views={[<p key="1">uno</p>, <p key="2">due</p>]}
      />,
    );
    expect(html).toContain("k-livedots");
    expect(html).toContain("uno");
    expect(html).not.toContain("due");
  });

  it("the foot: icon behind a number, no word, a tap for its «cos'è» (W-115); the key under", () => {
    const html = renderToStaticMarkup(
      <LiveSteps
        label="serie 3 di 3"
        hue="back"
        steps={[
          {
            key: "reps",
            label: "rip",
            shown: "11",
            icon: "refresh",
            part: true,
            about: "serie:reps",
          },
        ]}
      >
        <button type="button">Serie 3</button>
      </LiveSteps>,
    );
    expect(html).toContain('class="k-livestep part"');
    expect(html).not.toContain(">rip<");
    expect(html).toContain("k-steptap");
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("k-livekeyrow");
  });

  it("a count's tile carries its side, sx or dx, its half lit by kit.css (Q-434 (a), TR-13, W-129 (27))", () => {
    const step = { label: "rip", shown: "11", icon: "refresh", part: true };
    const html = renderToStaticMarkup(
      <LiveSteps
        label="serie 2 di 3"
        steps={[
          { ...step, key: "reps", side: "sx" },
          { ...step, key: "repsDx", side: "dx" },
          { ...step, key: "kg", icon: "barbell" },
        ]}
      >
        <button type="button">Fatto</button>
      </LiveSteps>,
    );
    expect(html).toContain('class="k-livestep part sx"');
    expect(html).toContain('class="k-livestep part dx"');
    expect(html.match(/k-livestep part"/g)).toHaveLength(1);
  });

  it("the advice of now (Q-433 (b), W-129 (30)): one explained tile above the key, no «?» (Q-471); none given, none drawn", () => {
    const foot = (advice?: { title: string; text: string }) =>
      renderToStaticMarkup(
        <LiveSteps label="serie 3 di 3" steps={[]} {...(advice ? { advice } : {})}>
          <button type="button">Serie 3</button>
        </LiveSteps>,
      );
    const html = foot({
      title: "recuperi −11",
      text: "tieni le pause vicine a quelle previste",
    });
    expect(html).toContain("k-liveadvice");
    expect(html).toContain("k-infotile explain");
    expect(html).not.toContain("<a "); // no «?» on a «cos'è» (Q-471 (A))
    expect(html.indexOf("k-liveadvice")).toBeLessThan(html.indexOf("k-livekeyrow"));
    expect(foot()).not.toContain("k-liveadvice");
  });

  it("the second view in tiles: a range row with today's planned after it; a pair tile per thing", () => {
    const rows = renderToStaticMarkup(
      <BandRows
        rows={[{ key: "d", name: "dorsali", value: 6, plan: 4, band: [10, 20] }]}
      />,
    );
    expect(rows).toContain('class="pl"');
    expect(rows).toContain("<small>+4</small>");
    // under its range while the week runs: never judged red (FD-34)
    expect(rows).not.toContain("j-bad");
    const tiles = renderToStaticMarkup(
      <PairTiles
        tiles={[
          {
            key: "a",
            name: "Pulley row",
            icon: { fam: "train" },
            was: 1.4,
            plan: 1.2,
            done: 0.9,
            judged: "bad",
            shown: "0,9",
            aria: "Pulley row: 0,9 t",
          },
        ]}
      />,
    );
    expect(tiles).toContain('class="done j-bad"');
    expect(tiles).toContain('class="was"');
  });

  it("a row's name too long for its tile ends in «…»: no flex, where text-overflow does nothing", () => {
    const css = readFileSync(new URL("../styles/kit.css", import.meta.url), "utf8");
    const rule = /\.k-bandrows \.n \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).toContain("text-overflow: ellipsis");
    expect(rule).not.toMatch(/display: (flex|grid)/);
  });
});

it("a number's words: the explained tile alone in the part, two lines till a tap (VIS-111, W-273)", () => {
  const grown = { inside, at: { current: null }, leave: {} } as unknown as Grown;
  const html = renderToStaticMarkup(
    <AboutWords words={{ rir: { what: "Quante ne restano.", touches: "Il voto." } }}>
      <WordsPart grown={grown} of="rir" title="RIR" />
    </AboutWords>,
  );
  expect(html).toMatch(/^<div class="k-grownpart"[^>]*><div class="k-infotile explain/);
  expect(html).toContain('<button type="button" class="txt" aria-expanded="false">');
  expect(html).not.toContain("k-readtile");
});

it("a block's words read whole take the advice's room, between two sets their end was cut (W-273); a sign's sentence leaves it, so no key of the foot moves (PAT-115)", () => {
  const css = readFileSync(new URL("../styles/kit.css", import.meta.url), "utf8");
  const gone = /([^{}]*)\.k-liveadvice \{\s*display: none;/.exec(css)![1]!;
  expect(gone).toContain(
    ":is(.k-blockhead, .k-blockrow) + .k-grownpart > .k-infotile.whole",
  );
  expect(gone).not.toContain(".k-liveviews");
});
