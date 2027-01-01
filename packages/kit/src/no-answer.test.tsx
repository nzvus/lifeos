// A value typed in place whose save gets no answer (PAT-13, W-279): the old one is drawn again and
// its why is said, and what was typed is in the field when it is opened again, to be sent once more.
// A refusal keeps nothing.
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

import { ActionRow } from "./ActionRow";
import { MeasureNumber } from "./MeasureNumber";
import { onPage, page, type El } from "./test-react";
import { KeyToast, PageSaid } from "./Toast";
import { WORDS } from "./words";

beforeEach(() => {
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", page);
});
afterEach(() => void vi.unstubAllGlobals());

type Fn = (...a: unknown[]) => void;
type Save = (v: never) => Promise<string | null>;
const settled = () => new Promise((r) => setTimeout(r));

/** The piece on its page: how its field is opened, and what is typed in it. */
function at(piece: () => unknown, opens: (els: El[]) => void) {
  const on = onPage(piece);
  const field = () => on.draw().find((e) => e.type === "input")?.props;
  const key = (k: string, value: string) =>
    (field()!["onKeyDown"] as Fn)({
      ...{ key: k, currentTarget: { value } },
      ...{ preventDefault: () => {}, stopPropagation: () => {} },
    });
  return {
    open: () => (opens(on.draw()), field()!["defaultValue"]),
    shut: () => field() === undefined,
    send: async (value: string) => (key("Enter", value), await settled()),
    esc: () => key("Escape", ""),
    said: () => on.draw().find((e) => e.type === KeyToast)?.props["text"],
    leave: on.leave,
  };
}
const number = (save: Save, value = () => 30) =>
  at(
    () => (
      <MeasureNumber value={value()} shown="30 g" label="Avena" save={save as never} />
    ),
    (els) => {
      const it = {};
      const b = els.find((e) => e.type === "button" && e.props["onKeyDown"])!;
      (b.props["onKeyDown"] as Fn)({
        ...{ key: "Enter", target: it, currentTarget: it, preventDefault: () => {} },
      });
    },
  );
const note = (save: Save, text = () => "vecchia") =>
  at(
    () => (
      <ActionRow
        actions={[
          { key: "note", label: "Nota", note: { text: text(), save: save as never } },
        ]}
      />
    ),
    (els) => (els.find((e) => e.type === "button")!.props["onClick"] as Fn)(),
  );

const LOST: [string, () => Promise<string | null>, string][] = [
  [
    "thrown",
    () => Promise.reject(new TypeError("Failed to fetch")),
    WORDS.form.unanswered,
  ],
  ["told by its caller", async () => WORDS.form.unanswered, WORDS.form.unanswered],
];
const PIECES = [
  ["a number", number, "30", "45,5", 45.5],
  ["an entry's note", note, "vecchia", "con latte", "con latte"],
] as const;

for (const [what, piece, old, typed, value] of PIECES)
  describe(what, () => {
    it.each(LOST)(
      "no answer, %s: said, and typed again by itself",
      async (_, no, why) => {
        const save = vi.fn<Save>(no);
        const p = piece(save);
        expect(p.open()).toBe(old);
        await p.send(typed);
        expect([p.shut(), p.said()]).toEqual([true, why]);
        expect(p.open()).toBe(typed);
        // confirmed as it is: sent again, though it is the text the field opened with
        save.mockResolvedValue(null);
        await p.send(typed);
        expect(save.mock.calls).toEqual([[value], [value]]);
        p.leave();
      },
    );

    it("refused: nothing is kept", async () => {
      const p = piece(async () => "Non salvato");
      p.open();
      await p.send(typed);
      expect(p.said()).toBe("Non salvato");
      expect(p.open()).toBe(old);
      p.leave();
    });

    it("a late no answer never takes the place of what was typed after", async () => {
      let drop: (e: Error) => void = () => {};
      const save = vi.fn<Save>(LOST[1]![1]);
      save.mockImplementationOnce(() => new Promise((_, no) => (drop = no)));
      const p = piece(save);
      for (const text of ["7", typed]) {
        p.open();
        await p.send(text);
      }
      drop(new TypeError("Failed to fetch"));
      await settled();
      expect(p.open()).toBe(typed);
      p.leave();
    });

    it("no answer, then Esc: the stored one is in the field again", async () => {
      const save = vi.fn<Save>(LOST[1]![1]);
      const p = piece(save);
      p.open();
      await p.send(typed);
      p.open();
      p.esc();
      expect(p.open()).toBe(old);
      expect(save).toHaveBeenCalledTimes(1);
      p.leave();
    });
  });

it("no answer, and the value changed since: its own is in the field", async () => {
  let now = 30;
  const p = number(LOST[1]![1], () => now);
  p.open();
  await p.send("45,5");
  now = 60;
  expect(p.open()).toBe("60");
  p.leave();
});

it("its box shut before the answer: the page says why, for a number and a note", async () => {
  const says = onPage(() => <PageSaid />);
  says.draw();
  for (const piece of [number, note]) {
    for (const [, save, why] of LOST) {
      let answer = () => {};
      const p = piece(async () => {
        await new Promise<void>((r) => (answer = r));
        return save();
      });
      p.open();
      await p.send("45");
      p.leave();
      answer();
      await settled();
      expect(says.draw().find((e) => e.type === KeyToast)?.props["text"]).toBe(why);
    }
  }
  says.leave();
});
