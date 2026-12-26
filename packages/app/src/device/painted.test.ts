/**
 * Oggi drawn ahead (`painted.ts`, W-237): the file says only what was whole and of this build,
 * a write leaves it empty at once, and a stretch of minutes shows nothing another minute of it
 * would not.
 */
import { describe, expect, it } from "vitest";
import type { FileHandle } from "./answers";
import {
  AHEAD,
  guard,
  looksText,
  PaintedFile,
  Painter,
  setDraw,
  steady,
  stretches,
  treeOf,
} from "./painted";

class Disk implements FileHandle {
  bytes = new Uint8Array(0);
  /** Stops the disk after this many more calls that change it: a kill there. */
  left = Infinity;
  private go = () => (this.left -= 1) >= 0;
  getSize = () => this.bytes.length;
  read(to: Uint8Array, { at }: { at: number }) {
    const part = this.bytes.subarray(at, at + to.length);
    to.set(part);
    return part.length;
  }
  write(from: Uint8Array, { at }: { at: number }) {
    if (!this.go()) return 0;
    if (at + from.length > this.bytes.length) this.grow(at + from.length);
    this.bytes.set(from, at);
    return from.length;
  }
  private grow(size: number) {
    const next = new Uint8Array(size);
    next.set(this.bytes.subarray(0, size));
    this.bytes = next;
  }
  truncate(size: number) {
    if (this.go()) this.grow(size);
  }
  flush() {}
  close() {}
}
const parts = [
  { from: 0, to: 9, html: "<main>così</main>" },
  { from: 10, to: 20, html: "<main>poi</main>" },
];
/** The part of a minute, as the service worker reads it. */
const at = (disk: Disk, ms: number): string | null => {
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
    const disk = new Disk();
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
    for (let n = 0; n < 9; n += 1) {
      const disk = new Disk();
      const file = new PaintedFile(disk, "a");
      file.write({ looks: "[]", ahead: 0 }, before);
      disk.left = n;
      file.write({ looks: "[]", ahead: 0 }, parts);
      expect([null, before[0]!.html, parts[0]!.html]).toContain(at(disk, 3));
      if (n > 0) expect(at(disk, 3)).not.toBe(before[0]!.html);
    }
    const disk = new Disk();
    const file = new PaintedFile(disk, "a");
    file.write({ looks: "[]", ahead: 0 }, before);
    file.drop();
    expect(at(disk, 3)).toBeNull();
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
        const strip = (h: string) => treeOf(h.replace(/ data-(late|grow="[^"]*")/g, ""));
        expect(strip(s.html)).toBe(strip(day(ms)));
        // what is seen: what is not marked says the same
        const seen = s.html.replace(/<(\w+) data-late[^>]*>[^<]*/g, "");
        for (const [, text] of seen.matchAll(/>([^<]+)</g))
          expect(day(ms)).toContain(text);
      }
    expect(got[0]!.html).toContain('<b data-late class="t">');
    expect(got[0]!.html).toContain("<i data-late");
    expect(got[0]!.html).toContain("<u data-late>");
    expect(got[0]!.html).toMatch(/<span data-grow="36000000 150,[^"]*" class="bar"/);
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

describe("the painter", () => {
  const made = () => {
    const disk = new Disk();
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
  /** Whether the drawing stays, in a page with these globals. */
  const shown = (globals: Record<string, unknown>) => {
    const script = /<script>(.*)<\/script>/.exec(guard(0, Infinity, "[]"))![1]!;
    const place = { hidden: false, addEventListener: () => {} };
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
      window: {},
      ...globals,
    };
    new Function(...Object.keys(all), script)(...Object.values(all));
    return !place.hidden;
  };

  it("draws in Chrome and in the phone's app, not in Chrome's installed window (W-237 (6))", () => {
    expect(shown({})).toBe(true);
    expect(shown({ window: { Capacitor: {} } })).toBe(true);
    expect(shown({ matchMedia: () => ({ matches: true }) })).toBe(false);
  });
});
