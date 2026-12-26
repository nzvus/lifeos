// The map's check (W-207, change 2026-12-26-front-map): a need not in the map is a fault, and a
// later round must say what it changes.
import { describe, expect, it } from "vitest";
import { faults } from "./front-map.mjs";

const state = { kinds: ["thing", "fact"] };
const code = { "acts.tsv": new Set(["a#one"]) };
const row = (act, kind, round) => ({ act, kind, round });
const tables = (...rows) => ({ "acts.tsv": { head: ["act", "kind", "round"], rows } });
const FIRST = "# rounds\n\n## Round 1, today\nThe study.\n";
const WHOLE =
  "## Round 2\n**Need:** a#one **Kinds:** no **Touches:** no **Calendar:** no **Order:** no\n";

describe("the front end's map (W-207)", () => {
  it("is right when each thing of the code has a row of a known kind", () => {
    expect(faults(code, tables(row("a#one", "fact", "1")), state, FIRST)).toEqual([]);
  });
  it("stops what the map does not hold, and what is gone from the code", () => {
    const found = faults(code, tables(row("a#two", "fact", "1")), state, FIRST);
    expect(found).toHaveLength(2);
    expect(found[0]).toContain("a#one is not in acts.tsv");
  });
  it("refuses a kind outside the list", () => {
    expect(faults(code, tables(row("a#one", "chart", "1")), state, FIRST)[0]).toContain(
      "«chart»",
    );
  });
  it("asks a later round to say what it changes, and to name the need", () => {
    const later = tables(row("a#one", "fact", "2"));
    expect(faults(code, later, state, FIRST)[0]).toContain("round 2 is not in rounds.md");
    expect(faults(code, later, state, FIRST + "## Round 2\na#one\n")[0]).toContain(
      "each",
    );
    expect(faults(code, later, state, FIRST + WHOLE)).toEqual([]);
    const other = FIRST + WHOLE.replace("a#one", "b");
    expect(faults(code, later, state, other)[0]).toContain("does not name it");
  });
});
