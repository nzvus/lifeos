// What keeps the browser's part small (W-237), read from the files: measured on a build, 23 Dec,
// Oggi's scripts were 437 KB with gzip and are 369, the six fonts 133 KB and 82.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const FONTS = "packages/kit/styles/fonts";

describe("the browser's part stays small (W-237)", () => {
  it("zod comes by its pieces: `{ z }` carries its 50 languages to every page", () => {
    const files = execFileSync("git", ["ls-files", "packages", "shells"], { cwd: ROOT })
      .toString()
      .split("\n")
      .filter((f) => /\.tsx?$/.test(f) && fs.existsSync(path.join(ROOT, f)));
    expect(files.length).toBeGreaterThan(500);
    const whole = files.filter((f) => /import \{ z \} from "zod"/.test(read(f)));
    expect(whole).toEqual([]);
  });
  it("a page takes from core and the kit only what it uses, but for what acts by being loaded", () => {
    const says = (p) => JSON.parse(read(`packages/${p}/package.json`)).sideEffects;
    expect(says("kit")).toEqual(["*.css"]);
    expect(says("app")).toEqual(["./src/device/worker.ts"]);
    // the undo hears the writer's runs from its own first line (`onRun(noteRun)`, PAT-24)
    expect(says("core")).toEqual(["./src/verbs/undo.ts"]);
    // the lines that act on another module when loaded: a new one goes in the lists above
    const acts = execFileSync(
      "git",
      [
        ...["grep", "-lE", "^on[A-Z][A-Za-z]*\\(|^register[A-Za-z]*\\("],
        ...["--", "packages/*/src/*", ":!*.test.*"],
      ],
      { cwd: ROOT },
    )
      .toString()
      .trim()
      .split("\n");
    expect(acts).toEqual(["packages/core/src/verbs/undo.ts"]);
  });
  it("the fonts stay cut (`scripts/fonts.py`)", () => {
    const files = fs.readdirSync(path.join(ROOT, FONTS));
    const bytes = files.map((f) => fs.statSync(path.join(ROOT, FONTS, f)).size);
    expect(files).toHaveLength(6);
    expect(bytes.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(82_264);
  });
});
