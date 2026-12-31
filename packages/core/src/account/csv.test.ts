import { describe, expect, it } from "vitest";
import { tableAsk, toCsv, toText } from "./csv";

describe("CSV for a spreadsheet (ADR-0052 C)", () => {
  it("semicolons, decimal commas, quotes when needed, a BOM", () => {
    const s = toCsv(
      ["giorno", "kg", "nota"],
      [["2026-10-23", "75.6", 'a digiuno; "ok"']],
    );
    expect(s).toBe('﻿giorno;kg;nota\r\n2026-10-23;75,6;"a digiuno; ""ok"""\r\n');
  });
});

describe("what is asked of a table (W-160)", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  it("a kind alone, a range, one day, one thing; an empty field is no limit", () => {
    expect(tableAsk({ kind: "meal", from: "", to: null, thing: "" })).toEqual({
      ...{ kind: "meal", from: null, to: null, thing: null },
    });
    expect(
      tableAsk({ kind: "session", from: "2026-12-03", to: "2026-12-03", thing: id }),
    ).toEqual({ kind: "session", from: "2026-12-03", to: "2026-12-03", thing: id });
  });
  it.each([
    [{ kind: null }],
    [{ kind: "Meal;" }],
    [{ kind: "meal", from: "2026-02-30" }],
    [{ kind: "meal", to: "3/12/2026" }],
    [{ kind: "meal", from: "2026-12-04", to: "2026-12-03" }],
    [{ kind: "meal", thing: "panca" }],
  ])("refuses %j", (asked) => expect(tableAsk(asked)).toBeNull());
});

describe("the same rows as text to paste (W-160)", () => {
  it("a title, a Markdown table, no column empty in every row, one line a row", () => {
    const header = ["giorno", "lato", "carico scritto", "kg", "nota"];
    const rows = [
      ["2026-12-03", "", "2×14", "28", "a|b\nc"],
      ["2026-12-03", "", "", "60.5", ""],
    ];
    expect(toText("Sessioni · 2 righe", header, rows)).toBe(
      [
        "Sessioni · 2 righe",
        "",
        "| giorno | carico scritto | kg | nota |",
        "| --- | --- | --- | --- |",
        "| 2026-12-03 | 2×14 | 28 | a\\|b c |",
        "| 2026-12-03 |  | 60,5 |  |",
        "",
      ].join("\n"),
    );
  });
  it("nothing to say: the title alone", () => {
    expect(toText("Pasti · nessuna voce", ["giorno"], [])).toBe("Pasti · nessuna voce\n");
  });
});
