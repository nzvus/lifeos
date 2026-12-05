import { describe, expect, it } from "vitest";
import { restCue } from "./use-gym";

describe("the end of a pausa is told once (TR-07; W-34, his 30 Nov)", () => {
  it("at the instant, with the app in view", () => {
    expect(restCue({ elapsed: 60.4, seconds: 60, visible: true })).toBe("now");
  });
  it("ended while hidden, even seconds late: kept, told when the app is back", () => {
    expect(restCue({ elapsed: 60.4, seconds: 60, visible: false })).toBe("later");
    expect(restCue({ elapsed: 95, seconds: 60, visible: false })).toBe("later");
  });
  it("hidden while the sessione's sound keeps the page running: at the instant (Q-388 (a))", () => {
    expect(restCue({ elapsed: 61, seconds: 60, visible: false, alive: true })).toBe(
      "now",
    );
    expect(restCue({ elapsed: 95, seconds: 60, visible: false, alive: true })).toBe(
      "later",
    );
  });
  it("found over by a reload, in view: nothing", () => {
    expect(restCue({ elapsed: 95, seconds: 60, visible: true })).toBe("none");
  });
});
