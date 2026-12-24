/**
 * The day's loader runs in the device's worker (ADR-0070, W-237 A1): the module graph of
 * `device-worker.ts` as a bundler keeps it — types and type-only imports dropped — holds no Node
 * module, no `server-only`, nothing of Next and no `"use server"` file. A green tsc shows none of
 * these (memory door-in-client-bundle).
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "../../../../../..");
const HERE = "shells/web/src/app/(app)/oggi/";
const ALIAS: [string, string][] = [
  ["@lifeos/core/", "packages/core/src/"],
  ["@lifeos/app/", "packages/app/src/"],
  ["@/", "shells/web/src/"],
];
/** A static import or re-export, or a dynamic one; the clause before `from` in group 1. */
const IMPORT =
  /^\s*(?:import|export)\s+(?:([^;"']*?)\s*from\s+)?["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']/gm;
const BANNED =
  /^node:|^(async_hooks|crypto|fs|path|os|child_process|pg|server-only)$|^next(\/|$)/;

/** Whether an import clause brings only types (`type X`, or every name in it marked so). */
const typesOnly = (clause: string | undefined) => {
  if (clause === undefined) return false;
  if (/^type\b/.test(clause)) return true;
  const names = /^\{([\s\S]*)\}$/.exec(clause.trim())?.[1];
  return (
    names !== undefined &&
    names
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean)
      .every((n) => n.startsWith("type "))
  );
};

function fileOf(from: string, spec: string): string | null {
  const alias = ALIAS.find(([a]) => spec.startsWith(a));
  if (!alias && !spec.startsWith(".")) return null;
  const base = alias
    ? join(ROOT, alias[1], spec.slice(alias[0].length))
    : join(dirname(from), spec);
  return [base + ".ts", base + ".tsx", join(base, "index.ts")].find(existsSync) ?? null;
}

/** What `start` reaches that a worker cannot run, and how many files it reaches. */
function banned(start: string) {
  const seen = new Set([join(ROOT, start)]);
  const found: string[] = [];
  for (const file of seen) {
    const text = readFileSync(file, "utf8");
    const name = relative(ROOT, file);
    if (/^\s*["']use server["']/.test(text)) found.push(`"use server" in ${name}`);
    for (const [, clause, fixed, dynamic] of text.matchAll(IMPORT)) {
      if (typesOnly(clause)) continue;
      const spec = (fixed ?? dynamic)!;
      if (BANNED.test(spec)) found.push(`${spec} in ${name}`);
      const next = fileOf(file, spec);
      if (next) seen.add(next);
    }
  }
  return { files: seen.size, found };
}

describe("what the device's worker runs (ADR-0070)", () => {
  it("the loader and its worker reach no Node, Next or server-only module", () => {
    const { files, found } = banned(HERE + "device-worker.ts");
    expect(files).toBeGreaterThan(150);
    expect(found).toEqual([]);
  });
  it("the page kept on the device reaches no server action, whatever it draws (W-237 A2)", () => {
    const { files, found } = banned("shells/web/src/app/(device)/locale/day-here.tsx");
    expect(files).toBeGreaterThan(100);
    // the router's own hooks run in the browser
    expect(found.filter((f) => !f.startsWith("next/navigation in "))).toEqual([]);
  });
  it("the walk finds them where they are: the server's page", () => {
    const { found } = banned(HERE + "day-page.tsx");
    expect(found.some((f) => f.startsWith("next/"))).toBe(true);
    expect(found.some((f) => f.startsWith('"use server"'))).toBe(true);
    expect(found.some((f) => f.startsWith("node:"))).toBe(true);
  });
});
