// A part of the page's script that comes after the drawing (W-237): when it is asked for, and what
// is seen with no network. Drawn by the kit's
// small React.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../packages/kit/src/test-react")).react,
}));
const net = vi.hoisted(() => ({ down: false }));

import { draw, leave, page } from "../../../../packages/kit/src/test-react";
import { useLater } from "./later";

const settled = () => new Promise((r) => setTimeout(r));
let idle: (() => void)[] = [];
beforeEach(() => {
  idle = [];
  net.down = false;
  vi.stubGlobal(
    "window",
    Object.assign(page, { requestIdleCallback: (run: () => void) => idle.push(run) }),
  );
});
afterEach(() => {
  leave();
  vi.unstubAllGlobals();
});
const online = () => page.dispatchEvent(new Event("online"));
const isIdle = () => idle.splice(0).forEach((run) => run());

describe("useLater", () => {
  const part = () => "part";
  const load = vi.fn(async () => {
    if (net.down) throw new TypeError("Failed to fetch");
    return part;
  });
  beforeEach(() => void load.mockClear());
  const see = (o?: { wanted?: boolean; now?: boolean }) => draw(() => useLater(load, o));

  it("asks once the page is idle, once", async () => {
    expect([see(), load.mock.calls.length]).toEqual([null, 0]);
    isIdle();
    await settled();
    expect(see()).toBe(part);
    online();
    see();
    isIdle();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("asks at once when a tap wants it, never when nothing does", async () => {
    see({ wanted: false });
    isIdle();
    expect(load).not.toHaveBeenCalled();
    see({ now: true });
    await settled();
    expect(see({ now: true })).toBe(part);
  });

  it("no network: said to its caller, asked again when it is back and at the next tap", async () => {
    net.down = true;
    see();
    isIdle();
    await settled();
    expect(see()).toBeUndefined();
    // never in a loop
    isIdle();
    expect(load).toHaveBeenCalledTimes(1);
    see({ now: true });
    await settled();
    expect([see({ now: true }), load.mock.calls.length]).toEqual([undefined, 2]);
    net.down = false;
    online();
    await settled();
    expect(see({ now: true })).toBe(part);
  });

  it("a page left hears nothing more", () => {
    see();
    leave();
    online();
    expect(load).not.toHaveBeenCalled();
  });
});
