/** A macro's kinds (PAT-13, W-251): a bare number, whose tap has nothing else to say, is typed on it too. */
import "./testing/inside";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutWords } from "./About";
import { MacroColumns } from "./NutrientColumns";
import { MeasureAbout } from "./GrownPart";
import type { SourceFor } from "./number-source";

const kind = { key: "sugars", name: "Zuccheri", w: "40%", fill: "red", v: "6 g", raw: 6 };
const m = { key: "carbs", kinds: [{ ...kind, marks: [] }], sources: [] };
const html = (save?: () => Promise<null>) =>
  renderToStaticMarkup(
    <MacroColumns
      m={m as unknown as Parameters<typeof MacroColumns>[0]["m"]}
      {...(save ? { save } : {})}
    />,
  );

describe("a kind's number (PAT-13)", () => {
  it("is edited on a tap and on a hold, in its own button", () => {
    expect(html(async () => null)).toContain('class="k-misnum k-tap"');
  });
  it("asks for every kind with no number too, after the known, never for «tipo non noto» (FD-06)", () => {
    const names = (h: string) =>
      ["Zuccheri", "integrali", "raffinati", "tipo non noto"].map((n) => h.includes(n));
    expect(names(html(async () => null))).toEqual([true, true, true, false]);
    expect(names(html())).toEqual([true, false, false, false]);
  });
  it("shows a kind said to be 0 as 0, one never said as «—» (FD-06)", () => {
    const zero = (zeros: string[]) =>
      renderToStaticMarkup(
        <MacroColumns
          m={{ ...m, zeros } as unknown as Parameters<typeof MacroColumns>[0]["m"]}
          save={async () => null}
        />,
      ).match(/—/g)!.length;
    expect(zero(["free"])).toBe(zero([]) - 1);
  });
  // turned on its side, it has one row's height: «acidi grassi» was cut there (W-273 (8))
  it("has on its side a word one row can hold, whatever the macro", () => {
    const side = (key: string) =>
      renderToStaticMarkup(
        <MacroColumns
          m={{ ...m, key } as unknown as Parameters<typeof MacroColumns>[0]["m"]}
        />,
      ).match(/k-kside"[^>]*><span>([^<]+)</)![1]!;
    for (const key of ["protein", "carbs", "fat", "fiber"])
      expect(side(key).length, side(key)).toBeLessThanOrEqual("qualità".length);
  });
  it("is only read where nothing saves it", () => {
    expect(html()).not.toContain("k-misnum");
  });
});

describe("where a measure comes from, inside its open tile (MOD-12, PAT-13; his 26 Dec)", () => {
  const choose = {
    label: "Da dove viene",
    value: "label",
    options: [
      { value: "label", label: "etichetta" },
      { value: "table", label: "tabella" },
    ],
    save: async () => null,
  };
  const words = { "nutrient:protein": { what: "Costruiscono.", touches: "il voto." } };
  const open = (source?: SourceFor) =>
    renderToStaticMarkup(
      <AboutWords words={words}>
        <MeasureAbout
          of="nutrient:protein"
          title="Proteine"
          whole={false}
          from={source?.("protein")}
        />
      </AboutWords>,
    );
  it("the choices stand in the measure's own area, all tiles, the one on marked, its word said once", () => {
    const h = open(() => ({ word: "etichetta", choose }));
    const area = h.slice(h.indexOf("k-grownpart alone"));
    expect(area).toContain(
      '<span class="k-readtile"><b>Proteine</b> costruiscono</span>',
    );
    expect(area).toContain("k-choicelist inside");
    expect(area.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(h.match(/etichetta/g)).toHaveLength(1);
  });
  it("a table is named beside its choices; a number not its own says only its word", () => {
    expect(open(() => ({ word: "CIQUAL", choose }))).toContain("<b>numero</b> CIQUAL");
    const read = open(() => ({ word: "CIQUAL" }));
    expect(read).toContain("<b>numero</b> CIQUAL");
    expect(read).not.toContain("k-choicelist");
    // no source said: the information tile as everywhere (PAT-51)
    expect(open()).toContain("k-infotile explain");
    expect(open()).not.toContain("k-grownpart");
  });
});
