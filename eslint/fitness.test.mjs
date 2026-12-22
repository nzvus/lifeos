// The fitness rules of PAT-90 (MOD-02 for type keys): each catches its shape and lets the
// kit's way through. RuleTester runs inside vitest's describe/it.
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { afterAll, describe, it } from "vitest";
import { fitness } from "./fitness.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.afterAll = afterAll;
const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});
const run = (rule, valid, invalid) =>
  tester.run(rule, fitness.rules[rule], {
    valid: valid.map((code) => ({ code })),
    invalid: invalid.map((code) => ({ code, errors: [{ messageId: "banned" }] })),
  });

describe("PAT-90 fitness rules", () => {
  run(
    "no-search-input",
    ["<Find onPick={p} />;", '<input type="text" />;'],
    ['<input type="search" />;', '<input type={"search"} />;'],
  );
  run(
    "no-raw-form",
    ["<ObjectForm type={t} />;"],
    ["<form action={a}><input /></form>;"],
  );
  run(
    "no-window-confirm",
    ["confirmed(1);", "ask({ verb: 'Elimina' });"],
    ["window.confirm('Sicuro?');", "confirm('Sicuro?');"],
  );
  run(
    "no-hand-toast",
    ['<Toast text="Salvato" />;', '<div className="k-list" />;'],
    ['<div className="k-toastbar" />;', "<div className={`k-toast ${x}`} />;"],
  );
  run(
    "no-svg",
    ["<Chart points={p} />;", '<Glyph name="meal" />;'],
    ["<svg viewBox='0 0 1 1' />;"],
  );
  run(
    "no-inline-style",
    ['<div className="k-row" />;'],
    ["<div style={{ width: 4 }} />;"],
  );
  run(
    "no-type-key-compare",
    [
      'mode === "setup";',
      'field.type === "number";',
      'kind.family === "voce";',
      "registry.get(kind).capture === 'quick';",
    ],
    [
      'i.kind.key === "meal";',
      '"food" !== c.catalog;',
      'kind === "session";',
      "x?.kind === 'sleep';",
      'switch (b.kind) { case "meal": break; }',
    ],
  );
});

describe("W-225: what the tests share has one home", () => {
  run(
    "no-own-fake-day",
    [
      'const item = (over) => entry("meal", { minute: 420, ...over });',
      "const line = (id, q) => food(id, q, {}, { itemId: id });",
      'save({ kind: "meal", status: "done", lines: [] });',
      "const read = (e) => ({ kind: e.kind, status: e.status, parentId: e.parentId, lines: [] });",
      'const moment = (key, minute) => ({ kind: { key }, minute, status: "done" });',
    ],
    [
      'const item = (kind, over = {}) => ({ id: "x", kind: reg.get(kind), status: "done", lines: [], ...over });',
      'const item = (kind) => ({ kind: reg.get(kind), status: "done", lines: [] }) as unknown as DayItem;',
      'function meal(lines) { return { kind: reg.get("meal"), status: "done", lines }; }',
      'const line = (name, quantity, values) => ({ id: name, name, itemId: null, productId: null, quantity, unit: "g", values });',
      "const day = (timed): Day => ({ day: DAY, clock, timed, untimed: [], invalidKinds: [] });",
    ],
  );
  run(
    "no-test-helper-in-app",
    [
      'import { loadDay } from "@lifeos/core/day";',
      'import { latest } from "./latest-day";',
    ],
    [
      'import { item } from "@lifeos/core/day/test-day";',
      'import { createTestDb } from "./test-db";',
    ],
  );
});
