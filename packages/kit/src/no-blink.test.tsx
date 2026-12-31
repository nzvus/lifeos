// A tap never blinks a box (W-273 (8), VIS-90; the user, 31 Dec: «tutta la tile superiore o altre a
// fianco lampeggiano»): what a tap changes is drawn in one paint, and what moves moves once.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Box } from "./Box";

const box = (moving?: "in" | "out", expanded = true) =>
  renderToStaticMarkup(
    <Box
      entry={{
        title: "Porridge",
        value: "31 volte",
        fam: "food",
        of: { fam: "food" },
        strip: [{ w: 100, c: "red" }],
      }}
      density="row"
      lead="shut"
      drawing
      expanded={expanded}
      {...(moving ? { moving } : {})}
      onToggle={() => {}}
      doors={[]}
    >
      <p>dentro</p>
    </Box>,
  );

describe("a tap never blinks a box (W-273, VIS-90)", () => {
  it("a box that shuts has its shut face from the start, its inside still there to shrink", () => {
    const [open, leaving, shut] = [box("in"), box("out"), box(undefined, false)];
    for (const piece of ['class="k-lead"', "k-lvstrip"]) {
      expect(open).not.toContain(piece);
      expect(leaving).toContain(piece);
      expect(shut).toContain(piece);
    }
    expect(leaving).toContain("dentro");
    expect(leaving).toContain("is-leaving");
    expect(leaving).not.toContain("is-open");
    expect(shut).not.toContain("dentro");
  });

  it("the parts of a ring and of the kcal's bar change colour by a move, not in one frame", () => {
    const css = readFileSync(new URL("../styles/kit.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.k-seg \{[^}]*background-color var\(--t-move\)/);
    expect(css).toMatch(/\.k-ring-svg stop \{[^}]*stop-color var\(--t-move\)/);
  });
});
