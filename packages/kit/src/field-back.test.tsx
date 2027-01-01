// «Back» inside the app takes a field off the page and says no blur: what was typed is saved.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));

import { useFieldSave } from "./field-save";
import { draw, leave, page } from "./test-react";

beforeEach(() => {
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", page);
});
afterEach(() => {
  leave();
  vi.unstubAllGlobals();
});

describe("a value typed in place, «back» pressed (PAT-13)", () => {
  const field = (save: (n: number) => void) =>
    draw(() =>
      useFieldSave<number>({
        value: 80,
        opened: "80",
        parse: (raw) => ({ ok: Number(raw) }),
        save,
        refuse: () => {},
        close: () => {},
      }),
    );
  const typed = (save: (n: number) => void) =>
    field(save).onInput({ currentTarget: { value: "120" } } as never);

  it("saved, once: the page takes the field off with no blur", () => {
    const save = vi.fn();
    typed(save);
    page.location.href = "/cibo";
    leave();
    page.location.href = "/oggi";
    expect(save.mock.calls).toEqual([[120, "120"]]);
  });

  it("only the field taken off, by a bin: still not saved", () => {
    const save = vi.fn();
    typed(save);
    leave();
    expect(save).not.toHaveBeenCalled();
  });
});
