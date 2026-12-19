/**
 * The phone's tables against the server's, without their values (change `2026-12-19-read-door`
 * slice 0, Q-600 (a); DT-66): `canon`, `digestTables`, `diffTables` (`digest.ts`).
 */
import { describe, expect, it } from "vitest";
import { seeded, type Seeded } from "../verbs/property";
import { canon, diffTables, digestTables, type Tables } from "./digest";

type Row = Record<string, unknown>;
const shuffle = <T>(r: Seeded, xs: T[]) => {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};
/** The row with its keys in another order. */
const reorder = (r: Seeded, row: Row): Row =>
  Object.fromEntries(shuffle(r, Object.entries(row)));

const entry = (id: string, day: string, note: string | null, extra: Row = {}): Row => ({
  id,
  day,
  note,
  meta: { b: 1, a: [2, { y: 3, x: 4 }] },
  ...extra,
});

describe("canon and the digest (Q-600 (a), DT-66)", () => {
  it("keys sorted in depth; arrays keep their order; a date is its JSON", () => {
    expect(
      JSON.stringify(canon({ b: { d: 1, c: [{ f: 2, e: 3 }] }, a: new Date(0) })),
    ).toBe('{"a":"1970-01-01T00:00:00.000Z","b":{"c":[{"e":3,"f":2}],"d":1}}');
  });

  it("any order of rows and of their keys gives one hash", async () => {
    const r = seeded(600);
    const rows = Array.from({ length: 30 }, (_, i) =>
      entry(`id-${i}`, `2026-12-${String(1 + (i % 28)).padStart(2, "0")}`, r.word()),
    );
    const a = await digestTables({ entries: rows });
    const b = await digestTables({ entries: shuffle(r, rows).map((x) => reorder(r, x)) });
    expect(b).toEqual(a);
    expect(a["entries"]!.count).toBe(30);
    expect(a["entries"]!.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await diffTables({ entries: rows }, { entries: shuffle(r, rows) })).toEqual(
      [],
    );
  });
});

describe("diffTables names the table, the key, the field and the day, never a value (Q-600 (a))", () => {
  const server: Tables = {
    entries: [entry("e1", "2026-12-18", "pane"), entry("e2", "2026-12-19", "riso")],
    goals: [{ id: "g1", name: "peso" }],
  };

  it("a row less, a row more, a row changed", async () => {
    const phone: Tables = {
      entries: [
        entry("e2", "2026-12-19", "SECRET-VALUE"),
        entry("e3", "2026-12-20", "pasta"),
      ],
      goals: [{ id: "g1", name: "peso" }],
    };
    const diff = await diffTables(phone, server);
    expect(diff).toHaveLength(1);
    const [d] = diff;
    expect(d!.table).toBe("entries");
    expect(d!.phone.count).toBe(2);
    expect(d!.server.count).toBe(2);
    expect(d!.onlyServer).toEqual([{ key: '["e1"]', day: "2026-12-18" }]);
    expect(d!.onlyPhone).toEqual([{ key: '["e3"]', day: "2026-12-20" }]);
    expect(d!.changed).toEqual([{ key: '["e2"]', day: "2026-12-19", fields: ["note"] }]);
    const text = JSON.stringify(diff);
    for (const v of ["SECRET-VALUE", "riso", "pane", "pasta"])
      expect(text).not.toContain(v);
  });

  it("a table on one side only is all «only»; a field only on one side is changed", async () => {
    const diff = await diffTables(
      { entries: [entry("e1", "2026-12-18", "pane", { extra: 1 }), server.entries![1]!] },
      server,
    );
    expect(diff.map((d) => d.table)).toEqual(["entries", "goals"]);
    expect(diff[0]!.changed).toEqual([
      { key: '["e1"]', day: "2026-12-18", fields: ["extra"] },
    ]);
    expect(diff[1]!.onlyServer).toEqual([{ key: '["g1"]' }]);
    expect(diff[1]!.phone.count).toBe(0);
  });

  it("random rows: one field of one row changed is named alone, the rest equal", async () => {
    for (let seed = 1; seed <= 40; seed++) {
      const r = seeded(seed);
      const rows = Array.from({ length: r.int(1, 25) }, (_, i) =>
        entry(`id-${i}`, `2026-11-${String(r.int(1, 28)).padStart(2, "0")}`, r.word(), {
          kcal: r.int(0, 900),
          when: new Date(r.int(0, 2e12)).toJSON(),
        }),
      );
      const at = r.int(0, rows.length - 1);
      const field = r.pick(["note", "kcal", "when", "meta"]);
      const changed = rows.map((x, i) =>
        i === at
          ? { ...x, [field]: field === "meta" ? { b: 2 } : `${String(x[field])}!` }
          : x,
      );
      const phone = shuffle(r, changed).map((x) => reorder(r, x));
      expect(await diffTables({ entries: shuffle(r, rows) }, { entries: rows })).toEqual(
        [],
      );
      const diff = await diffTables({ entries: phone }, { entries: rows });
      expect(diff).toHaveLength(1);
      expect(diff[0]!.onlyPhone).toEqual([]);
      expect(diff[0]!.onlyServer).toEqual([]);
      expect(diff[0]!.changed).toEqual([
        { key: `["id-${at}"]`, day: rows[at]!["day"], fields: [field] },
      ]);
    }
  });
});
