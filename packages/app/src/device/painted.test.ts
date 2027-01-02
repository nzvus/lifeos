/**
 * Oggi drawn ahead (`painted.ts`, W-237): the file says only what was whole and of this build,
 * a write leaves it empty at once, and a stretch of minutes shows nothing another minute of it
 * would not.
 */
import { describe, expect, it } from "vitest";
import {
  AHEAD,
  GROWN,
  guard,
  looksText,
  PaintedFile,
  Painter,
  setDraw,
  steady,
  stretches,
  treeOf,
} from "./painted";
import { MemoryFile } from "./test-file";

const parts = [
  { from: 0, to: 9, html: "<main>così</main>" },
  { from: 10, to: 20, html: "<main>poi</main>" },
];
/** The part of a minute, as the service worker reads it. */
const at = (disk: MemoryFile, ms: number): string | null => {
  const [length, check] = new Uint32Array(disk.bytes.slice(0, 8).buffer);
  if (!length || check !== ~length >>> 0) return null;
  const text = (from: number, size: number) =>
    new TextDecoder().decode(disk.bytes.slice(from, from + size));
  const index = JSON.parse(text(8, length)) as {
    parts: { from: number; to: number; at: number; size: number }[];
  };
  const p = index.parts.find((x) => x.from <= ms && ms <= x.to);
  return p ? text(8 + length + p.at, p.size) : null;
};

describe("the file", () => {
  it("gives each minute its own drawing, to a worker of the same build alone", () => {
    const disk = new MemoryFile();
    new PaintedFile(disk, "a").write({ looks: "[]", ahead: 0 }, parts);
    expect([at(disk, 3), at(disk, 15), at(disk, 21)]).toEqual([
      parts[0]!.html,
      parts[1]!.html,
      null,
    ]);
    expect(new PaintedFile(disk, "a").read()?.parts).toHaveLength(2);
    expect(new PaintedFile(disk, "b").read()).toBeNull();
    expect(at(disk, 3)).toBeNull();
  });

  it("killed at any step of a write or of an emptying, it is whole or says nothing", () => {
    const before = parts.map((p) => ({ ...p, html: "<i>old " + p.from + "</i>" }));
    let steps: (string | null)[] = [];
    const disk = new MemoryFile(
      undefined,
      (b) => void steps.push(at(new MemoryFile(b), 3)),
    );
    const file = new PaintedFile(disk, "a");
    file.write({ looks: "[]", ahead: 0 }, before);
    expect(steps.at(-1)).toBe(before[0]!.html);
    steps = [];
    file.write({ looks: "[]", ahead: 0 }, parts);
    // empty from the first step, the new one whole at the last
    expect(steps.pop()).toBe(parts[0]!.html);
    expect(steps.length).toBeGreaterThan(5);
    expect(steps.filter((x) => x !== null)).toEqual([]);
    file.drop();
    expect(steps.at(-1)).toBeNull();
    expect(steps.filter((x) => x !== null)).toEqual([]);
  });
});

