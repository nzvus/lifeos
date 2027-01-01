// CI's test parts cut by their seconds (`vitest run --shard=1/3`; W-215). Vitest gives each part as
// many files as the others, whatever they take: on 1 Jan the three took 311, 485 and 449 s, and the
// pull request waits for the longest. Here the longest file goes first, each to the part with the
// least so far. `test-seconds.json` holds the files of 8 s and more, read from CI's log of 1 Jan; a
// file it does not name counts 1 s, and one gone from the repo counts nothing, so an old table makes
// the parts less even and never leaves a test out.
import path from "node:path";
import { BaseSequencer, type TestSpecification } from "vitest/node";
import seconds from "./test-seconds.json" with { type: "json" };

const SECONDS: Record<string, number> = seconds;

/** The files of part `index` (from 1) of `count`: the same answer on every machine, in any order given. */
export function part(files: string[], index: number, count: number): string[] {
  const took = (f: string) => SECONDS[f] ?? 1;
  const parts = Array.from({ length: count }, () => ({ s: 0, files: [] as string[] }));
  for (const f of files.toSorted((a, b) => took(b) - took(a) || (a < b ? -1 : 1))) {
    const least = parts.reduce((a, b) => (b.s < a.s ? b : a));
    least.s += took(f);
    least.files.push(f);
  }
  return parts[index - 1]!.files;
}

export class BySeconds extends BaseSequencer {
  override async shard(specs: TestSpecification[]): Promise<TestSpecification[]> {
    const { root, shard } = this.ctx.config;
    const name = (s: TestSpecification) =>
      path.relative(root, s.moduleId).replaceAll(path.sep, "/");
    const mine = new Set(part(specs.map(name), shard!.index, shard!.count));
    return specs.filter((s) => mine.has(name(s)));
  }
}
