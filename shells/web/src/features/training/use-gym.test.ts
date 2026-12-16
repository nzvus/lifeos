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
  it("hidden: never at the instant, the silent sound is gone (Q-554 (a), his 16 Dec)", () => {
    expect(restCue({ elapsed: 61, seconds: 60, visible: false })).toBe("later");
  });
  it("found over by a reload, in view: nothing", () => {
    expect(restCue({ elapsed: 95, seconds: 60, visible: true })).toBe("none");
  });
});
