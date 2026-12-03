/**
 * core/things/log.ts — one verb to log any thing (PAT-60 «one way, for every type»; Q-264 (a),
 * his W-57; Q-178 (a): each kind logged in one tap before its form goes). A pick becomes a voce
 * at once — done now, or at the minute of the spot it came from (MOD-15 decides fatto or
 * previsto) — with what he usually takes (MOD-51, PAT-107), or the amount he typed. Its undo is
 * the verbs' own (PAT-21: «Annulla» trashes it). Before it, each type had its own server action
 * (`addWater`, `logIntake`, …: proposal §12).
 *
 * Built so far: a kind logged by itself (acqua, peso, passi: its last values, the amount on its
 * main number), an assunzione (its dose), a cibo alone (a pasto of one riga at his «Di solito»).
 * Not yet (refused `not_yet`): a pasto salvato, a percorso, a scheda, a kind spanning time (sonno).
 */
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import { checkEntry } from "../entries/check";
import { createEntry } from "../entries/write";
import { usualQty, weighed, type FoodChoice } from "../food/choices";
import type { DayClock, IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry, type Kind, type KindRegistry } from "../kinds";
import { dayMinute } from "../day/timeline";
import type { Undo } from "../verbs";

export type LogAsk = {
  /** The thing's key (`core/things`): «item:<id>» or «kind:<key>». */
  key: string;
  day: IsoDate;
  /** The local clock minute of the spot; null: now on today, no hour on a day gone. */
  minute: number | null;
  /** What he typed on its chip or tile (PAT-107); none: what he usually takes. */
  amount?: number;
};

export type LogRefusal = "unknown" | "future" | "needs_value" | "invalid" | "not_yet";

export type Logged =
  { ok: true; id: string; kind: string; undo: Undo } | { ok: false; refused: LogRefusal };

export type LogContext = {
  clock: DayClock;
  now: Date;
  today: IsoDate;
  /** His cibi as the composer reads them (`readFoodChoices`), for an «item:» of food. */
  choices: readonly FoodChoice[];
  kinds?: KindRegistry;
};

const no = (refused: LogRefusal): Logged => ({ ok: false, refused });

/** The number a kind's amount sets: its required number, else its first number. */
export function mainField(kind: Kind): string | null {
  const nums = kind.fields.filter((f) => f.type === "number" || f.type === "integer");
  return (nums.find((f) => f.required) ?? nums[0])?.key ?? null;
}

const numText = (n: number) => String(Math.round(n * 1000) / 1000);

export async function logThing(
  db: Db,
  owner: Owner,
  ask: LogAsk,
  ctx: LogContext,
): Promise<Logged> {
  if (ask.day > ctx.today) return no("future");
  if (ask.amount !== undefined && !(Number.isFinite(ask.amount) && ask.amount > 0))
    return no("invalid");
  const kinds = ctx.kinds ?? kindRegistry();
  const startMin =
    ask.minute !== null
      ? ask.minute
      : ask.day === ctx.today
        ? dayMinute(ctx.now, ask.day, ctx.clock)
        : null;
  const [what, id] = splitKey(ask.key);
  if (what === "kind") {
    if (!kinds.has(id)) return no("unknown");
    return logKind(db, owner, kinds.get(id), ask, startMin, ctx);
  }
  if (what !== "item") return no("unknown");
  const c = ctx.choices.find((x) => x.key === id && x.foodId === id);
  if (!c) return no("not_yet");
  const intake = !!c.intake;
  const quantity = ask.amount ?? (intake ? Number(c.intake!.dose) : usualQty(c)?.value);
  if (quantity === undefined || !(quantity > 0)) return no("needs_value");
  const kind = kinds.get(intake ? "intake" : "meal");
  return write(db, owner, kind, ask.day, startMin, {}, ctx, [
    {
      itemId: c.foodId,
      productId: null,
      name: c.name,
      quantity: numText(quantity),
      unit: c.unit,
      per100: weighed(c),
    },
  ]);
}

async function logKind(
  db: Db,
  owner: Owner,
  kind: Kind,
  ask: LogAsk,
  startMin: number | null,
  ctx: LogContext,
): Promise<Logged> {
  // a kind made of righe or children is logged from its things; one spanning time waits
  if (kind.composite || kind.child) return no("unknown");
  if (kind.shape === "interval") return no("not_yet");
  const values = await lastValues(db, owner, kind.key);
  const main = mainField(kind);
  if (ask.amount !== undefined) {
    if (!main) return no("invalid");
    values[main] = numText(ask.amount);
  }
  if (main && values[main] === undefined) return no("needs_value");
  return write(db, owner, kind, ask.day, startMin, values, ctx);
}

async function write(
  db: Db,
  owner: Owner,
  kind: Kind,
  day: IsoDate,
  startMin: number | null,
  values: Record<string, string>,
  ctx: LogContext,
  lines?: NonNullable<Parameters<typeof createEntry>[2]["lines"]>,
): Promise<Logged> {
  const checked = checkEntry(
    kind,
    { day, status: "done", startMin, endMin: null, values, note: "" },
    ctx.clock,
    ctx.now,
  );
  if (!checked.ok) return no("invalid");
  const id = await createEntry(db, owner, {
    ...checked.entry,
    ...(lines ? { lines } : {}),
  });
  return {
    ok: true,
    id,
    kind: kind.key,
    undo: { verb: "trash", type: kind.key, id, payload: {} },
  };
}

/** The values of his last done voce of the kind, as typed text: what one tap repeats. */
async function lastValues(
  db: Db,
  owner: Owner,
  kind: string,
): Promise<Record<string, string>> {
  const [last] = await db
    .select({ id: entries.id })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, kind),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
      ),
    )
    .orderBy(desc(entries.startAt), desc(entries.createdAt))
    .limit(1);
  if (!last) return {};
  const rows = await db
    .select({
      field: entryValues.field,
      num: entryValues.num,
      text: entryValues.text,
      bool: entryValues.bool,
    })
    .from(entryValues)
    .where(and(ownedBy(entryValues, owner), inArray(entryValues.entryId, [last.id])));
  const out: Record<string, string> = {};
  for (const r of rows) {
    const v = r.num ?? r.text ?? (r.bool === null ? null : String(r.bool));
    if (v !== null) out[r.field] = String(v);
  }
  return out;
}

const splitKey = (key: string): [string, string] => {
  const i = key.indexOf(":");
  return i < 0 ? ["", ""] : [key.slice(0, i), key.slice(i + 1)];
};
