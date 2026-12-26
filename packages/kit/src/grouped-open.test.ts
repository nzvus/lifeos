// The app writes, the reader reads (door-7): a grouped field opened by the app and left, or stepped,
// is never a thousand times itself. The columns keep four decimals.
import { describe, expect, it } from "vitest";
import { fieldCommit } from "./field-save";
import { formFields, readForm, type FormFieldSpec } from "./form";
import { inPlaceCommit } from "./inplace";
import { stepBy } from "./Stepper";
import { numberEditor } from "./value-edit";

const STORED = [133.333, 1.125, 62.125, 1234.5, 12.3456, 1000];

describe("a form's field (grams, ml, kcal, minutes), opened with what is stored", () => {
  const spec = (unit: string): FormFieldSpec => ({
    key: "x",
    label: "x",
    type: "number",
    unit,
  });
  // a database's number comes as text; a caller's may be a number
  for (const as of [Number, String] as const)
    it(
      "as a " + as.name.toLowerCase() + ": left is itself, stepped is itself ± 1",
      () => {
        for (const unit of ["g", "ml", "kcal", "min"])
          for (const n of STORED) {
            const opened = formFields([spec(unit)], { x: as(n) })[0]!;
            expect(opened.grouped).toBe(true);
            const read = (raw: string) => readForm([spec(unit)], () => raw).values["x"];
            expect(read(opened.defaultValue!), opened.defaultValue).toBe(n);
            for (const by of [1, -1])
              expect(read(stepBy(opened.defaultValue!, by, true))).toBeCloseTo(n + by, 6);
          }
      },
    );
  it("in place, left as it opened, it says the stored number", () => {
    for (const n of STORED) {
      const text = formFields([spec("g")], { x: n })[0]!.defaultValue!;
      expect(inPlaceCommit(spec("g"), text, n)).toEqual({ kind: "same" });
    }
  });
});

it("a number typed over itself, left as it opened, saves nothing, whatever its decimals", () => {
  for (const value of STORED)
    for (const digits of [0, 1, 2]) {
      const e = numberEditor({
        value,
        digits,
        grouped: true,
        aria: "x",
        save: async () => null,
      });
      expect(fieldCommit(e.text, value, e.parse, e.text)).toEqual({ same: true });
      // read all the same, it is the number shown, never its thousands
      const r = e.parse(e.text);
      expect("ok" in r && Math.abs(r.ok - value)).toBeLessThanOrEqual(0.5);
    }
});
