// A tap never blinks a box (W-273 (8), VIS-90; the user, 31 Dec: «tutta la tile superiore o altre a
// fianco lampeggiano»): what a tap changes is drawn in one paint, and what moves moves once.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Box } from "./Box";
import { holdPage } from "./hold-page";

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

describe("a part that shuts at the page's end leaves the tile under the finger (W-273 (9))", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A page `own` px long over a 65 px bar, on a 600 px screen, pulled down as a browser does it. */
  const browser = (own: number) => {
    const heard = new Set<() => void>();
    const page = {
      own,
      style: { minHeight: "" },
      getBoundingClientRect: () => (long(), { height }),
    };
    let height = own;
    const win = {
      scrollY: 0,
      innerHeight: 600,
      addEventListener: (_: string, f: () => void) => heard.add(f),
      removeEventListener: (_: string, f: () => void) => heard.delete(f),
    };
    const long = () => {
      height = Math.max(page.own, parseFloat(page.style.minHeight) || 0);
      win.scrollY = Math.min(win.scrollY, height + 65 - 600);
      return height + 65;
    };
    vi.stubGlobal("window", win);
    vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
    vi.stubGlobal("document", {
      querySelector: () => page,
      documentElement: {
        get scrollHeight() {
          return long();
        },
      },
    });
    const scrollTo = (y: number) => {
      win.scrollY = y;
      long();
      for (const f of [...heard]) f();
    };
    return { page, win, long, heard, scrollTo };
  };

  it("the page keeps its place as it shuts, and gives the room back as it is scrolled up", () => {
    vi.spyOn(performance, "now").mockReturnValue(0);
    const b = browser(2000);
    b.scrollTo(1465);
    holdPage();
    b.page.own = 1800;
    expect(b.long()).toBe(2065);
    expect(b.win.scrollY).toBe(1465);
    vi.spyOn(performance, "now").mockReturnValue(1000);
    b.scrollTo(1365);
    expect(b.long()).toBe(1965);
    b.scrollTo(1200);
    expect(b.page.style.minHeight).toBe("");
    expect(b.long()).toBe(1865);
    expect(b.heard.size).toBe(0);
    vi.restoreAllMocks();
  });

  it("at the page's top nothing is held", () => {
    const b = browser(900);
    holdPage();
    expect(b.page.style.minHeight).toBe("");
    expect(b.heard.size).toBe(0);
  });

  it("what shuts above the tile touched takes the scroll with it", () => {
    const src = readFileSync(new URL("./growing.ts", import.meta.url), "utf8");
    expect(src).toMatch(/if \(kept\) keepStill\(kept, el\);/);
    expect(src).toMatch(/shutIt\(t\)/);
  });

  it("every way a grown part shuts, and a box, holds it first", () => {
    const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
    expect(src("./growing.ts")).toMatch(/holdPage\(\);[^]*play\(el, true\)/);
    expect(src("./leave.ts")).toMatch(/holdSoon\(\);\s*setState/);
    expect(src("./inside-late.ts")).toMatch(/if \(inside\) inside\.holdPage\(\);/);
  });
});
