// The waits the app timed by itself (DT-64, the export's `timings`) written in the floor's ledger:
// a page's row says, under `seen`, the median of its loads, of the moves to it and of the taps on it,
// by device. A tap is timed by its page, not by its action, so no action's row has one.
//
//   node scripts/floors/seen.mjs <export.json> [--write]
//
// The repo is public: only medians, rounded, of at least LEAST waits, never how many nor when.
import fs from "node:fs";
import path from "node:path";
import { median, routeFor } from "./wire.mjs";

const LEDGER = path.resolve(import.meta.dirname, "../floors.json");
export const LEAST = 8;
const KINDS = ["load", "move", "tap"];
const DEVICES = ["phone", "computer"];

/** `{ page: "phone: load 2.080 ms, 929 KB · …" }`, only what LEAST waits or more say. */
export function seenOf(timings, pages) {
  const by = new Map();
  for (const t of timings) {
    const page = routeFor(t.path, pages);
    if (!page) continue;
    const key = [page, t.device, t.kind].join("\n");
    by.set(key, [...(by.get(key) ?? []), t]);
  }
  const out = {};
  for (const page of pages) {
    const devices = DEVICES.flatMap((d) => {
      const kinds = KINDS.flatMap((k) => {
        const list = by.get([page, d, k].join("\n")) ?? [];
        if (list.length < LEAST) return [];
        const ms = Math.round(median(list.map((t) => t.ms)) / 10) * 10;
        const read = list.map((t) => t.bytes).filter((b) => b !== null);
        const kb = read.length < LEAST ? "" : `, ${Math.round(median(read) / 1000)} KB`;
        return [`${k} ${ms} ms${kb}`];
      });
      return kinds.length ? [`${d}: ${kinds.join("; ")}`] : [];
    });
    if (devices.length) out[page] = devices.join(" · ");
  }
  return out;
}

if (process.argv[1] === import.meta.filename) {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: seen.mjs <export.json> [--write]");
    process.exit(2);
  }
  const { timings } = JSON.parse(fs.readFileSync(file, "utf8")).tables;
  const ledger = JSON.parse(fs.readFileSync(LEDGER, "utf8"));
  const ids = Object.keys(ledger.rows).filter((id) => id.startsWith("page:"));
  const seen = seenOf(
    timings,
    ids.map((id) => id.slice(5)),
  );
  const last = timings.reduce((a, t) => (t.at > a ? t.at : a), "").slice(0, 10);
  for (const id of ids) {
    delete ledger.rows[id].seen;
    const said = seen[id.slice(5)];
    if (!said) continue;
    ledger.rows[id].seen = `${said} (\`seen.mjs\`, to ${last})`;
    console.log(id, said);
  }
  if (process.argv.includes("--write"))
    fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + "\n");
}
