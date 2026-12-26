// What is typed in place is saved however it is left (PAT-13: «leaving or Enter saves»), once;
// abandoned with Esc it is not. A blur says a tap outside, on the box's head or on a link; the
// other ways say none. A finger that scrolls leaves the field open: nothing to save yet.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));

import { InPlace } from "./InPlace";
import { draw, find, leave, page, WAYS_OUT } from "./test-react";
import { VariantRow } from "./VariantRow";

type Act = (e?: unknown) => void;
const act = (p: Record<string, unknown>, on: string, e?: unknown) => (p[on] as Act)(e);

/** A piece with a name being typed: its keys and its blur. */
type Typing = { blur: () => void; key: (key: string) => void };
let saved: unknown[];
let form: string;
const save = async (v: unknown) => {
  saved.push(v);
  return null;
};

const PIECES: Record<string, () => Typing> = {
  "a value of an object's page (InPlace)": () => {
    const now = () =>
      draw(() =>
        InPlace({
          spec: { key: "name", label: "Nome", type: "text", required: true },
          value: "Riso",
          shown: "Riso",
          onSave: save,
        }),
      );
    act(
      find(now(), (p) => p["className"] === "k-inplace"),
      "onClick",
    );
    const drawn = () => {
      const p = find(now(), (x) => !!x["onSubmit"]);
      (p["ref"] as { current: unknown }).current = { querySelector: () => null };
      return p;
    };
    drawn();
    form = "Riso nero";
    const typed = find(now(), (p) => p["name"] === "name")["onChange"];
    (typed as Act | undefined)?.(form);
    return {
      blur: () => act(drawn(), "onBlur", { currentTarget: { contains: () => false } }),
      key: (key) =>
        key === "Enter"
          ? act(drawn(), "onSubmit", { preventDefault: () => {} })
          : act(drawn(), "onKeyDown", { key }),
    };
  },
  "a new one's name (VariantRow)": () => {
    const now = () =>
      draw(() =>
        VariantRow({
          items: [],
          on: undefined,
          onPick: () => {},
          onAdd: save,
          words: { row: "Marche", add: "Nuova", name: "Nome" },
        }),
      );
    act(
      find(now(), (p) => p["aria-label"] === "Nuova"),
      "onClick",
    );
    const field = () => find(now(), (p) => p["className"] === "k-kinnew");
    const typed = { currentTarget: { value: "Riso nero" } };
    // typed letter by letter in the browser: the last one is what the field holds
    (field()["onChange"] as Act | undefined)?.(typed);
    return {
      blur: () => act(field(), "onBlur", typed),
      key: (key) => act(field(), "onKeyDown", { key, ...typed }),
    };
  },
};

describe.each(Object.entries(PIECES))("%s", (_, open) => {
  beforeEach(() => {
    saved = [];
    vi.stubGlobal("window", page);
    vi.stubGlobal("document", page);
    vi.stubGlobal(
      "FormData",
      class {
        get = () => form;
      },
    );
  });
  afterEach(() => {
    leave();
    vi.unstubAllGlobals();
  });

  it.each(Object.entries(WAYS_OUT))("saved once after %s", (_way, out) => {
    open();
    expect(saved).toEqual([]);
    out();
    leave();
    expect(saved).toEqual(["Riso nero"]);
  });

  it.each(["blur", "Enter"])("saved once by %s, the page left at once after", (how) => {
    const t = open();
    if (how === "blur") t.blur();
    else t.key("Enter");
    WAYS_OUT["a reload"]!();
    leave();
    expect(saved).toEqual(["Riso nero"]);
  });

  it.each(Object.entries(WAYS_OUT))(
    "abandoned with Esc, nothing after %s",
    (_way, out) => {
      open().key("Escape");
      out();
      leave();
      expect(saved).toEqual([]);
    },
  );
});
