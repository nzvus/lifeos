/**
 * core/food/intake-moves.ts — his assunzioni into one shape (FD-64, Q-132 (a), Q-145 (a);
 * proposal §2, counted on his 30 Nov export: 101 assunzioni, 52 also pointing to the
 * archived pasti salvati «CAFFÉ», «CREATINA»; 6 pasti holding only one of their
 * ingredienti). Two moves, nothing deleted:
 * - an assunzione whose `item_id` is a pasto salvato forgets it (its riga already names
 *   the ingrediente; no pasto salvato stands for an assunzione, OBJ-26);
 * - a pasto whose every riga is an ingrediente presa a dosi, with no value of his but a
 *   ruolo set by the app («auto») and its planned hour, becomes an assunzione; the auto
 *   ruolo goes (an assunzione has none, FD-64).
 * Pure: the script (`scripts/intake-as-dose.ts`) reads, prints and writes.
 */
import { intakeOf } from "./intake";

export type MoveEntry = {
  id: string;
  kind: string;
  itemId: string | null;
  deletedAt: string | Date | null;
};
export type MoveLine = { entryId: string; itemId: string | null };
export type MoveItem = { id: string; catalog: string };
export type MoveValue = {
  itemId: string;
  field: string;
  num: string | null;
  bool: boolean | null;
};
export type MoveEntryValue = { entryId: string; field: string; text: string | null };

/** Values a pasto may carry and still be moved: the app's ruolo and the planned hour. */
const MOVABLE = new Set(["role", "roleSource", "plannedStart"]);
const COMPOUNDS = new Set(["caffeine", "creatine", "taurine"]);

export function intakeMoves(t: {
  entries: readonly MoveEntry[];
  lines: readonly MoveLine[];
  items: readonly MoveItem[];
  values: readonly MoveValue[];
  entryValues: readonly MoveEntryValue[];
}): { unlink: string[]; toIntake: string[]; kept: { id: string; why: string }[] } {
  const catalog = new Map(t.items.map((i) => [i.id, i.catalog]));
  const stored = new Map<string, Record<string, string | boolean>>();
  const compounds = new Map<string, Record<string, string>>();
  for (const v of t.values) {
    if (v.field === "intake" && typeof v.bool === "boolean")
      stored.set(v.itemId, { ...stored.get(v.itemId), intake: v.bool });
    if (COMPOUNDS.has(v.field) && v.num !== null)
      compounds.set(v.itemId, { ...compounds.get(v.itemId), [v.field]: v.num });
  }
  // A quantity stands in for the usual one: only whether it is one matters here.
  const byDose = (id: string | null) =>
    id !== null &&
    catalog.get(id) === "food" &&
    intakeOf({
      ...(compounds.has(id) ? { compounds: compounds.get(id)! } : {}),
      stored: stored.get(id) ?? {},
      lastQty: "1",
    }) !== null;
  const lines = new Map<string, MoveLine[]>();
  for (const l of t.lines) lines.set(l.entryId, [...(lines.get(l.entryId) ?? []), l]);
  const vals = new Map<string, MoveEntryValue[]>();
  for (const v of t.entryValues) vals.set(v.entryId, [...(vals.get(v.entryId) ?? []), v]);

  const unlink: string[] = [];
  const toIntake: string[] = [];
  const kept: { id: string; why: string }[] = [];
  for (const e of t.entries) {
    if (e.deletedAt) continue;
    if (e.kind === "intake" && e.itemId && catalog.get(e.itemId) === "recipe")
      unlink.push(e.id);
    if (e.kind !== "meal") continue;
    const ls = lines.get(e.id) ?? [];
    if (ls.length === 0 || !ls.every((l) => byDose(l.itemId))) continue;
    const vs = vals.get(e.id) ?? [];
    const his = vs.find((v) => !MOVABLE.has(v.field));
    const ruolo = vs.find((v) => v.field === "roleSource");
    if (his) kept.push({ id: e.id, why: "his value «" + his.field + "»" });
    else if (vs.some((v) => v.field === "role") && ruolo?.text !== "auto")
      kept.push({ id: e.id, why: "a ruolo he chose" });
    else {
      toIntake.push(e.id);
      // a pasto logged from «CAFFÉ» moves and forgets it in the same run (twice = nothing)
      if (e.itemId && catalog.get(e.itemId) === "recipe") unlink.push(e.id);
    }
  }
  return { unlink, toIntake, kept };
}
