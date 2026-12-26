import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StepEnds, readTyped, stepBy } from "./Stepper";

const noop = () => {};

describe("readTyped — a number typed his way (W-48)", () => {
  it("reads his comma, a dot, a unit after it and a clock", () => {
    expect(readTyped("1,5")).toBe(1.5);
    expect(readTyped("1.5")).toBe(1.5);
    expect(readTyped(" 250 ml ")).toBe(250);
    expect(readTyped("1:30")).toBe(90);
  });
  it("is null for nothing, zero, a negative or a word", () => {
    for (const t of ["", "0", "-2", "abc", "1:75"]) expect(readTyped(t)).toBeNull();
  });
});

describe("StepEnds — the one stepper of a tile (W-48, Q-231 (a), PAT-61, PAT-101)", () => {
  it("− and + are the tile's own ends: plain buttons, never a tile (k-btn) inside", () => {
    const html = renderToStaticMarkup(
      <StepEnds
        label="Porzioni"
        shown="1,5"
        prefix="×"
        less={{ aria: "Meno", onClick: noop }}
        more={{ aria: "Più", onClick: noop }}
      />,
    );
    expect(html).toContain('class="k-step k-stepends"');
    expect(html.match(/class="k-stepend"/g)).toHaveLength(2);
    expect(html).not.toContain("k-btn");
    expect(html).toContain('<span class="k-steppre" aria-hidden="true">×</span>');
    expect(html).toContain('<span class="k-stepv">1,5</span>');
  });

  it("typeable: the number is a decimal field with its unit after it", () => {
    const html = renderToStaticMarkup(
      <StepEnds
        label="Acqua delle 08:10"
        shown="250 ml"
        typed={{ value: "250", unit: "ml", onSet: noop }}
        less={{ aria: "Meno", onClick: noop }}
        more={{ aria: "Più", onClick: noop }}
      />,
    );
    expect(html).toMatch(
      /<input class="k-stepv k-steptype" inputMode="decimal"[^>]*value="250"/,
    );
    expect(html).toContain('<span class="k-stepunit">ml</span>');
    expect(html).not.toContain('<span class="k-stepv">');
  });

  it("an end that cannot go further is drawn disabled", () => {
    const html = renderToStaticMarkup(
      <StepEnds label="Acqua" shown="+250 ml" more={{ aria: "Più", onClick: noop }} />,
    );
    expect(html).toMatch(
      /<button type="button" class="k-stepend" aria-label="Acqua" disabled="">−<\/button>/,
    );
  });
  it("a prefix with its own tap is a button that says what it opens (a drink's time, Q-511 (a))", () => {
    const tile = (tap?: boolean) =>
      renderToStaticMarkup(
        <StepEnds
          label="Acqua delle 08:42"
          shown="250"
          prefix="08:42"
          {...(tap
            ? { prefixTap: { aria: "Ora della bevuta delle 08:42", onClick: noop } }
            : {})}
        />,
      );
    expect(tile(true)).toContain(
      '<button type="button" class="k-steppre" aria-label="Ora della bevuta delle 08:42">08:42</button>',
    );
    expect(tile()).toContain('<span class="k-steppre" aria-hidden="true">08:42</span>');
  });
});

describe("the dot of the thousands (door-7)", () => {
  it("a drink's ml typed «1.000» are a thousand; porzioni, a load and a time read a decimal", () => {
    expect(readTyped("1.000", "ml")).toBe(1000);
    expect(readTyped("1.000 ml", "ml")).toBe(1000);
    expect(readTyped("0.125", "ml")).toBe(0.125);
    expect(readTyped("1.234,5")).toBe(1234.5);
    for (const unit of [undefined, "kg", "s"])
      expect(readTyped("1.250", unit)).toBe(1.25);
  });
  it("in a tile of a count or of seconds too, never in a load's", () => {
    expect(readTyped("1.000", undefined, true)).toBe(1000);
    expect(readTyped("1:30", undefined, true)).toBe(90);
    expect(readTyped("62.5", undefined, true)).toBe(62.5);
  });
  it("− and + go on from the number as it is read", () => {
    expect(stepBy("1.000", 250, true)).toBe("1250");
    expect(stepBy("1.250", 0.5)).toBe("1,75");
    expect(stepBy("75,6", 0.5)).toBe("76,1");
  });
});
