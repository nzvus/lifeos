import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MeasureNumber } from "./MeasureNumber";
import { fieldCommit } from "./field-save";

const parse = (raw: string) => {
  const n = Number(raw.trim().replace(",", "."));
  return Number.isFinite(n) ? { ok: n } : { refused: "no" };
};
const field = (value: number, digits?: number) =>
  /value="([^"]*)"/.exec(
    renderToStaticMarkup(
      <MeasureNumber
        value={value}
        shown={null}
        label="Prezzo"
        save={async () => null}
        open
        still
        {...(digits === undefined ? {} : { digits })}
      />,
    ),
  )?.[1];

// the audit's D7: a confezione's 1,36 € opened as «1,4»; leaving the field would have saved 1,40
describe("a field left as it opened saves nothing (PAT-13)", () => {
  it("a price opens with its cents", () => {
    expect(field(1.36, 2)).toBe("1,36");
    expect(field(1.36)).toBe("1,4");
  });
  it("the text it opened with, untouched, is no change — also when it is rounded", () => {
    expect(fieldCommit("1,4", 1.36, parse, "1,4")).toEqual({ same: true });
    expect(fieldCommit(" 1,4 ", 1.36, parse, "1,4")).toEqual({ same: true });
    // every number field, whatever its decimals: a macro's 12,34 g shown as «12,3»
    expect(fieldCommit(field(12.34)!, 12.34, parse, field(12.34))).toEqual({
      same: true,
    });
  });
  it("a typed value is saved, the stored one typed again is not, a wrong one is refused", () => {
    expect(fieldCommit("1,40", 1.36, parse, "1,36")).toEqual({ save: 1.4 });
    expect(fieldCommit("1,5", 1.36, parse, "1,4")).toEqual({ save: 1.5 });
    expect(fieldCommit("1,36", 1.36, parse, "1,4")).toEqual({ same: true });
    expect(fieldCommit("x", 1.36, parse, "1,4")).toEqual({ refused: "no" });
    // a text field (a title, a note) gives no opening text: the value decides
    expect(fieldCommit("Riso", "Riso", (r) => ({ ok: r }))).toEqual({ same: true });
    // not known stored: the same one is saved again (W-280 (2))
    expect(fieldCommit("9", "9", (r) => ({ ok: r }), "9", true)).toEqual({ save: "9" });
  });
});
