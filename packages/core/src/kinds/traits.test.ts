// MOD-02 rule 1 (the path's step 3): a trait is read from the declaration, never the key; on the
// built-ins each trait picks exactly the kinds it stood for when it was a list of keys.
import { describe, expect, it } from "vitest";
import { BUILTIN_KINDS } from "./builtins";
import { kindSchema } from "./kind";
import { CATALOG_TYPES } from "./catalog";
import { hasField, hasLines, hasParts, isLevelsRoot, isState } from "./traits";

const kinds = BUILTIN_KINDS.map((k) => kindSchema.parse(k));
const having = (t: (k: (typeof kinds)[number]) => boolean) =>
  kinds
    .filter(t)
    .map((k) => k.key)
    .sort();

describe("traits read from the registry (MOD-02)", () => {
  it("picks the kinds each compare named", () => {
    expect(having(hasLines)).toEqual(["batch", "intake", "meal"]);
    expect(having(hasParts)).toEqual(["session"]);
    expect(having(isState)).toEqual(["nap", "sleep"]);
    expect(having((k) => hasField(k, "role"))).toEqual(["meal"]);
    expect(having((k) => hasField(k, "weightKg"))).toEqual(["weigh_in"]);
    expect(having((k) => hasField(k, "servings"))).toEqual(["intake", "meal"]);
    expect(having((k) => hasField(k, "fasted"))).toEqual(["weigh_in"]);
  });

  it("the top of the levels is the food alone (MOD-21), as the walks' «food» was", () => {
    const stored = new Set(
      CATALOG_TYPES.flatMap((t) =>
        t.storage.table === "catalog_items" ? [t.storage.catalog] : [],
      ),
    );
    expect([...stored].filter(isLevelsRoot)).toEqual(["food"]);
    expect(isLevelsRoot("nope")).toBe(false);
  });
});
