// check.py's `check_studies` (25 Dec): a study asked for and taken by nobody is not forgotten.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const RUN = `
import datetime, pathlib, sys
sys.path.insert(0, "scripts")
import check
for f in check.check_studies(pathlib.Path(sys.argv[1]), {}, datetime.date(2026, 12, 25)):
    print(f[0], f[2])
`;
/** What the check says of a backlog whose third line is `line`. */
const said = (line, { section = "Later", ci = "" } = {}) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "studies-"));
  const dir = path.join(root, "docs/spec/changes");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "BACKLOG.md"), `## ${section}\n\n${line}\n`);
  const out = execFileSync("python3", ["-c", RUN, root], {
    cwd: path.resolve(import.meta.dirname, ".."),
    env: { ...process.env, CI: ci },
  });
  return out.toString().trim();
};

describe("a study first, and nobody on it (check.py)", () => {
  it("fails after 14 days, not before", () => {
    expect(said("- a; study since 2026-12-10, nobody")).toBe("ERROR 3");
    expect(said("- a; study since 2026-12-11, nobody")).toBe("");
  });
  it("passes with someone on it, or put off with a date and a reason", () => {
    expect(said("- a; study since 2026-11-01, by #729")).toBe("");
    expect(said("- a; study since 2026-11-01, nobody, put off 2026-12-20: why")).toBe("");
    expect(said("- a; study since 2026-11-01, nobody, put off 2026-12-01: why")).toBe(
      "ERROR 3",
    );
  });
  it("a date alone never stops a merge: CI only warns", () => {
    expect(said("- a; study since 2026-12-01, nobody", { ci: "true" })).toBe("WARN 3");
  });
  it("the label alone says it, never a word: a study told as history passes (W-282)", () => {
    expect(said("- a: built after the study of #729")).toBe("");
    expect(said("- a: it needs a study")).toBe("");
    expect(said("- a; study since 2026-12-01, nobody", { section: "Done" })).toBe("");
  });
});
