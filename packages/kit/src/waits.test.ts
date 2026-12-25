import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waits } from "./waits";

/** What the page hears, by event; `tell` sends one. */
const heard = new Map<string, Set<() => void>>();
const page = {
  addEventListener: (t: string, f: () => void) =>
    void heard.set(t, (heard.get(t) ?? new Set()).add(f)),
  removeEventListener: (t: string, f: () => void) => void heard.get(t)?.delete(f),
  visibilityState: "visible",
};
const tell = (t: string) => [...(heard.get(t) ?? [])].forEach((f) => f());
const ears = () => [...heard.values()].reduce((n, s) => n + s.size, 0);

describe("a change that waits is saved once, however it is left (PAT-13)", () => {
  const saved: string[] = [];
  const of = (ms?: number) => waits<number>((n, id) => void saved.push(id + ":" + n), ms);
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", page);
    vi.stubGlobal("document", page);
    page.visibilityState = "visible";
    saved.length = 0;
    heard.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("a pause saves the newest of each key, once", () => {
    const w = of(700);
    w.keep(300, "a");
    vi.advanceTimersByTime(600);
    w.keep(350, "a");
    w.keep(500, "b");
    vi.advanceTimersByTime(600);
    expect(saved).toEqual([]);
    vi.advanceTimersByTime(700);
    expect(saved).toEqual(["a:350", "b:500"]);
  });

  it.each(["beforeunload", "pagehide"])("the page left (%s) saves at once", (how) => {
    const w = of(700);
    w.keep(300, "a");
    tell(how);
    tell("pagehide");
    vi.runAllTimers();
    expect(saved).toEqual(["a:300"]);
  });

  it("the app put in the background saves; seen again, nothing", () => {
    const w = of();
    w.keep(1.5);
    tell("visibilitychange");
    expect(saved).toEqual([]);
    page.visibilityState = "hidden";
    tell("visibilitychange");
    expect(saved).toEqual([":1.5"]);
  });

  it("flushed for one key the other still waits; dropped, nothing is saved", () => {
    const w = of(700);
    w.keep(300, "a");
    w.keep(500, "b");
    w.flush("a");
    expect(saved).toEqual(["a:300"]);
    expect([w.has("a"), w.has("b"), w.has()]).toEqual([false, true, true]);
    w.drop();
    w.flush();
    vi.runAllTimers();
    expect(saved).toEqual(["a:300"]);
  });

  it("listens to the page only while something waits", () => {
    const w = of(700);
    expect(ears()).toBe(0);
    w.keep(300, "a");
    w.keep(300, "b");
    expect(ears()).toBe(3);
    w.flush();
    expect(ears()).toBe(0);
  });
});
