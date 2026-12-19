// The read door's inventory (change 2026-12-19-read-door, MOD-56): `reads.mjs` run on the real
// code, its rows checked against what the files say and against three facts opened by hand.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "..");

describe("reads.mjs, the inventory of every read… (MOD-56)", () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "reads-")), "reads.tsv");
  const said = execFileSync("node", [path.join(ROOT, "scripts/reads.mjs"), out], {
    encoding: "utf8",
  });
  const [head, ...lines] = fs.readFileSync(out, "utf8").trim().split("\n");
  const cols = head.split("\t");
  const rows = lines.map((l) =>
    Object.fromEntries(l.split("\t").map((v, i) => [cols[i], v])),
  );

  it("every row names a function that is where it says, in a group the script knows", () => {
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      const [file, line] = r.file.split(":");
      const text = fs.readFileSync(path.join(ROOT, file), "utf8").split("\n")[
        Number(line) - 1
      ];
      expect(text, r.name).toContain(r.name);
      expect(["F", "O", "C", "N"], r.name).toContain(r.group);
    }
  });

  it("the groups' counts add up to the total it prints", () => {
    const total = Number(/^(\d+) exported/.exec(said)[1]);
    const groups = [...said.matchAll(/^ {2}[FOCN] (\d+):/gm)].map((m) => Number(m[1]));
    expect(groups.reduce((a, b) => a + b, 0)).toBe(total);
    expect(total).toBe(rows.length);
  });

  it("finds what was opened by hand: a composition, a caller through an index, a read no one calls", () => {
    const by = Object.fromEntries(rows.map((r) => [r.name, r]));
    // core/day/water-read.ts calls readClock and readDaysAnd (read-door slice 4; readSpans before it)
    expect(by.readWaterWeek.composes.split(" ")).toEqual(
      expect.arrayContaining(["readClock", "readDaysAnd"]),
    );
    // the device's worker reaches it (packages/app/src/device/asks.ts)
    expect(by.readWaterWeek.current).toContain("worker");
    // features/training/session-score.ts: exported, named by no file and no test
    expect(by.readSessionScores.callers).toBe("");
    expect(by.readSessionScores.current).toBe("");
  });
});
