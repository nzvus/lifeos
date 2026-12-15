// W-205, Q-545 (a), PRD-22: a fill's value names the row it comes from.
import { describe, expect, it } from "vitest";
import { namesARow, unsourced } from "./fill-sources.ts";

describe("namesARow (W-205, PRD-22)", () => {
  it.each([
    "USDA SR Legacy 173110 «Beef, ground, 93% lean meat / 7% fat, raw»",
    "USDA FDC 170393 Carrots, raw: sodium 69 mg/100 g × 2.5 = 0.17 g salt",
    "estimate: nearest generic, mean of USDA SR Legacy 168139 «Popcorn»",
    "USDA R6 0155 «FRUITS,FRESH(NOT CITRUS),STEWED»",
    "CREA 000070 «Pasta di semola»",
    "CIQUAL 20047",
    "Open Food Facts 4335619031630 (Lidl label), read 14 Dec 2026",
    "label Lidl «Macinato misto» 0,800 kg, photo 29 Nov (Q-146 (a))",
    "label of Wholefood Earth TVP, his Amazon screenshot 12 Dec",
    "his word 14 Dec: «credo sia 1 euro»",
  ])("passes a named row: %s", (s) => expect(namesARow(s)).toBe(true));

  it.each([
    "estimate: valori tipici di composizione (CREA, CIQUAL, USDA), stima dell'agente",
    "its cibo's own value (estimate: valori tipici di composizione ) × USDA retention factors",
    "label Naturelle «6 uova fresche grandi»",
    "Open Food Facts 4335619031631",
    "",
  ])("refuses a guess: %s", (s) => expect(namesARow(s)).toBe(false));
});

describe("unsourced (W-205)", () => {
  it("lists every value with no named row, and lets a removal pass", () => {
    const bad = unsourced({
      fill: [
        { cibo: "Riso", field: "se", num: "1", source: "USDA SR Legacy 169703" },
        { cibo: "Riso", field: "i", num: "1", source: "stima dell'agente" },
      ],
      correct: [
        { cibo: "Pane", field: "fe", num: null, was: "3,45", source: "§322" },
        { cibo: "Pane", field: "folate", num: "20", was: "18", source: "§322" },
      ],
      label: [{ cibo: "Uova", values: {}, source: "label photo 29 Nov" }],
      foods: [{ name: "Tofu", unit: "g", group: "x", label: {}, source: "typical" }],
      brands: [
        {
          cibo: "Latte",
          name: "Lidl",
          estimates: { ca: { num: "120", source: "valori tipici" } },
        },
      ],
    });
    expect(bad).toEqual([
      "fill Riso · i: stima dell'agente",
      "correct Pane · folate: §322",
      "food Tofu: typical",
      "brand Latte › Lidl · ca: valori tipici",
    ]);
  });
});
