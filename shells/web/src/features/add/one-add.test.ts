// An add whose answer is lost, tapped again, is the same add (audit of 24 Dec: devices-7).
import { afterEach, describe, expect, it, vi } from "vitest";
import { addOnce } from "./one-add";

const lost = () => Promise.reject(new TypeError("Failed to fetch"));

/** Taps `what`, answered or not: the id it was asked with. */
async function tap(what: (string | number)[], answered: boolean) {
  let asked = "";
  const sent = addOnce(what, (id) => {
    asked = id;
    return answered ? Promise.resolve({ id }) : lost();
  });
  if (answered) expect(await sent).toEqual({ id: asked });
  else await expect(sent).rejects.toThrow("Failed to fetch");
  return asked;
}

describe("an add tapped again", () => {
  afterEach(() => vi.useRealTimers());

  it("keeps its id until it is answered, then a tap is a new add", async () => {
    const water = ["water", "2026-12-23", 500];
    const first = await tap(water, false);
    expect(await tap(water, false)).toBe(first);
    expect(await tap(water, true)).toBe(first);
    expect(await tap(water, true)).not.toBe(first);
  });

  it("another thing, amount or day is another add", async () => {
    const first = await tap(["water", "2026-12-23", 500], false);
    expect(await tap(["water", "2026-12-23", 250], true)).not.toBe(first);
    expect(await tap(["water", "2026-12-22", 500], true)).not.toBe(first);
    expect(await tap(["water", "2026-12-23", 500], true)).toBe(first);
  });

  it("two taps at once are two adds, one refused is not kept", async () => {
    const [a, b] = await Promise.all([tap(["x"], true), tap(["x"], true)]);
    expect(a).not.toBe(b);
    const asked: string[] = [];
    const refused = (id: string) => (asked.push(id), Promise.resolve(null));
    await addOnce(["y"], refused);
    await addOnce(["y"], refused);
    expect(new Set(asked).size).toBe(2);
  });

  it("long after, it is a new add", async () => {
    vi.useFakeTimers();
    const first = await tap(["z"], false);
    vi.advanceTimersByTime(6 * 60_000);
    expect(await tap(["z"], true)).not.toBe(first);
  });
});
