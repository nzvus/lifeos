// The gate on the signs (the user, 1 Jan 2027: a tap explains a sign, no legend does), seen to fail on a
// small made-up tree, each way it can; then the real tree, green.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { signsOf } from "./signs.mjs";

const SIGNS = path.resolve(import.meta.dirname, "signs.mjs");
const KIT = "packages/kit/src/";
const CSS = "packages/kit/styles/kit.css";
const LEDGER = "scripts/signs.json";
let root;
const put = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
};
const has = (file) => fs.readFileSync(path.join(root, file), "utf8");
const edit = (file, from, to) => {
  expect(has(file)).toContain(from);
  put(file, has(file).replaceAll(from, to));
};
const ledger = (most, rows) => put(LEDGER, JSON.stringify({ most, rows }));
const signs = (...args) => {
  const r = spawnSync("node", [SIGNS, ...args, "--root", root], { encoding: "utf8" });
  return { status: r.status, said: r.stdout + r.stderr };
};
const fails = (words) => {
  const r = signs();
  expect(r.said).toContain(words);
  expect(r.status).toBe(1);
};

const PLAN = KIT + "Bar.tsx#Bar/.plan";
const NEED = KIT + "Bar.tsx#Bar/.need";
const SHUT = KIT + "Bar.tsx#Bar/words.shut";
const OLD = KIT + "Keys.tsx#Keys/legend .k-keys-legend";
const ROWS = {
  [PLAN]: "says: planSaid",
  [NEED]: "silent: the day's need",
  [SHUT]: "does: shuts the bar",
  [OLD]: "owed: a mark and its word",
};

