/**
 * Merges the 12 never-done Italian esercizi into the English twin he uses (W-213, Q-633 (a)): the
 * pairs and the work are in `merge-exercises-pairs.ts`. Dry run by default: it prints, per pair,
 * what would move; --write writes, one transaction a pair, through «Unisci»'s verb.
 * It stops with nothing written when a name is missing or held by two esercizi, when a copy has
 * anything in the diary, or when a scheda would hold one esercizio twice. A pair merged already
 * is skipped, so running it twice writes nothing the second time. Before the first merge the
 * totals must be the ones the user approved (`SEEN`).
 * --public (the GitHub job, whose log anyone can read): the account is the one that holds the
 * pairs, no email; no scheda's name, no session count, no database error is printed.
 * --undo «name of the one gone» puts one merge back as it was (dry too without --write).
 *
 *   npm run merge:exercises -- --email <email> | --public [--undo "<name>"] [--write]
 */
import { createDb, createLocalDb } from "../packages/core/src/db/client";
import {
  ownerByEmailForLocalScript,
  ownersForLocalScript,
} from "../packages/core/src/identity/local-admin";
import {
  asSeen,
  ownerOfPairs,
  PAIRS,
  planMerges,
  planPublic,
  planText,
  SEEN,
  undoMerge,
  writeMerges,
} from "./merge-exercises-pairs";

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const write = args.includes("--write");
function stop(code: number, why: string): never {
  console.error(why);
  process.exit(code);
}
const open = args.includes("--public");
if (open)
  process.on("uncaughtException", (e) =>
    stop(1, `failed (${e.name}): run it on your own computer to read why`),
  );
const email = opt("--email");
if (!email && !open)
  stop(
    2,
    'usage: merge-exercises --email <email> | --public [--undo "<name>"] [--write]',
  );
const { DATABASE_URL: url, PGLITE_DIR: dir } = process.env;
// an empty URL is a file that was not read: never fall back to the local copy in silence
if (url === "") stop(2, "DATABASE_URL is empty: its file was not read");
console.log(url ? "database: DATABASE_URL" : "database: the local copy (PGLITE_DIR)");
const db = url
  ? createDb(url)
  : await createLocalDb(dir ?? stop(2, "set DATABASE_URL or PGLITE_DIR (.env.local)"));
const owner = email
  ? ((await ownerByEmailForLocalScript(db, email)) ??
    stop(1, "no account with that email"))
  : ((await ownerOfPairs(db, await ownersForLocalScript(db), PAIRS)) ??
    stop(1, "not exactly one account holds every name of the pairs: nothing written"));

if (args.includes("--undo")) {
  const name = opt("--undo") ?? "";
  const pair =
    PAIRS.find((p) => p.gone.toLowerCase() === name.toLowerCase()) ??
    stop(2, `--undo: «${name}» is not one of the ${PAIRS.length} that go`);
  const r = await undoMerge(db, owner, pair, write);
  console.log(`«${pair.gone}» into «${pair.keep}»: ${r}`);
  if (r === "would undo") console.log("dry run: nothing written (add --write)");
  process.exit(r === "undone" || r === "would undo" ? 0 : 1);
}

const planned = asSeen(await planMerges(db, owner, PAIRS), SEEN);
console.log(open ? planPublic(planned) : planText(planned));
if (planned.stops.length) stop(1, "stopped: nothing written");
if (!write) {
  console.log("dry run: nothing written (add --write to write them)");
  process.exit(0);
}
console.log(`written: ${await writeMerges(db, owner, planned)} merged`);
process.exit(0);
