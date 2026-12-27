import { describe, expect, it } from "vitest";
import { pendingRows, type PendingEntry } from "./pending";

const v = (p: Partial<PendingEntry>): PendingEntry => ({
  tmp: "pending:1",
  day: "2026-12-03",
  minute: null,
  entry: { fam: "food", of: { kind: "meal" }, title: "Noci", value: "15 g" },
  ...p,
});

describe("a pick's voce on the rail before the server answers (Q-265 (a), PAT-60, MOD-15)", () => {
  it("at its minute: fatto up to now, previsto later, with the rail's time", () => {
    const r = pendingRows(
      [v({ minute: 600 }), v({ tmp: "pending:2", minute: 1100 })],
      "2026-12-03",
      1000,
      new Set(),
    );
    expect(r.timed.map((x) => [x.id, x.status, x.time])).toEqual([
      ["pending:1", "done", "10:00"],
      ["pending:2", "planned", "18:20"],
    ]);
  });
  it("no minute: now on today, untimed on a day gone", () => {
    expect(pendingRows([v({})], "2026-12-03", 990, new Set()).timed[0]!.minute).toBe(990);
    const gone = pendingRows([v({})], "2026-12-03", null, new Set());
    expect([gone.timed.length, gone.untimed[0]!.title]).toEqual([0, "Noci"]);
  });
  it("a day to come: previsto from the tap, with or without a minute (Q-440 (a), Q-439 (a))", () => {
    const r = pendingRows(
      [v({ minute: 600 }), v({ tmp: "pending:2" })],
      "2026-12-03",
      null,
      new Set(),
      () => "",
      true,
    );
    expect([r.timed[0]!.status, r.untimed[0]!.status]).toEqual(["planned", "planned"]);
  });
  it("never twice: gone once the server's row holds its id; another day's is not here", () => {
    const list = [
      v({ id: "e1", minute: 600 }),
      v({ tmp: "pending:2", day: "2026-12-02" }),
    ];
    expect(pendingRows(list, "2026-12-03", 990, new Set(["e1"])).timed).toEqual([]);
    expect(
      pendingRows(list, "2026-12-03", 990, new Set()).timed.map((x) => x.id),
    ).toEqual(["e1"]);
  });
  it("a pasto drawn ahead takes the hour's role, as the server's voce (Q-269 (a))", () => {
    const meal = v({
      minute: 1000,
      entry: { fam: "food", of: { kind: "meal" }, title: "Noci", byHour: true },
    });
    const [row] = pendingRows([meal], "2026-12-03", 1020, new Set(), (m) =>
      m >= 960 ? "snack" : "lunch",
    ).timed;
    expect([row!.sub, "byHour" in row!]).toEqual(["snack", false]);
  });
  it("one that asks its number is drawn planned with none, as the server's voce (W-283)", () => {
    const weight = {
      ...{ fam: "body", of: { kind: "weigh_in" }, title: "Pesata", value: "83,4 kg" },
      asks: true as const,
    };
    const list = [v({ minute: 1000, entry: weight }), v({ minute: 1100, entry: weight })];
    const said = (toCome: boolean) =>
      pendingRows(
        list,
        "2026-12-03",
        toCome ? null : 1000,
        new Set(),
        () => "",
        toCome,
      ).timed.map((x) => [x.status, x.value, "asks" in x]);
    expect(said(false)).toEqual([
      ["done", "83,4 kg", false],
      ["planned", undefined, false],
    ]);
    expect(said(true)).toEqual([
      ["planned", undefined, false],
      ["planned", undefined, false],
    ]);
  });
});
