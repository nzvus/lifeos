/**
 * core/db/test-setup.ts — once per vitest run (vitest.config.ts, `globalSetup`): an empty folder
 * for the migrated databases the run's processes copy (test-db.ts). Made new and removed at the
 * end, so no run starts from an older run's migrations (W-215).
 */
import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    /** The run's folder of migrated databases. */
    templates: string;
  }
}

const NAME = "lifeos-templates-";
const HOUR = 3_600_000;

export default function setup(project: TestProject) {
  // A killed run leaves its folder, 42 MB, in memory where /tmp is.
  for (const f of readdirSync(tmpdir()).filter((f) => f.startsWith(NAME))) {
    const path = join(tmpdir(), f);
    const made = statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0;
    if (Date.now() - made > HOUR) rmSync(path, { recursive: true, force: true });
  }
  const dir = mkdtempSync(join(tmpdir(), NAME));
  project.provide("templates", dir);
  return () => rmSync(dir, { recursive: true, force: true });
}
