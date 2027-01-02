// The one engine of a value edited where it stands (PAT-13, W-251): what it reads, what it
// writes, the room its field takes. That nothing moves is measured in the browser (`e2e/edit.ts`).
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { nameEditor, numberEditor, typedTime, timeEditor } from "./value-edit";
import { evenly, roomOf, sayIn } from "./value-place";
import { FactRow } from "./FactRow";
import { MeasureNumber } from "./MeasureNumber";

const save = async () => null;

describe("what is typed, as a value", () => {
  it("a number: a decimal comma, never under 0, 0 refused only for a weight", () => {
    const n = numberEditor({ value: 1, aria: "x", save });
    expect(n.parse("12,5")).toEqual({ ok: 12.5 });
    expect(n.parse("0")).toEqual({ ok: 0 });
    for (const bad of ["", "-1", "due"]) expect(n.parse(bad)).toHaveProperty("refused");
    const g = numberEditor({ value: 1, aria: "x", save, above: true });
    expect(g.parse("0")).toHaveProperty("refused");
    expect(n.said(1250)).toBe("1.250");
  });
  it("a count or a weight takes the dot of its thousands, as it is written; else a decimal (door-7)", () => {
    const n = (raw: string, o: object) => {
      const r = numberEditor({ value: 1, aria: "x", save, ...o }).parse(raw);
      return "ok" in r ? r.ok : null;
    };
    for (const whole of [{ digits: 0 }, { digits: 2, grouped: true }]) {
      expect(n("12.000", whole)).toBe(12000);
      expect(n(" 1.234.567 ", whole)).toBe(1234567);
      expect(n("1.234,5", whole)).toBe(1234.5);
      expect(n("12000", whole)).toBe(12000);
      // not three digits, or a zero first: a decimal, as before
      expect(n("1.5", whole)).toBe(1.5);
      expect(n("12.5000", whole)).toBe(12.5);
      expect(n("0.125", whole)).toBe(0.125);
    }
    // a distance, a load, a factor: three decimals are his to type
    expect(n("1.250", {})).toBe(1.25);
    expect(n("1.125", { digits: 2 })).toBe(1.125);
    expect(n("1,250", {})).toBe(1.25);
    for (const bad of ["1.5.2", "1.00,5", "1,5,2", "12.000 passi"])
      expect(n(bad, { digits: 0 }), bad).toBeNull();
  });
  it("a time: with a colon, a dot, no sign, hours alone; never a time that is not", () => {
    expect(["8:30", "8.30", "830", "0830", "8"].map(typedTime)).toEqual([
      "08:30",
      "08:30",
      "08:30",
      "08:30",
      "08:00",
    ]);
    expect(["24:00", "12:60", "", "ora", "12345"].map(typedTime)).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(timeEditor({ value: "08:00", aria: "x", save }).parse("99")).toHaveProperty(
      "refused",
    );
  });
  it("a name left empty is the old one", () => {
    expect(nameEditor({ value: "Lidl", aria: "x", save }).parse("  ")).toEqual({
      ok: "Lidl",
    });
  });
});

describe("the new value where the old one was, at once", () => {
  it("keeps the sign and the unit of what is there", () => {
    expect(sayIn("× 1,5", "2")).toBe("× 2");
    expect(sayIn("1.250 g", "800")).toBe("800 g");
    expect(sayIn("Lidl", "Conad")).toBe("Conad");
    expect(sayIn("—", "3")).toBe("3");
  });
});

describe("the field's room: the free part of the value's own line, in its tile", () => {
  const box = (left: number, right: number, top = 0, bottom = 16) => ({
    left,
    right,
    top,
    bottom,
  });
  it("to the tile's edge, stopped by what stands beside it", () => {
    expect(roomOf(box(40, 60), box(0, 200, -10, 30), [])).toEqual(box(4, 196));
    expect(
      roomOf(box(40, 60), box(0, 200, -10, 30), [box(10, 20), box(90, 120)]),
    ).toEqual(box(22, 88));
  });
  it("what is on another line, or has no size, takes nothing", () => {
    expect(
      roomOf(box(40, 60), box(0, 200, -10, 60), [box(90, 120, 20, 40), box(70, 70)]),
    ).toEqual(box(4, 196));
  });
  it("never less than the text itself", () => {
    expect(roomOf(box(2, 199), box(0, 200, -10, 30), [])).toEqual(box(2, 199));
    // a «—» in the middle of its tile, one at its end, one with no room round it
    expect(evenly(box(30, 42), box(4, 69))).toBe(true);
    expect(evenly(box(50, 62), box(4, 66))).toBe(false);
    expect(evenly(box(4, 66), box(4, 66))).toBe(false);
  });
});

describe("the piece while its value is typed", () => {
  it("is drawn as at rest, the field beside it out of the flow", () => {
    const draw = (open: boolean) =>
      renderToStaticMarkup(
        <MeasureNumber value={30} shown="30 g" label="Avena" save={save} open={open} />,
      );
    const rest = draw(false);
    const typing = draw(true);
    expect(typing.startsWith(rest)).toBe(true);
    expect(typing.slice(rest.length)).toMatch(
      /^<input class="k-misin"[^>]*value="30"\/>$/,
    );
  });
});

describe("words typed in a fact's tile (W-42)", () => {
  it("the same corner and the same press as its number; with no save, only shown", () => {
    const tile = (text?: { value: string; save: typeof save }) =>
      renderToStaticMarkup(
        <FactRow
          label="x"
          facts={[{ key: "n", label: "Nome", shown: "—", ...(text ? { text } : {}) }]}
        />,
      );
    const on = tile({ value: "", save });
    expect(on).toContain("k-fact k-editable");
    expect(on).toContain('class="k-misnum k-tap"');
    expect(tile()).not.toMatch(/k-editable|button/);
  });
});
