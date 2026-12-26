// The gate against new pieces (W-207, W-220), tried on the shapes of the cases it was made for
// (docs/spec/changes/archive/2026-12-26-reuse-causes.md).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { added, blocksOf, faultsOf, thingsOf } from "./reuse.mjs";

const names = (file, text) => [...thingsOf(file, text).keys()];
const KIT = "packages/kit/src/A.tsx";
const row = (name, kind, job) => ({
  name,
  kind,
  job,
  doc: job,
  area: "kit",
  file: `packages/kit/src/${name}.tsx`,
  piece: true,
  hand: [],
  uses: 3,
});
const ROWS = [
  row("AddTile", "add", "The add tile: search by name, in place"),
  row("Find", "add", "A search field"),
  row("StatoTiles", "choice", "Choose one of the options"),
];
const block = (fields) => blocksOf(`## \`GymFind\`\n${fields}`)[0];
const SMALL =
  "- Kind: Add\n- Asked: «search an exercise by name to add»\n- Goes: the old search\n";

describe("what counts as new", () => {
  it("a kit piece's prop, not one that says nothing; a hook only when it hears a finger", () => {
    const text = `type P = { any?: boolean; label: string };
      export function PlanBox({ any }: P) { return null }
      export function useRead() { return 1 }
      export function useHoldAway() { addEventListener("pointerdown", f) }
      function Inner({ x }: { x: 1 }) { return null }`;
    expect(names(KIT, text)).toEqual([
      "piece PlanBox",
      "option PlanBox.any",
      "hook useHoldAway",
    ]);
  });
  it("a key that is a word, in a list of actions or drawn; not one with its icon", () => {
    const text = `const a = [{ key: "l", label: food.library.key, onClick }, { label: w.b, icon: "bin", onClick }];
      export const X = () => <><Key onPress={f}>{w.estimate}</Key><Key><Icon /></Key></>;`;
    expect(names("shells/web/src/features/day/a.tsx", text).sort()).toEqual([
      "piece X",
      "word food.library.key",
      "word {w.estimate}",
    ]);
  });
  it("a class, and a state drawn on it", () => {
    expect(
      names("packages/kit/styles/kit.css", "/* .k-no */ .k-livehead.held > b {}"),
    ).toEqual(["look .k-livehead", "look .k-livehead.held"]);
  });
  it("is read from git: what moved between files is not new, a new piece answers for its props", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "reuse-"));
    const git = (...a) => execFileSync("git", ["-C", root, ...a], { stdio: "pipe" });
    const put = (f, t) => {
      fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
      fs.writeFileSync(path.join(root, f), t);
    };
    git("init", "-q");
    put(KIT, "export function Old() { return null }");
    git("add", ".");
    git("-c", "user.name=t", "-c", "user.email=t@example.test", "commit", "-qm", "x");
    put(KIT, "export const a = 1;");
    put(
      "packages/kit/src/B.tsx",
      "export function Old() { return null }\nexport function New({ x }: { x: 1 }) { return null }",
    );
    put("packages/face/src/C.tsx", "export function Face() { return null }");
    expect(added("HEAD", null, root).map((n) => `${n.kind} ${n.name}`)).toEqual([
      "piece Face",
      "piece New",
      "package packages/face",
    ]);
  });
});

describe("what a block must answer", () => {
  it("each of the first answers, used or passed over with a reason", () => {
    const f = (found) => faultsOf(block(SMALL + `- Found: ${found}`), ROWS, {});
    expect(f("Find used")).toEqual([expect.stringContaining("AddTile")]);
    expect(f("Find used; AddTile passed over: no")).toEqual([
      expect.stringContaining("no reason"),
    ]);
    expect(f("AddTile used; Find passed over: AddTile replaced it")).toEqual([]);
  });
  it("a whole block says more, and nothing opens beside or in a window", () => {
    const f = faultsOf(
      block(SMALL + "- Found: AddTile used; Find used\n- Grows: a small window"),
      ROWS,
      { whole: true },
    );
    expect(f).toHaveLength(6);
    expect(f.at(-1)).toContain("nothing opens beside");
  });
  it("a word key weighs the icon; a state names who draws it already", () => {
    const b = block(SMALL + "- Found: AddTile used; Find used");
    expect(faultsOf(b, ROWS, { news: [{ kind: "word", name: "w.key" }] })).toEqual([
      expect.stringContaining("a key is an icon"),
    ]);
    const news = [{ kind: "look", name: ".k-livehead.held" }];
    expect(faultsOf(b, ROWS, { news, looks: [".k-chip.held"] })).toEqual([
      expect.stringContaining(".k-chip.held"),
    ]);
  });
  it("«nothing» goes only with why; a kind is one of the six", () => {
    const b = block("- Kind: Panel\n- Asked: «x»\n- Found: none\n- Goes: nothing");
    expect(faultsOf(b, ROWS, {}).join()).toMatch(/none of the kinds.*does not say why/);
  });
});
