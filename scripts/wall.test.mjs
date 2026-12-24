// The wall seen to fail: one class planted in a clean page, one mark more in a listed file, a
// mark in a folder that starts clean; and a baseline that never takes a new mark in.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

const WALL = path.resolve(import.meta.dirname, "wall.mjs");
const PAGE = "shells/web/src/app/(app)/prova/page.tsx";
const OLD = "shells/web/src/features/old/Old.tsx";
let root;
const put = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
};
const wall = (...args) => spawnSync("node", [WALL, ...args, root], { encoding: "utf8" });
const listed = () =>
  JSON.parse(fs.readFileSync(path.join(root, "scripts/wall-baseline.json"), "utf8"));

describe("wall.mjs: a page writes no drawing (PAT-90)", () => {
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "wall-"));
    put(
      PAGE,
      '// k-old, 12px: a comment\nexport default () => <Page><Say as="help" /></Page>;',
    );
    put(OLD, '<p className="k-help">a</p>;');
    put(
      "scripts/wall-baseline.json",
      JSON.stringify({ [OLD]: { className: 1, "k-word": 1 } }),
    );
  });

  it("passes a clean page beside a listed one", () => {
    expect(wall().status).toBe(0);
  });

  it.each([
    ["className", '<p className="help" />;'],
    ["k-word", 'const c = "k-help";'],
    ["style", "<p style={{ margin: 0 }} />;"],
    ["colour", 'const c = "#ff0000";'],
    ["colour", 'const c = "rgb(0 0 0)";'],
    ["token", 'const c = "var(--ink)";'],
    ["px", 'const w = "calc(100% - 4px)";'],
  ])("fails on one %s planted in a clean page", (mark, text) => {
    put(PAGE, text);
    const said = wall();
    expect(said.status).toBe(1);
    expect(said.stderr).toContain(`${PAGE}: ${mark} 1, it may hold 0`);
  });

  it("fails when a listed file grows, and --save does not forgive it", () => {
    put(OLD, '<p className="k-help">a</p>;<p className="k-help">b</p>;');
    expect(wall().status).toBe(1);
    expect(wall("--save").status).toBe(1);
    expect(listed()).toEqual({ [OLD]: { className: 1, "k-word": 1 } });
  });

  it("a cleaned file leaves the list at --save, and may not come back", () => {
    put(OLD, "<Say />;");
    expect(wall("--save").status).toBe(0);
    expect(listed()).toEqual({});
    put(OLD, '<p className="k-help">a</p>;');
    expect(wall().status).toBe(1);
  });

  it("forgives nothing in the new tree, listed or not", () => {
    const file = "shells/web/src/app/(magi)/m/page.tsx";
    put(file, 'const c = "k-help";');
    put("scripts/wall-baseline.json", JSON.stringify({ [file]: { "k-word": 1 } }));
    expect(wall().status).toBe(1);
  });
});
