// The keyboard's twins of the gestures (W-258 step 7, PAT-13): which key runs which of a line's
// functions. F2, Ctrl+Z and the focus are tried in a browser (`e2e/gestures.spec.ts`).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { keepUndo, lineKeys, undoLast } from "./keys";
import { WORDS } from "./words";

const off = vi.fn();
const up = vi.fn();
const down = vi.fn();
const press = (
  key: string,
  o: { alt?: boolean; ctrl?: boolean; repeat?: boolean; field?: boolean } = {},
  keys: Parameters<typeof lineKeys>[0] = { off, up, down },
) => {
  const e = {
    key,
    altKey: !!o.alt,
    ctrlKey: !!o.ctrl,
    metaKey: false,
    shiftKey: false,
    repeat: !!o.repeat,
    defaultPrevented: false,
    target: { closest: () => (o.field ? {} : null) },
    currentTarget: {},
    preventDefault: vi.fn(),
  };
  lineKeys(keys)(e as unknown as Parameters<ReturnType<typeof lineKeys>>[0]);
  return e.preventDefault.mock.calls.length > 0;
};

describe("a line's keys (W-258, PAT-13)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("requestAnimationFrame", () => 0);
  });

  it("Del takes it off, once a press; Alt ↑ ↓ moves it, as long as it is held", () => {
    expect(press("Delete")).toBe(true);
    press("Delete", { repeat: true });
    expect(off).toHaveBeenCalledTimes(1);
    press("ArrowUp", { alt: true });
    press("ArrowDown", { alt: true, repeat: true });
    expect([up.mock.calls.length, down.mock.calls.length]).toEqual([1, 1]);
  });

  it("never in a field, never with another key held, never Backspace", () => {
    for (const o of [{ field: true }, { ctrl: true }, { alt: true }])
      expect(press("Delete", o)).toBe(false);
    expect(press("ArrowUp", { alt: true, field: true })).toBe(false);
    expect(press("ArrowUp")).toBe(false);
    expect(press("Backspace")).toBe(false);
    expect([off, up, down].every((f) => f.mock.calls.length === 0)).toBe(true);
  });

  it("where the action is not there the key is left alone", () => {
    expect(press("ArrowUp", { alt: true }, { off })).toBe(false);
    expect(press("Delete", {}, { up })).toBe(false);
  });
});

describe("the page's undos (W-258, PAT-21)", () => {
  it("the newest first, each once, by its toast or by the key", () => {
    const ran: string[] = [];
    keepUndo(() => ran.push("a"));
    const b = keepUndo(() => ran.push("b"));
    b?.();
    b?.();
    expect([undoLast(), undoLast()]).toEqual([true, false]);
    expect(ran).toEqual(["b", "a"]);
  });

  it("one lost on the way is told and stays; sent, it is not sent twice (undo-3)", async () => {
    keepUndo(undefined);
    const run = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const undone = vi.fn();
    const undo = keepUndo(run, undone);
    const sent = undo?.();
    expect(undoLast()).toBe(false);
    await sent;
    expect(undone.mock.calls).toEqual([[WORDS.form.unanswered, undo]]);
    await undo?.();
    await undo?.();
    expect([run.mock.calls.length, undone.mock.calls.length]).toEqual([2, 1]);
    expect(undoLast()).toBe(false);
  });

  it("one refused, in each way a save says no, is told and spent (undo-3)", async () => {
    for (const [no, why] of [
      [false, WORDS.undone],
      ["Non c'è più", "Non c'è più"],
      [{ refused: "Non c'è più" }, "Non c'è più"],
    ] as const) {
      const undone = vi.fn();
      await keepUndo(() => no, undone)?.();
      expect(undone.mock.calls).toEqual([[why, undefined]]);
      expect(undoLast()).toBe(false);
    }
  });

  it("an act with no undo leaves nothing: the key never undoes the one before it", () => {
    const before = vi.fn();
    keepUndo(before);
    keepUndo(undefined);
    expect(undoLast()).toBe(false);
    expect(before).not.toHaveBeenCalled();
  });
});
