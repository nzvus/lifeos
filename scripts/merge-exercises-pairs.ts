/**
 * The twin esercizi `merge-exercises.ts` merges (W-213, Q-633 (a)): the approved pairs, what each
 * merge would do (`planMerges`, read only), the write (`writeMerges`) and its undo (`undoMerge`).
 * The merge is «Unisci»'s own verb (`mergeItems`), the undo «Annulla»'s own `revert` (PAT-24), fed
 * with the rows the door put in the list of changes (DT-66): «Ripristina» only clears the archive
 * date, it does not give the schede back.
 */
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import {
  ALIASES,
  MERGED_INTO,
  mergeItems,
  mergePreview,
} from "../packages/core/src/catalog/merge";
import type { Db } from "../packages/core/src/db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  changes,
  entries,
} from "../packages/core/src/db/schema";
import { ownedBy, type Owner } from "../packages/core/src/identity/owner";
import { SERVER } from "../packages/core/src/sync/list";
import { revert, revive } from "../packages/core/src/verbs/writer";

/** `gone`: the starter catalog's copy, never done; `keep`: the esercizio he uses. */
export type Pair = { gone: string; keep: string };

/** Q-633 (a), 22 Dec: these 12 and no other. */
export const PAIRS: readonly Pair[] = [
  { gone: "Alzate laterali ai cavi", keep: "Cable lateral raise" },
  { gone: "Chest press alla macchina", keep: "Machine chest press" },
  { gone: "Crunch alla macchina", keep: "Upper abdominal machine" },
  { gone: "Curl ai cavi", keep: "Cable biceps curl" },
  {
    gone: "Estensioni sopra la testa ai cavi",
    keep: "Overhead cable triceps extention",
  },
  { gone: "Lat machine avanti", keep: "Lat pulldown" },
  { gone: "Leg curl seduto", keep: "Seated Leg Curl" },
  { gone: "Panca inclinata con manubri", keep: "Incline db press" },
  { gone: "Pulley basso", keep: "Pulley row" },
  { gone: "Push down ai cavi", keep: "Cable triceps pushdown" },
  { gone: "Reverse fly alla macchina", keep: "Reverse peck deck" },
  { gone: "Sollevamento gambe alla sbarra", keep: "Hanging folded legs raises" },
];

/** A scheda (or another thing made of parts) that holds the copy, in `places` places. */
export type Holder = {
  id: string;
  name: string;
  catalog: string;
  state: "live" | "archived" | "in the trash";
  timesDone: number;
  places: number;
};

export type PairPlan = Pair & {
  goneId: string;
  keepId: string;
  /** Merged by an earlier run: said, skipped. */
  already: boolean;
  /** What `mergePreview` says moves. */
  moves: { entries: number; lines: number; plans: number };
  keepSessions: number;
  holders: Holder[];
  /** Fields the kept one lacks and takes. */
  taken: string[];
  /** Fields both have with another value: the kept one's stays. */
  own: string[];
};

export type Planned = { plans: PairPlan[]; stops: string[] };

const lower = (s: string) => s.toLowerCase();

/** What each merge would do, and every reason to stop. It only reads. */
export async function planMerges(
  db: Db,
  owner: Owner,
  pairs: readonly Pair[],
): Promise<Planned> {
  const names = pairs.flatMap((p) => [lower(p.gone), lower(p.keep)]);
  const items = await db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      archivedAt: catalogItems.archivedAt,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "exercise"),
        isNull(catalogItems.deletedAt),
        inArray(sql`lower(${catalogItems.name})`, names),
      ),
    );
  const plans: PairPlan[] = [];
  const stops: string[] = [];
  /** The one esercizio of that name, or null and the reason noted. */
  const one = (name: string) => {
    const found = items.filter((i) => lower(i.name) === lower(name));
    if (found.length === 1) return found[0]!;
    stops.push(
      found.length === 0
        ? `«${name}»: no esercizio with that name`
        : `«${name}»: ${found.length} esercizi with that name`,
    );
    return null;
  };
  for (const pair of pairs) {
    const gone = one(pair.gone);
    const keep = one(pair.keep);
    if (!gone || !keep) continue;
    const values = await db
      .select()
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          inArray(catalogValues.itemId, [gone.id, keep.id]),
        ),
      );
    const into = values.find((v) => v.itemId === gone.id && v.field === MERGED_INTO);
    const already = !!gone.archivedAt && into?.refItemId === keep.id;
    const holders = await holdersOf(db, owner, gone.id);
    if (!already) {
      if (keep.archivedAt)
        stops.push(`«${pair.keep}»: archived, so nothing can go into it`);
      if (gone.archivedAt)
        stops.push(`«${pair.gone}»: archived, and not by a merge into «${pair.keep}»`);
      const used = await everyEntry(db, owner, gone.id);
      if (used)
        stops.push(`«${pair.gone}»: not «never done» any more, ${used} in the diary`);
      const kept = new Set((await holdersOf(db, owner, keep.id)).map((h) => h.id));
      for (const h of holders.filter((x) => kept.has(x.id) || x.places > 1))
        stops.push(`«${h.name}»: it would hold «${pair.keep}» twice`);
    }
    const mine = new Map(
      values.filter((v) => v.itemId === keep.id).map((v) => [v.field, v]),
    );
    const said = (v: (typeof values)[number]) =>
      JSON.stringify([v.text, v.num, v.bool, v.refItemId]);
    const theirs = values.filter(
      (v) => v.itemId === gone.id && v.field !== ALIASES && v.field !== MERGED_INTO,
    );
    plans.push({
      ...pair,
      goneId: gone.id,
      keepId: keep.id,
      already,
      moves: await mergePreview(db, owner, gone.id),
      keepSessions: await sessionsOf(db, owner, keep.id),
      holders,
      taken: theirs
        .filter((v) => !mine.has(v.field))
        .map((v) => v.field)
        .sort(),
      own: theirs
        .filter((v) => mine.has(v.field) && said(mine.get(v.field)!) !== said(v))
        .map((v) => v.field)
        .sort(),
    });
  }
  return { plans, stops };
}

