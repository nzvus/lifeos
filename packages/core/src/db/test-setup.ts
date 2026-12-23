/**
 * core/db/test-setup.ts — once per vitest run (vitest.config.ts, `globalSetup`): an empty folder
 * for the migrated databases the run's processes copy (test-db.ts). Made new and removed at the
 * end, so no run starts from an older run's migrations (W-215). A killed run's goes with its
 * temporary folder (scripts/test-tmp.ts).
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    /** The run's folder of migrated databases. */
    templates: string;
  }
}

export default function setup(project: TestProject) {
  const dir = mkdtempSync(join(tmpdir(), "lifeos-templates-"));
  project.provide("templates", dir);
  return () => rmSync(dir, { recursive: true, force: true });
}
