import { describe, expect, it, vi } from "vitest";
import { stored } from "./saving";
import { WORDS } from "./words";

describe("a save not stored is said (the audit of 24 Dec)", () => {
  it("false, a refusal in words and a throw say why; any other answer is done", async () => {
    const no = vi.fn();
    const ask = (answer: unknown) => stored(async () => answer, no);
    for (const bad of [false, "Troppo", { refused: "Via" }])
      expect(await ask(bad)).toBe(false);
    expect(await stored(() => Promise.reject(new TypeError("offline")), no)).toBe(false);
    const { failed, unanswered } = WORDS.form;
    expect(no.mock.calls.flat()).toEqual([failed, "Troppo", "Via", unanswered]);
    for (const yes of [true, null, undefined, { undo: null }])
      expect(await ask(yes)).toBe(true);
    expect(no).toHaveBeenCalledTimes(4);
  });

  it("the server opening another page is no failure: Next takes it", async () => {
    const no = vi.fn();
    const go = Object.assign(new Error(), { digest: "NEXT_REDIRECT;push;/oggi;307;" });
    await expect(stored(() => Promise.reject(go), no)).rejects.toBe(go);
    expect(no).not.toHaveBeenCalled();
  });
});
