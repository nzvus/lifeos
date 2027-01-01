// What a piece says when its save has no answer: it may be stored, so never «Non è stato salvato»
// (W-279, W-280 (2)). A refusal keeps its own words.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));
// no DOM here: the toast where it is said
vi.mock("./ToastSlot", () => ({
  ToastSlot: (p: { children: unknown }) => p.children,
  readyToast: () => {},
}));

import { useChosen } from "./chosen";
import { InPlace } from "./InPlace";
import { useNaming } from "./ListHead";
import { useMergeSteps } from "./merge-steps";
import { stored } from "./saving";
import { draw, leave, onPage, page, type El } from "./test-react";
import { VariantPart } from "./TilePart";
import { WORDS } from "./words";

beforeEach(() => {
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", page);
  vi.stubGlobal(
    "FormData",
    class {
      get = () => "Farro";
    },
  );
});
afterEach(() => {
  leave();
  vi.unstubAllGlobals();
});

type Save = () => Promise<string | null>;
type Fn = (...a: unknown[]) => void;
const settled = () => new Promise((r) => setTimeout(r));

/** Each piece that saves by itself: what it says once `save` has answered, or has not. */
const SAYS: [string, (save: Save) => Promise<unknown>][] = [
  [
    "a pick drawn at once",
    async (save) => {
      const now = () => draw(useChosen);
      now().pick("brand", "a", "b", save);
      await settled();
      return now().refused("brand");
    },
  ],
  [
    "a value of a page",
    async (save) => {
      const spec = { key: "name", label: "Nome", type: "text" } as const;
      const on = onPage(() => (
        <InPlace spec={spec} value="Riso" shown="Riso" onSave={save} />
      ));
      const first = on.draw().find((e) => e.type === "button");
      (first!.props["onClick"] as Fn)();
      const form = on.draw().find((e) => e.type === "form");
      (form!.props["ref"] as { current: unknown }).current = {};
      (form!.props["onSubmit"] as Fn)({ preventDefault: () => {} });
      await settled();
      const why = on.draw().find((e) => e.props["error"])?.props["error"];
      on.leave();
      return why;
    },
  ],
  [
    "a name made in place",
    async (save) => {
      const now = () => draw(() => useNaming(save));
      await now().make("Farro");
      return now().error;
    },
  ],
  [
    "«Unisci»",
    async (save) => {
      const steps = { preview: async () => [], onConfirm: save, onClose: () => {} };
      const now = () => draw(() => useMergeSteps<string>(steps));
      await now().pick("b");
      await now().confirm();
      return now().error;
    },
  ],
  [
    "a tile's name",
    async (save) => {
      const held = { at: {}, leave: {}, byHand: {}, swapped: {} };
      const grown = { ...held, shut: () => {}, set: () => {} };
      const v = { key: "a", label: "Riso", onRename: save };
      const on = onPage(() => (
        <VariantPart
          grown={grown as never}
          v={v as never}
          typing
          rename="Nome"
          onSaved={() => {}}
        />
      ));
      const field = () => on.draw().find((e: El) => e.type === "input");
      (field()!.props["onKeyDown"] as Fn)({
        ...{ key: "Enter", currentTarget: { value: "Farro" } },
        ...{ preventDefault: () => {}, stopPropagation: () => {} },
      });
      await settled();
      const why = on.draw().find((e) => "text" in e.props)?.props["text"];
      on.leave();
      return why;
    },
  ],
  [
    "a form or a key",
    async (save) => {
      const no = vi.fn();
      await stored(save, no);
      return no.mock.calls[0]?.[0];
    },
  ],
];

describe.each(SAYS)("%s", (_, says) => {
  it("no answer: nobody knows if it is stored", async () => {
    const lost = () => Promise.reject(new TypeError("Failed to fetch"));
    expect(await says(lost)).toBe(WORDS.form.unanswered);
  });
  it("refused: its own words", async () => {
    expect(await says(async () => "C’è già")).toBe("C’è già");
  });
});
