// MOD-01: every type is declared once, in one shape; `Kind`, `CatalogType` and `Signal` are views
// read from it (the path's step 3, task 1), so a type exists in exactly one of them, by its form.
import { describe, expect, it } from "vitest";
import { BUILTIN_KINDS } from "./builtins";
import { CATALOG_TYPES, catalogTypeSchema } from "./catalog";
import { kindSchema } from "./kind";
import { typeSchema } from "./type";
import { DECLARED, TYPES, typeOf } from "./types";

describe("the registry, one shape (MOD-01)", () => {
  // the pages read it unchecked (no zod in their scripts): a broken declaration is refused here
  it("every type, and each view of it, is what its schema makes of the declaration", () => {
    expect(TYPES).toStrictEqual(DECLARED.map((t) => typeSchema.parse(t)));
    expect(CATALOG_TYPES).toStrictEqual(
      CATALOG_TYPES.map((t) => catalogTypeSchema.parse(t)),
    );
    expect(BUILTIN_KINDS).toStrictEqual(BUILTIN_KINDS.map((k) => kindSchema.parse(k)));
  });

  it("holds every type once, and each view is its forms", () => {
    expect(new Set(TYPES.map((t) => t.key)).size).toBe(TYPES.length);
    const keysOf = (forms: string[]) =>
      TYPES.filter((t) => forms.includes(t.form)).map((t) => t.key);
    expect(BUILTIN_KINDS.map((k) => k.key)).toEqual(keysOf(["entry", "part"]));
    expect(CATALOG_TYPES.map((t) => t.key)).toEqual(keysOf(["object"]));
  });

  it("a part is a child kind, and some entry type holds it as its children", () => {
    for (const t of TYPES.filter((x) => x.form === "part")) {
      expect(BUILTIN_KINDS.find((k) => k.key === t.key)?.child).toBe(true);
      const parents = TYPES.filter(
        (p) =>
          p.form === "entry" &&
          p.composite !== undefined &&
          "children" in p.composite &&
          p.composite.children === t.key,
      );
      expect(parents.length).toBeGreaterThan(0);
    }
  });

  it("a view keeps the type's own values: hue, capture, his word", () => {
    for (const t of TYPES) {
      if (t.form === "entry" || t.form === "part") {
        const k = BUILTIN_KINDS.find((x) => x.key === t.key);
        expect([k?.family, k?.entry]).toEqual([t.hue, t.capture]);
      } else if (t.form === "object") {
        const c = CATALOG_TYPES.find((x) => x.key === t.key);
        expect([c?.hue, c?.name, c?.capture]).toEqual([t.hue, t.name, t.capture]);
      }
      expect(typeOf(t.key)).toBe(t);
    }
  });

  it("refuses a type with no form, or a form's key it does not have", () => {
    expect(typeSchema.safeParse({ key: "x", name: "x" }).success).toBe(false);
    expect(
      typeSchema.safeParse({
        form: "signal",
        key: "x",
        name: "x",
        class: null,
        source: "nope",
      }).success,
    ).toBe(false);
  });

  it("holds the slot, declared only (task 4, Q-539 (a)): a field's band", () => {
    const food = typeOf("food")!;
    const field = { key: "kcal", type: "number" };
    expect(
      typeSchema.safeParse({ ...food, fields: [{ ...field, band: true }] }).success,
    ).toBe(true);
    expect(
      typeSchema.safeParse({
        ...food,
        fields: [{ key: "note", type: "text", band: true }],
      }).success,
    ).toBe(false);
    // nothing declares it yet: nothing stores a band until step 8's migration
    expect(
      TYPES.flatMap((t) => ("fields" in t ? t.fields : [])).filter((f) => f.band),
    ).toEqual([]);
  });
});
