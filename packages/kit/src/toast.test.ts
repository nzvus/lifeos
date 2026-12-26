import { describe, expect, it } from "vitest";
import { liftOver } from "./keep-off";
import { TOAST_MS, TOAST_START, toastReducer } from "./toast";

describe("Toast (PAT-74, PAT-21)", () => {
  it("shows one at a time: a new one replaces the last, for 5 s", () => {
    expect(TOAST_MS).toBe(5000);
    let s = toastReducer(TOAST_START, {
      type: "show",
      n: 1,
      text: "Salvato",
      undoable: true,
    });
    s = toastReducer(s, { type: "show", n: 2, text: "Archiviato", undoable: true });
    expect(s.current).toEqual({ n: 2, text: "Archiviato", undoable: true });
  });

  it("the old toast's timer never closes the new one", () => {
    let s = toastReducer(TOAST_START, { type: "show", n: 1, text: "a", undoable: false });
    s = toastReducer(s, { type: "show", n: 2, text: "b", undoable: false });
    s = toastReducer(s, { type: "expire", n: 1 });
    expect(s.current?.text).toBe("b");
    expect(toastReducer(s, { type: "expire", n: 2 }).current).toBeNull();
  });

  it("«Annulla» closes it once; a second tap changes nothing", () => {
    let s = toastReducer(TOAST_START, { type: "show", n: 3, text: "x", undoable: true });
    s = toastReducer(s, { type: "undo", n: 3 });
    expect(s.current).toBeNull();
    expect(toastReducer(s, { type: "undo", n: 3 })).toBe(s);
  });
});

describe("a toast covers no bar to pull (W-266, PAT-74)", () => {
  const toast = { top: 500, bottom: 550 };
  const up = (...pieces: [number, number][]) =>
    liftOver(
      toast,
      pieces.map(([top, bottom]) => ({ top, bottom })),
      8,
    );
  it("stays in its place while none stands there, one put away (0 high) too", () => {
    expect([up(), up([400, 500], [550, 600]), up([0, 0])]).toEqual([0, 0, 0]);
  });
  it("rises just over the one it would cover, however little", () => {
    expect([up([510, 562]), up([549, 601]), up([449, 501])]).toEqual([48, 9, 109]);
  });
  it("then over the next too, in whatever order; one well above is not in the way", () => {
    expect([up([440, 480], [510, 562]), up([510, 562], [300, 340])]).toEqual([118, 48]);
  });
  it("with no room above it stays: a toast is never off the screen", () => {
    expect(up([40, 562])).toBe(0);
  });
});