/** Every entry of an item, planned and in the trash too: a merge would move them all. */
const everyEntry = (db: Db, owner: Owner, id: string) =>
  db.$count(entries, and(ownedBy(entries, owner), eq(entries.itemId, id)));

const doneOf = (owner: Owner, id: string) =>
  and(
    ownedBy(entries, owner),
    eq(entries.itemId, id),
    eq(entries.status, "done"),
    isNull(entries.deletedAt),
  );

/** The done sessions an esercizio is in. */
async function sessionsOf(db: Db, owner: Owner, id: string): Promise<number> {
  const rows = await db
    .selectDistinct({ id: entries.parentId })
    .from(entries)
    .where(doneOf(owner, id));
  return rows.length;
}

async function holdersOf(db: Db, owner: Owner, id: string): Promise<Holder[]> {
  const rows = await db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      catalog: catalogItems.catalog,
      archivedAt: catalogItems.archivedAt,
      deletedAt: catalogItems.deletedAt,
    })
    .from(catalogParts)
    .innerJoin(catalogItems, eq(catalogItems.id, catalogParts.itemId))
    .where(and(ownedBy(catalogParts, owner), eq(catalogParts.partItemId, id)))
    .orderBy(catalogItems.name, catalogItems.id);
  const out = new Map<string, Holder>();
  for (const { archivedAt, deletedAt, ...r } of rows) {
    const seen = out.get(r.id);
    if (seen) seen.places += 1;
    else
      out.set(r.id, {
        ...r,
        state: deletedAt ? "in the trash" : archivedAt ? "archived" : "live",
        timesDone: await db.$count(entries, doneOf(owner, r.id)),
        places: 1,
      });
  }
  return [...out.values()];
}

/**
 * Merges each planned pair, one transaction a pair; none when the plan has a stop. The pair is read again inside it: a copy
 * used since the plan stops the run there; the pairs before it stay merged, and a new run
 * skips them.
 */
export async function writeMerges(
  db: Db,
  owner: Owner,
  { plans, stops }: Planned,
): Promise<number> {
  if (stops.length) throw new Error(stops.join("; "));
  const todo = plans.filter((p) => !p.already);
  for (const p of todo)
    await db.transaction(async (tx) => {
      const on = tx as unknown as Db;
      const now = await planMerges(on, owner, [p]);
      if (now.stops.length) throw new Error(now.stops.join("; "));
      const r = await mergeItems(on, owner, p.keepId, p.goneId);
      if (!r) throw new Error(`«${p.gone}» into «${p.keep}»: refused`);
      if (r.moved.entries > 0)
        throw new Error(`«${p.gone}»: ${r.moved.entries} in the diary would move`);
    });
  return todo.length;
}

export type Undone = "undone" | "would undo" | "not merged" | "changed since";

