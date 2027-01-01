// His open remarks on the files a round touches (design.md 6; RULES_LOG 5 Dec, W-107: a round
// went to him with W-54 (4) still open on the cube it redrew). An open remark is a top-level
// item of BACKLOG.md's live sections (everything above «## Done») that names a touched file by
// its name («Cube.tsx», «Gym.tsx»; not kit.css, which every kit change touches). `round-lib` `done({ answered })` prints them and fails while
// one is not in `answered`; the report says how each is met.
//
// usage: node scripts/open-remarks.mjs [<rev>]   (default: the branch against origin/main, plus
//        the working tree; a rev = that one commit's files, to measure an old round)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8" });

/** The files of a screen or a piece; `src/` is where the screens were until 13 Dec (an old rev). */
export const piecesIn = (paths) => [
  ...new Set(
    paths.filter((f) => /^(shells\/web\/src|src|packages)\/.*\.(tsx?|css)$/.test(f)),
  ),
];

/** The files touched: one commit's, or the branch's and the working tree's. */
export function touched(rev) {
  const out = rev
    ? git("show", "--name-only", "--format=", rev)
    : git("diff", "--name-only", "origin/main...HEAD") +
      git("diff", "--name-only", "HEAD");
  return piecesIn(out.split("\n"));
}

/** Live backlog items naming any of the files, as [id, its first words]. */
export function openRemarks(files) {
  const text = readFileSync(join(ROOT, "docs/spec/changes/BACKLOG.md"), "utf8");
  const live = text.split(/^## Done/m)[0];
  // generic names would match half the backlog; a remark names the piece's own file
  const names = [...new Set(files.map((f) => basename(f)))].filter(
    (n) => !/^(index|page|layout|types?|kit\.css)/.test(n) && !/\.test\./.test(n),
  );
  const items = live.split(/^(?=- \*\*[A-Z]+-\d+\*\*)/m).slice(1);
  const out = [];
  for (const item of items) {
    const id = item.match(/^- \*\*([A-Z]+-\d+)\*\*/)[1];
    const hit = names.filter((n) => item.includes(n));
    if (hit.length)
      out.push([id, hit.join(", "), item.replace(/\s+/g, " ").slice(0, 140)]);
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const files = touched(process.argv[2]);
  const found = openRemarks(files);
  for (const [id, hit, head] of found) console.log(`${id}  (${hit})  ${head}`);
  console.log(`${found.length} open remarks on ${files.length} touched files`);
}