describe("signs.mjs: what a tap says on a sign", () => {
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "signs-"));
    put(
      CSS,
      `/* .k-no { border: 1px dashed } */
      .k-bar .plan { background: repeating-linear-gradient(135deg, red 0 2px, blue 2px 4px); }
      .k-bar .need { border-left: 1px dashed red; }
      .k-bar .fill { mask-image: none; background: red; }`,
    );
    put(KIT + "sign-says.ts", "export const planSaid = (n: number) => n + ' to come';\n");
    put(KIT + "far.ts", "export const farSaid = () => 'far';\n");
    put(
      KIT + "Bar.tsx",
      `import { planSaid } from "./sign-says";
      export function Bar({ words, shut, n }) {
        return (
          <div className="k-bar" title={planSaid(n)}>
            <i className="fill" /><i className={"plan" + (n ? " on" : "")} /><i className="need" />
            <button type="button" aria-label={words.shut} onClick={shut}><Glyph of="x" /></button>
            <button type="button" onClick={shut}><Glyph of="x" />{words.shut}</button>
          </div>
        );
      }`,
    );
    put(
      KIT + "Keys.tsx",
      `export const Keys = ({ w }) => (
        <div className="k-keys-legend"><span><i className="a" />{w.a}</span></div>
      );`,
    );
    put(
      KIT + "index.ts",
      'export { Bar } from "./Bar";\nexport { Keys } from "./Keys";\n',
    );
    put(
      "shells/web/src/app/(app)/oggi/[[...day]]/page.tsx",
      'import { Bar } from "@lifeos/kit";\nexport default function Page() { return <Bar />; }\n',
    );
    ledger(2, ROWS);
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it("passes a tree whose every sign has its verdict", () => {
    const r = signs();
    expect(r.said).toContain("4 signs, legends and icon keys");
    expect(r.status).toBe(0);
  });

  it("counts apart the places no current page reaches", () => {
    const { said } = signs("--list");
    expect(said).toMatch(/signs: current pages 1 of 2 silent .* all 1 of 2 silent/);
    expect(said).toMatch(/legend rows: current pages 0 of 0 silent .* all 1 of 1 silent/);
    expect(said).toContain(`old  ${OLD}`);
    expect(said).toMatch(/icon-only keys: current pages 0 of 1 silent/);
  });

  it("fails a new sign, a new icon key", () => {
    put(CSS, has(CSS) + ".k-bar .fill { border-top: 1px dotted red; }");
    fails("Bar/.fill: a new sign (dash");
    put(
      KIT + "Key.tsx",
      "export const Key = ({ f }) => <button onClick={f}><svg /></button>;",
    );
    fails("Key.tsx#Key/f: a new key");
  });

  it("fails one legend more, though the whole count did not grow", () => {
    const now = JSON.parse(has(LEDGER));
    const legends = Object.values(now.rows).filter((v) => v.startsWith("owed")).length;
    expect(legends).toBeGreaterThan(0);
    put(LEDGER, JSON.stringify({ ...now, owed: legends - 1 }));
    fails("a legend only goes");
    put(LEDGER, JSON.stringify({ ...now, owed: legends }));
    expect(signs().status).toBe(0);
  });

  it("fails a row gone from the code, and --save takes it out", () => {
    edit(KIT + "Bar.tsx", '<i className="need" />', "");
    edit(CSS, ".k-bar .need { border-left: 1px dashed red; }", "");
    fails(`${NEED}: gone from the code`);
    expect(signs("--save").status).toBe(0);
    expect(JSON.parse(has(LEDGER)).most).toBe(1);
    expect(has(LEDGER)).not.toContain(NEED);
  });

  it("asks a verdict of a rule no component draws", () => {
    edit(KIT + "Bar.tsx", '<i className="need" />', "");
    fails(`${CSS}#nobody/.need: a new sign`);
  });

  it("fails a says that names nothing, or what its file does not reach", () => {
    ledger(2, { ...ROWS, [PLAN]: "says: nobodySaid" });
    fails("nothing in the code has that name");
    ledger(2, { ...ROWS, [PLAN]: "says: farSaid" });
    fails("its file does not reach packages/kit/src/far.ts");
  });

  it("a tap of its caller says it: the caller reaches the maker and draws it, or it fails", () => {
    put(
      KIT + "Card.tsx",
      `import { Bar } from "./Bar";
      import { farSaid } from "./far";
      export const Card = () => <button onClick={farSaid}><Bar />x</button>;`,
    );
    const by = (v) => ledger(2, { ...ROWS, [PLAN]: v });
    by("says: farSaid, in Card.tsx");
    expect(signs().status).toBe(0);
    by("says: farSaid, in Keys.tsx");
    fails("in Keys.tsx, which does not draw it");
    by("says: farSaid, in Nobody.tsx");
    fails("in Nobody.tsx, which does not draw it");
  });

  it("fails a name of sign-says.ts that makes no sentence", () => {
    edit(KIT + "sign-says.ts", "planSaid", "planOf");
    edit(KIT + "Bar.tsx", "planSaid", "planOf");
    ledger(2, { ...ROWS, [PLAN]: "says: planOf" });
    fails("ends in «Said»");
  });

  it("fails a legend that comes, whatever its verdict but «owed» or «not»", () => {
    put(
      KIT + "More.tsx",
      'export const More = ({ w }) => <p className="k-more"><i className="b" />{w.b}</p>;',
    );
    const id = KIT + "More.tsx#More/legend .k-more";
    fails(`${id}: a new legend`);
    ledger(2, { ...ROWS, [id]: "does: nothing much" });
    fails("a legend is «owed» till it goes");
    // and written down as owed it is one too many
    ledger(2, { ...ROWS, [id]: "owed" });
    fails("3 silent or owed, 2 allowed");
  });

  it("the count only goes down: --save writes a lower one, never a higher one", () => {
    const now = { ...ROWS, [PLAN]: "silent" };
    ledger(2, now);
    fails("3 silent or owed, 2 allowed");
    expect(signs("--save").status).toBe(1);
    expect(JSON.parse(has(LEDGER))).toEqual({ most: 2, rows: now });
    ledger(2, { ...ROWS, [NEED]: "says: planSaid" });
    expect(signs("--save").status).toBe(0);
    expect(JSON.parse(has(LEDGER)).most).toBe(1);
  });

  it("fails a verdict that is none", () => {
    ledger(2, { ...ROWS, [SHUT]: "it shuts" });
    fails("«it shuts» is no verdict");
  });

  it("reads a selector's choices, and leaves out what it denies", () => {
    const names = (css) => signsOf(css).map((s) => s.name);
    expect(names(".k-a :is(.x, .y):not(.z)::before { border: 1px dashed red }")).toEqual([
      ".x",
      ".y",
    ]);
    expect(names(".k-a.planned .k-b { mask: url(a) }")).toEqual([".planned .k-b"]);
    const none = "--h: repeating-linear-gradient(x); stroke-dasharray: none;";
    expect(names(`.k-a { ${none} }`)).toEqual([]);
  });

  it("the real tree is green", () => {
    const r = spawnSync("node", [SIGNS], { encoding: "utf8" });
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });
});
