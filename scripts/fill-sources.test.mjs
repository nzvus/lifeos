// W-205, Q-545 (a), PRD-22: a fill's value names the row it comes from.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { namesARow, unsourced } from "./fill-sources.ts";

const fixture = JSON.parse(
  readFileSync(new URL("./fill-sources.fixture.json", import.meta.url), "utf8"),
);

describe("namesARow (W-205, PRD-22)", () => {
  it.each([
    "USDA SR Legacy 173110 «Beef, ground, 93% lean meat / 7% fat, raw»",
    "USDA FDC 170393 Carrots, raw: sodium 69 mg/100 g × 2.5 = 0.17 g salt",
    "estimate: nearest generic, mean of USDA SR Legacy 168139 «Popcorn»",
    "USDA SR28 NDB 09433 «Clementines, raw»: refuse 23 % (peel and seeds)",
    "USDA R6 0155 «FRUITS,FRESH(NOT CITRUS),STEWED»",
    "CREA 000800 «Pasta di semola»",
    "CIQUAL 20047",
    "Open Food Facts 4335619031630 (Lidl label), read 14 Dec 2026",
    "label Lidl «Macinato misto» 0,800 kg, photo 29 Nov (Q-146 (a))",
    "label of Wholefood Earth TVP, his Amazon screenshot 12 Dec",
    "his word 14 Dec: «credo sia 1 euro»",
    "derived from its own sugars (label) + rule WHO free sugars (WHO 2015): honey",
    "derived from its own protein + rule DIAAS ≥ 100 high (milk 1.14, Phillips 2017)",
    "derived from its own ingredients «Carote» + rule NOVA group 1 (Monteiro et al. 2019)",
  ])("passes a named row: %s", (s) => expect(namesARow(s)).toBe(true));

  it.each([
    "estimate: valori tipici di composizione (CREA, CIQUAL, USDA), stima dell'agente",
    "its cibo's own value (estimate: valori tipici di composizione ) × USDA retention factors",
    "label Naturelle «6 uova fresche grandi»",
    "Open Food Facts 4335619031631",
    "USDA SR28 «Clementines, raw»",
    "derived from its own sugars + rule by eye",
    "rule WHO free sugars (WHO 2015)",
    "NOVA 1",
    "derived from its own ingredients + rule NOVA group 1 (Monteiro et al. 2019)",
    "derived from its own ingredients «Carote» + rule NOVA group 5 (Monteiro et al. 2019)",
    "derived from its own ingredients «Carote» + rule NOVA group 1 (Rossi 2020)",
    "",
  ])("refuses a guess: %s", (s) => expect(namesARow(s)).toBe(false));
});

describe("unsourced (W-205)", () => {
  it("lists every value with no named row, and lets a removal pass", () => {
    const bad = unsourced(fixture);
    expect(bad).toEqual([
      "fill Riso · i: stima dell'agente",
      "correct Pane · folate: §322",
      "foods Tofu: typical",
      "brand Latte › label: (no source)",
      "brand Latte › ca: valori tipici",
    ]);
  });
});
