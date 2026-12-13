import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// One shut row for the Library and the add (PAT-110 the rows, PAT-109; proposal §13: «one kit
// export for the shut row, so the add and PlanBox cannot drift»): read from the sources, as the
// glossary test reads the catalogues.
const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("the add and the Elenco draw one shut row (PAT-109, PAT-110)", () => {
  it("the add draws the kit's ShutBox, never its own Box props", () => {
    const add = src("./AddThings.tsx");
    expect(add).toContain("<ShutBox entry={t.entry} />");
    expect(add).not.toMatch(/lead="shut"|density="row"/);
  });
  it("every Elenco box sits at the kit's SHUT_ROW", () => {
    for (const f of ["Library.tsx", "boxes.tsx", "exercise-box.tsx", "route-box.tsx"]) {
      const s = src("../library/" + f);
      expect(s, f).toContain("{...SHUT_ROW}");
      expect(s, f).not.toMatch(/lead="shut"/);
    }
  });
});
