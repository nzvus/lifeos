// A piece a finger pulls leaves no throw behind it, which would eat the next tap anywhere (W-216 (5);
// what the browser does is in `e2e/touch.spec.ts`): each one in the kit, found by what it hears.
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("every piece that follows a finger refuses the browser its moves (`useKeepPull`)", () => {
  const all = readdirSync(import.meta.dirname)
    .filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"))
    .map((f) => [f, readFileSync(import.meta.dirname + "/" + f, "utf8")] as const)
    .filter(([, text]) => /\bonPointerMove\b/.test(text));
  expect(all.length).toBeGreaterThanOrEqual(5);
  expect(all.flatMap(([f, text]) => (text.includes("useKeepPull(") ? [] : [f]))).toEqual(
    [],
  );
});
