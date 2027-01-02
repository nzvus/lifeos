// The fill (PAT-115, Q-696 (a)): a hatch says planned, a dash expected, a diagonal skipped and dots
// the usual, everywhere on the pages in use, each drawn one way. A new one of either is added here with what it means.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cutAt } from "./DayHours";

const css = readFileSync(new URL("../styles/kit.css", import.meta.url), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);
/** Every rule with its own declarations: its selector on one line. */
const rules = [...css.matchAll(/([^{};]*)\{([^{}]*)\}/g)].map((m) => ({
  sel: m[1]!.trim().replace(/\s+/g, " "),
  body: m[2]!,
}));
const drawn = (of: RegExp) => rules.filter((r) => of.test(r.body)).map((r) => r.sel);

/** Pieces no page in use draws: they keep theirs till they are redone or go. */
const OLD = /^\.k-(seg|spendmark|tb|tt|tc|tdays|done|chart|dh-ground|dh-wx)\b/;

describe("A row's line", () => {
  it("stands shut and open: where it starts is said for both", () => {
    // said for a shut row alone, the open one's line had no place and was not drawn (2 Jan)
    expect(drawn(/--rowin: 46px/)).toEqual([".k-row.dense .k-box.bands > .k-top"]);
  });
});

describe("The meal's bars and rings (VIS-50, fleet P-120)", () => {
  it("stand on a plain ground: no light, no glow", () => {
    const lit = /gradient|text-shadow: 0 0 (8|12)px|filter:/;
    const own = /\.k-(ring-(sq|rg|part)|mcell|mbar-(piece|part))\b(?!.*(ringbar|plan))/;
    expect(drawn(lit).filter((s) => own.test(s))).toEqual([]);
  });
});

describe("A box's tiles and its score (VIS-113, fleet P-120)", () => {
  it("stand on one plain ground: no light from the top, no glow, no shadow", () => {
    const lit = /gradient|text-shadow|filter:|inset 0 1px 0/;
    const own =
      /(\.k-box\.bands [^,]*\.k-(chip|btn|hlead|hright|trail|lead|variant))|\.k-(variant|kinadd|bartile|voto|vn|clock|clock-day|daytotal|daytotal-tile|cuberunline|hours-(ic|clock|grid)|infotile\.explain)(?![-\w])/;
    // the hatch of what is planned, drawn once; a day's hour and a live chip are their own pieces',
    // a number laid over its columns keeps the ground's halo
    const other = /planned|timeground|k-livechip\.off|unknown|k-itable\.voted/;
    expect(
      drawn(lit).filter((s) => own.test(s) && !other.test(s) && !/:active/.test(s)),
    ).toEqual([]);
  });
});

describe("The live screen and a session's sets (PAT-63, fleet P-120)", () => {
  it("stand on plain grounds, every fill a plain colour: no light, no glow", () => {
    const lit = /gradient|text-shadow|filter:|inset 0 1px 0|0 0 (8|10|12)px/;
    const own =
      /\.k-(live(head|name|voto|adv|strip|chip|views|serie|step|foot|keys)|clockkey|blockhead|stackcells|bandrows|pairtiles|cubepart|cubesets)(?![-\w])/;
    // the diagonal of what is skipped, the last load's dots, a side's half lit, the cube's grid
    const other =
      /\.planned|\.off|\.moved::after|livestep\.[sd]x|^\.k-cubeview \.k-cubesets$/;
    expect(drawn(lit).filter((s) => own.test(s) && !other.test(s))).toEqual([]);
  });
});