/** Puts back every row one pair's merge changed; refused when one was written since. */
export async function undoMerge(
  db: Db,
  owner: Owner,
  pair: Pair,
  write: boolean,
): Promise<Undone> {
  const p = (await planMerges(db, owner, [pair])).plans[0];
  if (!p?.already) return "not merged";
  const mark = [
    {
      table: "catalog_values",
      after: [{ itemId: p.goneId, field: MERGED_INTO, refItemId: p.keepId }],
    },
  ];
  const [line] = await db
    .select({ rows: changes.rows })
    .from(changes)
    .where(
      and(
        eq(changes.userId, owner.id),
        eq(changes.device, SERVER),
        sql`${changes.rows} @> ${JSON.stringify(mark)}::jsonb`,
      ),
    )
    .orderBy(desc(changes.seq))
    .limit(1);
  if (!line) return "not merged";
  if (!write) return "would undo";
  const r = await revert(db, owner, line.rows.map(revive));
  return r.ok ? "undone" : "changed since";
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What the user saw and approved, 22 Dec (Q-633 (a)): the first run on production must match it. */
export const SEEN = { pairs: 12, entries: 0, places: 9, routines: 5 };

/** The totals of what is still to merge. */
export function totals({ plans }: Planned) {
  const todo = plans.filter((p) => !p.already);
  const held = todo.flatMap((p) => p.holders);
  return {
    pairs: todo.length,
    entries: todo.reduce((a, p) => a + p.moves.entries, 0),
    places: held.reduce((a, h) => a + h.places, 0),
    routines: new Set(held.map((h) => h.id)).size,
  };
}

/**
 * The plan, stopped when its totals are not the ones he saw. Only before the first merge: a run
 * that goes on after one that broke has fewer to do.
 */
export function asSeen(planned: Planned, seen: ReturnType<typeof totals>): Planned {
  const now = totals(planned);
  const same = (Object.keys(seen) as (keyof typeof seen)[]).every(
    (k) => now[k] === seen[k],
  );
  if (same || planned.plans.some((p) => p.already)) return planned;
  const why = "not what was approved on 22 Dec: ask again before writing";
  return { ...planned, stops: [...planned.stops, why] };
}

/** The one account that holds every name of the pairs; null with none or more than one. */
export async function ownerOfPairs(
  db: Db,
  owners: readonly Owner[],
  pairs: readonly Pair[],
): Promise<Owner | null> {
  const found: Owner[] = [];
  for (const o of owners)
    if ((await planMerges(db, o, pairs)).plans.length === pairs.length) found.push(o);
  return found.length === 1 ? found[0]! : null;
}

/**
 * The plan for a public log (the repo's jobs): the pairs, public already, and counts of what a
 * merge moves; no scheda's name, no session count, no value.
 */
export function planPublic(planned: Planned): string {
  const { plans, stops } = planned;
  const names = new Set(plans.flatMap((p) => p.holders.map((h) => h.name)));
  const hide = (x: string) =>
    [...names].reduce((a, n) => a.replaceAll(`«${n}»`, "a scheda"), x);
  return [
    ...plans.map(
      (p, i) =>
        `${i + 1}. «${p.gone}» → «${p.keep}»: ` +
        (p.already
          ? "merged already, skipped"
          : `${count(p.moves.entries, "entry", "entries")} moved, ` +
            `${count(p.holders.length, "scheda", "schede")} changed`),
    ),
    ...stops.map((x) => `STOP ${hide(x)}`),
    planText(planned).split("\n").at(-1)!,
  ].join("\n");
}

/** The plan in words, a block a pair, then the reasons to stop and the totals. */
export function planText({ plans, stops }: Planned): string {
  const todo = plans.filter((p) => !p.already);
  const blocks = plans.flatMap((p, i) => {
    const head = `${i + 1}. «${p.gone}» → «${p.keep}»`;
    if (p.already) return [`${head}: merged already, skipped`];
    const held = p.holders.map(
      (h) =>
        `${h.name} (${h.catalog === "routine" ? "scheda" : h.catalog}, ${h.state}, ` +
        `done ${count(h.timesDone, "time", "times")})`,
    );
    const { entries: moved, lines, plans: steps } = p.moves;
    return [
      head,
      `   history moved: ${count(moved, "entry", "entries")}; «${p.keep}» keeps its ` +
        count(p.keepSessions, "session", "sessions"),
      ...(lines + steps ? [`   also moved: ${lines} lines, ${steps} cycle steps`] : []),
      `   schede changed: ${held.join(", ") || "none"}`,
      `   values taken: ${p.taken.join(", ") || "none"}`,
      `   both have, «${p.keep}» keeps its own: ${p.own.join(", ") || "none"}`,
      `   other name kept: «${p.gone}» finds «${p.keep}»`,
    ];
  });
  const sum = totals({ plans, stops });
  return [
    ...blocks,
    ...stops.map((x) => `STOP ${x}`),
    `${todo.length} to merge, ${plans.length - todo.length} merged already; ` +
      `${count(sum.entries, "entry", "entries")} moved, ` +
      `${count(sum.places, "place", "places")} in ${sum.routines} schede changed, nothing deleted`,
  ].join("\n");
}
