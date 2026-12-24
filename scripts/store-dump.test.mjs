/**
 * The encrypted dumps go to private storage (DT-34, ADR-0004 update 24 Dec): the script against a
 * real git repository on disk, and the three jobs that take a dump of production.
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const ROOT = path.join(import.meta.dirname, "..");
const AGE = "age-encryption.org/v1\n-> not a real dump\n";
const made = [];

afterEach(() => {
  for (const dir of made.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function setup(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-dump-"));
  made.push(dir);
  const remote = path.join(dir, "store.git");
  execFileSync("git", ["init", "-q", "--bare", remote]);
  const out = path.join(dir, "out");
  fs.mkdirSync(out);
  for (const [name, text] of Object.entries(files))
    fs.writeFileSync(path.join(out, name), text);
  const run = (kind, env = {}) =>
    spawnSync(path.join(ROOT, "scripts/store-dump.sh"), [kind, out], {
      encoding: "utf8",
      env: {
        ...process.env,
        DUMPS_DEPLOY_KEY: "test-key-never-shown",
        DUMPS_REMOTE: remote,
        DUMPS_RETRY_SECONDS: "0",
        ...env,
      },
    });
  const git = (...args) =>
    execFileSync("git", ["-C", remote, ...args], { encoding: "utf8" });
  const branches = () =>
    git("for-each-ref", "--format=%(refname:short)").split("\n").filter(Boolean);
  return { dir, remote, run, git, branches };
}

const stamp = (daysAgo) =>
  new Date(Date.now() - daysAgo * 86_400_000)
    .toISOString()
    .replace(/\.\d+Z$/, "Z")
    .replaceAll(":", "-");

/** Daily dumps already in the store, by age in days. */
function seed(s, ages) {
  const tree = execFileSync("git", ["-C", s.remote, "mktree"], { input: "" })
    .toString()
    .trim();
  const commit = s
    .git("-c", "user.name=t", "-c", "user.email=t@t", "commit-tree", tree, "-m", "x")
    .trim();
  for (const age of ages)
    s.git("update-ref", `refs/heads/daily/lifeos-${stamp(age)}`, commit);
}

describe("store-dump.sh", () => {
  it("stores the dump byte for byte, and prints no key", () => {
    const s = setup({ "lifeos-2026-12-24T10-00-00Z.dump.age": AGE });
    const r = s.run("pre-migration");
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(s.branches()).toEqual(["pre-migration/lifeos-2026-12-24T10-00-00Z"]);
    expect(
      s.git(
        "show",
        "pre-migration/lifeos-2026-12-24T10-00-00Z:lifeos-2026-12-24T10-00-00Z.dump.age",
      ),
    ).toBe(AGE);
    expect(r.stdout + r.stderr).not.toContain("test-key-never-shown");
  });

  it("fails when the dump cannot be stored", () => {
    const s = setup({ "lifeos-2026-12-24T10-00-00Z.dump.age": AGE });
    const r = s.run("daily", { DUMPS_REMOTE: path.join(s.dir, "nowhere.git") });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("NOT stored");
  });

  it("fails with no key, no dump, two dumps, a plain dump, an unknown kind", () => {
    const one = { "a.dump.age": AGE };
    expect(setup(one).run("daily", { DUMPS_DEPLOY_KEY: "" }).status).not.toBe(0);
    expect(setup({}).run("daily").status).not.toBe(0);
    expect(setup({ ...one, "b.dump.age": AGE }).run("daily").status).not.toBe(0);
    const plain = setup({ "a.dump.age": "PGDMP a plain dump" });
    expect(plain.run("daily").status).not.toBe(0);
    expect(plain.branches()).toEqual([]);
    expect(setup(one).run("weekly").status).not.toBe(0);
  });

  it("removes only daily dumps past 60 days and past the newest 30", () => {
    const s = setup({ [`lifeos-${stamp(0)}.dump.age`]: AGE });
    seed(
      s,
      Array.from({ length: 70 }, (_, i) => i + 0.5),
    );
    s.git(
      "update-ref",
      "refs/heads/pre-migration/lifeos-2026-01-01T00-00-00Z",
      s.git("rev-parse", s.branches()[0]).trim(),
    );
    const r = s.run("daily");
    expect(r.status).toBe(0);
    const left = s.branches();
    expect(left.filter((b) => b.startsWith("daily/"))).toHaveLength(61); // today's and 0.5 to 59.5 days
    expect(left).toContain("pre-migration/lifeos-2026-01-01T00-00-00Z");
  });

  it("after a stop of months the newest 30 stay, however old", () => {
    const s = setup({ [`lifeos-${stamp(0)}.dump.age`]: AGE });
    seed(
      s,
      Array.from({ length: 40 }, (_, i) => 200 + i),
    );
    expect(s.run("daily").status).toBe(0);
    expect(s.branches()).toHaveLength(30);
  });
});

describe("every job that dumps production stores it privately", () => {
  const dir = path.join(ROOT, ".github/workflows");
  const jobs = fs
    .readdirSync(dir)
    .map((name) => [name, fs.readFileSync(path.join(dir, name), "utf8")])
    .filter(([, text]) => text.includes("scripts/backup.sh out"));

  it("the three jobs are found", () => {
    expect(jobs.map(([name]) => name).sort()).toEqual([
      "backup.yml",
      "merge-exercises.yml",
      "migrate.yml",
    ]);
  });

  it.each(jobs)(
    "%s: no artifact, stored right after the dump, no way round",
    (_, text) => {
      expect(text).not.toContain("upload-artifact");
      expect(text).not.toContain("continue-on-error");
      const stored = text.indexOf("run: scripts/store-dump.sh");
      expect(stored).toBeGreaterThan(text.indexOf("run: scripts/backup.sh out"));
      for (const next of ["drizzle-kit migrate\n", "npm run --silent merge:exercises"])
        if (text.includes(next)) expect(stored).toBeLessThan(text.indexOf(next));
      expect(text).not.toContain("vars.AGE_RECIPIENT"); // the name old branches' jobs still ask for
    },
  );
});
