// A run's results (run.mjs) written in the floor's ledger, scripts/floors.json: the numbers only.
//
//   node scripts/floors/rows.mjs <results.json> --run <its name in the ledger's `runs`>
//        [--judged <judged.json>]
//
// A row keeps its `state`, `bound` and `next`: they are argued by a person or Claude, never by this
// script. A row not judged yet takes them from `judged.json` ({ id: { state, bound, next } });
// one with none stays unmeasured and is named.
import fs from "node:fs";
import path from "node:path";
import { nowOf, together } from "./words.mjs";

const LEDGER = path.resolve(import.meta.dirname, "../floors.json");
const argv = process.argv.slice(2);
const opt = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
const run = opt("--run");
const ledger = JSON.parse(fs.readFileSync(LEDGER, "utf8"));
if (!argv[0] || !ledger.runs?.[run]) {
  console.error("usage: rows.mjs <results.json> --run <a key of the ledger's `runs`>");
  process.exit(2);
}
const judged = opt("--judged")
  ? JSON.parse(fs.readFileSync(opt("--judged"), "utf8"))
  : {};
const { results } = JSON.parse(fs.readFileSync(argv[0], "utf8"));

const left = [];
let done = 0;
for (const [id, cases] of together(results)) {
  const was = ledger.rows[id];
  const by = judged[id] ?? (was?.bound ? was : null);
  if (!was || !by || cases.some((c) => !c.ok)) {
    left.push(id);
    continue;
  }
  const { state, bound, next, q } = by;
  ledger.rows[id] = {
    state,
    now: nowOf(cases),
    bound,
    by: `run \`${run}\` (\`runs\`)`,
    ...(next ? { next } : {}),
    ...(q ? { q } : {}),
    // measured in another way (the scripts' weight, the waits the app timed): not this run's to drop
    ...(was.since ? { since: was.since } : {}),
    ...(was.seen ? { seen: was.seen } : {}),
  };
  done++;
}
ledger.unmeasured_max = Object.values(ledger.rows).filter(
  (r) => r.state === "unmeasured",
).length;
fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + "\n");
console.log(`${done} rows written, ${ledger.unmeasured_max} unmeasured in the ledger`);
for (const id of left) console.log("not written:", id);
