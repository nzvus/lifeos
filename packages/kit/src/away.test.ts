// «A tap elsewhere shuts it» (PAT-13): the tap has its click first, so nothing moves under it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listenAway } from "./away";

describe("away: what an outside tap shuts, shuts after that tap's click", () => {
  const target = (outside: boolean) => Object.assign(new Event("x"), { outside });
  let page: EventTarget;
  let shut: number;
  let stop: () => void;
  /** An event of the page, landing outside the piece or in it. */
  const send = (on: string, outside = true) => {
    const e = new Event(on);
    Object.defineProperty(e, "target", { value: target(outside) });
    page.dispatchEvent(e);
  };
  beforeEach(() => {
    vi.useFakeTimers();
    page = new EventTarget();
    vi.stubGlobal("window", page);
    shut = 0;
    stop = listenAway(
      (t) => (t as unknown as { outside: boolean }).outside,
      () => (shut += 1),
    );
  });
  afterEach(() => {
    stop();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("a tap: open while the finger is down, as it lifts and at its click; shut once after it", () => {
    for (const on of ["pointerdown", "pointerup", "click"]) {
      send(on);
      expect([on, shut]).toEqual([on, 0]);
    }
    vi.runAllTimers();
    expect(shut).toBe(1);
  });

  it("a press with no click (a hold, a slide, a scroll) shuts it too, once lifted or taken", () => {
    send("pointerdown");
    vi.advanceTimersByTime(5000);
    expect(shut).toBe(0);
    send("pointerup");
    vi.runAllTimers();
    expect(shut).toBe(1);
    send("pointerdown");
    send("pointercancel");
    vi.runAllTimers();
    expect(shut).toBe(2);
  });

  it("a tap inside, or a click with no press (a keyboard's), shuts nothing", () => {
    for (const on of ["pointerdown", "pointerup", "click"]) send(on, false);
    send("click");
    vi.runAllTimers();
    expect(shut).toBe(0);
  });

  it("a piece that click shut already is not shut again", () => {
    send("pointerdown");
    send("click");
    stop();
    vi.runAllTimers();
    expect(shut).toBe(0);
  });
});
