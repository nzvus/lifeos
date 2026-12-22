/**
 * The voti a fill would change (W-241): each cibo's and pasto's voto as the Elenco reads it
 * (`readLibrary`, the app's own reader, no copy of the rule), before and after the fill's steps.
 * On 15 Dec a fill emptied the gnocchi's micros and three pasti lost their voto; its dry run said
 * only «1005 to write», and he found it a week later on the screen.
 */
import { registerHooks } from "node:module";
import { readClock } from "../packages/core/src/day";
import type { Db } from "../packages/core/src/db/db";
import { logicalDay } from "../packages/core/src/engines/time";
import type { Owner } from "../packages/core/src/identity/owner";

export type Scores = Map<string, number | null>;

// `server-only` throws outside Next's bundler; a local script is a server.
registerHooks({
  resolve: (name, context, next) =>
    name === "server-only"
      ? { url: "data:text/javascript,", shortCircuit: true }
      : next(name, context),
});

/** Every live cibo's and pasto's voto today, by «cibo name» or «pasto name»; null: none. */
export async function readScores(db: Db, owner: Owner): Promise<Scores> {
  // the kit's pieces are compiled by tsx to `React.createElement`
  Object.assign(globalThis, { React: await import("react") });
  const { readLibrary } =
    await import("../shells/web/src/app/(app)/oggi/elenco/library-data");
  const { clock, weights } = await readClock(db, owner);
  const today = logicalDay(new Date(), clock);
  const { lists } = await readLibrary(db, owner, today, clock, weights, true, true);
  const of = (type: string, rows: typeof lists.foods) =>
    rows.map((r) => [`${type} ${r.name}`, r.score?.value ?? null] as const);
  return new Map([...of("pasto", lists.meals), ...of("cibo", lists.foods)]);
}

/** One line per voto that appears, goes or moves; the first two first, they are what he sees. */
export function scoreLines(before: Scores, after: Scores): string[] {
  const all = [...new Set([...before.keys(), ...after.keys()])].map((k) => ({
    k,
    was: before.get(k) ?? null,
    now: after.get(k) ?? null,
  }));
  const say = (what: string, on: (x: (typeof all)[number]) => boolean) =>
    all.filter(on).map((x) => `${what} ${x.k}: ${x.was ?? "none"} → ${x.now ?? "none"}`);
  const lines = [
    ...say("voto GOES", (x) => x.was !== null && x.now === null),
    ...say("voto appears", (x) => x.was === null && x.now !== null),
    ...say("voto moves", (x) => x.was !== null && x.now !== null && x.was !== x.now),
  ];
  return lines.length ? lines : ["no voto changes"];
}