describe("a stretch of minutes", () => {
  const MIN = 60_000;
  /** A day: the time now, a number that goes down and up, a row from 10:37, a height that grows. */
  const day = (ms: number) => {
    const m = ms / MIN;
    return (
      `<main class="p"><b class="t">${m}</b><p>fermo<!-- --> qui</p><br/>` +
      `<i style="left:${m / 14}%"></i><span class="bar" style="height:${m / 4}px"></span>` +
      (m >= 637 ? `<p class="row">riga</p>` : "") +
      `<u>${Math.abs(700 - m)}</u></main>`
    );
  };

  it("shows nothing that another of its minutes would not, and leaves out the change's own", async () => {
    let looks = 0;
    const got = (await stretches(600 * MIN, 780 * MIN, async (ms) => {
      looks += 1;
      return day(ms);
    }))!;
    expect(got.map((s) => [s.from / MIN, s.to / MIN])).toEqual([
      [600, 634],
      [638, 780],
    ]);
    expect(looks).toBeLessThan(12);
    for (const s of got)
      for (let ms = s.from; ms <= s.to; ms += MIN) {
        const strip = (h: string) =>
          treeOf(h.replace(/ data-(late|minutes="[^"]*")/g, ""));
        expect(strip(s.html)).toBe(strip(day(ms)));
        // what is seen: what is not marked says the same
        const seen = s.html.replace(/<(\w+) data-late[^>]*>[^<]*/g, "");
        for (const [, text] of seen.matchAll(/>([^<]+)</g))
          expect(day(ms)).toContain(text);
      }
    expect(got[0]!.html).toContain('<b data-late class="t">');
    expect(got[0]!.html).toContain("<i data-late");
    expect(got[0]!.html).toContain("<u data-late>");
    expect(got[0]!.html).toMatch(/<span data-minutes="36000000 150,[^"]*" class="bar"/);
    expect(got[0]!.html).toContain("<p>fermo<!-- --> qui</p>");
  });

  it("a number that comes back to what it was, seen in the middle, is not shown", () => {
    // its unit goes with it: the number's width moves it
    const all = (more: string) =>
      steady(
        [1, 2, 1].map((n, k) => ({ ms: k, html: `<p>${more}<b>${n}</b> kcal</p>` })),
      );
    expect(all("")).toBe("<p data-late><b>1</b> kcal</p>");
    const long = "<i>x</i>".repeat(9);
    expect(all(long)).toBe(`<p>${long}<b data-late>1</b> kcal</p>`);
  });
});

describe("the heights set in the page", () => {
  /** The heights after the script ran at this minute, by each tag's id. */
  const heights = (html: string, now: number) => {
    const all = [...html.matchAll(/<\w+([^>]*)>/g)].map(([, tag]) => {
      const attrs = new Map(
        [...tag!.matchAll(/ ([\w-]+)="([^"]*)"/g)].map((m) => [m[1]!, m[2]!]),
      );
      const dataset = Object.fromEntries(
        [...attrs].map(([k, v]) => [k.replace(/^data-/, ""), v]),
      );
      return { attrs, dataset, style: {} as { height?: string } };
    });
    const place = {
      querySelectorAll: (q: string) => all.filter((e) => e.attrs.has(q.slice(1, -1))),
    };
    const script = /<script>(.*)<\/script>/.exec(GROWN)![1]!;
    new Function("document", "Date", script)(
      { currentScript: { parentNode: place } },
      { now: () => now },
    );
    return Object.fromEntries(
      all.flatMap((e) => (e.style.height ? [[e.attrs.get("id"), e.style.height]] : [])),
    );
  };

  it("each grows with the minute, beside the kit's own tiles that grow at a tap", () => {
    // `tile()` of the kit's `useGrown`: a tile's name, before and after a bar
    const day = (tall: number) =>
      `<button data-grow="score">97</button><i id="a" style="height:${tall}px"></i>` +
      `<button data-grow="0">1</button><i id="b" style="height:${tall * 2}px"></i>`;
    const html = steady([
      { ms: 0, html: day(10) },
      { ms: 100, html: day(20) },
    ]);
    expect(heights(html, 50)).toEqual({ a: "15px", b: "30px" });
  });
});

describe("the painter", () => {
  const made = () => {
    const disk = new MemoryFile();
    const file = new PaintedFile(disk, "a");
    let reads = 0;
    let onRead = () => {};
    const painter = new Painter({
      file,
      ahead: () => 0,
      read: async (now) => ((reads += 1), onRead(), { now: now.getTime() }),
    });
    setDraw(
      async () => (d) => `<p>${Math.floor((d as { now: number }).now / 3.6e6)}</p>`,
    );
    return {
      disk,
      file,
      painter,
      reads: () => reads,
      on: (f: () => void) => (onRead = f),
    };
  };

  it("draws the hours to come once; the same again costs nothing; other levels draw anew", async () => {
    const it = made();
    await it.painter.paint();
    expect(it.reads()).toBe(0);
    it.painter.look({});
    await it.painter.paint();
    const once = it.reads();
    expect(once).toBeGreaterThan(20);
    expect(it.file.held()!.parts.at(-1)!.to - Date.now()).toBeGreaterThan(
      AHEAD - 120_000,
    );
    await it.painter.paint();
    expect(it.reads()).toBe(once);
    it.painter.look({ "lifeos.level.x": "2" });
    await it.painter.paint();
    expect(it.file.held()!.looks).toBe(looksText({ "lifeos.level.x": "2" }));
  });

  it("a write in the middle: nothing drawn before it is kept", async () => {
    const it = made();
    it.painter.look({});
    let n = 0;
    it.on(() => (n += 1) === 5 && it.painter.drop());
    await it.painter.paint();
    expect(it.file.held()).toBeNull();
    expect(at(it.disk, Date.now())).toBeNull();
  });
});

describe("the guard in the page", () => {
  const glass = {
    early: true,
    closest: () => glass,
    getAttribute: () => "glass",
    matches: () => false,
  };
  /** Whether the drawing stays, in a page with these globals. */
  const shown = (globals: Record<string, unknown>) => {
    const script = /<script>(.*)<\/script>/.exec(guard(0, Infinity, "[]"))![1]!;
    const place = {
      hidden: false,
      addEventListener: () => {},
      contains: (e: { early: boolean }) => e.early,
      querySelectorAll: () => [glass],
    };
    const page = { currentScript: { parentNode: place } };
    const kept = {
      length: 0,
      getItem: (k: string) => (k === "lifeos.locale" ? "oggi" : null),
    };
    const all: Record<string, unknown> = {
      document: page,
      localStorage: kept,
      navigator: { onLine: false },
      matchMedia: () => ({ matches: false }),
      window: { addEventListener: () => {} },
      ...globals,
    };
    new Function(...Object.keys(all), script)(...Object.values(all));
    return !place.hidden;
  };

  it("draws in Chrome and in the phone's app, not in Chrome's installed window (W-237 (6))", () => {
    expect(shown({})).toBe(true);
    expect(shown({ window: { Capacitor: {}, addEventListener: () => {} } })).toBe(true);
    expect(shown({ matchMedia: () => ({ matches: true }) })).toBe(false);
  });

  it("notes a tap at the window, before React's own listener on the document may stop it", () => {
    let tap = (_: unknown) => {};
    const window = {
      lifeosTaps: [] as unknown[],
      addEventListener: (on: string, f: typeof tap, first: boolean) => {
        if (on === "click" && first) tap = f;
      },
    };
    const kept: string[] = [];
    const localStorage = {
      length: 0,
      getItem: (k: string) => (k === "lifeos.locale" ? "oggi" : null),
      setItem: (_: string, v: string) => void kept.push(v),
    };
    expect(shown({ window, localStorage })).toBe(true);
    let stopped = 0;
    const event = (target: unknown) => ({
      target,
      preventDefault: () => {},
      stopPropagation: () => (stopped += 1),
    });
    tap(event(glass));
    expect(window.lifeosTaps).toEqual([
      ["glass", 0, 1, expect.any(Number), true, expect.any(String)],
    ]);
    expect(JSON.parse(kept[0]!)).toEqual(window.lifeosTaps);
    // the live day's, and the rest of the page's: not the drawing's
    tap(event({ ...glass, early: false }));
    expect([window.lifeosTaps.length, kept.length, stopped]).toEqual([1, 1, 1]);
  });
});
