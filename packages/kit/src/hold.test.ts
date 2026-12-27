import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import {
  followPress,
  HOLD_MS,
  LOCK_PX,
  holdActed,
  holdDown,
  holdHandlers,
  holdOf,
  holdPress,
  holdReset,
} from "./hold";
import { dragShift, lockAxis } from "./swipe-axis";

/** The document's capture listeners, as `hold.ts` wires them; an event says what was done to it. */
const on: Record<string, ((e: Event) => void)[]> = {};
const send = (type: string, at: object = {}) => {
  const e = { preventDefault: vi.fn(), stopPropagation: vi.fn(), ...at };
  for (const f of on[type] ?? []) f(e as unknown as Event);
  return {
    stopped: e.stopPropagation.mock.calls.length > 0,
    noDefault: e.preventDefault.mock.calls.length > 0,
  };
};

describe("the one long press (PAT-13; Q-582 (a), W-216)", () => {
  beforeAll(() => {
    vi.stubGlobal("document", {
      addEventListener: (t: string, f: (e: Event) => void) => (on[t] ??= []).push(f),
      removeEventListener: (t: string, f: (e: Event) => void) => {
        on[t] = (on[t] ?? []).filter((x) => x !== f);
      },
    });
    vi.stubGlobal("navigator", {});
  });
  beforeEach(() => holdReset());

  it("the hold's time is Android's 400 ms, and the tile's fill runs in the same time (Q-584 (a))", () => {
    expect(HOLD_MS).toBe(400);
    const css = readFileSync(new URL("../styles/kit.css", import.meta.url), "utf8");
    const fills = [...css.matchAll(/animation: k-hold ([\d.]+)s/g)].map(
      (m) => Number(m[1]) * 1000,
    );
    expect(fills.length).toBeGreaterThan(0);
    expect(new Set(fills)).toEqual(new Set([HOLD_MS]));
  });

  it("a finger down: the phone's own long press is silenced, before and after ours (one clock)", () => {
    holdPress({ pointerType: "touch" });
    expect(send("contextmenu")).toEqual({ stopped: true, noDefault: true });
    holdActed();
    // his S22: its contextmenu comes about 100 ms after our clock, on a piece drawn anew
    expect(send("contextmenu")).toEqual({ stopped: true, noDefault: true });
  });

  it("a mouse's right click and the menu key still reach the piece", () => {
    holdPress({ pointerType: "mouse" });
    expect(send("contextmenu").stopped).toBe(false);
  });

  it("after a hold the lift does nothing: no click, no focus taken by its mouse-down", () => {
    holdPress({ pointerType: "touch" });
    expect(send("click").stopped).toBe(false);
    holdActed();
    expect(send("mousedown").noDefault).toBe(true);
    expect(send("click")).toEqual({ stopped: true, noDefault: true });
    // and again: a second click of the same lift is no tap either
    expect(send("click").stopped).toBe(true);
  });

  it("a field the hold opened keeps a focus taken while the finger is down, until the lift", () => {
    holdPress({ pointerType: "touch" });
    expect(holdDown()).toBe(false);
    holdActed();
    expect(holdDown()).toBe(true);
    send("contextmenu");
    expect(holdDown()).toBe(true);
    send("pointerup");
    expect(holdDown()).toBe(false);
  });

  it("each hold has its own number while its finger is down: a field knows the hold that opened it", () => {
    expect(holdOf()).toBe(0);
    holdPress({ pointerType: "touch" });
    holdActed();
    const first = holdOf();
    expect(first).toBeGreaterThan(0);
    send("pointerup");
    expect(holdOf()).toBe(0);
    // another piece held while the first hold's field is still open: not the first's hold
    send("pointerdown");
    holdActed();
    expect(holdOf()).not.toBe(first);
    expect(holdOf()).toBeGreaterThan(0);
  });

  it("the next touch, or a key, is a new press", () => {
    holdPress({ pointerType: "touch" });
    holdActed();
    send("pointerdown");
    expect(send("click").stopped).toBe(false);
    expect(send("mousedown").noDefault).toBe(false);
    expect(send("contextmenu").stopped).toBe(false);
    holdActed();
    send("keydown");
    expect(send("click").stopped).toBe(false);
  });

  describe("one press, followed on the document (W-251, W-258)", () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());
    const at = (x: number, y = 0) => ({ clientX: x, clientY: y });
    const press = { button: 0, pointerType: "mouse", ...at(0) };

    it("a drift within 8 px holds, whatever is under the mouse by then; past it, no", () => {
      const act = vi.fn();
      followPress(at(0), act);
      send("pointermove", at(7));
      vi.advanceTimersByTime(HOLD_MS);
      expect(act).toHaveBeenCalledTimes(1);
      followPress(at(0), act);
      send("pointermove", at(9));
      vi.advanceTimersByTime(HOLD_MS);
      followPress(at(0), act);
      send("pointerup");
      vi.advanceTimersByTime(HOLD_MS);
      expect(act).toHaveBeenCalledTimes(1);
      // nothing left listening
      expect(on["pointermove"]).toEqual([]);
    });

    it("a finger's hold is kept over 12 px, and no drift is both a hold and a swipe (W-216)", () => {
      for (let x = 0; x <= 40; x++) {
        const act = vi.fn();
        followPress({ ...at(0), pointerType: "touch" }, act);
        send("pointermove", at(x));
        vi.advanceTimersByTime(HOLD_MS);
        expect([x, act.mock.calls.length, lockAxis(x, 0)]).toEqual(
          x <= LOCK_PX ? [x, 1, null] : [x, 0, "h"],
        );
      }
    });

    it("a finger that drifted too far and stayed does nothing, nor its tap's job (W-216)", () => {
      const [act, over] = [vi.fn(), vi.fn()];
      const drift = (ms: number) => {
        send("pointerdown");
        holdPress({ pointerType: "touch" });
        followPress({ ...at(0), pointerType: "touch" }, act, over);
        send("pointermove", at(20));
        send("pointermove", at(2)); // back where it was: still no hold
        vi.advanceTimersByTime(ms);
        send("pointerup");
        return send("click").stopped;
      };
      expect(drift(HOLD_MS)).toBe(true);
      expect(over).toHaveBeenCalledTimes(1);
      // a quick one is as before: the piece's own business
      expect(drift(HOLD_MS - 1)).toBe(false);
      expect(act).not.toHaveBeenCalled();
      expect(on["pointermove"]).toEqual([]);
    });

    it("a finger whose hold has acted slides no row, until it lifts (W-216)", () => {
      const drag = { x: 100, y: 100, axis: null };
      const row = { setPointerCapture: () => {} } as unknown as Element;
      const e = { clientX: 20, clientY: 100, pointerId: 1, currentTarget: row };
      holdPress({ pointerType: "touch" });
      holdActed();
      expect(dragShift(drag, e)).toBeNull();
      expect(drag).toEqual({ x: 100, y: 100, axis: null });
      send("pointerup");
      expect(dragShift(drag, e)).toBe(-80);
    });

    it("a right click acts at once, its button held never a second time", () => {
      const act = vi.fn();
      const { onPointerDown, onContextMenu } = holdHandlers(act, { current: null });
      onPointerDown!({ ...press, button: 2 });
      onContextMenu!({ preventDefault: () => {} });
      vi.advanceTimersByTime(HOLD_MS);
      expect(act).toHaveBeenCalledTimes(1);
    });

    it("a hold with nothing to change is not its tap either", () => {
      const { onPointerDown, onContextMenu } = holdHandlers(null, { current: null });
      expect(onContextMenu).toBeUndefined();
      onPointerDown!(press);
      vi.advanceTimersByTime(HOLD_MS - 1);
      expect(send("click").stopped).toBe(false);
      vi.advanceTimersByTime(1);
      expect(send("click").stopped).toBe(true);
    });
  });
});
