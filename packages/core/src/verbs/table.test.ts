// The verbs' table (PAT-24, MOD-01, PRD-10; the path's step 4, task 7): each type × each action
// names door verbs, and every door verb is in it — both ways; confirm and unconfirm on every
// entry type (W-121 (2)); «Nell'Elenco» one verb on every food entry (W-56, Q-263 (a)); the
// table agrees with orca/actions.md (ADR-0064), its gaps named.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOG_TYPES } from "../kinds/catalog";
import { TYPES } from "../kinds/types";
import { VERBS } from "./all";
import { ACTIONS, ON, TABLE, actionsOf, type Action } from "./table";

const ROOT = path.resolve(import.meta.dirname, "../../../..");
const orca = (name: string) =>
  fs
    .readFileSync(path.join(ROOT, "docs/spec/orca", name + ".md"), "utf8")
    .split("\n")
    .filter((l) => /^\| (OBJ|ACT)-\d+ /.test(l))
    .map((l) =>
      l
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim()),
    );
const OBJECTS = orca("objects"); // ID · Name · What · Form · Class · Key · Status · Source
const KEY_OF = new Map(OBJECTS.map((r) => [r[0]!, r[5]!]));
const REGISTRY = new Map(TYPES.map((t) => [t.key, t.form]));
const pending = new Set(Object.entries(ON).flatMap(([v, o]) => (o.pending ? [v] : [])));

describe("the verbs' table (PAT-24, step 4 task 7)", () => {
  it("every verb of the door says what it acts on, and nothing else does (both ways)", () => {
    const door = [...VERBS.keys()].filter((v) => v !== "act");
    const declared = Object.keys(ON).filter((v) => !pending.has(v));
    expect(door.filter((v) => !(v in ON))).toEqual([]);
    expect(declared.filter((v) => !VERBS.has(v))).toEqual([]);
    expect(declared.length).toBe(door.length);
    // a pending verb is not built yet: its task turns it into a verb and drops `pending`
    expect([...pending].filter((v) => VERBS.has(v))).toEqual([]);
  });

  it("every row names door verbs; every door verb is in a row", () => {
    const named = new Set<string>();
    for (const r of TABLE)
      for (const d of r.does) {
        named.add(d.verb);
        if (d.pending) continue;
        expect(VERBS.has(d.verb), `${r.type} × ${r.action}: ${d.verb}`).toBe(true);
        if (d.verb !== "act") continue;
        const t = CATALOG_TYPES.find((c) => c.key === d.on);
        // act on an object: a verb its type declares; on an entry: the bin and back
        if (t) expect(t.verbs, `${r.type} × ${r.action}`).toContain(d.act);
        else expect(["trash", "restore"]).toContain(d.act);
      }
    expect([...VERBS.keys()].filter((v) => !named.has(v))).toEqual([]);
  });

  it("a row is a registry type (no signal) or a keyless ORCA object", () => {
    for (const r of TABLE) {
      if (r.type.startsWith("OBJ-")) expect(KEY_OF.get(r.type), r.type).toBe("—");
      else expect(["entry", "part", "object"], r.type).toContain(REGISTRY.get(r.type));
      expect(r.does.length).toBeGreaterThan(0);
      expect(new Set(r.does.map((d) => d.verb + d.act + d.on)).size).toBe(r.does.length);
    }
  });

  it("confirm, unconfirm and skip on every entry type (W-121 (2))", () => {
    const entryTypes = TYPES.filter((t) => t.form === "entry").map((t) => t.key);
    for (const type of entryTypes) {
      const has = new Set(actionsOf(type).map((r) => r.action));
      for (const a of [
        "log",
        "confirm",
        "unconfirm",
        "skip",
        "change",
        "delete",
      ] as Action[])
        expect(has.has(a), `${type} × ${a}`).toBe(true);
    }
  });

  it("«Nell'Elenco» is one verb, on every food entry (W-56, Q-263 (a)), built (7b)", () => {
    const food = TYPES.filter(
      (t) => t.form === "entry" && !!t.composite && "lines" in t.composite,
    ).map((t) => t.key);
    const rows = TABLE.filter((r) => r.action === "toLibrary");
    expect(rows.map((r) => r.type).sort()).toEqual([...food].sort());
    expect(new Set(rows.flatMap((r) => r.does.map((d) => d.verb)))).toEqual(
      new Set(["toLibrary"]),
    );
    expect(rows.every((r) => r.does.every((d) => !d.pending && VERBS.has(d.verb)))).toBe(
      true,
    );
  });

  it("each type's actions come in one order", () => {
    const a = actionsOf("meal").map((r) => ACTIONS.indexOf(r.action));
    expect(a).toEqual([...a].sort((x, y) => x - y));
  });

  it("agrees with orca/actions.md: each write it lists is a row, but the gaps named", () => {
    const WRITE: Record<string, Action> = {
      log: "log",
      plan: "log", // MOD-15: the time decides the state, one verb
      change: "change",
      skip: "skip",
      "start from": "startFrom",
      merge: "merge",
      archive: "archive",
      delete: "delete",
    };
    const has = new Set(TABLE.map((r) => r.type + " × " + r.action));
    const gaps: string[] = [];
    let writes = 0;
    for (const [id, obj, word] of orca("actions")) {
      const action = WRITE[word!];
      if (!action) continue; // a read: filter, drill, compare, why
      writes++;
      const key = KEY_OF.get(obj!);
      const types = key && key !== "—" ? key.split(",").map((k) => k.trim()) : [obj!];
      for (const type of types)
        if (!has.has(type + " × " + action)) gaps.push(`${id} ${type} × ${action}`);
    }
    expect(writes).toBe(37);
    // ACT-05 «Salva come pasto salvato» (MOD-14, PAT-22) is «start from» in ORCA, saveAs here;
    // ACT-28 a new brand from the food's most used is the brand's own log (createProduct);
    // ACT-39 «Questa volta» is the old Piano's (`plans/`, not verbs: step 8 removes it)
    expect(gaps).toEqual([
      "ACT-05 meal × startFrom",
      "ACT-28 food × startFrom",
      "ACT-39 block × skip",
    ]);
  });
});
