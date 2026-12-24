// W-262, PAT-13: a thing held or being changed looks the same everywhere — one attribute, one
// block of CSS. A piece that draws its own fails here.
import { readdirSync, readFileSync } from "node:fs";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { HOLD_MS, holdHandlers } from "./hold";
import { tileOf } from "./press-mark";

const src = new URL(".", import.meta.url);
const css = readFileSync(new URL("../styles/kit.css", src), "utf8");
/** Every rule, its selector and its body, no comments. */
const rules = [
  ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
].map((m) => ({ on: m[1]!.trim(), body: m[2]! }));

describe("the drawing is in one place", () => {
  it("no rule draws an edge or a ground for a held or a typed tile but the one block", () => {
    const own = rules.filter(
      (r) =>
        /\.holding|\.k-misin|\.k-missaid|data-under|data-press/.test(r.on) &&
        /box-shadow|outline:|background/.test(r.body) &&
        !/^(:is\()?\[data-press/.test(r.on) &&
        // the field itself: it has none of its own; its selected text; a row's rim taken off
        !/^\.k-misin(,\s*\.k-missaid|::selection)?$/.test(r.on) &&
        !/(box-shadow|outline): none/.test(r.body),
    );
    expect(own.map((r) => r.on)).toEqual([]);
  });

  it("no piece keeps a class of its own for it", () => {
    const own = readdirSync(src)
      .filter((f) => f.endsWith(".tsx") && !f.includes(".test."))
      .filter((f) => /" holding"/.test(readFileSync(new URL(f, src), "utf8")));
    expect(own).toEqual([]);
  });

  it("a tap or a scroll that starts on it lights nothing: 150 ms before the fill", () => {
    const empty = Number(/@keyframes k-hold \{\s*0%,\s*(\d+)%/.exec(css)![1]);
    // the user's taps end by 151 ms (Q-584)
    expect((HOLD_MS * empty) / 100).toBeGreaterThanOrEqual(150);
  });
});

/** As much of an element as a mark needs: its attributes, the tile it stands in. */
class Tile {
  at = new Map<string, string>();
  tile: Tile | null = null;
  name: Tile | null = null;
  setAttribute = (k: string, v: string) => void this.at.set(k, v);
  getAttribute = (k: string) => this.at.get(k) ?? null;
  removeAttribute = (k: string) => void this.at.delete(k);
  closest = () => this.tile;
  querySelector = () => this.name;
}

describe("the four moments", () => {
  const on: Record<string, ((e: Event) => void)[]> = {};
  const send = (type: string, clientX = 0) => {
    for (const f of on[type] ?? []) f({ clientX, clientY: 0 } as unknown as Event);
  };
  beforeAll(() => {
    vi.stubGlobal("Element", Tile);
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("document", {
      addEventListener: (t: string, f: (e: Event) => void) => (on[t] ??= []).push(f),
      removeEventListener: (t: string, f: (e: Event) => void) => {
        on[t] = (on[t] ?? []).filter((x) => x !== f);
      },
    });
  });
  afterAll(() => void vi.unstubAllGlobals());
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** A number pressed in its tile; what the tile's mark says. */
  const press = (act: (() => void) | null, was?: string) => {
    const tile = new Tile();
    if (was) tile.setAttribute("data-press", was);
    const at = Object.assign(new Tile(), { tile });
    holdHandlers(act, { current: null }).onPointerDown!({
      pointerType: "touch",
      clientX: 0,
      clientY: 0,
      currentTarget: at as unknown as EventTarget,
    });
    return () => tile.getAttribute("data-press");
  };

  it("down, held, then gone with the finger", () => {
    const mark = press(() => {});
    expect(mark()).toBe("down");
    vi.advanceTimersByTime(HOLD_MS);
    expect(mark()).toBe("held");
    send("pointerup");
    expect(mark()).toBe("up");
    vi.advanceTimersByTime(200);
    expect(mark()).toBeNull();
  });

  it("a scroll, a tap: gone at once", () => {
    for (const end of [() => send("pointermove", 9), () => send("pointerup")]) {
      const mark = press(() => {});
      end();
      expect(mark()).toBeNull();
    }
  });

  it("nothing to change: nothing lights; what is open stays open", () => {
    const none = press(null);
    const open = press(() => {}, "open");
    for (const ms of [0, HOLD_MS]) {
      vi.advanceTimersByTime(ms);
      expect(none()).toBeNull();
      expect(open()).toBe("open");
    }
  });

  it("the tile seen: a head's name, a value's whole tile, else the piece itself", () => {
    const [head, name, value, tile] = [new Tile(), new Tile(), new Tile(), new Tile()];
    head.name = name;
    value.tile = tile;
    const of = (t: Tile) => tileOf(t as unknown as Element) as unknown;
    expect([of(head), of(value), of(tile)]).toEqual([name, tile, tile]);
  });
});
