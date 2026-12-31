import { describe, expect, it } from "vitest";
import { exported as W } from "@/i18n/export";
import { SET_HEADER } from "@lifeos/core/account/set-table";
import { inWords, thingOptions } from "./export-words";

describe("the export in the app's words (W-160)", () => {
  it("every column of the sets has its word, and the stored codes are said", () => {
    expect(SET_HEADER.filter((k) => !W.columns[k])).toEqual([]);
    const { header, rows } = inWords({
      header: ["giorno", "stato", "session", "side", "loadEntry", "pasto"],
      rows: [["2026-12-03", "done", "done", "left", "per_dumbbell", "dinner"]],
    });
    expect(header).toEqual([
      ...["giorno", "stato", "sessione", "lato", "carico contato", "pasto"],
    ]);
    // a scheda named «done» stays its name
    expect(rows).toEqual([
      ["2026-12-03", "fatto", "done", "sinistro", "per manubrio", "Cena"],
    ]);
  });

  it("the first line says the kind, the thing, the days and how many rows", () => {
    const of = { kind: "Sessione", thing: "Panca", from: null, to: null, rows: 1 };
    expect(W.heading(of)).toBe("Sessione, solo Panca · tutti i giorni · 1 riga");
    const day = "2026-12-03";
    expect(W.heading({ ...of, thing: null, from: day, to: day, rows: 0 })).toBe(
      "Sessione · il giorno 2026-12-03 · nessuna voce",
    );
    expect(W.heading({ ...of, thing: null, from: day, rows: 8 })).toBe(
      "Sessione · dal 2026-12-03 · 8 righe",
    );
  });

  it("the things: a scheda says it is one and comes first, then by name", () => {
    const things = [
      { id: "1", catalog: "exercise", name: "Squat" },
      { id: "2", catalog: "exercise", name: "Panca" },
      { id: "3", catalog: "routine", name: "Push" },
    ];
    expect(thingOptions(things).map((o) => o.label)).toEqual([
      ...["Scheda · Push", "Panca", "Squat"],
    ]);
  });
});
