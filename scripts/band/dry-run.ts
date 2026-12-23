/**
 * What the band would write, beside what he typed (W-233): a page to look at, nothing written
 * anywhere else — no database, no network. The page holds his values: it stays out of the repo.
 *
 *   npx tsx scripts/band/dry-run.ts --band <Gadgetbridge.db> --export <lifeos export.json> \
 *     --days 2026-12-21,2026-12-22 --out <folder>/index.html
 */
import fs from "node:fs";
import { parseArgs } from "node:util";
import { nightsRead, bandFacts, type Fact } from "../../packages/core/src/band";
import type { DayClock } from "../../packages/core/src/engines/time";
import { openBand } from "./open";
import { page, type Typed } from "./page";

const { values: arg } = parseArgs({
  options: {
    band: { type: "string" },
    export: { type: "string" },
    days: { type: "string" },
    out: { type: "string" },
  },
});
if (!arg.band || !arg.export || !arg.days || !arg.out) {
  console.error("usage: dry-run --band <db> --export <json> --days <d,d> --out <html>");
  process.exit(2);
}

type Row = Record<string, unknown>;
const file = JSON.parse(fs.readFileSync(arg.export, "utf8")) as {
  exportedAt: string;
  tables: Record<string, Row[]>;
};
const opened = openBand(arg.band);
if (!opened.ok) {
  console.error("the band's file is refused: " + opened.why);
  process.exit(1);
}

const [set] = file.tables["settings"]!;
const clock: DayClock = {
  timeZone: String(set!["timezone"]),
  boundaryMin: Number(set!["dayBoundaryMin"]),
};
const numbers = new Map<string, Record<string, number>>();
for (const v of file.tables["entry_values"]!)
  if (v["num"] !== null) {
    const id = String(v["entryId"]);
    numbers.set(id, { ...numbers.get(id), [String(v["field"])]: Number(v["num"]) });
  }
const when = (x: unknown) => (x ? new Date(String(x)) : null);
const typed: Typed[] = file.tables["entries"]!.filter(
  (e) => e["status"] === "done" && !e["deletedAt"],
).map((e) => ({
  id: String(e["id"]),
  kind: String(e["kind"]),
  source: String(e["source"]),
  day: String(e["day"]),
  start: when(e["startAt"]),
  end: when(e["endAt"]),
  values: numbers.get(String(e["id"])) ?? {},
}));

const facts: Fact[] = bandFacts(opened.rows, { owner: "dry-run", clock });
const spans = (kind: string) =>
  [
    ...typed.filter((t) => t.kind === kind),
    ...facts
      .filter((f) => f.kind === kind)
      .map((f) => ({ ...f, source: "device", start: f.startAt, end: f.endAt })),
  ].flatMap((x) => (x.start && x.end ? [{ ...x, start: x.start, end: x.end }] : []));

fs.writeFileSync(
  arg.out,
  page({
    days: arg.days.split(","),
    facts,
    typed,
    nights: nightsRead(spans("sleep")),
    clock,
    exported: new Date(file.exportedAt),
    minutes: [...opened.rows.minutes].sort((a, b) => a.at - b.at),
  }),
);
console.log(
  `${facts.length} facts from ${opened.rows.minutes.length} minutes: ${arg.out}`,
);
