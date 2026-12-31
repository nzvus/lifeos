/**
 * The door runs in a browser (PAT-24; ADR-0070: every verb writes on the device; memory
 * door-in-client-bundle): the module graph of `verbs/door.ts`, `verbs/writer.ts`,
 * `things/log.ts` and the sync a device runs (`sync/list.ts`, `sync/batch.ts`, `sync/rebase.ts`; DT-66) — their
 * imports that stay in the bundle, followed through `core` — imports no Node module; nor does the
 * read the device shares with Oggi, `day/water-read.ts` (acqua slice 3). `verbs/undo.ts` (the server's sealing) is the one that does, as the walk's own check.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(dirname(new URL(import.meta.url).pathname), "..");
// a static import or re-export that is not `import type`, or a dynamic `import("…")`
const IMPORT =
  /(?:^\s*(?:import|export)\s+(?!type\b)(?:[^;]*?\bfrom\s+)?|\bimport\s*\(\s*)["']([^"']+)["']/gm;
const NODE = /^node:|^(async_hooks|crypto|fs|path|os|child_process|server-only)$/;

function resolve(from: string, spec: string): string | null {
  const base = join(dirname(from), spec);
  for (const f of [base + ".ts", base + ".tsx", join(base, "index.ts")])
    if (existsSync(f)) return f;
  return null;
}

/** Every Node import reached from `start`, as «module ← file ← … ← start». */
function nodeImports(start: string): { files: number; found: string[] } {
  const from = new Map<string, string | null>([[start, null]]);
  const todo = [start];
  const found: string[] = [];
  while (todo.length) {
    const file = todo.pop()!;
    for (const m of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const spec = m[1]!;
      if (NODE.test(spec)) {
        const chain: string[] = [];
        for (let f: string | null = file; f; f = from.get(f) ?? null)
          chain.push(relative(SRC, f));
        found.push(spec + " ← " + chain.join(" ← "));
      } else if (spec.startsWith(".")) {
        const next = resolve(file, spec);
        if (next && !from.has(next)) {
          from.set(next, file);
          todo.push(next);
        }
      }
    }
  }
  return { files: from.size, found };
}

describe("the door imports no Node module (PAT-24, ADR-0070)", () => {
  it.each([
    "verbs/door.ts",
    "verbs/writer.ts",
    "things/log.ts",
    "sync/list.ts",
    "sync/batch.ts",
    "sync/rebase.ts",
    "sync/load.ts",
    "sync/outbox.ts",
    "day/water-read.ts",
  ])("%s", (start) => {
    const { files, found } = nodeImports(join(SRC, start));
    expect(files).toBeGreaterThan(1);
    expect(found).toEqual([]);
  });

  it("the walk finds one: verbs/undo.ts, the server's sealing", () => {
    const { found } = nodeImports(join(SRC, "verbs/undo.ts"));
    expect(found).toEqual([
      "node:async_hooks ← verbs/undo.ts",
      "node:crypto ← verbs/undo.ts",
      "node:zlib ← verbs/undo.ts",
    ]);
  });
});
