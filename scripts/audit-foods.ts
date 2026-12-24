/**
 * The food audit (W-201), read only: every value of an export that does not hold, by the rules of
 * `audit-foods-rules.ts`, each with the value now, why, and the value a source already here gives
 * (another row of the export, or a fill file of `scripts/data`). Nothing is fetched, no database is
 * opened. The export and the findings are the user's data and this repo is public: an `--out` under
 * any git checkout is refused, and the terminal shows counts alone.
 *
 *   npx tsx scripts/audit-foods.ts <export.json> --out <folder outside any repo>
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { audit, GROUND, reference, type Kind, type Tables } from "./audit-foods-rules";

const [file, flag, out] = process.argv.slice(2);
if (!file || flag !== "--out" || !out) {
  console.error("usage: audit-foods <export.json> --out <folder outside the repo>");
  process.exit(2);
}
/** The checkout a folder is in, itself or above; null for none. */
const checkout = (dir: string): string | null =>
  existsSync(join(dir, ".git"))
    ? dir
    : dirname(dir) === dir
      ? null
      : checkout(dirname(dir));
const inside = checkout(resolve(out));
if (inside) {
  console.error(`--out is inside ${inside}, a git checkout: name a folder outside`);
  process.exit(2);
}
mkdirSync(out, { recursive: true });
const read = (f: string) =>
  JSON.parse(readFileSync(f, "utf8")) as Record<string, unknown>;
const raw = read(file) as { format?: string; tables?: Tables };
if (raw.format !== "lifeos-v2-export" || !raw.tables) {
  console.error(`not a v2 export: format ${raw.format}`);
  process.exit(2);
}
const data = join(import.meta.dirname, "data");
const fills = readdirSync(data)
  .filter((f) => /^foods-fill-.*\.json$/.test(f))
  .sort()
  .map((f) => read(join(data, f)));
const found = audit(raw.tables, reference(fills));

const kinds = (Object.keys(GROUND) as Kind[]).map((kind) => {
  const of = found.filter((f) => f.kind === kind);
  return { kind, of, live: of.filter((f) => !f.archived).length };
});
const cell = (s: string) => s.replace(/[\t\n|]+/g, " ");
const COLUMNS = [
  "item",
  "field",
  "now",
  "why",
  "proposed",
  "its source",
  "source now",
  "archived",
];
const rows = (of: typeof found) =>
  of.map((f) =>
    [
      f.item,
      f.field,
      f.now,
      f.why,
      f.proposed?.value ?? "",
      f.proposed?.source ?? "",
      f.source,
      f.archived ? "yes" : "",
    ].map(cell),
  );
writeFileSync(join(out, "findings.json"), JSON.stringify(found, null, 1));
writeFileSync(
  join(out, "findings.tsv"),
  [["kind", ...COLUMNS], ...kinds.flatMap((k) => rows(k.of).map((r) => [k.kind, ...r]))]
    .map((r) => r.join("\t"))
    .join("\n") + "\n",
);
/** Past this many the page shows the first; all are in findings.tsv. */
const SHOWN = 60;
writeFileSync(
  join(out, "findings.md"),
  `# Food audit of ${basename(file)}\n\nRead only: nothing is changed. All rows: findings.tsv.\n\n` +
    kinds
      .map(
        ({ kind, of, live }) =>
          `## ${kind}: ${of.length} (${live} not archived)\n\nGround: ${GROUND[kind]}.\n` +
          (of.length
            ? `\n| ${COLUMNS.join(" | ")} |\n|${COLUMNS.map(() => "---|").join("")}\n` +
              rows(of.slice(0, SHOWN))
                .map((r) => `| ${r.join(" | ")} |`)
                .join("\n") +
              (of.length > SHOWN
                ? `\n\n…and ${of.length - SHOWN} more in findings.tsv.`
                : "")
            : ""),
      )
      .join("\n\n") +
    "\n",
);
for (const { kind, of, live } of kinds)
  console.log(
    `${kind}: ${of.length} (${live} not archived, ${of.filter((f) => f.proposed).length} with a value to propose)`,
  );
console.log(`${found.length} findings in ${out}`);
