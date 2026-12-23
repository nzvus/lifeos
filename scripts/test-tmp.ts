// A test run's own temporary folder (W-259). /tmp is memory on the laptop: on 23 Dec it held
// 1.900 folders of these tests, 680 of vitest's own and three killed runs' databases, 41 MB each.
// The run makes one folder, named after its process, and points TMPDIR at it, so whatever its
// tests, their children and vitest itself leave there goes with it when the run ends. A killed
// run cannot: the next one removes the folder of every run whose process is gone.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const NAME = "lifeos-tests-";
const OURS = "LIFEOS_TEST_TMP";

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
};

/** Makes the run's folder and sets TMPDIR; in a child of the run it is the run's, unchanged. */
export function ownTmp(): string {
  if (process.env[OURS]) return process.env[OURS];
  const base = os.tmpdir();
  for (const f of fs.readdirSync(base)) {
    const pid = f.startsWith(NAME) ? Number.parseInt(f.slice(NAME.length), 10) : 0;
    if (pid > 0 && !alive(pid))
      fs.rmSync(path.join(base, f), { recursive: true, force: true });
  }
  const dir = fs.mkdtempSync(path.join(base, `${NAME}${process.pid}-`));
  process.env[OURS] = dir;
  process.env.TMPDIR = dir;
  process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
