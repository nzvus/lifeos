import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutWords } from "./About";
import { InfoTile } from "./InfoTile";
import type { Term } from "./terms";

const TERMS: Record<string, Term> = {
  zuccheri: { tone: "var(--macro-carbs)" },
  "zuccheri liberi": { tone: "var(--macro-carbs)", glyph: "sugars" },
  sale: { tone: "var(--kcal)" },
  "«Varietà»": { crit: true },
};
const tile = (text: string, terms: Record<string, Term> = TERMS) =>
  renderToStaticMarkup(
    <AboutWords words={{}} terms={terms}>
      <InfoTile title="T" text={text} explain={{}} />
    </AboutWords>,
  );

describe("a «cos'è» tile draws the app's words with their kit look (Q-473 (C), W-131)", () => {
  it("a nutrient in its colour, the longest word first, any case", () => {
    const html = tile("Zuccheri liberi e sale ogni 100 kcal.");
    // the icon in front, inside the word's span (one line: kit.css nowrap)
    expect(html).toMatch(
      /<span class="k-term" style="--term:var\(--macro-carbs\)"><span class="k-glyph g-xs nut-sugars"[^>]*><svg.*?<\/svg><\/span>Zuccheri liberi<\/span>/,
    );
    expect(html).toContain('<span class="k-term" style="--term:var(--kcal)">sale</span>');
    // «kcal» is not in this list: plain
    expect(html).toContain(" ogni 100 kcal.");
  });

  it("a word inside a longer one is not marked («sale» in «salendo»)", () => {
    expect(tile("Va salendo.")).not.toContain("k-term");
  });

  it("a criterion's name, quoted, in the criteria's type", () => {
    expect(tile("Conta nella «Varietà» del pasto.")).toContain(
      '<span class="k-term crit">«Varietà»</span>',
    );
  });

  it("no terms given: the text as it was", () => {
    expect(tile("Zuccheri liberi.", {})).toContain(
      '<b class="nm">T</b>: Zuccheri liberi.</span>',
    );
  });
});
