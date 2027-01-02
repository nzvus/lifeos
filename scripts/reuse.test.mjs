// The gate against new pieces (W-207, W-220), tried on the shapes of the cases it was made for
// (docs/spec/changes/archive/2026-12-26-reuse-causes.md).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { added, blocksOf, faultsOf, knownAt, thingsOf } from "./reuse.mjs";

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
    expect(added("HEAD", root).map((n) => `${n.kind} ${n.name}`)).toEqual([
      "piece Face",
      "piece New",
      "package packages/face",
    ]);
  });
});

describe("what the pre-mortem of 26 Dec got through", () => {
  const all = (found, asked = "search an exercise by name to add", rows = ROWS) =>
    faultsOf(
      block(
        `- Kind: Add\n- Asked: «${asked}»\n- Goes: the old search\n- Found: ${found}`,
      ),
      rows,
      {},
    ).join("\n");
  it("a piece the map does not know yet still answers, whatever the kind", () => {
    const bare = ROWS.map(({ kind: _, ...r }) => r);
    expect(all("none", undefined, bare)).toContain("the search answers AddTile");
  });
  it("a question that finds nothing is no answer", () => {
    expect(all("none", "zzzz")).toContain("finds too little");
  });
  it("one reason for two pieces is no reason", () => {
    expect(
      all("AddTile passed over: not what I need; Find passed over: not what I need"),
    ).toContain("one reason given to two");
  });
  it("`export { }`, a default, a word in braces, and the app's own sheet are seen", () => {
    const f = "shells/web/src/features/a/Pop.tsx";
    expect(names(f, "function Pop() { return null }\nexport { Pop };")).toEqual([
      "piece Pop",
    ]);
    expect(
      names(f, 'export default function () { return <button>{"Nell\'Elenco"}</button> }'),
    ).toHaveLength(2);
    expect(names("shells/web/src/app/app.css", ".pop { top: 0.5px }")).toEqual([
      "look .pop",
    ]);
  });
});

describe("what a block must answer", () => {
  it("each of the first answers, used or passed over with a reason", () => {
    const f = (found) => faultsOf(block(SMALL + `- Found: ${found}`), ROWS, {});
    expect(f("Find used")).toEqual([expect.stringContaining("AddTile")]);
    for (const none of ["AddTile passed over", "AddTile passed over: "])
      expect(f(`Find used; ${none}`)).toEqual([expect.stringContaining("no reason")]);
    expect(f("AddTile used; Find passed over: AddTile replaced it")).toEqual([]);
  });
  it("the words of a reason are not counted: the PR's Checker reads it (W-282)", () => {
    const f = (found) => faultsOf(block(SMALL + `- Found: ${found}`), ROWS, {});
    expect(f("AddTile used; Find passed over: obsolete")).toEqual([]);
    expect(f("Find passed over: three fine words").join()).toContain("AddTile");
  });
  it("a whole block says more, and nothing opens beside or in a window", () => {
    const f = faultsOf(
      block(SMALL + "- Found: AddTile used; Find used\n- Grows: a small window"),
      ROWS,
      { whole: true },
    );
    expect(f).toHaveLength(7);
    expect(f.join()).toMatch(/nothing opens beside.*a second question/);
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

describe("a drawing's note", () => {
  it("is not asked about a piece built after it, till the note is written again", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "reuse-"));
    const git = (at, ...a) =>
      execFileSync(
        "git",
        ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t.test", ...a],
        {
          stdio: "pipe",
          env: { ...process.env, GIT_COMMITTER_DATE: `@${at} +0000` },
        },
      );
    const day = Date.UTC(2026, 11, 26) / 1000;
    const build = (name, at) => {
      const f = path.join(root, `packages/kit/src/${name}.tsx`);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, `export function ${name}() { return null }`);
      git(at, "add", ".");
      git(at, "commit", "-qm", name);
    };
    git(day, "init", "-qb", "main");
    build("Find", day);
    build("AddTile", day + 200);
    const note = block(SMALL + "- Found: Find used");
    const at = (s) =>
      faultsOf(note, knownAt(ROWS.slice(0, 2), s * 1000, root, "main"), {});
    expect(at(day + 300)).toEqual([expect.stringContaining("AddTile")]);
    expect(at(day + 100).join()).not.toContain("AddTile");
    expect(at(day - 1), "no commit so old: every piece").toEqual([
      expect.stringContaining("AddTile"),
    ]);
  });
});
