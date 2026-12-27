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
import { HOLD_MS, holdHandlers, SIGN_MS } from "./hold";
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
    const web = new URL("../../../shells/web/src/", import.meta.url);
    const own = [src, web]
      .flatMap((dir) =>
        readdirSync(dir, { recursive: true }).map((f) => new URL(String(f), dir)),
      )
      .filter((f) => /\.tsx?$/.test(f.pathname) && !/\.test\./.test(f.pathname))
      .filter((f) => !/\/(hold|press-mark|value-edit)\.tsx?$/.test(f.pathname))
      // a class, or a mark set by hand; «open» a piece may say, since it alone knows (`LiveRun`)
      .filter((f) =>
        /["'`][^"'`]* holding["'`]|data-press(?!="open")|markPress/.test(
          readFileSync(f, "utf8"),
        ),
      )
      .map((f) => f.pathname);
    expect(own).toEqual([]);
  });

  it("the fill is whole when the hold acts", () => {
    const fills = [...css.matchAll(/animation: k-hold ([\d.]+)s/g)];
    expect(fills.map((m) => SIGN_MS + Number(m[1]) * 1000)).toEqual([HOLD_MS]);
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
    vi.advanceTimersByTime(SIGN_MS - 1);
    expect(mark(), "a tap is over by then").toBeNull();
    vi.advanceTimersByTime(1);
    expect(mark()).toBe("down");
    vi.advanceTimersByTime(HOLD_MS - SIGN_MS);
    expect(mark()).toBe("held");
    send("pointerup");
    expect(mark()).toBe("up");
    vi.advanceTimersByTime(200);
    expect(mark()).toBeNull();
  });

  it("a scroll, a tap: gone at once", () => {
    for (const end of [() => send("pointermove", 13), () => send("pointerup")]) {
      const mark = press(() => {});
      vi.advanceTimersByTime(200);
      expect(mark()).toBe("down");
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
