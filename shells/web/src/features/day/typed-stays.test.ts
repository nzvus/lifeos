// A value typed in a box of the day while the day is drawn again (PAT-13, W-279): an entry that
// came above it, from another device or by an hour just changed, never takes its field off. The
// real timeline and the kit's real field, drawn by the kit's small React.
import { createElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));

import { useFieldSave } from "../../../../../packages/kit/src/field-save";
import { onPage, page } from "../../../../../packages/kit/src/test-react";
import { Timeline } from "./Timeline";

beforeEach(() => {
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", page);
});
afterEach(() => void vi.unstubAllGlobals());

type Typing = { onInput: (e: unknown) => void; onKeyDown: (e: unknown) => void };
const row = (id: string, minute: number) => ({
  ...{ id, minute, title: id, fam: "food" as const, time: "" },
});

it("the field of an entry keeps what is typed when another lands above it", () => {
  const save = vi.fn();
  let drawn: Record<string, Typing> = {};
  const Entry = ({ id }: { id: string }) => {
    drawn[id] = useFieldSave<string>({
      value: "80",
      parse: (raw) => ({ ok: raw }),
      save,
      refuse: () => {},
      close: () => {},
    }) as unknown as Typing;
    return null;
  };
  let rows = [row("lunch", 780)];
  const on = onPage(() =>
    createElement(Timeline<(typeof rows)[number]>, {
      rows,
      now: null,
      gone: true,
      parts: [{ name: "Pomeriggio", from: 720, to: 1080 }] as never,
      row: (r) => createElement(Entry, { key: r.id, id: r.id }),
    }),
  );
  on.draw();
  drawn["lunch"]!.onInput({ currentTarget: { value: "120" } });
  rows = [row("coffee", 760), ...rows];
  drawn = {};
  on.draw();
  // the page put in the background: what is still being typed is saved (`waits`)
  page.dispatchEvent(new Event("pagehide"));
  expect(save.mock.calls.map(([v]) => v)).toEqual(["120"]);
  on.leave();
});
