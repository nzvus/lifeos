// What keeps the browser's part small (W-237), read from the files: measured on a build, 23 Dec,
// Oggi's scripts were 437 KB with gzip and are 369, the six fonts 133 KB and 82.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checked, tooHeavy, weigh } from "./client-weight.mjs";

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
  // CI weighs its own build (`node scripts/client-weight.mjs`); here, a build made by hand
  it("a page heavier than its most is named, a light one is not", () => {
    const build = fs.mkdtempSync(path.join(os.tmpdir(), "weight-"));
    const put = (at, text) => {
      fs.mkdirSync(path.dirname(path.join(build, at)), { recursive: true });
      fs.writeFileSync(path.join(build, at), text);
    };
    const page = (at, own) => {
      put(
        `server/app/(app)/${at}/page_client-reference-manifest.js`,
        `"static/chunks/${own}"`,
      );
      put(`server/app/(app)/${at}/page/build-manifest.json`, `"static/chunks/all.js"`);
    };
    // random bytes: gzip takes nothing off them
    put("static/chunks/all.js", randomBytes(200 * 1024));
    put("static/chunks/small.js", randomBytes(20 * 1024));
    put("static/chunks/big.js", randomBytes(60 * 1024));
    page("palestra", "small.js");
    page("profilo", "big.js");
    page("oggi/[[...day]]", "big.js"); // Oggi may weigh more than the profile
    const pages = weigh(build);
    fs.rmSync(build, { recursive: true });
    expect(pages.map((p) => [p.page, p.files, Math.round(p.kb)]).sort()).toEqual([
      ["/oggi/[[...day]]", 2, 260],
      ["/palestra", 2, 220],
      ["/profilo", 2, 260],
    ]);
    expect(tooHeavy(pages).map((p) => p.page)).toEqual(["/profilo"]);
    expect(checked(pages)).toBeNull();
    const withZod = pages.map((p) => ({ ...p, checker: p.page === "/palestra" }));
    expect(checked(withZod)).toContain("first scripts of /palestra:");
  });
  it("zod itself is told by the word the check looks for", () => {
    expect(read("node_modules/zod/v4/core/schemas.js")).toContain("invalid_type");
  });
  it("the six fonts never grow; their hints stay, CI draws with them", () => {
    const files = fs.readdirSync(path.join(ROOT, FONTS));
    const bytes = files.map((f) => fs.statSync(path.join(ROOT, FONTS, f)).size);
    expect(files).toHaveLength(6);
    expect(bytes.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(133_348);
  });
});
