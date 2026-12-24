import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HeldLost,
  heldStore,
  loadAgain,
  LostHeld,
  NO_HELD,
  useHeld,
  watchHeld,
  type Held,
} from "./held";

const whole: Held<string> = { m: "L1", ms: ["a", "b"], add: { a: "apple", b: "bread" } };

describe("the phone's held lists (ADR-0066, DT-62)", () => {
  it("a list that came whole is kept, and its mark alone gives it back", () => {
    const s = heldStore();
    const first = s.take(whole);
    expect(first).toEqual(["apple", "bread"]);
    expect(s.take({ m: "L1" })).toBe(first);
    expect(s.told()).toBe("L1");
  });

  it("a changed list is rebuilt from the held pieces and the new one", () => {
    const s = heldStore();
    s.take(whole);
    expect(s.take({ m: "L2", ms: ["b", "c"], add: { c: "cocoa" } })).toEqual([
      "bread",
      "cocoa",
    ]);
    expect(s.told()).toBe("L1.L2");
  });

  it("a mark or a piece not held answers null, never a wrong list", () => {
    const s = heldStore();
    expect(s.take({ m: "L9" })).toBeNull();
    expect(s.take({ m: "L3", ms: ["a", "z"], add: { a: "apple" } })).toBeNull();
    expect(s.told()).toBe("");
  });

  it("the oldest lists leave with the pieces only they used; the cookie names the newest", () => {
    const s = heldStore(2, 1);
    s.take(whole);
    s.take({ m: "L2", ms: ["b", "c"], add: { c: "cocoa" } });
    s.take({ m: "L3", ms: ["c"], add: {} });
    expect(s.take({ m: "L1" })).toBeNull();
    // «a» left with L1; «b» stays, L2 still uses it
    expect(s.take({ m: "L4", ms: ["a"] })).toBeNull();
    expect(s.take({ m: "L5", ms: ["b"] })).toEqual(["bread"]);
    expect(s.told()).toBe("L5");
  });

  it("a gym's twenty sets, three new lists each, leave Oggi's lists told", () => {
    const s = heldStore();
    const one = (m: string): Held<string> => ({ m, ms: [m], add: { [m]: m } });
    const today = [
      "things",
      "words",
      "votes",
      "card",
      "water",
      "rows",
      "untimed",
      "voti",
    ];
    for (const m of today) s.take(one(m));
    for (let n = 0; n <= 20; n++)
      for (const place of ["parts", "sessions", "exercises"]) {
        s.take(one(place + n));
        if (n > 0) s.past(place + (n - 1));
      }
    const told = s.told().split(".");
    expect(told).toEqual(expect.arrayContaining(today));
    expect(told).toEqual(
      expect.arrayContaining(["parts20", "sessions20", "exercises20"]),
    );
    expect(told).toHaveLength(16);
  });
});

describe("the cookie of what is held follows the page's memory, on every page (DT-62)", () => {
  afterEach(() => vi.unstubAllGlobals());
  const page = (cookie: string) => {
    const win = new EventTarget();
    const doc = Object.assign(new EventTarget(), { cookie, visibilityState: "visible" });
    vi.stubGlobal("window", win);
    vi.stubGlobal("document", doc);
    vi.stubGlobal("location", { protocol: "https:" });
    return { win, doc };
  };
  const EMPTY = /^held=; .*max-age=0$/;

  it("a page with no list clears it when it leaves, and what a killed page left", () => {
    const { win, doc } = page("held=L1.L2");
    const stop = watchHeld();
    expect(doc.cookie).toMatch(EMPTY);
    doc.cookie = "held=L1.L2";
    win.dispatchEvent(new Event("pagehide"));
    expect(doc.cookie).toMatch(EMPTY);
    stop();
  });
  it("in view again after another tab told its lists: its own", () => {
    const { doc } = page("");
    const stop = watchHeld();
    doc.cookie = "held=OTHER";
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(doc.cookie).toBe("held=OTHER");
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(doc.cookie).toMatch(EMPTY);
    stop();
  });
});

describe("a list the phone no longer has (W-236, DT-62)", () => {
  afterEach(() => vi.unstubAllGlobals());
  const List = ({ of }: { of: Held<string> }) =>
    createElement("p", null, useHeld(of).join(" "));

  it("a piece is never drawn from it: on the phone and on the server it says so instead", () => {
    const draw = () => renderToStaticMarkup(createElement(List, { of: { m: "GONE" } }));
    expect(draw).toThrow(HeldLost);
    vi.stubGlobal("document", { cookie: "" });
    expect(draw).toThrow(HeldLost);
  });
  it("a list that is here, or no list at all, is drawn", () => {
    const draw = (of: Held<string>) => renderToStaticMarkup(createElement(List, { of }));
    expect(draw(whole)).toBe("<p>apple bread</p>");
    expect(draw(NO_HELD)).toBe("<p></p>");
  });
  it("around the page, a lost list shows the wait; any other error is not taken", () => {
    expect(LostHeld.getDerivedStateFromError(new HeldLost())).toEqual({ lost: true });
    const other = new Error("other");
    expect(() => LostHeld.getDerivedStateFromError(other)).toThrow(other);
    const keep = new LostHeld({ wait: "the wait", children: "the page" });
    expect(keep.render()).toBe("the page");
    keep.state = { lost: true };
    const again = keep.render();
    expect(renderToStaticMarkup(createElement("p", null, again))).toBe("<p>the wait</p>");
  });
  it("loads again three times in a row at most, never for ever", () => {
    const kept = new Map<string, string>();
    const box = {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
    };
    const T = 1_000_000;
    expect([0, 1, 2, 3, 4].map((s) => loadAgain(box, T + s * 1000))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
    // later it is another loss
    expect(loadAgain(box, T + 60_000)).toBe(true);
  });
});