it("the exercise he is on looks chosen, a set of it done or not (PAT-63)", () => {
  // said for every chip with a set done, its own colour won over the chosen one (2 Jan)
  expect(drawn(/--chip: color-mix\(in srgb, var\(--mu/)).toEqual([
    '.k-livechip:not([aria-pressed="true"]):has(> .marks > i.d)',
  ]);
});

describe("What asks to be looked at, and a fact that leads elsewhere (FD-08, BD-44, fleet P-120)", () => {
  it("stands on a little of the warning colour with a thin edge, in a box too; a door has the edge", () => {
    const care = rules.filter((r) => /--care-ground/.test(r.body));
    expect(care).toHaveLength(1);
    expect(care[0]!.sel).toBe(":is(.k-fact, .k-infotile).doubt");
    expect(care[0]!.body).toContain("var(--care-edge)");
    // a box's facts have a ground of their own, more specific: it gives way
    expect(rules.some((r) => /k-fact$/.test(r.sel) && /var\(--fact, /.test(r.body))).toBe(
      true,
    );
    expect(rules.find((r) => r.sel === "a.k-fact")?.body).toContain("var(--press-edge)");
  });

  it("the only fact of a box is a whole line: as far from its edge as the tiles round it (W-159)", () => {
    const alone = rules.filter((r) => /> \.k-fact:only-child$/.test(r.sel));
    expect(alone.map((r) => r.body.trim())).toEqual(["padding-inline: var(--cell-x);"]);
  });
});

describe("A sheet and the keys beside the main one (VIS-85, PAT-63, fleet P-120)", () => {
  it("one plain ground and one thin edge, drawn once; the sheet casts no light", () => {
    const key = rules.filter((r) => r.sel === ".k-btn:is(.secondary, .act, .icon), .k-listnext");
    expect(key).toHaveLength(1);
    expect(key[0]!.body).toMatch(/--press-edge[\s\S]*background: var\(--tile-bg\)/);
    // the border is the edge: one more inside it, in a box, drew it twice
    expect(drawn(/box-shadow:[^;]*--press-edge/)).not.toContain(
      ".k-box.bands .k-btn.act",
    );
    expect(rules.find((r) => r.sel === ".k-sheet")!.body).not.toContain("box-shadow");
    const fact = rules.filter((r) => r.sel === ".k-sbody .k-facts > .k-fact");
    expect(fact.map((r) => /var\(--own-ground\)/.test(r.body))).toEqual([true]);
  });
});

describe("The fill's signs", () => {
  it("the hatch is drawn once, for what is planned", () => {
    const own = drawn(/repeating-linear-gradient\(/).filter((s) => !OLD.test(s));
    expect(own).toHaveLength(2);
    expect(own[0]).toContain(".k-shape.planned .k-box::before");
    // shut, a planned row hatches its icon alone
    expect(own[0]).toContain(".k-row.dense.planned .k-box > .k-top > .k-lead");
    // the lines under the cube's columns, 16 px apart: a grid
    expect(own[1]).toBe(".k-cubeview .k-cubesets");
    const planned =
      /planned|\.plan\b|\.pl\b|k-timehour\.running|k-repeat-key\[aria-pressed/;
    for (const sel of drawn(/:\s*[^;]*var\(--hatch\)/)) expect(sel).toMatch(planned);
  });
  it("the dash is only for what is expected, in one of its two tokens", () => {
    expect(
      drawn(/\bdashed\b|stroke-dasharray:\s*[\d. ]+;/).filter((s) => !OLD.test(s)),
      // dots, both round and of no length: the usual, the last time's line
    ).toEqual([
      ".dots:is(.k-at *, .k-trend *, .k-sfact-spark *), .k-sfact-dial .usual",
      ".k-cuberun path.last",
    ]);
    for (const sel of drawn(/var\(--dash(-line)?\)/)) expect(sel).toMatch(/ahead/);
  });
  it("the diagonal is drawn once, for what is skipped", () => {
    const own = drawn(/linear-gradient\(\s*to top right/).filter((s) => !OLD.test(s));
    expect(own).toEqual([".k-livechip.off, .k-pairtiles > .tile.off"]);
  });
  it("a level is cut at now: what has been, and what is to come from the same point", () => {
    const pts = [
      [0, 0],
      [10, 100],
      [20, 50],
    ] as const;
    const at15 = [15, 75];
    expect(cutAt(pts, 15)).toEqual([
      [[0, 0], [10, 100], at15],
      [at15, [20, 50]],
    ]);
    expect(cutAt(pts, 10)).toEqual([
      [
        [0, 0],
        [10, 100],
      ],
      [
        [10, 100],
        [20, 50],
      ],
    ]);
    // all of it over, all of it still to come
    expect(cutAt(pts, 30)[1]).toEqual([]);
    expect(cutAt(pts, -5)[0]).toEqual([]);
  });
});
