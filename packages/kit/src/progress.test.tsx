import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Progress } from "./Progress";

describe("Andamento: the tile is the instrument, with levels (VIS-70, VIS-102, VIS-111; §259)", () => {
  const d = {
    fam: "fam-habit",
    name: "Creatina",
    value: "61",
    unit: "%",
    say: "piene tra 6 giorni",
    levels: [
      {
        name: "scorte",
        panels: [
          { p: "tank" as const, level: 0.61, history: [0.3, 0.61], fullLabel: "piene" },
        ],
      },
      {
        name: "prese",
        panels: [{ p: "facts" as const, facts: [{ v: "7 su 14", w: "prese" }] }],
      },
    ],
  };
  it("level 0: its ground, its words said once for a screen reader with the next level", () => {
    const h = renderToStaticMarkup(<Progress d={d} />);
    expect(h).toContain("Creatina: 61 %, piene tra 6 giorni. scorte: tocca per prese");
    expect(h).toContain("height:61%");
    expect(h).not.toContain("k-at-facts");
  });

  it("its value in parts (a night's bed and wake, Q-387 (a)): each tapped part a button, read; untapped, plain", () => {
    const night = {
      ...d,
      value: "00:43–08:44",
      parts: [
        { text: "00:43", label: "A letto", onTap: () => {} },
        { text: "08:44", label: "Sveglia", onTap: () => {}, open: true },
      ],
    };
    const h = renderToStaticMarkup(<Progress d={night} />);
    // each end its own cell, no dash; the one whose clock is open says so (Q-494 (B), W-126)
    expect(h).toContain("k-chead-val ends");
    expect(h.match(/k-chead-val ends">(.*?)<\/b>/)![1]).not.toContain("–");
    expect(h).toMatch(/aria-label="A letto 00:43" aria-expanded="false"/);
    expect(h).toMatch(/aria-label="Sveglia 08:44" aria-expanded="true"/);
    expect(h).not.toContain('class="k-chead" aria-hidden');
    const read = renderToStaticMarkup(
      <Progress
        d={{
          ...night,
          parts: night.parts.map((p) => ({ text: p.text, label: p.label })),
        }}
      />,
    );
    expect(read).not.toContain('<button type="button" class="k-misnum"');
    expect(read).toContain("08:44");
    expect(read).toContain("00:43–08:44");
    expect(read).not.toContain(" ends");
    expect(read).toContain('class="k-chead" aria-hidden="true"');
  });

  it("no level (W-120): its head alone, the value's tile its bar, nothing to tap", () => {
    const h = renderToStaticMarkup(<Progress d={{ ...d, fill: 0.61, levels: [] }} />);
    expect(h).toContain("k-chead-val fill");
    expect(h).toContain("k-sfact-liquid");
    expect(h).toContain("width:61%");
    expect(h).not.toContain("k-at-hit");
    expect(h).not.toContain("k-at ");
  });

  it("the week's glasses: today marked by its day, what is due by now a line, the usual a dotted line (§290)", () => {
    const h = renderToStaticMarkup(
      <Progress
        d={{
          fam: "fam-drink",
          name: "Ne mancano",
          value: "1",
          unit: "l",
          say: "bevuti 2 L, 1 cibo senza dato",
          marks: [
            {
              glyph: { fam: "drink", sub: "water" },
              fam: "k-chead-val k-wetof fam-drink",
              value: "2",
            },
            {
              glyph: { fam: "food" },
              fam: "k-chead-val k-wetof fam-food",
              value: "≥\u00a01",
            },
          ],
          levels: [
            {
              name: "la settimana",
              panels: [
                {
                  p: "glasses" as const,
                  days: [
                    { d: "L", share: 1.2 },
                    { d: "M", share: 0.5, today: true, plan: 0.6 },
                    { d: "M", share: 0 },
                  ],
                  usual: 0.9,
                  says: { name: "acqua", plan: "attesa", usual: "la media" },
                },
              ],
            },
          ],
        }}
      />,
    );
    expect(h.match(/class="glass today"/g)).toHaveLength(1);
    expect(h).toContain('class="plan" style="bottom:60%"');
    expect(h).toContain('class="mean" style="bottom:90%"');
    // no word on a mark: a tap says it (PAT-115)
    expect(h).not.toContain("media");
    // its parts as numbers with their icons in place of the line, which the label still says
    expect(h).not.toContain("k-chead-say");
    expect(h.match(/class="k-chead-val/g)).toHaveLength(3);
    expect(h).toContain("<b>≥\u00a01</b></span>");
    expect(h).toMatch(/aria-label="[^"]*bevuti 2 L, 1 cibo senza dato/);
  });

  it("what its ground is held against: a norm a band, the usual dots, a goal a line and its flag (PAT-115)", () => {
    const of = (by?: "goal" | "worked" | "norm" | "mean") => {
      const says = { unit: "mg", name: "caffeina", ...(by ? { goal: { by } } : {}) };
      const ground = {
        p: "ground" as const,
        smooth: [1, 2],
        lo: 0,
        hi: 10,
        goal: 4,
        says,
      };
      const h = renderToStaticMarkup(
        <Progress d={{ ...d, levels: [{ name: "oggi", panels: [ground] }] }} />,
      );
      return [
        /class="(norm|dots|goal)"/.exec(h)?.[1],
        /class="(k-flag[^"]*)"/.exec(h)?.[1] ?? null,
      ];
    };
    expect(of("norm")).toEqual(["norm", null]);
    expect(of("mean")).toEqual(["dots", null]);
    expect(of("goal")).toEqual(["goal", "k-flag own"]);
    expect(of("worked")).toEqual(["goal", "k-flag"]);
    expect(of()).toEqual(["goal", null]);
  });
});
