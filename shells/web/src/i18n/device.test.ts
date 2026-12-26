/** The device's words name who keeps the store: Chrome, or the phone's app (W-237 (6)). */
import { afterEach, expect, it, vi } from "vitest";
import { device } from "./device";

afterEach(() => vi.unstubAllGlobals());

const said = () =>
  [1, 2]
    .flatMap((n) => [device.unsent.lost(n), device.left.waits(n), device.left.lost(n)])
    .join(" ");

it("in a browser, and in an app older than the switch, they say Chrome", () => {
  expect(said().match(/Chrome/g)).toHaveLength(6);
  vi.stubGlobal("Capacitor", { Plugins: { Band: {} } });
  expect(said().match(/Chrome/g)).toHaveLength(6);
});

it("in the phone's app they never do", () => {
  vi.stubGlobal("Capacitor", { Plugins: { Ring: {} } });
  expect(said()).not.toContain("Chrome");
  expect(device.left.waits(2)).toBe(
    "2 modifiche partono quando riapri lifeos con la rete.",
  );
});
