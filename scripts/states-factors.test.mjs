// W-240, Q-449 (a): the stati's factors are what their generator makes of the sources, byte by byte.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { format, resolveConfig } from "prettier";
import { expect, it } from "vitest";

it("states-factors.generated.ts is scripts/states-factors.py's output (W-240)", async () => {
  const file = "packages/core/src/food/states-factors.generated.ts";
  const made = execFileSync("python3", ["scripts/states-factors.py"], {
    encoding: "utf8",
  });
  const config = await resolveConfig(file);
  expect(await format(made, { ...config, filepath: file })).toBe(
    readFileSync(file, "utf8"),
  );
});
